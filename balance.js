import { nations } from "./nations.js";
import { awareness } from "./perception.js";
import { air, building, human, naval, compatible } from "./rules.js";

// Game values only. Rows correspond to abilities. Columns follow targetClasses.
export const targetClasses = ["步兵", "轻型", "重型", "设施", "空中", "水面"];
export const modifiers = {
  速击: [1.48, 1.04, 0.45, 0.43, 0.85, 0.48],
  冲击: [0.92, 1.25, 0.91, 0.79, 0.75, 0.88],
  重击: [0.58, 1.02, 1.39, 1.06, 0, 1.11],
  震荡: [0.75, 0.84, 0.89, 1.56, 0, 1.07],
  追击: [1.06, 1.18, 0.95, 0.68, 1.25, 0.87],
  拦截: [0, 0, 0, 0, 1.33, 0],
  海巡: [0.84, 0.97, 0.88, 0.72, 0, 1.45],
  守备: [1.12, 1.16, 0.91, 0.66, 1.04, 0.79],
};
export const damageType = {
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
          : [0, 5, 28, 33].includes(k)
            ? 2
            : 1;
// Small asymmetric bonuses, applied to the fictional game damage categories.
export const traits = nations.map((f) => f.trait);
export function multiplier(k, target, f = -1) {
  const type = damageType[k];
  return type && compatible(k, target)
    ? (k === 41 && building(target)
        ? 1.63
        : modifiers[type][bodyType(target)]) * (traits[f] === type ? 1.06 : 1)
    : 0;
}
export const skills = {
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
  2: "自动修理受损地面车辆",
  8: "赠送 1 辆矿车。部署时按 R 转向，预留卸货车道",
  9: "生产车辆与矿车",
  10: "生产航空单位",
  12: "提升生产和施工速度",
  13: "自动修复附近友方单位",
  15: "治疗本队步兵",
  16: "修复本队建筑",
  17: "训练步兵和保障人员",
  18: "沿海岸部署，可生产舰艇",
  19: "扩大视野，解锁高级生产",
  20: "阻挡地面单位",
  25: "救助友方步兵与飞行器",
  26: "每秒提供 12 点补给收入",
  27: "修复本队舰船与船厂",
};
export function cardInfo(k, f = -1) {
  return "感知 " + awareness[k] + " 格　" + details(k, f);
}
export function details(k, f) {
  if (skills[k])
    return skills[k][0] + "　" + (k >= 40 ? "" : "Q　") + skills[k][2];
  const type = damageType[k];
  if (!type) return jobs[k] || "";
  return (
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
