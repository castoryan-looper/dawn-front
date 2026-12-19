import { branch } from "./technology.js";
// The same batched, tiered geometry drives construction, the game and gallery.
export function emplacement({ box: B, can: C, slope: P }, nation, k, team) {
  const family = branch(nation);
  const paint = nation.paint,
    metal = 0x353d3c,
    light = [0xc2c6bc, 0x848670, 0xa9b3a2, 0xb59e73][family];
  const trim = [0x517184, 0x7a4437, 0x426a57, 0x746547][family];
  const heavy = family === 1;
  const deck = heavy ? 0.98 : 0.71;
  B(0, 0.12, 0, 4.15, 0.25, 3.88, 0x78796c);
  P(0, deck * 0.57, 0, 3.9, deck * 0.89, 3.66, 3.25, 3.02, paint);
  for (const s of [-1, 1]) {
    B(0, deck, s * 1.48, 3.33, 0.16, 0.16, trim);
    B(0, deck + 0.05, s * 1.57, 1.23, 0.11, 0.05, team);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.52;
      if (heavy || family === 3)
        B(x, deck + 0.14, s * 1.58, 0.5, 0.36, 0.38, light);
      else B(x, deck * 0.51, s * 1.78, 0.38, 0.25, 0.1, metal);
    }
  }
  if (k === 59) {
    // Reinforced launch deck with recessed tubes and a separate radar mast.
    const y = deck + 0.06;
    B(0.54, y + 0.38, 0, 1.81, 0.81, 2.64, metal);
    for (const x of [-0.46, 0.46])
      for (const sign of [-1, 1]) {
        const z = sign * 0.61;
        B(0.54 + x, y + 0.84, z, 0.865, 0.15, 1.15, light);
        C(0.54 + x, y + 0.945, z, 0.384, 0.093, metal);
        C(0.54 + x, y + 1.011, z, 0.294, 0.072, paint);
        B(0.54 + x, y + 1.056, z, 0.49, 0.024, 0.082, 0xf1b44b);
        for (const edge of [-1, 1])
          B(0.54 + x, y + 0.95, z + edge * 0.46, 0.59, 0.1, 0.065, trim);
      }
    for (const sign of [-1, 1]) {
      B(1.49, y + 0.31, 0.74 * sign, 0.08, 0.49, 1.18, paint);
      for (let j = 0; j < 5; j++)
        B(1.537, y + 0.31, sign * (0.39 + j * 0.17), 0.026, 0.33, 0.077, metal);
      B(0.54, y + 0.42, 1.344 * sign, 1.74, 0.16, 0.081, team);
    }
    B(-0.94, y + 0.37, 0, 1.05, 0.82, 2.63, paint);
    B(-0.94, y + 0.82, 0, 1.14, 0.1, 2.7, light);
    B(-1.499, y + 0.54, 0, 0.055, 0.22, 2.18, 0x17272d);
    C(-0.97, y + 1.34, 0.38, 0.12, 1, metal);
    C(-0.97, y + 1.84, 0.38, 0.31, 0.15, trim);
    B(-0.97, y + 2.25, 0.38, 0.17, 0.78, 1.54, light, 0, 0, 0.19);
    B(-0.86, y + 2.25, 0.38, 0.065, 0.69, 1.42, 0x303e45, 0, 0, 0.19);
    for (let i = -3; i <= 3; i++)
      B(
        -0.82,
        y + 2.25,
        0.38 + i * 0.192,
        0.04,
        0.6,
        0.026,
        0x627374,
        0,
        0,
        0.19,
      );
    C(-0.97, y + 1.59, -0.92, 0.04, 1.49, metal);
    C(-0.97, y + 2.36, -0.92, 0.084, 0.116, 0xff562d);
    return;
  }
  if (k === 47) {
    for (const s of [-1, 1]) {
      B(-0.22, 1.48, s * 0.86, 2.77, 1.39, 1.42, light);
      B(-0.22, 2.23, s * 0.86, 2.88, 0.13, 1.48, trim);
      for (let j = -2; j <= 2; j++)
        B(j * 0.48 - 0.2, 1.65, s * 1.58, 0.41, 0.38, 0.06, 0x25363c);
      B(1.19, 1.44, s * 0.86, 0.05, 0.85, 0.81, metal);
      B(1.22, 1.91, s * 0.86, 0.07, 0.13, 0.85, team);
    }
    if (heavy) {
      for (const z of [-0.68, 0.68]) {
        C(-1, 2.87, z, 0.35, 1.36, metal);
        C(-1, 3.4, z, 0.37, 0.22, team);
        C(-1, 3.56, z, 0.31, 0.13, light);
      }
      B(0.5, 2.49, 0, 1, 0.39, 2.38, paint);
      for (let j = 0; j < 9; j++)
        B(0.5, 2.69, (j - 4) * 0.25, 0.87, 0.05, 0.1, metal);
    } else {
      C(0.28, 2.68, 0, 0.23, 0.9, metal);
      for (let i = -4; i <= 4; i++)
        B(
          0.35 + i * i * 0.018,
          3.11,
          i * 0.28,
          0.14,
          0.97 - i * i * 0.039,
          0.27,
          light,
          0,
          0,
          -i * 0.1,
        );
      B(0.8, 3.23, 0, 0.86, 0.08, 0.08, metal);
      C(-1.19, 2.99, 0.91, 0.054, 1.82, metal);
      C(-1.19, 3.91, 0.91, 0.09, 0.13, 0xffba50);
    }
    return;
  }
  C(0, deck + 0.17, 0, 1.28, 0.36, metal);
  C(0, deck + 0.43, 0, 1.12, 0.28, light);
  const h = deck + 0.89;
  if (heavy) C(0, h, 0, 1.03, 0.77, paint);
  else P(0, h, 0, 2.04, 0.87, 1.86, 1.56, 1.32, light);
  C(-0.32, h + 0.49, 0, 0.38, 0.19, metal);
  for (const s of [-1, 1]) {
    B(0, h, s * 0.941, 1.25, 0.21, 0.11, team);
    B(-0.77, h + 0.35, s * 0.59, 0.24, 0.24, 0.18, 0x232d33);
  }
  if (k === 44 && (family === 0 || family === 2)) {
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++) {
        const y = h + 0.18 + i * 0.39,
          z = s * 0.87;
        B(0.23, y, z, 2.04, 0.38, 0.46, trim);
        B(1.27, y, z, 0.08, 0.31, 0.37, metal);
        B(-0.76, y, z, 0.1, 0.42, 0.5, light);
      }
  } else {
    const n = k === 45 ? 4 : heavy ? 2 : 1;
    const length = k === 46 ? 2.27 : k === 45 ? 1.19 : 1.89;
    for (let j = 0; j < n; j++) {
      const z = (j - (n - 1) / 2) * (n === 2 ? 0.62 : 0.32),
        w = k === 45 ? 0.1 : k === 46 ? 0.26 : 0.19;
      B(0.84, h + 0.18, z, 0.92, 0.44, 0.36, trim);
      B(1 + length / 2, h + 0.28, z, length, w, w, metal);
      B(1 + length, h + 0.28, z, 0.31, w * 1.53, w * 1.53, paint);
    }
  }
  if (k === 45) {
    C(-0.46, h + 0.79, 0, 0.08, 0.74, metal);
    if (heavy) C(-0.46, h + 1.11, 0, 0.41, 0.39, trim);
    else B(-0.46, h + 1.1, 0, 0.17, 0.63, 1.43, light);
  } else {
    B(-0.51, h + 0.61, 0.33, 0.39, 0.3, 0.43, metal);
    B(-0.31, h + 0.62, 0.33, 0.04, 0.14, 0.28, 0x65bec6);
  }
}
