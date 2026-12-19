import { equipment, refitSkill } from "./equipment.js";
import { tactics } from "./tactics.js";
import { armor, penetration } from "./protection.js";
import { nations } from "./nations.js";
import { awareness } from "./perception.js";
import { air, building, human, naval, compatible } from "./rules.js";

// Game values only. Rows correspond to abilities. Columns follow targetClasses.
export const targetClasses = ["步兵", "轻型", "重型", "设施", "空中", "水面"];
export const modifiers = {
  速击: [1.37, 0.68, 0.24, 0.32, 0.62, 0.29],
  冲击: [1.47, 1.53, 0.65, 0.64, 0.43, 0.67],
  重击: [0.4, 1.08, 1.66, 1.13, 0, 0.96],
  震荡: [0.66, 0.8, 0.7, 1.96, 0, 1.1],
  追击: [1.03, 1.3, 0.82, 0.61, 1.2, 0.76],
  拦截: [0, 0, 0, 0, 1.55, 0],
  海巡: [0.78, 0.94, 0.77, 0.82, 0, 1.69],
  守备: [1.28, 1.2, 0.72, 0.61, 0.97, 0.65],
};
// Class exceptions used in both damage resolution and the equipment guide.
export const matchups = {
  52: [0, 0, 0, 0.65, 0, 1.3],
  53: [0, 0, 0, 0, 0, 0.42],
  54: [0.46, 0.67, 0.74, 1.12, 1.65, 1.44],
  37: [.78,.94,.77,1.46,0,1.69],
  24: [.78,.94,.77,1.03,.86,1.69],
  33: [0.4, 1.08, 1.66, 0.8, 0, 0.96],
  5: [0.4, 1.08, 1.66, 0.89, 0, 0.96],
  6: [0.66, 0.8, 0.7, 2.08, 0, 1.1],
  51: [0.42, 0.68, 0.72, 1.04, 1.48, 1.56],
  50: [0.8, 1.05, 0.85, 1.65, 0, 0],
  11: [1.68,1.04,.31,0,.66,0],
  21: [1.31,1.45,.42,0,0,0],
  44: [0,1.06,1.92,0,0,0],
  45: [1.42,.94,.28,0,1.28,0],
  46: [1.12,1.18,.91,1.58,0,0],
  59: [0,0,0,0,0,1.68],
  7: [2.04, 0.95, 0.22, 0.25, 0.45, 0.32],
  14: [1.18, 0.5, 0.14, 0.23, 0, 0.19],
  34: [1.12, 1.34, 1.36, 1.05, 0.56, 1.08],
  35: [0.43, 0.56, 0.44, 0.32, 1.71, 0.45],
  41: [1.33, 0.92, 0.48, 1.74, 0, 0.4],
};
export const damageType = {
  59: "海巡",
  44: "重击",
  45: "守备",
  46: "震荡",
  0: "冲击",
  1: "追击",
  3: "守备",
  4: "追击",
  5: "重击",
  6: "震荡",
  7: "速击",
  11: "守备",
  14: "速击",
  21: "守备",
  22: "拦截",
  23: "海巡",
  24: "海巡",
  51: "海巡",
  52: "海巡",
  53: "海巡",
  54: "海巡",
  55: "拦截",
  33: "重击",
  34: "冲击",
  35: "追击",
  36: "震荡",
  37: "海巡",
  38: "拦截",
  39: "拦截",
  40: "追击",
  41: "速击",
  42: "守备",
  43: "重击",
  50: "震荡",
};
export const bodyType = (k) =>
  human(k)
    ? 0
    : building(k)
      ? 3
      : air(k)
        ? 4
        : naval(k)
          ? 5
          : [0, 5, 28, 32, 33, 58].includes(k)
            ? 2
            : 1;
// Small asymmetric bonuses, applied to the fictional game damage categories.
export const traits = nations.map((f) => f.trait);
export function multiplier(k, target, f = -1) {
  if (k === 36 && f === 0)
    return compatible(k, target)
      ? [1.21, 1.22, 0.88, 1.74, 0, 1.18][bodyType(target)]
      : 0;
  if (k === 37 && f >= 0 && air(target) && equipment(f, k)?.samDeck) return 1;
  if (k === 24 && f >= 0 && air(target) && !equipment(f, k)?.systems?.aa)
    return 0;
  if (k === 52 && naval(target))
    return (
      {
        23: 0.56,
        24: 0.78,
        27: 0.87,
        36: 1.79,
        37: 1.86,
        51: 1.03,
        52: 0.86,
        54: 1.13,
        55: 1.21,
        56: 1.46,
      }[target] ?? 1
    );
  if (target === 52 && [24, 51, 53, 54].includes(k)) return k === 53 ? 1.29 : 1;
  const type = damageType[k];
  return type && compatible(k, target)
    ? (matchups[k] ?? modifiers[type])[bodyType(target)] *
        (traits[f] === type ? 1.02 : 1)
    : 0;
}
export const skills = {
  ...tactics,
  40: ["喷气冲刺", 16, "Q 加速飞行 5 秒，可跨越水面和障碍。"],
  41: ["突击", 23, "Q 提高移速，6 秒内火力提高 40%。"],
  42: [
    "战地集结",
    34,
    "Q 为身边 9 格内友军步兵恢复 65 耐久，提升移速和火力 8 秒。每方限一名英雄。",
  ],
  28: [
    "自动采矿",
    0,
    "右键指定矿区或返厂交货，Q 恢复自动运输。矿格停采 4 秒后再生，钻石价值翻倍。",
  ],
  29: [
    "矿脉勘探",
    32,
    "令最近 8 格内的矿脉增加 180 储量，矿车装载加速 15 秒。",
  ],
  30: ["应急抢修", 24, "立即为 7 格内的友方建筑和地面车辆恢复 90 耐久。"],
  31: ["集体急行", 22, "8 格内的友军地面部队获得 35% 移速加成，持续 9 秒。"],
};
const jobs = {
  32: "移动到开阔地，选中后按 D 展开分基地",
  2: "自动修理受损地面车辆",
  8: "赠送 1 辆矿车。部署时按 R 转向，预留卸货车道",
  9: "生产车辆与矿车",
  10: "4 个机位，可扩至 8 个 · B 返航 · Q 空降步兵",
  12: "提升生产和施工速度",
  13: "自动修复附近友方单位",
  15: "治疗本队步兵",
  16: "修复本队建筑",
  17: "训练步兵和保障人员",
  18: "沿海岸部署，可生产舰艇",
  19: "扩大视野，解锁高级生产 · Q 区域侦察",
  20: "阻挡地面单位",
  25: "救助友方步兵与飞行器",
  26: "巡航时每秒提供 12 点补给收入，自动返航加油",
  48: "右键指定巡航区，为 10 格内油量低于 65% 的友机逐架供油，最多补充 2.5 架的油量。B 返航。",
  27: "修复本队舰船与船厂",
  56: "维修舰船、船厂与飞机",
  57: "救护附近步兵",
  58: "抢修载具与建筑",
};
export function cardInfo(k, f = -1) {
  return (
    "感知 " +
    awareness[k] +
    " 格　" +
    (armor[k] ? "装甲 " + armor[k] + "　" : "") +
    (penetration[k] ? "穿甲 " + penetration[k] + "　" : "") +
    details(k, f)
  );
}
export function skillFor(f, k) {
  return refitSkill(equipment(f, k), skills[k], k);
}
export function details(k, f) {
  const def = skillFor(f, k);
  if (k === 52 || k === 53)
    return (
      def[0] +
      "　Q　" +
      def[2] +
      (k === 52 ? "　克制航母与战列舰" : "　反潜威力 ×1.29，攻击水面舰船 ×0.42")
    );
  const skill = def
    ? def[0] + "　" + (def[2].startsWith("Q ") ? "" : "Q　") + def[2]
    : "";
  const type = damageType[k];
  if (!type) return skill || jobs[k] || "";
  return (
    (skill ? skill + "　" : "") +
    type +
    "　·　" +
    targetClasses
      .map(
        (name, i) =>
          name +
          " " +
          (multiplier(k, [14, 7, 5, 8, 1, 23][i], f)
            ? Math.round(100 * multiplier(k, [14, 7, 5, 8, 1, 23][i], f)) + "%"
            : "—"),
      )
      .join("　")
  );
}
