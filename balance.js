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
          : [0, 5, 28].includes(k)
            ? 2
            : 1;
// Small asymmetric bonuses, applied to the fictional game damage categories.
export const traits = [
  "冲击",
  "追击",
  "重击",
  "震荡",
  "速击",
  "守备",
  "拦截",
  "海巡",
];
export function multiplier(k, target, f = -1) {
  const type = damageType[k];
  return type && compatible(k, target)
    ? modifiers[type][bodyType(target)] * (traits[f] === type ? 1.06 : 1)
    : 0;
}
export const skills = {
  28: [
    "自动采矿",
    0,
    "右键地表指定矿区，钻石价值翻倍，右键精炼厂交货。按 Q 恢复自动运输。",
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
  8: "落成赠送 1 辆矿车，每车最多装载 100 单位矿石",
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
  26: "每秒提供 4 点补给收入",
  27: "修复本队舰船与船厂",
};
export function cardInfo(k, f = -1) {
  return "感知 " + awareness[k] + " 格　" + details(k, f);
}
function details(k, f) {
  if (skills[k]) return skills[k][0] + "　Q　" + skills[k][2];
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
