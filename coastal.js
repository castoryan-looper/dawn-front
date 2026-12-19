import { Vector3 } from "three";
import { frontier } from "./frontier.js";

// The shared long-range grid is fast but its four-cell spacing can erase an
// entire harbour entrance. Verify its links in world space and use a sparse
// one-cell search for a broken link, rather than accepting a partial route.
export function coastalRoutes(
  X,
  Z,
  coast,
  blocked,
  stride,
  waterways,
  general,
) {
  const { heap, push, pop } = frontier();
  const depth = waterways
    ? (x, z) => -waterways.depth(x, z)
    : (x, z) => z - coast(x);
  const minimum = waterways ? 1.56 : 1.99;
  const point = (x, z) => new Vector3(x, 0, z);
  const inside = (x, z) => Math.abs(x) <= X - 1 && Math.abs(z) <= Z - 1;
  // Cache only the water classification, never mutable structures.
  const chunks = new Map();
  function water(x, z) {
    if (!inside(x, z) || blocked.has(x + z * stride)) return 0;
    const index = (x >> 6) + (z >> 6) * 65536;
    let chunk = chunks.get(index);
    if (!chunk) {
      chunk = new Uint8Array(4096);
      chunks.set(index, chunk);
    }
    const j = (x & 63) + 64 * (z & 63);
    if (!chunk[j]) {
      const d = depth(x, z);
      chunk[j] = d < minimum ? 1 : d < minimum + 1.35 ? 2 : 3;
    }
    return chunk[j] - 1;
  }
  function nearest(v, limit, from) {
    let best = null,
      score = Infinity;
    const gx = Math.round(v.x),
      gz = Math.round(v.z);
    for (let r = 0; r <= limit && r - 0.71 <= Math.sqrt(score); r++) {
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const x = gx + i,
            z = gz + j;
          if (!water(x, z)) continue;
          const d = (x - v.x) ** 2 + (z - v.z) ** 2;
          if (
            d < score ||
            (d === score &&
              from &&
              from.distanceToSquared(best) >
                from.distanceToSquared(point(x, z)))
          ) {
            best = point(x, z);
            score = d;
          }
        }
    }
    return best;
  }
  function destination(v, start) {
    const near = nearest(v, 11, start);
    if (near) return near;
    // A shore attack or a click on dry land should finish at water, not
    // inside the target. Prefer the near side of the approached coastline.
    const n = Math.ceil(v.distanceTo(start));
    for (let i = 1; i <= n; i++) {
      const x = Math.round(v.x + ((start.x - v.x) * i) / n),
        z = Math.round(v.z + ((start.z - v.z) * i) / n);
      if (water(x, z)) return point(x, z);
    }
    return start;
  }
  function link(a, b, deep = false) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2.5));
    let x = Math.round(a.x),
      z = Math.round(a.z);
    for (let i = 1; i <= n; i++) {
      const fx = a.x + ((b.x - a.x) * i) / n,
        fz = a.z + ((b.z - a.z) * i) / n;
      const tx = Math.round(fx),
        tz = Math.round(fz);
      const level = water(tx, tz);
      if (
        !level ||
        (deep && level === 1) ||
        (level === 1 && depth(fx, fz) < minimum)
      )
        return false;
      if (tx !== x && tz !== z && (!water(tx, z) || !water(x, tz)))
        return false;
      x = tx;
      z = tz;
    }
    return true;
  }
  const width = 2 * X + 1,
    key = (x, z) => x + X + (z + Z) * width;
  function precise(start, goal) {
    const origin = key(start.x, start.z);
    const nodes = new Map();
    const root = { x: start.x, z: start.z, cost: 0, prev: null };
    nodes.set(origin, root);
    heap.length = 0;
    push(root, 0);
    let best = root,
      distance = Infinity;
    // Limit work for disconnected lakes and orders on another sea. Reuse
    // the reached shoreline, or continue a very long journey in a new leg.
    const budget = Math.min(
      78000,
      Math.max(9000, Math.ceil(start.distanceTo(goal) * 120)),
    );
    let n = 0;
    while (heap.length && n < budget) {
      const node = pop(),
        { x, z } = node;
      if (node.closed) continue;
      node.closed = true;
      n++;
      const d = (x - goal.x) ** 2 + (z - goal.z) ** 2;
      if (d < distance) {
        distance = d;
        best = node;
        if (!d) break;
      }
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          if (!i && !j) continue;
          const a = x + i,
            b = z + j,
            level = water(a, b);
          if (!level) continue;
          if (i && j && (!water(x, b) || !water(a, z))) continue;
          const id = key(a, b),
            old = nodes.get(id);
          const cost =
            node.cost + (i && j ? Math.SQRT2 : 1) * (level === 1 ? 1.3 : 1);
          if (old && (old.closed || old.cost <= cost)) continue;
          if (
            (level === 1 || water(x, z) === 1) &&
            depth(x + 0.5 * i, z + 0.5 * j) < minimum
          )
            continue;
          const next = old || { x: a, z: b };
          next.prev = node;
          next.cost = cost;
          nodes.set(id, next);
          const dx = Math.abs(a - goal.x),
            dz = Math.abs(b - goal.z);
          push(
            next,
            cost + 1.12 * (Math.max(dx, dz) + 0.414214 * Math.min(dx, dz)),
          );
        }
    }
    const path = [];
    for (let v = best; v.prev; v = v.prev) path.push(point(v.x, v.z));
    path.reverse();
    if (
      distance > 0 &&
      n >= budget &&
      Math.hypot(start.x - best.x, start.z - best.z) > 8
    )
      path.more = true;
    return path;
  }
  function sail(u, v) {
    const start = nearest(u.pos, 6);
    if (!start) return [];
    const goal = destination(v, start);
    let route;
    const gap = start.distanceTo(goal);
    if (gap > 0 && link(start, goal, true)) {
      const n = Math.ceil(gap);
      route = Array.from({ length: n }, (_, i) =>
        start.clone().lerp(goal, (i + 1) / n),
      );
    } else if (gap >= 80 || !waterways) {
      const candidate = general({ k: u.k, pos: start }, goal);
      if (
        candidate.at(-1)?.distanceTo(goal) < 0.51 &&
        candidate.every((p, i) => link(candidate[i - 1] || start, p))
      )
        route = candidate;
    }
    if (!route) route = precise(start, goal);
    if (start.distanceTo(u.pos) > 0.28) route.unshift(start);
    // Keep an exact legal fractional destination. Do not cut through the
    // corner of a dock or return to a requested point on land.
    if (
      (route.at(-1) || start).equals(goal) &&
      !v.equals(goal) &&
      v.distanceTo(goal) < 0.72 &&
      inside(v.x, v.z) &&
      link(goal, v)
    )
      route.push(v.clone());
    return route;
  }
  return { sail, clearSea: link };
}
