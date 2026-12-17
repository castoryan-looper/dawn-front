import { air, naval, building } from "./rules.js";

// Unique combinations of three fictional perks for each national roster.
// These describe conditional effects in Dawn Front, not real equipment.
const loadouts = {
  cn: "ACB",
  us: "BAA",
  ru: "CBA",
  kp: "BCA",
  非洲联军: "BAB",
  欧洲防务联盟: "ABC",
  in: "BBC",
  南美联盟: "CAB",
  gb: "ACA",
  fr: "BCC",
  de: "CAC",
  il: "AAB",
  ir: "CBB",
  sa: "ABA",
  ae: "BAC",
  br: "BBA",
  ar: "CCA",
  jp: "ACC",
  kr: "CAA",
  tr: "CBC",
  pk: "BBB",
  au: "CCB",
  eg: "AAA",
  za: "AAC",
};
const choices = {
  33: {
    A: ["坚守", "停稳 2 秒后承伤降低 15%"],
    B: ["突进", "移动时及停车后 2 秒内伤害提高 15%"],
    C: ["破甲", "对重型地面单位伤害提高 18%"],
  },
  34: {
    A: ["压制", "对设施伤害提高 20%"],
    B: ["支援", "对地面机动单位伤害提高 16%"],
    C: ["巡海", "对水面目标伤害提高 22%"],
  },
  35: {
    A: ["猎空", "对空伤害提高 18%"],
    B: ["先手", "对耐久超过 75% 的目标伤害提高 20%"],
    C: ["追歼", "对耐久低于 50% 的目标伤害提高 25%"],
  },
};
export function doctrine(n, k) {
  if (!choices[k]) return null;
  const id = loadouts[n.code || n.name][k - 33];
  const [name, effect] = choices[k][id];
  return { id, name, effect };
}
export function factor(u, target, time) {
  let scale = 1;
  if (
    target.k === 33 &&
    target.perk?.id === "A" &&
    time - (target.lastMoved ?? target.createdAt) >= 2
  )
    scale *= 0.85;
  if (!u.perk) return scale;
  const id = u.perk.id;
  if (u.k === 33) {
    if (id === "B" && time - u.lastMoved < 2) scale *= 1.15;
    if (id === "C" && [0, 5, 28, 33].includes(target.k)) scale *= 1.18;
  } else if (u.k === 34) {
    if (id === "A" && building(target.k)) scale *= 1.2;
    if (id === "B" && !air(target.k) && !naval(target.k) && !building(target.k))
      scale *= 1.16;
    if (id === "C" && naval(target.k)) scale *= 1.22;
  } else if (u.k === 35) {
    if (id === "A" && air(target.k)) scale *= 1.18;
    if (id === "B" && target.h > target.a[3] * 0.75) scale *= 1.2;
    if (id === "C" && target.h < target.a[3] * 0.5) scale *= 1.25;
  }
  return scale;
}
