// Abstract game points. Piercing mitigates armor, separate from class
// multipliers. Even a fully penetrating hit loses some energy to heavy armor.
export const armor = {
  0: 45,
  2: 14,
  5: 88,
  6: 22,
  7: 10,
  23: 15,
  24: 45,
  51: 66,
  27: 12,
  28: 38,
  32: 58,
  33: 110,
  36: 95,
  37: 64,
  39: 28,
  43: 12,
  48: 8,
  49: 9,
  50: 18,
};
export const penetration = {
  44: 101,
  45: 16,
  46: 50,
  0: 38,
  1: 10,
  3: 25,
  4: 35,
  5: 76,
  6: 44,
  7: 6,
  11: 18,
  14: 3,
  21: 22,
  22: 32,
  23: 19,
  24: 52,
  51: 76,
  33: 95,
  34: 78,
  35: 28,
  36: 90,
  37: 77,
  38: 22,
  39: 27,
  40: 21,
  41: 25,
  42: 18,
  43: 85,
  50: 75,
};
export function armorFactor(k, target, bonus = 0) {
  const points = target.armor ?? armor[target.k] ?? 0;
  if (!points) return 1;
  // An activated round can also bypass the residual protection floor.
  const effective = Math.max(
    0,
    Math.max(points * 0.18, points - (penetration[k] || 0)) - bonus,
  );
  return 75 / (75 + effective);
}
