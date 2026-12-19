import {dockStrike} from "./ship-systems.js";
import { air, compatible } from "./rules.js";

// Faction order matches nations.js. Platform references are for the fictional
// roster. Sonar radii, attack ranges, damage and reload are game values.
// Submarine, hull family, helicopter, airframe, destroyer sonar/range/hit/cycle.
// prettier-ignore
const fleet = [
  ["039A 型","yuan","直-20 反潜型","z20",16,12,92,2.25],
  ["弗吉尼亚级","virginia","MH-60R","hawk",18,13,87,2.2],
  ["885M 型","yasen","卡-27PL","kamov",12,10,128,2.55],
  ["033 型","romeo","米-14PL","hip",10,8,98,2.5],
  ["209 型","type209","超级山猫","lynx",11,9,80,1.86],
  ["212A 型","type212","NH90 NFH","nh90",16,13,86,2.1],
  ["鲉鱼级","scorpene","MH-60R","hawk",17,13,95,2.23],
  ["209 型","type209","超级山猫","lynx",12,10,78,1.85],
  ["机敏级","astute","灰背隼 HM2","merlin",14,11,86,2.1],
  ["絮弗伦级","barracuda","NH90 NFH","nh90",18,14,94,2.16],
  ["212A 型","type212","海虎 NH90","nh90",19,14,82,1.94],
  ["海豚级","type209","超级山猫","lynx",15,10,79,1.89],
  ["877 型","kilo","SH-3D","king",10,8,90,2.25],
  ["鲉鱼级","scorpene","MH-60R","hawk",13,11,94,2.29],
  ["209 型","type209","超级山猫","lynx",11,8,72,1.74],
  ["里亚舒埃洛级","scorpene","SH-16","hawk",13,10,85,2.02],
  ["TR-1700 型","type209","海王","king",14,10,93,2.18],
  ["大鲸级","soryu","SH-60K","hawk",21,15,89,2.05],
  ["岛山安昌浩级","kss","AW159","lynx",17,13,98,2.37],
  ["雷斯级","type212","S-70B","hawk",16,11,93,2.06],
  ["阿戈斯塔 90B","scorpene","直-9EC","dauphin",15,12,88,2.12],
  ["柯林斯级","collins","MH-60R","hawk",19,14,90,2.14],
  ["209/1400 型","type209","SH-2G","lynx",14,11,94,2.16],
  ["英雄级","type209","超级山猫","lynx",13,9,83,1.95]
];
// Length, beam, sail along X, durability, speed, torpedo range and pair strength.
export const hulls = {
  yuan: [6.63, 1.01, 0.66, 610, 4.45, 15, 146],
  virginia: [7.62, 1.03, 1.26, 690, 5.05, 15, 134],
  yasen: [7.95, 1.14, 1.5, 720, 4.6, 16, 143],
  romeo: [6.48, 0.84, 0.08, 545, 4.2, 14, 158],
  type209: [5.76, 0.83, 0.48, 535, 5.2, 14, 151],
  type212: [5.92, 0.95, 0.71, 590, 4.76, 15, 145],
  scorpene: [6.32, 0.92, 0.62, 580, 4.96, 15, 142],
  astute: [7.39, 1.12, 0.85, 705, 4.7, 16, 136],
  barracuda: [7.25, 0.94, 0.87, 650, 5.05, 15, 139],
  kilo: [6.16, 1.12, 0.55, 658, 4.11, 14, 157],
  soryu: [7.24, 1.02, 0.76, 640, 4.63, 16, 138],
  kss: [7.32, 1.05, 0.87, 655, 4.6, 15, 142],
  collins: [6.74, 1, 0.71, 635, 4.6, 15, 143],
};
export function maritimeEquipment(f) {
  const [sub, hull, heli, rotor, sonar, range, hit, cycle] = fleet[f];
  const [, , , hp, speed, reach, salvo] = hulls[hull];
  const heavy = ["merlin", "king", "hip", "kamov"].includes(rotor);
  const light = ["dauphin", "lynx"].includes(rotor);
  const aircraftSonar = heavy ? 22 : light ? 18 : 20;
  const result = {
    52: { title: sub, hull, sonar: 10, stats: [hp, speed, reach, salvo, 3.3] },
    53: {
      title: heli,
      rotor,
      sonar: aircraftSonar,
      stats: [
        heavy ? 305 : light ? 239 : 274,
        heavy ? 9.8 : light ? 12.4 : 11.2,
        heavy ? 12 : light ? 10 : 11,
        heavy ? 111 : light ? 91 : 102,
        1.77,
      ],
    },
  };
  if (f === 0)
    result[54] = {
      title: "055 型",
      count: 8,
      hit: 48,
      range: 29,
      cycle: 5.2,
      id: "command",
      sonar: 20,
      asw: { range: 15, hit: 108, cycle: 2.2 },
      stats: [1510, 4.1, 29, 384, 5.2],
    };
  return { result, escort: { sonar, asw: { range, hit, cycle } } };
}
export const isDestroyer = (k) => k === 51 || k === 54 || k === 55;
export function submerged(u) {
  return u.k === 52 && !!u.dived;
}
export function sonarRange(u, t) {
  if (u.k === 53 && (u.parked || u.rtb || u.landed > 0.5)) return 0;
  const base = u.fit?.sonar || 0;
  if (u.actionUntil > t) {
    if (u.k === 53) return base + 12;
    if (u.k === 54) return base + 8;
  }
  return base;
}
export function underwaterContact(eye, target, t) {
  const range = sonarRange(eye, t);
  return range > 0 && eye.pos.distanceToSquared(target.pos) <= range * range;
}
// Submerged contacts require both detection by the team and a suitable weapon.
export function canEngage(u, v) {
  if (u.k === 24 && air(v.k) && !u.fit?.systems?.aa) return false;
  if (submerged(v) && !u.fit?.sonar) return false;
  return compatible(u.k, v.k);
}
export function antiSubWeapon(u, v) {
  if (v.k !== 52) return null;
  return u.fit?.asw || null;
}
export function torpedoShot(u, v) {
  return (
    (u.k === 52 && !dockStrike(u, v)) || u.k === 53 || !!antiSubWeapon(u, v)
  );
}
export function waterPath(from, to, coast, waterways, dock = false) {
  const d = Math.hypot(to.x - from.x, to.z - from.z);
  // Torpedoes dropped from a helicopter enter water near their target.
  const span = d - (dock ? 2.5 : 0);
  for (let distance = 0.48; distance < span; distance += 0.65) {
    const x = from.x + ((to.x - from.x) * distance) / d,
      z = from.z + ((to.z - from.z) * distance) / d;
    if (waterways ? waterways.depth(x, z) > 0 : z < coast(x)) return false;
  }
  return true;
}
export function sonarText(fit) {
  if (!fit?.sonar) return "";
  const w = fit.asw;
  return (
    "声呐 " +
    fit.sonar +
    " 格" +
    (w
      ? " · 反潜射程 " + w.range + " · " + w.hit + " / " + w.cycle + " 秒"
      : "")
  );
}
export function navalRole(k) {
  return { 52: "攻击潜艇", 53: "反潜直升机", 54: "大型驱逐舰", 55: "防空护航舰", 56: "综合补给舰", 57: "装甲救护车",58: "装甲抢修车" }[k];
}
export const navalSkills = {
  52: [
    "下潜 / 上浮",
    4,
    "下潜后减速 22%，仅受反潜武器攻击。右键转场保持静默，停下自动攻击舰艇与船厂，发射双联鱼雷后暴露 3 秒。",
  ],
  53: [
    "吊放声呐",
    32,
    "12 秒内探测半径增加 12 格，悬停搜潜，优先攻击潜艇。右键改航或 B 返航将收起声呐。",
  ],
  54: [
    "联合警戒",
    38,
    "12 秒内声呐扩大 8 格，对空伤害提高 35%，反潜装填时间缩短 25%。",
  ],
};
