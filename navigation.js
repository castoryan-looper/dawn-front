import { frontier } from "./frontier.js";
import { coastalRoutes } from "./coastal.js";
import * as T from "three";
import { air, naval } from "./rules.js";

// Reuse the grid across requests. Search stamps avoid clearing 203,681 cells on each order.
export function navigatorFor(X, Z, coast, blocked, stride, waterways) {
  const general = terrainRoutes(X, Z, coast, blocked, stride, waterways);
  const { sail, clearSea, invalidate } = coastalRoutes(
    X,
    Z,
    coast,
    blocked,
    stride,
    waterways,
    general,
  );
  const route = (u, v) => (naval(u.k) ? sail(u, v) : general(u, v));
  route.clearSea = clearSea;
  route.invalidate = () => {
    general.invalidate?.();
    invalidate();
  };
  return route;
}
function terrainRoutes(X, Z, coast, blocked, stride, waterways) {
  if (!waterways) return grid(X, Z, coast, blocked, stride);
  const width = X * 2 + 1,
    mask = new Uint8Array(width * (Z * 2 + 1));
  function pass(x, z, boat) {
    if (Math.abs(x) >= X || Math.abs(z) >= Z || blocked.has(x + stride * z))
      return false;
    const i = x + X + (z + Z) * width;
    if (!mask[i]) {
      const d = waterways.depth(x, z);
      mask[i] =
        4 |
        ((d >= 0.8 && !waterways.cliff(x, z)) || waterways.deck(x, z) ? 1 : 0) |
        (d <= -1.6 ? 2 : 0);
    }
    return !!(mask[i] & (boat ? 2 : 1));
  }
  let ox = 0,
    oz = 0;
  const local = grid(104, 104, null, null, 0, (x, z, b) =>
    pass(x + ox, z + oz, b),
  );
  const coarse = grid(
    X / 4,
    Z / 4,
    null,
    null,
    0,
    (x, z, b) => pass(x * 4, z * 4, b),
    (x, z, dx, dz, b) => {
      for (let i = 1; i <= 3; i++)
        if (!pass(x * 4 + i * dx, z * 4 + i * dz, b)) return false;
      return true;
    },
  );
  const point = (x, z) => new T.Vector3(x, 0, z);
  function fine(k, from, to) {
    ox = Math.round(from.x);
    oz = Math.round(from.z);
    const origin = point(ox, oz);
    return local(
      { k, pos: from.clone().sub(origin) },
      to.clone().sub(origin),
    ).map((p) => p.add(origin));
  }
  // Adjacent units on a long march can share the traversable middle
  // section of a route. Connect both ends with independent local paths.
  // Never combine land/sea corridors or retain them over a change in terrain.
  const corridors = [];
  function reuse(start, goal, k) {
    for (let i = corridors.length - 1; i >= 0; i--) {
      const { origin, dest, road } = corridors[i];
      if (
        origin.distanceToSquared(start) > 28 * 28 ||
        dest.distanceToSquared(goal) > 28 * 28
      )
        continue;
      const entry = road[5],
        exit = road.at(-6);
      const first = fine(k, start, entry);
      if ((first.at(-1) || start).distanceToSquared(entry) > 0.01) continue;
      const last = fine(k, exit, goal);
      if ((last.at(-1) || exit).distanceToSquared(goal) > 25) continue;
      return first.concat(road.slice(6, -6), exit, last);
    }
  }
  function findRoute(u, v) {
    if (air(u.k)) return [v.clone()];
    const start = u.pos,
      k = u.k;
    if (start.distanceTo(v) < 79) {
      const route = fine(k, start, v);
      if ((route.at(-1) || start).distanceTo(v) < 5) return route;
    }
    const march = !naval(k) && start.distanceToSquared(v) > 140 * 140;
    if (march) {
      const shared = reuse(start, v, k);
      if (shared) return shared;
    }
    const goal = v.clone().multiplyScalar(0.25);
    const coarseStart = start.clone().multiplyScalar(0.25);
    const route = coarse({ k, pos: coarseStart }, goal).map((p) =>
      p.multiplyScalar(4),
    );
    if (!route.length) return [];
    const first = fine(k, start, route[0]);
    if ((first.at(-1) || start).distanceTo(route[0]) > 1.5) return first;
    const last = route.at(-1);
    const end = last.distanceTo(v) < 20 ? fine(k, last, v) : [];
    if (
      march &&
      route.length > 20 &&
      (end.at(-1) || last).distanceToSquared(v) < 25
    ) {
      if (corridors.length === 32) corridors.shift();
      corridors.push({ origin: start.clone(), dest: v.clone(), road: route });
    }
    return first.concat(route.slice(1), end);
  }
  findRoute.invalidate = () => (corridors.length = 0);
  return findRoute;
}
function grid(X, Z, coast, blocked, stride, pass, segment) {
  const w = 2 * X + 1,
    size = w * (2 * Z + 1);
  const prev = new Int32Array(size),
    cost = new Float64Array(size),
    seen = new Int32Array(size);
  const { heap, push, pop } = frontier();
  let stamp = 0;
  return function pathTo(u, v) {
    if (air(u.k)) return [v.clone()];
    const boat = naval(u.k);
    const open = (x, z) =>
      Math.abs(x) < X &&
      Math.abs(z) < Z &&
      (pass
        ? pass(x, z, boat)
        : (boat ? z >= coast(x) + 1.99 : z <= coast(x) - 0.99) &&
          !blocked.has(x + z * stride));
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
    for (let n = 0; heap.length && n < (segment ? 650000 : 32000); n++) {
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
          if (segment && !segment(x, z, dx, dz, boat)) continue;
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
