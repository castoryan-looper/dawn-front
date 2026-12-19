import { shipSystems, mainBattery } from "./ship-systems.js";
import { specialistFit } from "./support-units.js";
import { nations } from "./nations.js";
import {
  sonarText,
  maritimeEquipment,
  submerged,
  underwaterContact,
  isDestroyer,
} from "./maritime.js";
// Faction order follows nations.js. The columns describe game equipment,
// including fictional and historical alternatives for absent ship classes.
// Name, hull, speed, range, cells per volley, missile damage, reload, ability,
// command, cooldown, duration, superstructure, angular offset of funnels.
export const destroyers = [
  [
    "052D 型",
    805,
    4.35,
    18,
    4,
    23,
    2.17,
    "area",
    "区域防空",
    32,
    10,
    "tower",
    0,
  ],
  [
    "伯克级",
    860,
    4.1,
    19,
    6,
    19,
    2.84,
    "burst",
    "饱和拦截",
    35,
    9,
    "array",
    0.04,
  ],
  [
    "现代级",
    915,
    3.88,
    17,
    2,
    54,
    2.45,
    "surface",
    "反舰强袭",
    31,
    9,
    "rack",
    0.13,
  ],
  [
    "崔贤级",
    744,
    4.61,
    16,
    4,
    26,
    2.26,
    "veil",
    "静默突袭",
    34,
    7,
    "tower",
    0.03,
  ],
  [
    "海岸伏击舰",
    730,
    5.31,
    17,
    2,
    37,
    1.62,
    "dash",
    "高速脱离",
    23,
    9,
    "compact",
    0.12,
  ],
  [
    "地平线级",
    765,
    4.34,
    21,
    3,
    26,
    2.06,
    "range",
    "协同制导",
    31,
    9,
    "dome",
    0.05,
  ],
  [
    "加尔各答级",
    871,
    4.45,
    18,
    3,
    36,
    2.61,
    "surface",
    "海面压制",
    28,
    7,
    "dome",
    0.13,
  ],
  [
    "河口警戒舰",
    739,
    4.87,
    17,
    2,
    33,
    1.49,
    "veil",
    "河口潜行",
    30,
    6,
    "compact",
    0,
  ],
  ["45 型", 788, 4.33, 20, 4, 22, 2.26, "aa", "远程截击", 33, 11, "dome", 0.02],
  [
    "福尔班级",
    720,
    4.72,
    19,
    3,
    30,
    2.22,
    "veil",
    "低可探测",
    36,
    8,
    "dome",
    0.1,
  ],
  [
    "萨克森级",
    826,
    4.06,
    19,
    4,
    25,
    2.45,
    "guard",
    "多层掩护",
    34,
    9,
    "array",
    0.08,
  ],
  [
    "萨尔 6 型",
    666,
    5.12,
    17,
    6,
    17,
    2.31,
    "burst",
    "近海弹幕",
    29,
    7,
    "compact",
    0.04,
  ],
  [
    "贾马兰级",
    741,
    4.81,
    17,
    2,
    34,
    1.44,
    "range",
    "超视距接力",
    26,
    8,
    "rack",
    0.06,
  ],
  [
    "利雅得级",
    772,
    4.58,
    18,
    3,
    28,
    1.98,
    "guard",
    "护航屏障",
    29,
    7,
    "tower",
    0.11,
  ],
  [
    "拜努纳级",
    656,
    5.35,
    16,
    4,
    19,
    1.66,
    "veil",
    "沿岸隐蔽",
    27,
    5,
    "compact",
    0.08,
  ],
  [
    "尼泰罗伊级",
    804,
    4.53,
    17,
    3,
    32,
    2.2,
    "dash",
    "侧翼包抄",
    26,
    11,
    "rack",
    0.03,
  ],
  [
    "布朗海军上将级",
    814,
    4.37,
    18,
    2,
    51,
    2.45,
    "repair",
    "应急堵漏",
    32,
    8,
    "rack",
    0.09,
  ],
  [
    "摩耶级",
    814,
    4.05,
    21,
    4,
    24,
    2.57,
    "area",
    "编队防空",
    37,
    12,
    "array",
    0.09,
  ],
  [
    "世宗大王级",
    913,
    3.91,
    18,
    8,
    17,
    3.32,
    "burst",
    "密集齐射",
    39,
    12,
    "array",
    0.14,
  ],
  [
    "伊斯坦布尔级",
    759,
    4.85,
    17,
    4,
    21,
    1.91,
    "surface",
    "海峡封锁",
    35,
    11,
    "tower",
    0.07,
  ],
  [
    "图格里勒级",
    742,
    4.58,
    20,
    3,
    26,
    1.98,
    "range",
    "前哨引导",
    38,
    12,
    "tower",
    0.14,
  ],
  [
    "霍巴特级",
    844,
    4.36,
    19,
    5,
    20,
    2.52,
    "aa",
    "空域封锁",
    26,
    8,
    "array",
    0.01,
  ],
  [
    "阿齐兹级",
    868,
    4.19,
    17,
    4,
    27,
    2.53,
    "repair",
    "战场抢修",
    38,
    11,
    "dome",
    0.15,
  ],
  [
    "勇敢级护卫舰",
    692,
    5.17,
    17,
    3,
    24,
    1.61,
    "dash",
    "机动截击",
    21,
    7,
    "compact",
    0.16,
  ],
];
const descriptions = {
  area: "对空火力 +40%，施放时 10 格内友舰受到的空袭伤害 −35%。",
  burst: "每轮多发射 2 枚导弹，单枚威力不变。",
  surface: "对舰伤害 +55%，对建筑伤害 +20%。",
  veil: "隐身，开火暴露 2 秒。5 格近距、雷达站、预警机和区域侦察可发现。",
  range: "导弹射程 +4 格，装填时间 −15%。",
  dash: "航速 +35%，装填时间 −22%。",
  aa: "对空火力 +65%，射程 +2 格。",
  guard: "施放时 9 格内的友舰受到的伤害 −30%。",
  repair: "立即恢复本舰 16% 耐久，随后承伤 −25%。",
};
// Each row specifies the land, air and naval refits in the order below.
// The packages have tradeoffs even before the active skill is used.
const groups = [
  [0, 5, 6, 7, 33, 39, 2, 28, 32],
  [1, 4, 25, 26, 34, 35, 43, 48, 49, 50],
  [23, 24, 27, 36, 37],
];
const outfitting = [
  ["abpmmbrma", "mbrmbpmrrb", "mpraa"],
  ["mmpcbrmrm", "ccrmppbcma", "pmrbr"],
  ["babmabbaa", "mbaaabarmb", "baaba"],
  ["cmcbmamar", "mbmmcbmrmc", "ccmbr"],
  ["mbrmmbmrm", "mmrrmbmram", "mmrab"],
  ["pmacprrma", "cmrampbara", "rpmpr"],
  ["abmmapara", "pmamaabrrm", "bmmab"],
  ["mccmbamrm", "cmrmbmcrmc", "cmrma"],
  ["aapcprama", "ccrrcbmamp", "mparm"],
  ["cmmpbmrma", "cprmmpbmmc", "ccrpb"],
  ["rapmbpara", "prarppamaa", "rarpa"],
  ["pacmabrma", "cprmccbrmp", "bpmbr"],
  ["mbcmrbmaa", "bmmrbmcamm", "cmmbm"],
  ["ambraamrm", "prramaamab", "araam"],
  ["mpmbmbrmr", "mbrmcpmmrc", "mcmpb"],
  ["cmrbmrmma", "bmmrmbmamc", "mbrma"],
  ["bampapara", "mbmrpamraa", "aarba"],
  ["pmmcprmrm", "pcrampmcma", "ppmpr"],
  ["bpbmbrara", "bprmbpbarm", "abaap"],
  ["mrbcmamra", "bbmcpcbmac", "bcrbm"],
  ["rmppabmrm", "cmrrmmbrrp", "mprpa"],
  ["armmbrrma", "ppramcmmra", "aprmb"],
  ["ababmprar", "amarbrarba", "ramap"],
  ["mmcmbamrm", "mrmmmpmram", "mmrmb"],
];
// Keys map to durability, travel speed, strength, firing interval and
// the additional effect applied by Q. The order system still uses one hotkey.
const packages = {
  a: ["加固", 1.1, 0.9, 0.93, 1, "承伤 −24%"],
  m: ["机动", 0.955, 1.14, 1.025, 1, "移速 +28%"],
  b: ["重载", 1, 0.94, 1.19, 1.2, "装填时间 −23%"],
  p: ["精确", 0.99, 0.98, 1.08, 1.06, "射程 +2 格"],
  c: ["隐踪", 0.96, 1.09, 1.04, 1, "隐身，开火暴露 2 秒，近距和雷达可发现"],
  r: ["自修", 1.03, 0.96, 0.975, 1, "立即恢复自身 14% 耐久"],
};
// Faction-wide durability trim offsets the mix of light and heavy chassis.
const hullTrim = [
  -2, 1, -2, 1, 4, 1, -1, 1, 0, 2, -1, -1, 2, -2, 1, 1, -2, -1, -1, 2, 0, 0, -1,
  2,
];
const profiles = outfitting.map((row, f) => {
  const { result, escort } = maritimeEquipment(f);
  for (const [i, keys] of groups.entries())
    for (const [j, k] of keys.entries()) {
      let id = row[i][j];
      // Transports and supply platforms have no reload cycle or weapon.
      if ([26, 28, 32, 48, 49].includes(k) && "bp".includes(id)) id = "m";
      const [name, hp, move, power, reload, bonus] = packages[id];
      result[k] = {
        id,
        name,
        hp: hp * (1 + hullTrim[f] / 100),
        move,
        power,
        reload,
        bonus,
      };
    }
  const [
    title,
    hull,
    speed,
    range,
    count,
    hit,
    cycle,
    id,
    name,
    cd,
    time,
    shape,
    rake,
  ] = destroyers[f];
  Object.assign(result[24], {
    sonar: 11,
    asw: { range: 9, hit: 65, cycle: 1.95 },
  });
  result[51] = {
    ...escort,
    nation: f,
    title,
    hull: Math.round(hull * 1.22),
    speed,
    range: range + 6,
    count,
    hit: Math.round(hit * 2.2),
    cycle: +(cycle * 1.55).toFixed(2),
    id,
    name,
    cd,
    time,
    shape,
    rake,
    skill: [name, cd, time + " 秒内" + descriptions[id]],
  };
  Object.assign(result, specialistFit(f, nations[f].style));
  result[36].battery = mainBattery(f);
  // A short-range SAM has separate fire control from the carrier air wing.
  if ([2, 5, 6, 9].includes(f))
    result[37].samDeck = { range: 12, power: 28, cycle: 2.35 };
  if (f === 1 || f === 2) result[52].dockVLS = true;
  for (const k of [23, 24, 51, 54, 55])
    if (result[k]) result[k].systems = shipSystems(f, k);
  return result;
});
export function equipment(f, k) {
  return profiles[f]?.[k];
}
export function refit(f, k, a) {
  const p = equipment(f, k);
  if (!p) return;
  if (p.stats) {
    a.splice(3, 5, ...p.stats);
    return;
  }
  if (k === 51) {
    a.splice(3, 5, p.hull, p.speed, p.range, p.hit * p.count, p.cycle);
    return;
  }
  if (k === 23 && p.systems.mount === "D") {
    a[6] *= 3.6;
    a[7] *= 3.6;
  }
  a[3] = Math.round(a[3] * p.hp);
  a[4] *= p.move;
  a[6] = +(a[6] * p.power).toFixed(2);
  a[7] = +(a[7] * p.reload).toFixed(3);
}
export function weaponReach(u, t, researchBonus = 0) {
  return (
    u.baseReach +
    researchBonus +
    (u.k === 36 && u.actionUntil > t ? 2 : 0) +
    shipRange(u, t) +
    (extra(u, t) === "p" ? 2 : 0)
  );
}
export function shipRange(u, t) {
  if (u.k === 55 && u.actionUntil > t) return 3;
  if (u.k !== 51 || !(u.actionUntil > t)) return 0;
  return u.fit.id === "range" ? 4 : u.fit.id === "aa" ? 2 : 0;
}
export function missiles(u, t) {
  return u.fit.count + (u.actionUntil > t && u.fit.id === "burst" ? 2 : 0);
}
export function extra(u, t) {
  return u.k !== 51 && u.pulse != null && t < u.pulse + 6 ? u.fit?.id : null;
}
export function concealed(u, t) {
  if (u.revealedUntil > t) return false;
  if (submerged(u)) return true;
  return u.k === 51
    ? u.fit?.id === "veil" && u.actionUntil > t
    : extra(u, t) === "c";
}
export function detects(eye, target, t) {
  if (submerged(target) && !(target.revealedUntil > t))
    return underwaterContact(eye, target, t);
  return (
    !concealed(target, t) ||
    eye.k === 19 ||
    (eye.k === 49 && !eye.parked) ||
    eye.k == null ||
    eye.pos.distanceToSquared(target.pos) <= 25
  );
}
// Sonar shares contacts, without revealing the terrain or surface units.
export function inSight(eye, p, range, target, t) {
  if (target && submerged(target) && underwaterContact(eye, target, t))
    return true;
  return (
    eye.pos.distanceToSquared(p) <= range * range &&
    (!target || detects(eye, target, t))
  );
}
export function refitSkill(p, def, k) {
  if (!p || !def || k === 28 || k === 32 || k >= 52) return def;
  if (p.skill) return p.skill;
  return [
    def[0] + "·" + p.name,
    def[1],
    def[2] + " " + (p.id === "r" ? "" : "另有 6 秒") + p.bonus + "。",
  ];
}
export function performance(k, a, fit) {
  const basic =
    (fit?.sonar ? sonarText(fit) + "　" : "") +
    "耐久 " +
    a[3] +
    "　移速 " +
    (a[4] * 0.71).toFixed(1);
  if (isDestroyer(k))
    return (
      basic +
      "　射程 " +
      a[5] +
      "　" +
      fit.count +
      " 枚 × " +
      fit.hit +
      " / " +
      a[7] +
      " 秒"
    );
  return (
    basic +
    (a[6]
      ? "　射程 " +
        a[5] +
        "　" +
        (a[6] < 0 ? "修复 " : "威力 ") +
        Number(Math.abs(a[6]).toFixed(1)) +
        " / " +
        a[7] +
        " 秒"
      : "")
  );
}
