import { loft, panel, shell } from "./silhouette.js";
import { identity } from "./jets.js";
const track = 0x282a26,
  metal = 0x3e423a,
  glass = 0x57999e;
const sides = [-1, 1];
// hull length, half-track spacing, wheels, turret pivot, turret height, rear,
// cheek width, barrel reach, turret tooling, base paint
const frames = {
  cn: [3.72, 0.886, 6, -0.05, 0.43, 1.06, 0.831, 3.27, "type99", 0x758451],
  us: [3.95, 0.914, 7, -0.155, 0.535, 1.417, 0.89, 3.13, "abrams", 0xd1b883],
  de: [3.83, 0.907, 7, 0.035, 0.517, 1.18, 0.895, 3.61, "leopard", 0x4f6043],
  ru: [3.49, 0.878, 6, -0.03, 0.374, 1.031, 0.829, 3.15, "round", 0x77774f],
  kp: [3.56, 0.835, 6, 0.04, 0.416, 0.94, 0.74, 3.05, "round", 0x79744e],
  af: [3.644, 0.905, 7, -0.11, 0.475, 1.056, 0.776, 3.045, "slab", 0xaf8756],
  eu: [3.855, 0.85, 7, 0.041, 0.442, 1.13, 0.83, 3.35, "blade", 0x646f65],
  in: [3.976, 0.91, 7, -0.079, 0.565, 1.28, 0.86, 3.18, "slab", 0xa69463],
  saUnion: [
    3.439,
    0.802,
    6,
    -0.178,
    0.463,
    1.065,
    0.715,
    2.93,
    "blade",
    0x627b54,
  ],
  gb: [3.965, 0.925, 6, -0.147, 0.563, 1.256, 0.814, 3.38, "blade", 0x837d59],
  fr: [3.584, 0.891, 6, 0.091, 0.486, 1.167, 0.784, 3.26, "slab", 0x7d8155],
  il: [3.904, 0.933, 6, -0.549, 0.428, 1.26, 0.941, 3.12, "chariot", 0x94886d],
  ir: [3.538, 0.871, 6, -0.087, 0.442, 1.05, 0.809, 3.155, "round", 0xa89266],
  sa: [3.971, 0.926, 7, -0.135, 0.562, 1.409, 0.874, 3.18, "abrams", 0xcfb67b],
  ae: [3.651, 0.904, 6, 0.082, 0.509, 1.174, 0.796, 3.265, "slab", 0xc6ae78],
  br: [3.548, 0.855, 6, -0.027, 0.472, 1.079, 0.743, 3.006, "blade", 0x5e7045],
  ar: [3.392, 0.762, 6, -0.376, 0.467, 0.925, 0.682, 2.79, "slab", 0x786e50],
  jp: [3.49, 0.807, 5, -0.055, 0.393, 1.115, 0.79, 3.063, "blade", 0x516244],
  kr: [3.72, 0.852, 6, 0.096, 0.427, 1.172, 0.836, 3.424, "slab", 0x6f7952],
  tr: [3.974, 0.917, 7, -0.012, 0.508, 1.248, 0.865, 3.402, "blade", 0x997f5d],
  pk: [3.573, 0.843, 6, -0.053, 0.426, 1.017, 0.817, 3.212, "blade", 0x938861],
  au: [3.984, 0.934, 7, -0.175, 0.561, 1.426, 0.9, 3.143, "abrams", 0xa69567],
  eg: [3.935, 0.902, 7, -0.184, 0.522, 1.375, 0.854, 3.087, "abrams", 0xb69b64],
  za: [3.745, 0.883, 6, 0.051, 0.574, 1.044, 0.771, 3.126, "round", 0x936e47],
};
function mirrored(points) {
  return points.concat(
    points
      .slice()
      .reverse()
      .map(([x, z]) => [x, -z]),
  );
}
function tower(t, p, y, height, color, tile, taper = 0.82, offset = -0.09) {
  const polygon = mirrored(p);
  shell(
    t,
    [
      polygon.map(([x, z]) => [x, y, z]),
      polygon.map(([x, z]) => [x * taper + offset, y + height, z * taper]),
    ],
    color,
    tile,
  );
}
function type99(t, x, h, tail, w, a, team) {
  // Split modular cheeks and a stepped low roof.
  tower(
    t,
    [
      [1.04, 0.224],
      [0.76, 0.535],
      [0.09, w],
      [-0.73, w * 0.78],
      [-tail, 0.455],
    ],
    0.116,
    h,
    a,
    8,
    0.82,
    -0.16,
  );
  for (const s of sides) {
    const edge = [
      [1.161, 0.208],
      [0.741, 0.673],
      [0.065, 0.89],
      [-0.21, 0.815],
      [-0.166, 0.513],
      [0.73, 0.205],
    ];
    panel(
      t,
      edge.map(([u, v]) => [u, s * v]),
      0.377,
      0.255,
      0x52603a,
      8,
    );
    for (let i = 0; i < 4; i++)
      t.box(
        0.882 - i * 0.235,
        0.431,
        s * (0.38 + i * 0.12),
        0.244,
        0.104,
        0.235,
        i % 2 ? 0x637341 : 0x8a965e,
        8,
        0.096,
        0.51 * s,
      );
    t.box(-0.765, 0.284, 0.682 * s, 0.73, 0.302, 0.207, a, 2);
    for (let i = 0; i < 4; i++)
      t.box(
        -0.52 + i * 0.078,
        0.446,
        0.585 * s,
        0.06,
        0.112,
        0.179,
        metal,
        1,
        0,
        0.192 * s,
      );
  }
  t.box(-0.583, h + 0.271, -0.27, 0.286, 0.24, 0.204, metal);
  t.box(-0.434, h + 0.27, -0.27, 0.032, 0.13, 0.188, glass);
  t.box(-0.83, 0.536, 0, 0.314, 0.036, 0.843, team);
}
function abrams(t, x, h, tail, w, a, team) {
  // Deep asymmetric turret bustle, wide sloped faces and exposed rear basket.
  tower(
    t,
    [
      [1.15, 0.261],
      [0.731, w * 0.872],
      [-0.18, w],
      [-tail + 0.11, w * 0.883],
      [-tail, 0.533],
    ],
    0.092,
    h,
    a,
    1,
    0.871,
    -0.175,
  );
  for (const s of sides) {
    t.box(-0.694, 0.434, s * 0.813, 0.958, 0.309, 0.179, a, 1, 0, -0.034 * s);
    t.box(
      0.129,
      0.498,
      s * 0.782,
      0.451,
      0.126,
      0.178,
      0x988257,
      2,
      0,
      0.23 * s,
    );
    t.box(-tail - 0.014, 0.44, 0.721 * s, 0.517, 0.06, 0.046, metal);
    for (let i = 0; i < 4; i++)
      t.box(-1.01 + i * 0.144, 0.605, s * 0.77, 0.09, 0.044, 0.147, metal);
  }
  for (const y of [0.263, 0.486])
    t.box(-tail - 0.186, y, 0, 0.044, 0.052, 1.475, metal);
  for (let i = -4; i <= 4; i++)
    t.box(-tail - 0.177, 0.373, 0.177 * i, 0.046, 0.295, 0.034, metal);
  t.box(-tail + 0.38, h + 0.115, 0, 0.542, 0.061, 1.226, 0xbca16a, 1);
  t.box(-tail + 0.48, h + 0.16, 0, 0.146, 0.045, 1.177, team);
  t.can(-0.136, h + 0.316, -0.467, 0.16, 0.367, metal, 1);
  t.box(0.016, h + 0.381, -0.467, 0.034, 0.124, 0.171, glass);
}
function leopard(t, x, h, tail, w, a, team) {
  // Box bustle with two long arrowhead cheek modules, not an Abrams roof.
  tower(
    t,
    [
      [0.698, 0.562],
      [0.287, w],
      [-tail, w * 0.888],
    ],
    0.109,
    h,
    a,
    8,
    0.971,
    -0.068,
  );
  for (const s of sides) {
    const strip = [
      [1.377, 0.178],
      [0.983, 0.633],
      [0.148, 0.935],
      [-0.247, 0.904],
      [-0.193, 0.59],
      [0.626, 0.168],
    ];
    const ring = (height, scale) =>
      strip.map(([u, v]) => [0.12 + (u - 0.12) * scale, height, v * s]);
    const rings = [ring(0.121, 0.77), ring(0.301, 1), ring(0.606, 0.66)];
    if (s < 0) rings.forEach((r) => r.reverse());
    shell(t, rings, a, 8);
    t.box(-0.869, 0.458, s * 0.796, 0.861, 0.231, 0.126, metal, 2);
    t.box(-0.76, 0.444, s * 0.862, 0.29, 0.136, 0.024, team);
    t.can(-0.524, h + 0.254, s * 0.475, 0.107, 0.217, metal);
  }
  t.can(-0.397, h + 0.368, -0.22, 0.146, 0.325, metal);
  t.box(-0.238, h + 0.399, -0.22, 0.041, 0.137, 0.157, glass);
  t.box(0.458, 0.611, 0.39, 0.352, 0.13, 0.246, metal, 1);
}
export function mainTank(base, t, n, team) {
  const [l, w, count, x, h, tail, cheek, reach, type, a] = frames[identity(n)];
  const B = base.box,
    C = base.can,
    S = base.slope,
    desert = type === "abrams",
    tile = desert ? 1 : 8;
  S(0, 0.515, 0, l - 0.3, 0.627, w * 1.49, l, 1.89 * w, a, tile);
  S(
    -0.059,
    0.815,
    0,
    l,
    0.219,
    2 * w + 0.217,
    l - 0.664,
    2 * w,
    a,
    tile,
    -0.249,
  );
  B(-l / 2 + 0.074, 0.62, 0, 0.159, 0.39, 1.367, metal, 2);
  const engine = type === "chariot" ? l * 0.292 : -l * 0.353;
  for (let i = 0; i < 3; i++)
    B(
      engine,
      0.946,
      (i - 1) * 0.358,
      0.618,
      0.062,
      0.31,
      metal,
      type === "leopard" && i !== 1 ? 15 : 2,
    );
  for (const s of sides) {
    B(0, 0.385, s * w, l - 0.18, 0.576, 0.355, track, 7);
    const pitch = (l - 0.592) / (count - 1);
    for (let i = 0; i < count; i++) {
      const px = -(l - 0.592) * 0.5 + i * pitch,
        r = Math.min(0.278, pitch * 0.488),
        end = base.wheel(px, 0.328, r);
      C(px, 0.328, s * (w + 0.169), r, 0.072, track, 10, Math.PI / 2);
      C(px, 0.328, s * (w + 0.212), r * 0.78, 0.055, a, 1, Math.PI / 2);
      C(px, 0.328, s * (w + 0.246), r * 0.32, 0.047, metal, 0, Math.PI / 2);
      end();
    }
    // Rubber track pads, split side armour and external tow eyes.
    for (let j = 0; j < 22; j++) {
      const px = ((j - 10.5) * (l - 0.21)) / 22;
      B(px, 0.097, s * w, (l - 0.32) / 24, 0.061, 0.383, metal, 7);
    }
    for (const q of sides) {
      B(
        q * (l / 2 - 0.21),
        0.672,
        s * (w + 0.122),
        0.22,
        0.129,
        0.31,
        metal,
        1,
      );
      B(
        q * (l / 2 - 0.099),
        0.691,
        s * (w + 0.122),
        0.058,
        0.074,
        0.124,
        q === 1 ? 0xe0d7a4 : 0x891b0c,
      );
    }
    const plates = type === "type99" ? 10 : desert ? 6 : 8,
      step = (l - 0.12) / plates;
    for (let i = 0; i < plates; i++) {
      B(
        (i - (plates - 1) / 2) * step,
        desert ? 0.631 : 0.678,
        s * (w + 0.186),
        step - 0.021,
        desert ? 0.389 : 0.301,
        0.129,
        i === 1 ? team : a,
        tile,
      );
      B(
        (i - (plates - 1) / 2) * step,
        0.862,
        s * w,
        step - 0.019,
        0.107,
        0.451,
        i === 1 ? team : a,
        tile,
      );
    }
    for (let i = 0; i < 23; i++)
      B(
        ((i - 11) * (l - 0.337)) / 22,
        0.073,
        s * w,
        0.092,
        0.067,
        0.375,
        metal,
        7,
      );
    B(l / 2 - 0.23, 0.803, 0.759 * s, 0.149, 0.126, 0.172, 0xffdb8b);
    B(-l / 2, 0.756, 0.76 * s, 0.094, 0.143, 0.145, team);
    if (type === "leopard")
      C(-1.484, 0.966, s * 0.504, 0.269, 0.064, 0x343b33, 15);
    if (type === "type99")
      for (let i = 0; i < 4; i++)
        B(
          1.05 + 0.14 * i,
          0.91 - 0.047 * i,
          s * 0.383,
          0.154,
          0.103,
          0.686,
          a,
          8,
          -0.295,
        );
  }
  t.can(x, 0.054, 0, 0.663, 0.109, metal, 10);
  const tooling = { type99, abrams, leopard }[type];
  if (tooling) tooling(t, x, h, tail, cheek, a, team);
  else {
    if (type === "round")
      tower(
        t,
        [
          [0.884, 0.22],
          [0.58, 0.609],
          [0, cheek],
          [-0.59, 0.655],
          [-tail, 0.304],
        ],
        0.079,
        h,
        a,
        8,
        0.715,
      );
    else
      tower(
        t,
        [
          [type === "chariot" ? 1.417 : 1.086, 0.173],
          [type === "blade" ? 0.395 : 0.675, cheek * 0.86],
          [0, cheek],
          [-tail, cheek * 0.762],
        ],
        0.091,
        h,
        a,
        8,
        type === "slab" ? 0.873 : 0.729,
        x - 0.106,
      );
    for (const s of sides) {
      t.box(-tail * 0.67, 0.32, s * cheek * 0.86, 0.68, 0.271, 0.176, metal, 2);
      t.box(-tail * 0.67, 0.34, s * cheek * 0.978, 0.298, 0.133, 0.053, team);
      if (type === "blade")
        t.box(0.692, 0.287, 0.478 * s, 0.923, 0.256, 0.295, a, 8, 0, s * 0.581);
    }
  }
  const y = 0.127 + h * 0.488;
  // Sight, hatch, cupola, roof weapon and flexible aerials.
  t.can(x - 0.177, h + 0.141, 0.278, 0.21, 0.142, a, 1);
  t.can(x - 0.177, h + 0.22, 0.278, 0.167, 0.067, metal, 10);
  t.box(x - 0.131, h + 0.3, 0.314, 0.286, 0.168, 0.144, metal);
  t.box(x + 0.19, h + 0.338, 0.314, 0.538, 0.046, 0.05, track);
  t.box(x + 0.244, h + 0.2, -0.196, 0.288, 0.181, 0.212, metal);
  t.box(x + 0.397, h + 0.221, -0.196, 0.041, 0.115, 0.165, glass);
  for (const s of sides)
    t.box(
      x - 0.725,
      h + 0.423,
      s * 0.55,
      0.023,
      s > 0 ? 0.754 : 0.898,
      0.021,
      metal,
    );
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      t.box(
        x - 0.48 + i * 0.128,
        h + 0.096,
        s * 0.457,
        0.08,
        0.09,
        0.074,
        metal,
        1,
      );
      t.box(
        x - 0.48 + i * 0.128,
        h + 0.134,
        s * 0.457,
        0.063,
        0.04,
        0.081,
        glass,
        4,
      );
    }
    for (let j = 0; j < 3; j++) {
      t.box(
        x + 0.32 + j * 0.139,
        h * 0.49,
        s * (cheek + 0.018),
        0.127,
        0.153,
        0.102,
        metal,
        1,
        -0.31,
      );
    }
    t.box(x - 0.61, h + 0.111, s * 0.446, 0.052, 0.08, 0.095, metal);
  }
  // Tie-downs sit on the rotating rear rack, while intake slats, toolboxes
  // and the exhaust shield stay on the engine deck.
  const rear = (type === "round" ? 0 : x) - tail - 0.072;
  const rack = cheek * (type === "round" ? 0.65 : 0.87);
  const kit = desert ? 0x988965 : type === "round" ? 0x5c6044 : 0x575743;
  t.box(rear, h * 0.59, 0, 0.356, 0.043, rack * 2, metal, 1);
  t.can(
    rear - 0.04,
    h * 0.59 + 0.121,
    -rack * 0.18,
    0.126,
    rack * 1.27,
    kit,
    3,
    Math.PI / 2,
  );
  for (const sign of sides) {
    t.can(
      rear - 0.04,
      h * 0.59 + 0.121,
      -rack * 0.18 + sign * rack * 0.39,
      0.135,
      0.058,
      track,
      1,
      Math.PI / 2,
    );
    t.box(
      rear - 0.17,
      h * 0.59 + 0.12,
      sign * rack,
      0.035,
      0.279,
      0.036,
      metal,
      1,
    );
    t.box(rear, h * 0.59 + 0.235, sign * rack, 0.355, 0.033, 0.039, metal, 1);
    t.box(
      rear - 0.171,
      h * 0.59 + 0.12,
      sign * 0.25,
      0.029,
      0.27,
      0.033,
      metal,
      1,
    );
    B(engine + 0.09, 0.978, sign * 0.77, 0.721, 0.105, 0.268, kit, 3);
    for (const q of sides)
      B(
        engine + 0.09 + q * 0.201,
        1.035,
        0.77 * sign,
        0.046,
        0.022,
        0.274,
        metal,
      );
    B(-l * 0.5 - 0.023, 0.527, 0.52 * sign, 0.08, 0.138, 0.174, track, 7);
    B(-l * 0.5 - 0.067, 0.556, 0.52 * sign, 0.019, 0.041, 0.171, 0x7b7761);
    for (let i = 0; i < 3; i++) {
      const z = sign * cheek;
      t.can(
        x + 0.32 + i * 0.139,
        h * 0.49 + 0.086,
        z + sign * 0.06,
        0.057,
        0.195,
        metal,
        1,
        sign * 0.73,
      );
      t.can(
        x + 0.32 + i * 0.139,
        h * 0.49 + 0.159,
        z + sign * 0.125,
        0.043,
        0.015,
        track,
        7,
        sign * 0.73,
      );
    }
  }
  for (const dy of [0.1, 0.235])
    t.box(rear - 0.17, h * 0.59 + dy, 0, 0.033, 0.032, rack * 2, metal, 1);
  t.box(rear, h * 0.59 + 0.107, rack * 0.695, 0.266, 0.193, rack * 0.42, a, 3);
  for (let i = -4; i <= 4; i++)
    B(
      engine + i * 0.065,
      0.984,
      0,
      0.03,
      0.026,
      type === "leopard" ? 0.29 : 0.975,
      0x606255,
      1,
      0.17,
    );
  const start = type === "chariot" ? 1.145 : 0.898;
  t.box(start, y, 0, 0.561, 0.287, 0.385, a, tile);
  loft(
    t,
    [
      [start, y, 0.13, 0.129],
      [1.321, y, 0.085, 0.089],
      [reach, y, 0.06, 0.058],
    ],
    a,
    1,
  );
  const bulge = type === "type99" ? 2.18 : 1.76;
  loft(
    t,
    [
      [bulge - 0.164, y, 0.086, 0.089],
      [bulge - 0.108, y, 0.114, 0.115],
      [bulge + 0.19, y, 0.114, 0.115],
      [bulge + 0.27, y, 0.076, 0.076],
    ],
    metal,
  );
  t.box(reach - 0.081, y, 0, 0.2, 0.149, 0.156, metal);
  t.box(reach - 0.278, y, 0, 0.112, 0.134, 0.149, team);
  t.box(reach + 0.024, y, 0, 0.02, 0.101, 0.102, 0x121614);
}
