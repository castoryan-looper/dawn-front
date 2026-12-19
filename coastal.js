import { passage } from "./sea-passages.js";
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
  const inside = (x, z) => Math.abs(x) < X - 1 && Math.abs(z) < Z - 1;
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
  function nearest(v, limit, from, connect = false) {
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
          if (!water(x, z) || (connect && !link(v, { x, z }))) continue;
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
    const near = nearest(v, 11, start, link(v, v));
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
    // Walk every rounded collision cell exactly. Resampling a diagonal at
    // different intervals after each turn used to alternately open and close
    // the same pier corner, even when the hull was perfectly aligned.
    const dx = b.x - a.x,
      dz = b.z - a.z,
      sx = Math.sign(dx),
      sz = Math.sign(dz);
    const ix = dx ? 1 / Math.abs(dx) : Infinity,
      iz = dz ? 1 / Math.abs(dz) : Infinity;
    let x = Math.round(a.x),
      z = Math.round(a.z);
    const bx = Math.round(b.x),
      bz = Math.round(b.z);
    let tx = dx ? (x + 0.5 * sx - a.x) / dx : Infinity,
      tz = dz ? (z + 0.5 * sz - a.z) / dz : Infinity;
    let entry = 0;
    for (;;) {
      const exit = Math.min(1, tx, tz);
      const level = water(x, z);
      if (level !== 2) {
        if (deep || !inside(x, z) || blocked.has(x + z * stride)) return false;
        // Subcell collision matters in the shallows, including the exact
        // endpoints of each wet interval. Deep cells only need the mask.
        const steps = Math.max(
          1,
          Math.ceil((exit - entry) * (Math.abs(dx) + Math.abs(dz)) * 4),
        );
        for (let j = 0; j <= steps; j++) {
          const u = entry + ((exit - entry) * j) / steps;
          if (depth(a.x + dx * u, a.z + dz * u) < minimum) return false;
        }
      }
      if (x === bx && z === bz) return true;
      const crossX = x !== bx && (z === bz || tx <= tz + 1e-10);
      const crossZ = z !== bz && (x === bx || tz <= tx + 1e-10);
      if (crossX && crossZ && (!water(x + sx, z) || !water(x, z + sz)))
        return false;
      if (crossX) {
        x += sx;
        tx += ix;
      }
      if (crossZ) {
        z += sz;
        tz += iz;
      }
      entry = exit;
    }
  }
  const width = 2 * X + 1,
    key = (x, z) => x + X + (z + Z) * width;
  function precise(start, goal, budget = 9000) {
    const origin = key(start.x, start.z);
    const nodes = new Map();
    const root = { x: start.x, z: start.z, cost: 0, prev: null };
    nodes.set(origin, root);
    heap.length = 0;
    push(root, 0);
    let best = root,
      distance = Infinity;
    // This pass is local only. Never give the helm a truncated path.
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
          if ((level === 1 || water(x, z) === 1) && !link(node, { x: a, z: b }))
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
    return distance > 0 && heap.length ? null : path;
  }
  // Repair coarse diagonal corner cuts and shallow harbour approaches in
  // place. A single bad edge must not discard a 3,000-cell offshore route.
  function stitch(candidate, start, goal) {
    if (!candidate.length || candidate.at(-1).distanceToSquared(goal) > 0.01)
      return;
    let p = start,
      repairs = 0;
    const path = [];
    for (let i = 0; i < candidate.length; i++) {
      const next = candidate[i];
      if (link(p, next)) {
        path.push(next);
        p = next;
        continue;
      }
      if (++repairs > 12) return;
      let j = Math.min(i + 4, candidate.length - 1);
      while (j > i && !water(candidate[j].x, candidate[j].z)) j--;
      const patch = precise(p, candidate[j], 1800);
      if (!patch?.at(-1)?.equals(candidate[j])) return;
      path.push(...patch);
      p = candidate[j];
      i = j;
    }
    return path;
  }
  // Ships in one formation can share only the middle of a verified
  // corridor. Each berth and each formation slot still needs its own route.
  const lanes = [];
  function join(start, goal) {
    if (start.equals(goal)) return [];
    if (link(start, goal, true)) {
      const n = Math.ceil(start.distanceTo(goal));
      return Array.from({ length: n }, (_, i) =>
        start.clone().lerp(goal, (i + 1) / n),
      );
    }
    const path = precise(start, goal, 2300);
    return path?.at(-1)?.equals(goal) ? path : null;
  }
  function convoy(start, goal) {
    for (let i = lanes.length - 1; i >= 0; i--) {
      const lane = lanes[i];
      if (
        start.distanceToSquared(lane.start) > 24 ** 2 ||
        goal.distanceToSquared(lane.goal) > 24 ** 2
      )
        continue;
      const head = join(start, lane.path[0]);
      if (!head) continue;
      const tail = join(lane.path.at(-1), goal);
      if (tail) return head.concat(lane.path.slice(1), tail);
    }
  }
  function sail(u, v) {
    const legal = link(u.pos, u.pos);
    const start = nearest(u.pos, 6, null, legal);
    if (!start) return [];
    const goal = destination(v, start);
    const gap = start.distanceTo(goal);
    let route;
    if (gap === 0) route = [];
    else if (link(start, goal, true)) route = join(start, goal);
    else if (gap > 180) route = convoy(start, goal);
    if (!route) {
      if (gap >= 80 || !waterways)
        route = stitch(general({ k: u.k, pos: start }, goal), start, goal);
      if (!route && gap < 96) route = precise(start, goal);
      if (!route) route = passage(start, goal, water, link);
      if (gap > 180 && route.length > 24 && route.at(-1).equals(goal)) {
        if (lanes.length >= 20) lanes.shift();
        lanes.push({ start, goal, path: route.slice(6, -6) });
      }
    }
    if (
      !start.equals(u.pos) &&
      (!legal || !route.length || !link(u.pos, route[0]))
    )
      route.unshift(start);
    // Keep an exact legal fractional destination. Do not cut through the
    // corner of a dock or return to a requested point on land.
    if (
      (route.at(-1) || start).equals(goal) &&
      !v.equals(goal) &&
      v.distanceTo(goal) < 1.5 &&
      inside(v.x, v.z) &&
      link(goal, v)
    )
      route.push(v.clone());
    return route;
  }
  return {
    sail,
    clearSea: link,
    invalidate: () => {
      lanes.length = 0;
    },
  };
}
