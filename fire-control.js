import { multiplier } from "./balance.js";
import { factor } from "./doctrine.js";
import { antiSubWeapon } from "./maritime.js";
import { naval } from "./rules.js";
import { armorFactor } from "./protection.js";
import { combatEffect, reload } from "./tactics.js";
import { awareness, decide } from "./perception.js";

// Shared by the dedicated simulation worker and the synchronous fallback.
// A side-independent target ranking table is distinct from actual side damage.
const priorities = [];
function matchup(a, b) {
  const key = a * 128 + b;
  return (priorities[key] ??= multiplier(a, b));
}
export function acquire(
  u,
  grid,
  allied,
  objective,
  t,
  coast,
  waterways,
  dense,
) {
  // Stagger expensive full searches. Always check legality, fog, range and
  // torpedo clearance on the current lock, and reacquire on loss immediately.
  const reuse = dense && !u.target && t < u.nextSweep;
  const locked = u.contact;
  if (reuse && locked) {
    const plan = decide(
      u,
      [locked],
      allied,
      objective,
      t,
      coast,
      waterways,
      matchup,
    );
    if (u.contact) return plan;
  }
  if (dense && (!reuse || locked)) {
    const phase = ((u.netId * 37) % 101) * 0.002;
    u.nextSweep = (Math.floor((t - phase) * 5) + 1) * 0.2 + phase;
  }
  return decide(
    u,
    reuse && !locked
      ? []
      : grid.around(
          u,
          u.a[6] < 0 ? null : allied,
          Math.max(awareness[u.k], u.a[5]) + 2,
        ),
    allied,
    objective,
    t,
    coast,
    waterways,
    matchup,
  );
}
export function power(u, target, t, side, tech) {
  return u.a[6] < 0
    ? u.a[6]
    : (antiSubWeapon(u, target)?.hit ?? u.a[6]) *
        multiplier(u.k, target.k, side) *
        factor(u, target, t) *
        tech *
        (u.furyUntil > t ? 1.4 : 1) *
        armorFactor(u.k, target, u.k === 33 && u.actionUntil > t ? 48 : 0) *
        combatEffect(u, target, t);
}
// Cooldowns are proposed, never committed before turret/aircraft alignment.
export function primary(u, target, t, side, tech) {
  if (
    !target ||
    u.sortie ||
    (u.k === 23 && u.fit?.systems?.gun && !naval(target.k))
  )
    return null;
  const asw = antiSubWeapon(u, target);
  if (asw ? u.aswReady > t : u.cd > 0) return null;
  const cycle = reload(u, t);
  return {
    damage: power(u, target, t, side, tech),
    cd: asw ? u.cd : u.cd + u.a[7] * cycle,
    aswReady: asw
      ? t + asw.cycle * cycle * (u.k === 54 && u.actionUntil > t ? 0.75 : 1)
      : 0,
  };
}
