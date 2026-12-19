import { air, building, human, naval, compatible } from "./rules.js";

// All distances are game cells. The main hit is resolved separately.
// Coefficients are fractional damage at the centre, before radial falloff.
const patterns = {
  6: [3, 0.52],
  22: [2.8, 0.38],
  24: [2.4, 0.24],
  36: [4.1, 0.43],
  37: [3.7, 0.52],
  46: [3.8, 0.55],
  51: [2.9, 0.28],
  54: [3.6, 0.32],
  59: [3.5, 0.31],
};
export const blastRadius = (k) => (k === 50 ? 3.2 : patterns[k]?.[0] || 0);
export const guardRadius = 20;
export const screenRadius = 12;
export const isBattery = (k) => [3, 11, 21, 22, 44, 45, 46, 59].includes(k);

// Only score contacts already visible to the firing side and in range.
// Keep the score bonus smaller than the reach when pursuing mobile units.
export function batteryPriority(u, v, t) {
  if (!isBattery(u.k)) return 0;
  const id = v.k;
  const urgent = u.alertUntil > t && u.raider === v;
  let priority = 0;
  if (u.k === 11 && human(id)) priority = 9;
  if (u.k === 21 && !human(id)) priority = 5;
  if (u.k === 44 && [33, 5, 0].includes(id)) priority = 13;
  if (u.k === 45 && air(id)) priority = 15;
  if (u.k === 22 && [50, 34, 43].includes(id)) priority = 12;
  if (u.k === 46 && [6, 44, 46, 59].includes(id)) priority = 13;
  if (u.k === 59 && [37, 36, 54, 51].includes(id)) priority = 16;
  return priority + (urgent ? 32 : 0);
}

export function alertBase(v, attacker, t, nearby, allied) {
  if (!building(v.k) || !attacker || allied(v.s, attacker.s)) return;
  for (const u of nearby) {
    if (
      !isBattery(u.k) ||
      u.h <= 0 ||
      !allied(u.s, v.s) ||
      u.pos.distanceToSquared(v.pos) > guardRadius ** 2
    )
      continue;
    u.alertUntil = t + 8;
    if (compatible(u.k, attacker.k)) u.raider = attacker;
  }
}

// One close-in system is enough for the full reduction. Re-evaluate at
// impact, so selling the last one immediately removes the coverage.
export function coverBattery(v, type, nearby, allied) {
  if (!building(v.k) || (type !== "missile" && type !== "bomb")) return;
  return nearby.find(
    (u) =>
      u.k === 45 &&
      u.h > 0 &&
      allied(u.s, v.s) &&
      u.pos.distanceToSquared(v.pos) <= screenRadius ** 2,
  );
}

export function splash(f, point, nearby, allied, weaponDamage, hit) {
  const u = f.shooter,
    pattern = patterns[u.k];
  if (!pattern || f.gun || f.damage <= 0 || f.type === "torpedo" || f.drop)
    return;
  const airborne = air(f.target.k);
  if (airborne !== (u.k === 22)) return;
  const [radius, power] = pattern;
  // Apply one projectile's share for multi-shot and deck sorties.
  const count =
    u.fit?.count ||
    (u.fit?.heloDeck
      ? 4
      : u.k === 37
        ? 2
        : u.k === 36
          ? (u.fit?.battery?.count ?? 3)
          : 1);
  for (const v of nearby) {
    if (
      v === f.target ||
      v.h <= 0 ||
      v.inside ||
      v.dived ||
      allied(u.s, v.s) ||
      air(v.k) !== airborne ||
      !compatible(u.k, v.k)
    )
      continue;
    const d = Math.hypot(point.x - v.pos.x, point.z - v.pos.z);
    if (d >= radius) continue;
    hit(v, (weaponDamage(u, v) * power * (1 - d / radius)) / count);
  }
}

export const batteryRole = {
  3: "基地警戒",
  11: "优先反步兵",
  20: "阻挡地面单位",
  21: "压制步兵与轻型车辆",
  22: "对空近炸，优先拦截攻击机",
  44: "专攻车辆，优先重甲",
  45: "防空与反步兵，减免导弹和航弹伤害",
  46: "远程炮击，优先压制敌方火炮",
  59: "只攻击水面舰艇，优先大型战舰",
};
