// Funds and cargo are different units. One full hold is 100 units of ore.
export const startingFunds = 10000;
export const orePrice = 7;
export const baseIncome = 10,
  transitIncome = 12;
// Seconds of factory work. Prices and build duration are balanced separately.
export const productionTimes = {
  14: 2,
  15: 4.2,
  16: 5.2,
  29: 3.8,
  30: 5.6,
  31: 4.8,
  38: 4.5,
  40: 9,
  41: 8,
  42: 18,
  7: 5,
  0: 8,
  2: 6.5,
  5: 12,
  6: 11,
  28: 10,
  39: 9.5,
  33: 17,
  32: 24,
  1: 5.5,
  4: 8.5,
  25: 9,
  26: 15,
  48: 18,
  49: 20,
  50: 32,
  34: 16,
  35: 20,
  43: 12.5,
  23: 8,
  24: 17,
  51: 26,
  52: 22,
  53: 16,
  54: 38,
  27: 7,
  36: 32,
  37: 45,
};
export function trainTime(kind, side = -1) {
  return productionTimes[kind] * (side === 3 && kind === 6 ? 0.85 : 1);
}
export const productionRate = (plants) => 1 + 0.12 * Math.min(4, plants);
