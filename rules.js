// IDs 0–13 preserve the existing roster. Indexes are shared by gallery,
// production, simulation and AI. The first requirement is the production site.
// Hot in vision, targeting, avoidance and HUD loops for every actor.
const domains = new Uint8Array(60);
for (const k of [1, 4, 25, 26, 34, 35, 40, 43, 48, 49, 50, 53]) domains[k] = 1;
for (const k of [23, 24, 55, 51, 52, 54, 27, 56, 36, 37]) domains[k] = 2;
export const air = (k) => domains[k] === 1;
export const naval = (k) => domains[k] === 2;
export const human = (k) =>
  (k >= 14 && k <= 16) || (k >= 29 && k <= 31) || [38, 41, 42].includes(k);
export const building = (k) =>
  k === 59 ||
  (k >= 44 && k <= 47) ||
  k === 3 ||
  (k >= 8 && k <= 13) ||
  (k >= 17 && k <= 22);
export const availableTo = (f, k) => k !== 54 || f === 0;
export const height = (k) =>
  k === 53
    ? 2.34
    : k === 52
      ? 0.56
      : k === 54
        ? 1.4
        : k === 40
          ? 3.28
          : k === 43
            ? 2.26
            : k === 39
              ? 1.22
              : k === 34 || k === 35
                ? 2.6
                : k === 36 || k === 37 || [51, 55, 56].includes(k)
                  ? 1.14
                  : k === 33
                    ? 1.08
                    : k === 26 || (k >= 48 && k <= 50)
                      ? 3.4
                      : k === 25
                        ? 2.6
                        : air(k)
                          ? 1.88
                          : k === 3
                            ? 2.7
                            : k === 20
                              ? 0.56
                              : building(k)
                                ? 1.55
                                : human(k)
                                  ? 0.96
                                  : naval(k)
                                    ? 1
                                    : 0.85;
export const sections = {
  troops: [14, 15, 16, 38, 40, 41, 42, 29, 30, 31],
  vehicles: [7, 0, 2, 57, 5, 6, 28, 58, 33, 39, 32],
  fleet: [23, 24, 55, 51, 52, 54, 27, 56, 36, 37],
  flight: [1, 4, 25, 26, 34, 35, 43, 53, 48, 49, 50],
  sites: [12, 8, 17, 9, 10, 18, 19, 13, 47],
  defense: [20, 21, 11, 22, 44, 45, 59, 46],
};
export const lineFor = Object.fromEntries(
  Object.entries(sections).flatMap(([id, kinds]) => kinds.map((k) => [k, id])),
);
export const requirements = {
  0: [9],
  1: [10],
  2: [9],
  4: [10, 19],
  5: [9, 19],
  6: [9, 19],
  7: [9],
  8: [12],
  9: [8, 12],
  10: [9, 12],
  11: [17, 12],
  12: [3],
  13: [9],
  14: [17],
  15: [17],
  16: [17, 9],
  17: [12],
  18: [9, 12],
  19: [9, 12],
  20: [3],
  21: [17],
  22: [19, 12],
  23: [18],
  24: [18, 19],
  25: [10],
  26: [10, 19],
  27: [18],
  28: [9, 8],
  29: [17, 8],
  30: [17, 13],
  31: [17, 19],
  32: [9, 19, 13],
  33: [9, 19, 13],
  34: [10, 19],
  35: [10, 19, 13],
  36: [18, 19, 9],
  37: [18, 19, 10],
  38: [17, 12],
  39: [9, 12],
  40: [17, 10],
  41: [17, 19],
  42: [17, 19, 13],
  43: [10, 9],
  44: [9, 12],
  45: [19, 12, 17],
  46: [47, 9, 12],
  47: [19, 12],
  48: [10, 19],
  49: [10, 19],
  50: [10, 19, 47],
  51: [18, 19, 13],
  52: [18, 19],
  53: [10, 19],
  54: [18, 19, 47],
  55: [18, 19],
  56: [18, 13],
  57: [9, 17],
  58: [9, 13],
  59: [19, 12],
};
export const duration = {
  44: 12.5,
  45: 15.5,
  46: 19.5,
  59: 17,
  47: 21,
  8: 11.5,
  9: 15,
  10: 12.5,
  11: 8.5,
  12: 7.5,
  13: 9.5,
  17: 6,
  18: 14,
  19: 10.8,
  20: 2.3,
  21: 7,
  22: 10,
};
export function compatible(k, other) {
  if (k === 48 || k === 49) return false;
  if (k === 59) return naval(other);
  if (k === 44)
    return !air(other) && !naval(other) && !human(other) && !building(other);
  if (k === 21) return !air(other) && !naval(other) && !building(other);
  if (k === 46) return !air(other) && !naval(other);
  if (k === 45 || k === 11) return !naval(other) && !building(other);
  if (k === 55) return air(other);
  if (k === 56)
    return (naval(other) && other !== 56) || air(other) || other === 18;
  if (k === 57) return human(other);
  if (k === 58)
    return (
      building(other) ||
      (!air(other) && !naval(other) && !human(other) && other !== 58)
    );
  if (k === 52) return naval(other) || other === 18;
  if (k === 53) return naval(other);
  if (k === 50) return !air(other) && !naval(other);
  if (k === 15) return human(other);
  if (k === 16) return building(other);
  if (k === 2)
    return !building(other) && !human(other) && !naval(other) && !air(other);
  if (k === 27) return naval(other) || other === 18;
  if (k === 25) return human(other) || air(other);
  if ([22, 38, 39].includes(k)) return air(other);
  if ([14, 5, 6, 23, 33, 36, 37, 41, 42, 43].includes(k)) return !air(other);
  return true;
}

export const radius = (k) =>
  k === 54
    ? 3.01
    : k === 52
      ? 1.93
      : [51, 55, 56].includes(k)
        ? 2.46
        : k === 36 || k === 37
          ? 3.12
          : k === 3
            ? 3.65
            : k === 20
              ? 1.13
              : k === 18
                ? 2.88
                : building(k)
                  ? 2.55
                  : human(k)
                    ? 0.48
                    : naval(k)
                      ? 1.74
                      : 0.91;
