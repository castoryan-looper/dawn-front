import { batteryPriority } from "./defenses.js";
import {
  submerged,
  antiSubWeapon,
  canEngage,
  isDestroyer,
  torpedoShot,
  waterPath,
} from "./maritime.js";
import { building, air, naval } from "./rules.js";

// Independent of the shared fog of war. A scout can reveal contacts without
// pulling units from the other side of the map. Distances are in game cells.
export const awareness = [
  11, 18, 9, 15, 15, 10, 18, 13, 9, 10, 13, 19, 8, 8, 8, 7.5, 8.5, 9, 12, 27, 4,
  12, 26, 15, 24, 12, 17, 10, 8, 14, 9.5, 16, 17, 14, 18, 19, 28, 42, 16, 20,
  12, 14, 16, 17, 18, 17, 25, 16, 16, 30, 16, 28, 18, 22, 32, 30, 12, 11, 10,
  27,
];
export function decide(
  u,
  nearby,
  allied,
  objective,
  now,
  coast,
  waterways,
  matchup,
) {
  const repair = u.a[6] < 0,
    limit = Math.max(awareness[u.k], u.a[5]);
  const reachFor = (v) =>
    u.k === 23 && u.fit?.systems?.gun && !naval(v.k)
      ? u.fit.systems.gun.range
      : (antiSubWeapon(u, v)?.range ?? u.a[5]);
  const clearShot = (v) =>
    !torpedoShot(u, v) ||
    u.k === 53 ||
    u.fit?.systems?.sub === "B" ||
    waterPath(
      u.fit?.systems?.sub === "A" ? u.pos.clone().lerp(v.pos, 0.72) : u.pos,
      v.pos,
      coast,
      waterways,
      v.k === 18,
    );
  const margin = (v) => (v.k === 3 ? 2 : building(v.k) ? 1 : 0);
  const distance = (v) => u.pos.distanceTo(v.pos) - margin(v);
  const eligible = (v) =>
    v !== u &&
    !v.inside &&
    v.h > 0 &&
    (repair
      ? allied(u.s, v.s) && v.h < v.a[3]
      : !allied(u.s, v.s) &&
        (u.peerVision ? u.peerVision(v) : u.s !== 0 || v.g.visible)) &&
    canEngage(u, v);
  if (u.target && !eligible(u.target)) u.target = null;
  const manual = u.goal && !u.advance;
  if (manual && submerged(u) && !u.target) {
    u.contact = null;
    return { target: null, dest: u.goal };
  }
  let target = null,
    chase = null,
    best = Infinity;
  if (u.target) {
    if (distance(u.target) <= reachFor(u.target) && clearShot(u.target))
      target = u.target;
    else chase = u.target;
  } else {
    for (const v of nearby) {
      const dx = u.pos.x - v.pos.x,
        dz = u.pos.z - v.pos.z;
      const squared = dx * dx + dz * dz;
      if (squared > (limit + 2) ** 2 || !eligible(v)) continue;
      const d = distance(v);
      if (d > limit) continue;
      const reach = reachFor(v);
      if (d <= reach && !clearShot(v)) continue;
      // Prefer efficient shots within range. Never extend the chase radius,
      // override an explicit order or send medics after a different patient.
      const priority =
        repair || d > reach
          ? 0
          : v.k === 52 && u.fit?.sonar
            ? limit * 1.25
            : (u.k === 35 || isDestroyer(u.k)) && air(v.k)
              ? limit
              : Math.min(2.5, reach * 0.4) * Math.max(0, matchup(u.k, v.k) - 1);
      const score =
        d - priority - (d <= reach ? batteryPriority(u, v, now) : 0);
      if (score > best) continue;
      if (d <= reach) {
        best = score;
        target = v;
        chase = null;
      } else if (!manual && !building(u.k) && !u.stationary) {
        // Do not chase a contact that would force the unit off its terrain.
        if (
          !air(u.k) &&
          (waterways
            ? naval(u.k)
              ? waterways.depth(v.pos.x, v.pos.z) + 1
              : -waterways.depth(v.pos.x, v.pos.z)
            : naval(u.k)
              ? coast(v.pos.x) + 2 - v.pos.z
              : v.pos.z - coast(v.pos.x) + 1) >
            reach + margin(v)
        )
          continue;
        if (u.anchor && u.anchor.distanceTo(v.pos) > limit + margin(v))
          continue;
        best = d;
        chase = v;
      }
    }
  }
  let dest = null;
  if (manual) dest = u.goal;
  else if (chase) {
    if (!u.target && !u.anchor && !u.goal && (!u.s || now < u.holdUntil))
      u.anchor = u.pos.clone();
    dest = chase.pos;
  } else if (!target) {
    if (u.anchor && u.pos.distanceTo(u.anchor) < 0.9) u.anchor = null;
    dest = u.goal || u.anchor || (u.s && !(now < u.holdUntil) && objective(u));
  }
  u.contact = target || chase;
  return { target, dest };
}
