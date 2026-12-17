// Funds and cargo are different units. One full hold is 100 units of ore.
export const startingFunds = 10000;
export const orePrice = 7;
export const baseIncome = 10,
  transitIncome = 12;
export function trainTime(kind, cost) {
  return Math.max(1.12, cost / (kind === 36 || kind === 37 ? 215 : 205));
}
