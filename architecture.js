import { identity } from "./jets.js";

// Roof treatment, service module, trim and cladding. Each combination is tied
// to the nation, even when two nations use the same base building kit.
const foundries = {
  cn: [0, 0, 0x953c2b, 0x8c9878],
  us: [1, 0, 0x354e61, 0xb8b7a8],
  ru: [2, 0, 0x77342e, 0x778262],
  kp: [3, 0, 0x87553b, 0x948870],
  af: [4, 0, 0xac5b22, 0xc8a57b],
  eu: [5, 0, 0xd49d38, 0x909fa3],
  in: [4, 1, 0xe7963d, 0xba9969],
  saUnion: [5, 1, 0x4c6652, 0x859669],
  gb: [1, 1, 0x6b4436, 0x86887b],
  fr: [2, 1, 0x354e77, 0xa6afa4],
  de: [3, 1, 0xc89129, 0x646f68],
  il: [4, 2, 0x385671, 0xbdaa8b],
  ir: [2, 2, 0x2b605a, 0xab9576],
  sa: [4, 3, 0x437565, 0xd2b284],
  ae: [1, 2, 0x9a6643, 0xd8c7ac],
  br: [5, 2, 0xcfa338, 0x608363],
  ar: [5, 3, 0x75a5c3, 0xabada5],
  jp: [0, 1, 0xac432e, 0xc4c9c4],
  kr: [0, 2, 0x537383, 0x9eaaa8],
  tr: [2, 3, 0xad5042, 0x928e7e],
  pk: [3, 2, 0x326951, 0xa7ab84],
  au: [1, 3, 0x99774a, 0xb79b6f],
  eg: [0, 3, 0x9f6b39, 0xbba077],
  za: [3, 3, 0x9d6131, 0x948971],
};
const coal = 0x262c2a,
  iron = 0x485150,
  silver = 0xbfc4be,
  ochre = 0xdf9537,
  white = 0xe9e7d8;
const plate = 1,
  vent = 2,
  siding = 3,
  glass = 4,
  caution = 5,
  paving = 6,
  solar = 9,
  roll = 10,
  roof = 11,
  deck = 12,
  concrete = 14;
const sides = [-1, 1];
function crown(b, n, x, y, z, w, d) {
  const [style, module, trim, skin] = foundries[identity(n)];
  const { box: B, can: C, slope: P } = b;
  B(x, y, z, w, 0.077, d, iron, plate);
  if (style === 0) {
    // Tiered eaves with a continuous ridge and raised end caps.
    P(
      x,
      y + 0.135,
      z,
      w + 0.136,
      0.222,
      d + 0.126,
      w * 0.846,
      d * 0.29,
      trim,
      roof,
    );
    B(x, y + 0.271, z, w * 0.921, 0.076, 0.106, skin, plate);
    for (const s of sides)
      B(
        x + s * w * 0.472,
        y + 0.18,
        z,
        0.111,
        0.089,
        d + 0.19,
        trim,
        1,
        s * 0.24,
      );
  } else if (style === 1) {
    B(x, y + 0.08, z, w * 0.97, 0.119, d * 0.95, skin, deck);
    C(x, y + 0.144, z, 0.29, 0.129, trim);
    for (let i = 0; i < 5; i++)
      C(
        x,
        y + 0.217 + i * 0.065,
        z,
        0.297 * Math.sqrt(1 - ((i + 0.33) / 5) ** 2),
        0.074,
        white,
        1,
      );
    B(x + 0.321, y + 0.132, z + 0.094, 0.104, 0.158, 0.275, iron, vent);
  } else if (style === 2) {
    for (const s of sides) {
      B(
        x,
        y + 0.166,
        z + s * d * 0.242,
        w + 0.08,
        0.145,
        d * 0.625,
        trim,
        roof,
        0,
        0,
        s * 0.404,
      );
      for (const i of [-1, 0, 1])
        B(
          x + i * w * 0.402,
          y + 0.245,
          z + s * d * 0.236,
          0.05,
          0.05,
          d * 0.609,
          silver,
          1,
          0,
          0,
          s * 0.404,
        );
    }
    B(x, y + 0.311, z, w + 0.109, 0.104, 0.107, skin);
  } else if (style === 3) {
    P(x, y + 0.139, z, w, 0.251, d, w * 0.697, d * 0.711, skin, 14);
    for (const s of sides)
      B(x + w * 0.28 * s, y + 0.271, z, w * 0.296, 0.08, d * 0.813, iron, vent);
    B(x, y + 0.283, z, 0.137, 0.08, d * 0.861, trim);
  } else if (style === 4) {
    for (const s of sides) {
      B(x + s * w * 0.352, y + 0.153, z, 0.104, 0.338, d * 0.722, trim, plate);
      B(
        x + s * w * 0.257,
        y + 0.337,
        z,
        w * 0.501,
        0.059,
        d * 1.16,
        0x607888,
        solar,
        0,
        0,
        0.21,
      );
    }
    B(x, y + 0.335, z, 0.046, 0.057, d * 1.194, silver, 0, 0, 0, 0.21);
  } else {
    for (const s of sides)
      for (const j of sides)
        B(
          x + s * w * 0.403,
          y + 0.151,
          z + d * 0.394 * j,
          0.063,
          0.297,
          0.063,
          trim,
        );
    B(x, y + 0.311, z, w * 1.1, 0.062, d * 1.122, skin, siding, 0, 0, -0.101);
    for (let i = 0; i < 4; i++)
      B(
        x - w * 0.42 + i * w * 0.28,
        y + 0.358,
        z,
        0.05,
        0.05,
        d * 1.122,
        trim,
        0,
        0,
        0,
        -0.101,
      );
  }
  // Silhouette of the radio and service rack remains visible from above.
  const xx = x - w * 0.38,
    zz = z - d * 0.34;
  if (module === 0 || module === 2) {
    const h = module === 0 ? 0.8 : 1.123;
    C(xx, y + h / 2, zz, 0.036, h, iron);
    B(xx, y + h, zz, 0.069, 0.087, 0.065, ochre);
    if (module === 2)
      for (const j of [-1, 1])
        B(xx, y + h - 0.24 + 0.075 * j, zz, 0.48, 0.037, 0.046, silver);
  } else if (module === 1) {
    for (const s of sides)
      C(xx + 0.105 * s, y + 0.302, zz, 0.048, 0.614, iron, 1);
  } else {
    B(xx, y + 0.266, zz, 0.156, 0.504, 0.145, iron);
    C(xx, y + 0.553, zz, 0.142, 0.111, white);
  }
}
function ladder(b, x, y, z, h) {
  for (const side of sides)
    b.box(x + 0.122 * side, y + h * 0.5, z, 0.034, h, 0.044, ochre);
  for (let j = 0.119; j < h; j += 0.186)
    b.box(x, y + j, z, 0.256, 0.031, 0.038, silver);
}
function rail(b, x, y, z, w) {
  for (let i = 0; i < 5; i++)
    b.box(x - w / 2 + i * w * 0.25, y + 0.156, z, 0.034, 0.322, 0.032, iron);
  for (const h of [0.14, 0.31])
    b.box(x, y + h, z, w + 0.049, 0.027, 0.03, ochre);
}
export function refinery(b, n, team, g, part) {
  const [style, module, trim, skin] = foundries[identity(n)];
  const { box: B, can: C, slope: P } = b;
  const gantry = 2.131 + 0.104 * module;
  // Reinforced weighbridge with a recessed steel grate, guide rails and a stop line.
  B(0, 0.064, 0, 4.67, 0.16, 4.28, 0x72746a, paving);
  B(0, 0.032, 2.37, 2.336, 0.083, 2.11, iron, deck);
  B(0, 0.163, 1.284, 1.884, 0.082, 1.478, coal, vent);
  for (let i = 0; i < 11; i++)
    B(0, 0.202, 0.65 + i * 0.106, 1.642, 0.039, 0.041, 0x888d87);
  for (const s of sides) {
    B(s * 1.001, 0.133, 2.025, 0.113, 0.131, 2.732, ochre, 1);
    B(s * 1.155, 0.091, 2.55, 0.168, 0.038, 1.578, white, caution);
    for (let i = 0; i < 4; i++)
      B(
        0.164 * s,
        0.086,
        2.29 + i * 0.285,
        0.386,
        0.022,
        0.081,
        ochre,
        0,
        0,
        -s * 0.564,
      );
    for (let i = 0; i < 2; i++) {
      C(1.28 * s, 0.312, 1.998 + i * 0.434, 0.078, 0.494, iron);
      C(1.28 * s, 0.495, 1.998 + i * 0.434, 0.08, 0.093, ochre);
    }
    B(s * 1.13, gantry * 0.5 + 0.051, 1.447, 0.293, gantry, 0.354, skin, plate);
    B(s * 1.13, 0.521, 1.632, 0.243, 0.71, 0.049, white, caution);
    B(s * 1.109, gantry - 0.271, 1.493, 0.103, 0.79, 0.126, iron, 1, -s * 0.63);
  }
  // Crusher, bucket elevator, catwalk and control room.
  B(0, 0.911, -0.937, 4.019, 1.607, 1.905, skin, siding);
  B(0, 1.018, 0.098, 1.905, 1.72, 0.217, coal, roll);
  P(0, 0.513, 0.526, 1.227, 0.593, 0.651, 1.754, 1.045, trim, plate);
  B(0, 0.836, 0.499, 1.732, 0.113, 0.997, coal, vent);
  for (let i = 0; i < 4; i++)
    B(
      -0.67 + i * 0.445,
      0.93,
      0.611,
      0.283,
      0.187,
      0.28,
      0xb5873c,
      14,
      i * 0.21,
    );
  B(0, gantry, 1.411, 2.678, 0.278, 0.451, trim, plate);
  B(0, gantry - 0.094, 1.655, 1.973, 0.15, 0.049, white, caution);
  for (const s of sides) {
    B(0.94 * s, gantry + 0.055, 1.675, 0.328, 0.133, 0.094, coal);
    B(0.94 * s, gantry + 0.055, 1.734, 0.272, 0.084, 0.045, 0xffdfa0);
  }
  B(0, gantry + 0.15, 0.812, 2.57, 0.111, 1.485, skin, deck);
  rail(b, 0, gantry + 0.208, 1.503, 2.401);
  B(0, gantry + 0.267, 0.567, 0.884, 0.22, 0.54, iron, vent);
  B(-1.737, 1.094, 0.958, 0.858, 1.853, 1.694, skin, siding);
  B(-1.709, 1.52, 1.815, 0.833, 0.431, 0.053, 0x62868c, glass);
  for (let i = 0; i < 4; i++)
    B(-2.079 + i * 0.246, 1.526, 1.854, 0.037, 0.48, 0.034, iron);
  B(-1.737, 0.736, 1.849, 0.529, 0.838, 0.045, coal, roll);
  B(-1.735, 1.932, 1.823, 1.035, 0.125, 0.419, trim);
  B(-1.742, 2.087, 0.947, 1.042, 0.168, 1.815, iron, deck);
  crown(b, n, -1.718, 2.167, 0.96, 1.066, 1.352);
  ladder(b, 1.472, 0.17, 1.855, 2.181);
  B(1.658, 1.133, 0.969, 0.816, 1.98, 1.565, iron, siding);
  B(1.706, 1.373, 1.775, 0.534, 0.667, 0.059, skin, vent);
  B(1.677, 2.145, 0.927, 0.986, 0.167, 1.685, trim, plate);
  // Independent elevated silos. Different stacks and rib spacing by foundry.
  const stacks = style === 1 || style === 4 ? 2 : 3;
  for (let i = 0; i < stacks; i++) {
    const r = stacks === 2 ? 0.733 : 0.553,
      x = (i - (stacks - 1) / 2) * (stacks === 2 ? 1.896 : 1.377),
      z = -0.936;
    const top = 2.65 + (i % 2 ? 0.621 : 0.147) + 0.073 * module;
    C(x, (top + 1.532) / 2, z, r, top - 1.532, i % 2 ? skin : 0x9b9e91, roll);
    for (let j = 0; j < 4; j++)
      C(
        x,
        1.877 + (j * (top - 1.877)) / 3,
        z,
        r + 0.04,
        0.066,
        j === 2 ? team : iron,
      );
    C(x, top + 0.048, z, r * 0.933, 0.087, skin, plate);
    C(x, top + 0.157, z, r * 0.43, 0.167, trim, vent);
    C(x, top + 0.263, z, r * 0.367, 0.081, coal);
    if (i === 0) ladder(b, x, 1.727, z + r + 0.028, top - 1.443);
  }
  for (let j = 0; j < 3; j++) {
    const x = 2.071 + 0.092 * (j % 2),
      y = 1.528 + j * 0.177;
    C(x, y, -0.214, 0.061, 2.739, j === 1 ? ochre : silver, 1, Math.PI / 2);
    for (const z of [-1.503, 1.087])
      C(x, (y + 0.15) * 0.5, z, 0.061, y - 0.15, j === 1 ? ochre : silver);
  }
  const stackH = 3.07 + module * 0.215;
  C(-2.041, stackH / 2 + 0.166, -1.313, 0.173, stackH, iron, plate);
  for (let i = 0; i < 4; i++)
    C(
      -2.041,
      stackH + 0.094 - i * 0.171,
      -1.313,
      0.192,
      0.111,
      i % 2 ? trim : white,
    );
  B(1.69, 1.899, 1.794, 0.541, 0.164, 0.033, team);
  // Shutter retracts above the reversing truck. Roller and beacon respond to unloading.
  const shutter = part();
  for (let i = 0; i < 9; i++)
    shutter.box(0, 0.091 + i * 0.155, 0, 1.949, 0.147, 0.063, 0x6b7572, roll);
  shutter.box(0, 0.061, 0, 1.947, 0.114, 0.09, white, caution);
  const door = shutter.mesh();
  door.name = "shutter";
  door.position.set(0, 0.237, 1.345);
  g.add(door);
  const rotor = part();
  rotor.can(0, 0.041, 0, 0.282, 0.085, coal);
  for (let i = 0; i < 6; i++)
    rotor.box(0, 0.108, 0, 0.51, 0.041, 0.076, silver, 0, 0, (i * Math.PI) / 6);
  const fan = rotor.mesh();
  fan.name = "mill";
  fan.position.set(1.706, 2.25, 0.971);
  g.add(fan);
  for (const [name, tint] of [
    ["idle", 0x99ed89],
    ["busy", 0xff9127],
  ]) {
    const lamp = part();
    lamp.can(0, 0, 0, 0.112, 0.205, tint);
    const l = lamp.mesh();
    l.name = name;
    l.position.set(1.184, gantry + 0.339, 1.528);
    l.visible = name === "idle";
    g.add(l);
  }
}
export function detailBuilding(b, n, k, team) {
  const [style, module, trim, skin] = foundries[identity(n)],
    { box: B, can: C, slope: P } = b;
  const s = module % 2 ? -1 : 1;
  if (k === 20) {
    for (let i = 0; i <= style; i++)
      B(
        (i - style * 0.5) * 0.192,
        0.574,
        0.419,
        0.099,
        0.417,
        0.039,
        iron,
        1,
        -0.263,
      );
    for (let i = 0; i <= module; i++)
      B(-0.719 + i * 0.148, 1.308, 0, 0.077, 0.094, 0.693, trim);
    for (const j of sides) C(0.882 * j, 1.389, 0, 0.079, 0.11, skin, 1);
    return;
  }
  // Service structures sit on the apron, leaving vents, radar and pads clear.
  const places = {
    3: [-2.42, -1.81, 2.88, 1.173, 1.25],
    9: [-1.601, 1.193, 1.916, 0.814, 1.131],
    10: [-1.328, 1.003, 1.324, 0.916, 1.213],
    11: [1.326, -1.327, 1.227, 0.752, 0.756],
    12: [-1.52, -1.136, 1.712, 0.822, 0.934],
    13: [1.643, -0.813, 1.742, 0.844, 1.299],
    17: [-1.75, -0.12, 1.718, 0.853, 1.19],
    18: [1.287, -1.369, 2.18, 1.27, 1.326],
    19: [1.636, -1.34, 1.188, 0.714, 0.809],
    21: [-1.371, -1.323, 1.083, 0.784, 0.772],
    22: [-1.365, 1.242, 1.001, 0.703, 0.745],
  };
  const [x, z, y, w, d] = places[k];
  const h = y + 0.116 * module;
  B(x, h * 0.5 + 0.069, z, w * 0.906, h - 0.138, d * 0.94, skin, siding);
  B(x, h - 0.211, z, w * 0.951, 0.228, d * 0.994, 0x617e81, glass);
  B(x, h - 0.374, z, w * 0.974, 0.077, d * 1.03, trim);
  for (const q of sides)
    B(
      x + q * w * 0.389,
      h * 0.53,
      z + 0.483 * d,
      0.067,
      h * 0.918,
      0.058,
      iron,
    );
  crown(b, n, x, h, z, w, d);
  if (k === 3 || k === 9 || k === 18 || k === 13 || k === 17) {
    ladder(b, x, 0.151, z + d * 0.508, h * 0.69);
    rail(b, x, h - 0.433, z + d * 0.558, w);
  }
  if (k === 3) {
    // A large command crest and tiered lookout visible at a distance.
    const bar = style === 0 ? 3.878 : style === 3 ? 2.39 : 3.07;
    for (const q of sides) {
      B(1.859 + q * 0.423, 1.329, 1.671, 0.108, 0.896, 0.111, iron);
      B(0.217 + q * 1.159, 1.824, 1.876, 0.598, 0.238, 0.053, trim);
    }
    B(0.106, 1.883, 1.722, bar, 0.211, 0.31, trim);
    B(0.096, 1.886, 1.889, 0.869, 0.179, 0.038, team);
    for (let j = 0; j < module + 1; j++)
      C(-2.279 + j * 0.241, 1.827, -0.675, 0.076, 0.82, trim);
  } else if (k === 9 || k === 13) {
    // Drive-in bay, overhead beam, inspection lamps and service trenches.
    for (const q of sides) {
      B(-0.182 + q * 1.162, 0.904, 1.144, 0.113, 1.496, 0.119, trim);
      B(-0.182 + q * 0.815, 0.21, 1.578, 0.156, 0.048, 0.75, iron, vent);
      B(-0.182 + q * 0.615, 1.829, 1.388, 0.497, 0.069, 0.062, 0xffe0a3);
    }
    B(-0.182, 1.922, 1.167, 2.749, 0.14, 0.531, skin, plate);
    if (k === 13)
      for (const q of sides) C(-1.524, 0.551, q * 0.546, 0.19, 0.697, trim, 1);
  } else if (k === 10) {
    for (let i = 0; i < 8; i++)
      for (const side of sides)
        B(
          0.367 + side * 1.258,
          0.295,
          -1.291 + i * 0.369,
          0.06,
          0.051,
          0.117,
          i % 3 ? white : ochre,
        );
    for (let i = 0; i < 3; i++)
      B(1.878, 0.346, -0.37 + i * 0.382, 0.25, 0.376, 0.299, trim, deck);
    rail(b, -1.281, 1.883, -0.515, 1.189);
  } else if (k === 11 || k === 21 || k === 22) {
    for (let j = 0; j < 6; j++)
      B(
        0.006 + (j - 2.5) * 0.494,
        0.221,
        1.702,
        0.471,
        0.221,
        0.421,
        0x8b7957,
        14,
        0,
        s * 0.083,
      );
    for (const q of sides) B(0.85 * q, 0.44, 1.733, 0.159, 0.232, 0.073, trim);
    if (k === 21)
      for (const q of sides) B(0.69 * q, 1.321, 1.514, 0.118, 0.11, 0.84, iron);
    if (k === 11) ladder(b, -0.223, 0.21, 0.986, 1.92);
  } else if (k === 12) {
    for (let j = 0; j < 4; j++) {
      C(-1.316 + j * 0.396, 0.498, 1.716, 0.119, 0.607, iron, 1);
      C(-1.316 + j * 0.396, 0.814, 1.716, 0.136, 0.065, trim);
    }
    rail(b, -0.714, 0.879, 1.813, 1.774);
  } else if (k === 17) {
    for (const q of sides) {
      B(1.793, 0.631, q * 0.865, 0.48, 1.126, 1.218, skin, roll);
      B(1.796, 1.256, q * 0.865, 0.619, 0.118, 1.346, trim, plate);
      B(2.046, 0.854, q * 0.865, 0.038, 0.163, 0.696, coal, glass);
    }
    for (let i = 0; i < 4; i++)
      B(-1.31 + i * 0.438, 0.378, 1.731, 0.391, 0.352, 0.31, skin, vent);
  } else if (k === 18) {
    rail(b, -0.684, 2.051, -0.73, 2.074);
    for (let j = 0; j < 3; j++)
      B(
        1.063 + j * 0.32,
        0.91,
        -0.542,
        0.286,
        0.226,
        0.401,
        j % 2 ? trim : iron,
        vent,
      );
  } else if (k === 19) {
    ladder(b, -1.239, 0.21, 1.483, 1.004);
    rail(b, 0.046, 1.329, 1.381, 2.711);
    for (let i = 0; i < 5; i++)
      B(-0.714 + i * 0.351, 0.781, 1.441, 0.288, 0.404, 0.083, trim, vent);
  }
}
