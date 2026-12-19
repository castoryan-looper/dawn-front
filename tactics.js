import { aidPulse, aidBursts } from "./support-units.js";
import { navalSkills } from "./maritime.js";
import { extra } from "./equipment.js";
import { human, naval, air, building } from "./rules.js";

// Durations and cooldowns are in simulation seconds. Area buffs refresh,
// never stack, so selecting an entire formation cannot multiply a bonus.
export const tactics = {
  ...navalSkills,
  55: ["防空警戒", 30, "8 秒内防空射程增加 3 格，装填时间缩短 25%。"],
  56: ["海上补给", 38, "为 10 格内最多 4 个受损目标各恢复 95 点耐久。"],
  57: ["紧急救治", 30, "为 7 格内最多 5 名伤员各恢复 45 点耐久。"],
  58: ["野战抢修", 36, "为 7 格内最多 3 个受损目标各恢复 110 点耐久。"],
  2: ["抢修模式", 28, "7 秒内维修间隔缩短 35%。"],
  4: ["俯冲攻击", 27, "6 秒内对地伤害提高 35%。"],
  25: ["紧急救援", 29, "7 秒内治疗间隔缩短 35%。"],
  26: ["节油巡航", 32, "12 秒内耗油减半。"],
  27: ["海上抢修", 28, "7 秒内维修间隔缩短 35%。"],
  48: ["快速输油", 35, "10 秒内供油速度提高 60%，仍消耗储备。"],
  51: [
    "区域防空",
    32,
    "10 秒内对空火力 +40%，施放时 10 格内的友方舰艇受到的空袭伤害降低 35%。",
  ],
  49: [
    "广域扫描",
    40,
    "持续 12 秒，雷达视野扩大 70%，与友军共享。右键指定巡航空域。",
  ],
  50: [
    "密集投弹",
    36,
    "12 秒内下次攻击沿航线投下 3 枚炸弹，每枚为常规威力的 60%，消耗 1 组载弹。",
  ],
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
  if (aidBursts[u.k]) {
    if (aidPulse(u, units, allied)) return true;
    if (!u.s) tip("范围内没有需要救助的友军");
    return false;
  }
  if (u.k === 53) {
    u.goal = u.anchor = u.path = u.target = u.task = null;
    u.stationary = true;
  }
  if (u.k === 52) {
    u.dived = !u.dived;
    return true;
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
    2: 7,
    4: 6,
    25: 7,
    26: 12,
    27: 7,
    48: 10,
    14: 7,
    0: 5,
    5: 7,
    6: 6,
    7: 6,
    33: 8,
    39: 7,
    23: 9,
    51: 10,
    53: 12,
    54: 12,
    55: 8,
    24: 7,
    36: 8,
    1: 8,
    34: 6,
    35: 7,
    43: 5,
    49: 12,
    50: 12,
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
  if (u.k === 51) {
    const { id, time } = u.fit;
    u.actionUntil = now + time;
    if (id === "area")
      apply(
        10,
        (v) => naval(v.k),
        (v) => (v.aegisUntil = Math.max(v.aegisUntil || 0, now + time)),
      );
    if (id === "guard")
      apply(
        9,
        (v) => naval(v.k),
        (v) => (v.fleetUntil = Math.max(v.fleetUntil || 0, now + time)),
      );
    if (id === "dash") speed(time);
    if (id === "repair") u.h = Math.min(u.a[3], u.h + u.a[3] * 0.16);
  }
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
  if (u.k === 52) return !u.dived;
  if (u.k === 53)
    return !u.goal && (!u.contact || u.contact.pos.distanceTo(u.pos) <= u.a[5]);
  if (u.k === 15 || u.k === 37) return u.h < u.a[3] * 0.8 || !!u.contact;
  if (u.k === 14)
    return u.contact && u.contact.pos.distanceTo(u.pos) <= u.a[5] && !u.goal;
  return !!u.contact || ([7, 23, 1].includes(u.k) && !!u.task);
}
export function reload(u, t) {
  const base =
    u.actionUntil > t
      ? ({
          2: 0.65,
          25: 0.65,
          27: 0.65,
          6: 0.65,
          39: 0.68,
          55: 0.75,
          43: 0.6,
          51: { dash: 0.78, range: 0.85 }[u.fit?.id],
        }[u.k] ?? 1)
      : 1;
  if (u.alertUntil > t) return 0.8;
  return extra(u, t) === "b" ? base * 0.77 : base;
}
export function combatEffect(u, v, t) {
  let power = 1;
  if (u.actionUntil > t) {
    if (u.k === 54 && air(v.k)) power = 1.35;
    if (u.k === 51) {
      const id = u.fit?.id ?? "area";
      if (id === "area" && air(v.k)) power = 1.4;
      if (id === "aa" && air(v.k)) power = 1.65;
      if (id === "surface") power = naval(v.k) ? 1.55 : building(v.k) ? 1.2 : 1;
    }
    if (u.k === 36 && building(v.k)) power = 1.3;
    if ((u.k === 4 || u.k === 34) && !air(v.k) && !naval(v.k)) power = 1.35;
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
    Math.min(
      guard,
      extra(v, t) === "a" ? 0.76 : 1,
      v.fleetUntil > t ? 0.7 : 1,
      v.k === 51 && v.fit?.id === "repair" && v.actionUntil > t ? 0.75 : 1,
      air(u.k) && v.aegisUntil > t ? 0.65 : 1,
      v.smokeUntil > t ? 0.7 : 1,
      v.screenUntil > t ? 0.75 : 1,
    )
  );
}
