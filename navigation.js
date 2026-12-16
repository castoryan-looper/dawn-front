import * as T from "three";
import { air, naval } from "./rules.js";

// Reuse the grid across requests. Search stamps avoid clearing 203,681 cells on each order.
export function navigatorFor(X, Z, coast, blocked, stride) {
  const w = 2 * X + 1,
    size = w * (2 * Z + 1);
  const prev = new Int32Array(size),
    cost = new Float64Array(size),
    seen = new Int32Array(size);
  const heap = [];
  let stamp = 0;
  function push(cell, priority) {
    let i = heap.length;
    while (i > 0) {
      let p = (i - 1) >> 1;
      if (heap[p].priority <= priority) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = { cell, priority };
  }
  function pop() {
    const first = heap[0],
      last = heap.pop();
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let j = i * 2 + 1;
        if (j + 1 < heap.length && heap[j + 1].priority < heap[j].priority) j++;
        if (heap[j].priority >= last.priority) break;
        heap[i] = heap[j];
        i = j;
      }
      heap[i] = last;
    }
    return first.cell;
  }
  return function pathTo(u, v) {
    if (air(u.k)) return [v.clone()];
    const boat = naval(u.k);
    const open = (x, z) =>
      Math.abs(x) < X &&
      Math.abs(z) < Z &&
      (boat ? z >= coast(x) + 1.99 : z <= coast(x) - 0.99) &&
      !blocked.has(x + z * stride);
    let gx = Math.round(v.x),
      gz = Math.round(v.z);
    // Orders on a building, rough shore or an occupied tile use a nearby passable destination.
    let best = Infinity,
      tx = gx,
      tz = gz;
    for (let r = 0; r <= 12 && best === Infinity; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          let x = gx + dx,
            z = gz + dz,
            d = (x - v.x) ** 2 + (z - v.z) ** 2;
          if (open(x, z) && d < best) {
            best = d;
            tx = x;
            tz = z;
          }
        }
    const start = Math.round(u.pos.x) + X + w * (Math.round(u.pos.z) + Z);
    let nearest = start,
      dist = Infinity;
    if (++stamp === 2147483647) {
      seen.fill(0);
      stamp = 1;
    }
    heap.length = 0;
    push(start, 0);
    seen[start] = stamp;
    cost[start] = 0;
    for (let n = 0; heap.length && n < 32000; n++) {
      const i = pop();
      if (seen[i] === -stamp) continue;
      seen[i] = -stamp;
      const x = (i % w) - X,
        z = Math.floor(i / w) - Z,
        d = (tx - x) ** 2 + (tz - z) ** 2;
      if (d < dist) {
        dist = d;
        nearest = i;
        if (!d) break;
      }
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          let j = i + dx + dz * w,
            a = x + dx,
            b = z + dz;
          if (seen[j] === -stamp || !open(a, b)) continue;
          if (dx && dz && !open(a, z) && !open(x, b)) continue;
          let g = cost[i] + (dx && dz ? Math.SQRT2 : 1);
          if (seen[j] === stamp && cost[j] <= g) continue;
          seen[j] = stamp;
          prev[j] = i;
          cost[j] = g;
          const l = Math.abs(tx - a),
            m = Math.abs(tz - b);
          push(j, g + 1.12 * (Math.max(l, m) + 0.414214 * Math.min(l, m)));
        }
    }
    const route = [];
    for (let i = nearest; i !== start; i = prev[i])
      route.push(new T.Vector3((i % w) - X, 0, Math.floor(i / w) - Z));
    return route.reverse();
  };
}
