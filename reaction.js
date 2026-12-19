import { air, building, naval, human } from "./rules.js";
import {
  canEngage,
  antiSubWeapon,
  torpedoShot,
  waterPath,
} from "./maritime.js";

// Trigger only on an actual damaging hit, including a blast victim. Never
// turn a shot into a vision source. The bearing is from the projectile.
export function underFire(u, attacker, origin, now, allied) {
  if (
    !attacker ||
    allied(u.s, attacker.s) ||
    u.h <= 0 ||
    u.inside ||
    u.descending ||
    !u.g
  )
    return;
  u.combatUntil = now + 6;
  if (!u.a[6] && building(u.k)) return;
  const r = (u.response ??= {});
  if (!(r.until > now)) {
    r.home = u.pos.clone();
    r.expires = now + 10;
  }
  r.until = now + 6;
  r.attacker = attacker;
  r.away = u.pos.clone().sub(origin);
  r.away.y = 0;
  if (r.away.lengthSq() < 0.001) r.away.set(1, 0, 0);
  r.away.normalize();
}
function see(u, v) {
  return (
    v?.h > 0 &&
    !v.inside &&
    (u.peerVision ? u.peerVision(v) : u.s !== 0 || v.g?.visible)
  );
}
export function sidestep(u, r, now, free, defend) {
  if (r.evadeUntil > now && r.point && u.pos.distanceTo(r.point) > 0.55)
    return r.point;
  if (u.nextEvasion > now) return;
  const length = defend
    ? human(u.k)
      ? 1.8
      : 2.35
    : air(u.k)
      ? 7
      : naval(u.k)
        ? 5
        : 4;
  const sign = u.netId % 2 ? 1 : -1;
  for (const yaw of defend
    ? [1.96 * sign, -1.96 * sign, 1.48 * sign]
    : [0.38 * sign, -0.38 * sign, 1.11, -1.11, 1.56, -1.56]) {
    const p = u.pos.clone();
    const a = Math.cos(yaw),
      b = Math.sin(yaw);
    p.x += (r.away.x * a - r.away.z * b) * length;
    p.z += (r.away.x * b + r.away.z * a) * length;
    if (!free(p, u.k)) continue;
    if (
      !air(u.k) &&
      [0.25, 0.5, 0.75].some((d) => !free(u.pos.clone().lerp(p, d), u.k))
    )
      continue;
    r.evadeUntil = now + (defend ? 1.55 : 2.55);
    r.point = p;
    u.nextEvasion = now + (defend ? 4.7 : 3.6);
    u.path = null;
    u.retry = 0;
    return p;
  }
  u.nextEvasion = now + 0.75;
}
// Attack-move can engage, a regular move keeps moving and S holds position.
// A reachable, visible shooter takes priority over automatically selected prey.
export function respond(
  u,
  plan,
  now,
  free,
  coast,
  waterways,
  dodge = sidestep,
) {
  const r = u.response;
  if (!r) return plan;
  if (now >= r.until) {
    u.response = null;
    return plan;
  }
  if (
    u.target ||
    u.parked ||
    u.rtb ||
    u.inside ||
    u.entering ||
    u.lockedToBay ||
    u.descending
  )
    return plan;
  const attacker = r.attacker,
    manual = u.goal && !u.advance;
  const movable = !building(u.k) && !u.stationary && !manual && !u.braced;
  const armed = u.a[6] > 0;
  const known = armed && see(u, attacker) && canEngage(u, attacker);
  if (known) {
    const reach = antiSubWeapon(u, attacker)?.range ?? u.a[5];
    const d =
      u.pos.distanceTo(attacker.pos) -
      (attacker.k === 3 ? 2 : building(attacker.k) ? 1 : 0);
    const clear =
      !torpedoShot(u, attacker) ||
      u.k === 53 ||
      waterPath(u.pos, attacker.pos, coast, waterways, attacker.k === 18);
    if (clear && d <= reach) {
      u.contact = attacker;
      // Keep the weapon on target while making room for the next salvo.
      const move =
        movable &&
        u.k !== 36 &&
        !u.fit?.heloDeck &&
        u.k !== 37 &&
        (human(u.k) || air(u.k) || u.h < u.a[3] * 0.75);
      return {
        target: attacker,
        dest: manual ? u.goal : move ? dodge(u, r, now, free, true) : null,
      };
    }
    const water = waterways
      ? -waterways.depth(attacker.pos.x, attacker.pos.z)
      : attacker.pos.z - coast(attacker.pos.x);
    const shoreReach =
      air(u.k) || (naval(u.k) ? 1.56 - water : water + 0.82) <= reach;
    if (
      movable &&
      clear &&
      shoreReach &&
      (!plan.target || plan.target === attacker) &&
      now < r.expires &&
      r.home.distanceTo(u.pos) < 18 &&
      d <= reach + 18
    ) {
      u.anchor ??= r.home.clone();
      u.contact = attacker;
      return { target: null, dest: attacker.pos };
    }
  }
  if (!movable || u.goal || (armed && plan.target)) return plan;
  const retreat = dodge(u, r, now, free, false);
  return retreat ? { target: plan.target, dest: retreat } : plan;
}
