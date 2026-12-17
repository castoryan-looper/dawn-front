import { building } from "./rules.js";

const grades = [
  ["新兵", 1, 1],
  ["老兵", 1.1, 0.94],
  ["精锐", 1.19, 0.89],
  ["王牌", 1.28, 0.84],
];
export const eligible = (u) => u?.a?.[6] > 0 && !building(u.k);
export const worth = (u) => (u.k === 3 ? 3000 : Number(u.a?.[2]) || 0);
function thresholds(u) {
  const budget = Math.max(300, worth(u));
  return [0.8, 1.75, 3].map((v) => Math.round(budget * v));
}
export function setExperience(u, xp) {
  u.xp = xp;
  u.rank = thresholds(u).filter((cost) => xp >= cost).length;
}
export function award(u, v, allied) {
  if (
    u.h <= 0 ||
    v.h > 0 ||
    v.credited ||
    !eligible(u) ||
    allied(u.s, v.s) ||
    !worth(v)
  )
    return false;
  v.credited = true;
  const before = u.rank || 0;
  setExperience(u, (u.xp || 0) + worth(v));
  return u.rank > before;
}
export function combatBonus(u, v) {
  return grades[u.rank || 0][1] * grades[v.rank || 0][2];
}
export function experienceLabel(u) {
  if (!eligible(u)) return "";
  const rank = u.rank || 0,
    next = thresholds(u)[rank];
  const [title, fire, armor] = grades[rank];
  return (
    title +
    " " +
    (u.xp || 0) +
    (next ? "/" + next : " 满级") +
    (rank
      ? "　火力 +" +
        Math.round((fire - 1) * 100) +
        "%　承伤 −" +
        Math.round((1 - armor) * 100) +
        "%"
      : "")
  );
}
