import { compatible } from "./rules.js";

// Historical platform references. Unidentified operators get a role rather than
// a fictional hull number. All loads, benefits and stats below are game values.
const escorts = {
  0: "052C 型",
  1: "提康德罗加级",
  2: "1155.1 型",
  8: "无畏号 D33",
  9: "地平线级",
  10: "黑森号 F221",
  17: "金刚级",
  18: "正祖大王级",
  21: "布里斯班号",
};
const tenders = {
  0: "901 型",
  1: "供应级",
  8: "潮级",
  9: "雅克·舍瓦利耶级",
  10: "柏林级",
  17: "摩周级",
  18: "昭阳级",
  21: "供应级",
};
const ambulances = {
  0: "轮式装甲救护车",
  1: "M1133",
  8: "FV104",
  10: "拳师犬救护型",
};
const wreckers = {
  0: "装甲抢救车",
  1: "M88A2",
  2: "BREM-1",
  8: "CRARRV",
  10: "豹 3 抢救车",
  17: "90 式战车回收车",
  18: "K1 ARV",
};
export function specialistFit(f, style) {
  const radar = style % 3;
  const count = [3, 4, 2][radar],
    hit = [28, 24, 37][radar];
  // Different battery layouts have similar sustained AA damage.
  const fits = {
    55: {
      title: escorts[f],
      id: "picket",
      count,
      hit,
      shape: "picket",
      radar,
      stats: [
        [760, 830, 698][radar],
        [4.95, 4.52, 5.31][radar],
        [26, 25, 27][radar],
        count * hit,
        [1.72, 1.91, 1.54][radar],
      ],
    },
    56: {
      title: tenders[f],
      places: 3,
      stats: [810 + radar * 36, 3.86 - 0.16 * radar, 9, -18, 0.84],
    },
    57: {
      title: ambulances[f],
      places: 3,
      stats: [260 + radar * 15, 6.12 - radar * 0.24, 7, -12, 0.68],
    },
    58: {
      title: wreckers[f],
      places: 2,
      stats: [500 + radar * 25, 4.25 - radar * 0.15, 6.5, -24, 0.78],
    },
  };
  if (f === 0)
    fits[36] = {
      title: "075 型",
      heloDeck: true,
      plate: 92,
      stats: [1620, 3.32, 26, 300, 3.6],
      skill: [
        "立体突击",
        32,
        "8 秒内舰载直升机攻击距离增加 2 格，对设施伤害提高 30%。",
      ],
    };
  return fits;
}

export const aidBursts = {
  56: { radius: 10, limit: 4, heal: 95 },
  57: { radius: 7, limit: 5, heal: 45 },
  58: { radius: 7, limit: 3, heal: 110 },
};
export function casualties(u, candidates, allied, radius, limit, skip) {
  const found = [];
  for (const v of candidates) {
    if (
      v === u ||
      v === skip ||
      v.inside ||
      v.dived ||
      v.h <= 0 ||
      v.h >= v.a[3] ||
      !allied(u.s, v.s) ||
      !compatible(u.k, v.k) ||
      v.pos.distanceToSquared(u.pos) > radius * radius
    )
      continue;
    found.push(v);
  }
  // Keep a player's primary order, then assist the lowest health fractions.
  return found
    .sort((a, b) => a.h / a.a[3] - b.h / b.a[3] || a.netId - b.netId)
    .slice(0, limit);
}
export function aidPulse(u, units, allied) {
  const { radius, limit, heal } = aidBursts[u.k];
  const patients = casualties(u, units, allied, radius, limit);
  for (const patient of patients)
    patient.h = Math.min(patient.a[3], patient.h + heal);
  return patients.length;
}
