// Funds and cargo are different units. One full hold is 100 units of ore.
export const startingFunds = 10000;
export const orePrice = 7;
export const baseIncome = 10,
  transitIncome = 12;
// Seconds of factory work. Prices and build duration are balanced separately.
export const productionTimes = {
  14: 2.5,
  15: 5,
  16: 6.5,
  29: 4.4,
  30: 6.9,
  31: 5.7,
  38: 5.4,
  40: 11.5,
  41: 10,
  42: 23,
  7: 6,
  0: 9.8,
  2: 7.7,
  5: 15,
  6: 13.5,
  28: 12,
  39: 11.7,
  33: 22,
  32: 31,
  1: 6.5,
  4: 10.4,
  25: 11,
  26: 18.5,
  48: 22.5,
  49: 25,
  50: 41,
  34: 20,
  35: 25.5,
  43: 15.5,
  23: 9.5,
  24: 21,
  51: 33,
  52: 27.5,
  53: 19.5,
  54: 48,
  55: 24,
  56: 26,
  57: 9.5,
  58: 16,
  27: 8.3,
  36: 40,
  37: 57,
};
export function trainTime(kind, side = -1) {
  return productionTimes[kind] * (side === 3 && kind === 6 ? 0.85 : 1);
}
export const productionRate = (plants) => 1 + 0.12 * Math.min(4, plants);
