import { human, naval, air, building } from "./rules.js";

// Durations and cooldowns are in simulation seconds. Area buffs refresh,
// never stack, so selecting an entire formation cannot multiply a bonus.
export const tactics = {
  14: ["卧倒掩护", 19, "原地卧倒 7 秒，承伤降低 45%，移动解除。"],
  15: ["急救包", 26, "为周围 6 格内的友军步兵恢复 38 点耐久。"],
  0: ["烟幕掩护", 27, "为 5 格内友方地面载具提供 5 秒烟幕，承伤降低 30%。"],
  5: ["防御姿态", 25, "7 秒内承伤降低 35%，移动速度降低 30%。"],
  6: ["急速射击", 30, "6 秒内装填时间缩短 35%。"],
  7: ["快速穿插", 20, "6 秒内移速提高 35%，承伤降低 20%。"],
  33: ["穿甲弹", 28, "8 秒内对装甲目标和舰船的穿甲值提高 48 点。"],
  39: ["密集拦截", 24, "7 秒内防空装填时间缩短 32%。"],
  23: ["全速前进", 21, "9 秒内提高航速 35%。"],
  24: [
    "舰队掩护",
    33,
    "为 8 格内的己方及友方舰船提供 7 秒掩护，承伤降低 25%。",
  ],
  36: ["校准齐射", 32, "8 秒内主炮射程增加 2 格，对设施伤害提高 30%。"],
  37: ["损害管制", 42, "为 9 格内己方及友方舰艇恢复 115 点耐久。"],
  1: ["高速侦察", 19, "8 秒内提高航速 35%，只消耗一半燃油。"],
  34: ["对地突击", 24, "6 秒内对地面目标的伤害提高 35%。"],
  35: ["空战加力", 24, "7 秒内提高航速 35%，对空伤害提高 30%。"],
  43: ["火箭齐发", 30, "5 秒内装填时间缩短 40%。"],
};
export function activate(u, now, units, allied, tip) {
  if (u.rtb || u.parked) {
    if (!u.s) tip("飞机起飞后才能使用飞行技能");
    return false;
  }
  const apply = (r, test, action) => {
    let affected = false;
    for (const v of units)
      if (
        v.h > 0 &&
        !v.inside &&
        allied(u.s, v.s) &&
        v.pos.distanceToSquared(u.pos) <= r * r &&
        test(v)
      ) {
        action(v);
        affected = true;
      }
    if (!affected && !u.s) tip("范围内没有需要救助的友军");
    return affected;
  };
  const speed = (duration) =>
    (u.fastUntil = Math.max(u.fastUntil || 0, now + duration));
  const duration = {
    14: 7,
    0: 5,
    5: 7,
    6: 6,
    7: 6,
    33: 8,
    39: 7,
    23: 9,
    24: 7,
    36: 8,
    1: 8,
    34: 6,
    35: 7,
    43: 5,
  }[u.k];
  if (u.k === 15 || u.k === 37) {
    const medic = u.k === 15;
    return apply(
      medic ? 6 : 9,
      (v) => (medic ? human(v.k) : naval(v.k)) && v.h < v.a[3],
      (v) => {
        v.h = Math.min(v.a[3], v.h + (medic ? 38 : 115));
      },
    );
  }
  if (u.k === 14) {
    u.goal = u.anchor = u.path = u.target = null;
    u.braced = true;
  }
  if ([1, 7, 23, 35].includes(u.k)) speed(duration);
  u.actionUntil = now + duration;
  if (u.k === 0)
    apply(
      5,
      (v) => !building(v.k) && !air(v.k) && !human(v.k) && !naval(v.k),
      (v) => (v.smokeUntil = now + 5),
    );
  if (u.k === 24)
    apply(
      8,
      (v) => naval(v.k),
      (v) => (v.screenUntil = now + 7),
    );
  return true;
}
export function automatic(u, now) {
  if (u.parked || u.rtb || u.ready > now) return false;
  if (u.k === 15 || u.k === 37) return u.h < u.a[3] * 0.8 || !!u.contact;
  if (u.k === 14)
    return u.contact && u.contact.pos.distanceTo(u.pos) <= u.a[5] && !u.goal;
  return !!u.contact || ([7, 23, 1].includes(u.k) && !!u.task);
}
export function reload(u, t) {
  return u.actionUntil > t ? ({ 6: 0.65, 39: 0.68, 43: 0.6 }[u.k] ?? 1) : 1;
}
export function combatEffect(u, v, t) {
  let power = 1;
  if (u.actionUntil > t) {
    if (u.k === 36 && building(v.k)) power = 1.3;
    if (u.k === 34 && !air(v.k) && !naval(v.k)) power = 1.35;
    if (u.k === 35 && air(v.k)) power = 1.3;
  }
  const guard =
    v.actionUntil > t
      ? v.k === 14
        ? 0.55
        : v.k === 5
          ? 0.65
          : v.k === 7
            ? 0.8
            : 1
      : 1;
  return (
    power *
    Math.min(guard, v.smokeUntil > t ? 0.7 : 1, v.screenUntil > t ? 0.75 : 1)
  );
}
