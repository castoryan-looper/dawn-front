import { building, compatible, air, naval } from "./rules.js";

// Independent of the shared fog of war. A scout can reveal contacts without
// pulling units from the other side of the map. Distances are in game cells.
export const awareness = [
  11, 18, 9, 9, 15, 10, 16, 13, 9, 10, 13, 9, 8, 8, 8, 7.5, 8.5, 9, 12, 27, 4,
  8, 13, 15, 19, 12, 17, 10, 8, 14, 9.5, 16, 17, 14, 18, 19, 22, 27, 14, 18, 12,
  14, 16, 17, 14, 14, 20, 16, 16, 30, 16, 22,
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
    reach = u.a[5],
    limit = Math.max(awareness[u.k], reach);
  const margin = (v) => (v.k === 3 ? 2 : building(v.k) ? 1 : 0);
  const distance = (v) => u.pos.distanceTo(v.pos) - margin(v);
  const eligible = (v) =>
    v !== u &&
    !v.inside &&
    v.h > 0 &&
    compatible(u.k, v.k) &&
    (repair
      ? allied(u.s, v.s) && v.h < v.a[3]
      : !allied(u.s, v.s) &&
        (u.peerVision ? u.peerVision(v) : u.s !== 0 || v.g.visible));
  if (u.target && !eligible(u.target)) u.target = null;
  const manual = u.goal && !u.advance;
  let target = null,
    chase = null,
    best = Infinity;
  if (u.target) {
    if (distance(u.target) <= reach) target = u.target;
    else chase = u.target;
  } else {
    for (const v of nearby) {
      if (!eligible(v)) continue;
      const d = distance(v);
      if (d > limit) continue;
      // Prefer efficient shots within range. Never extend the chase radius,
      // override an explicit order or send medics after a different patient.
      const priority =
        repair || d > reach
          ? 0
          : (u.k === 35 || u.k === 51) && air(v.k)
            ? limit
            : Math.min(2.5, reach * 0.4) * Math.max(0, matchup(u.k, v.k) - 1);
      const score = d - priority;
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
