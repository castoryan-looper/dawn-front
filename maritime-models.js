import * as T from "three";
import { hulls } from "./maritime.js";

const dark = 0x202b32,
  steel = 0x6d7c82,
  pale = 0xb1c0c6,
  glass = 0x274553,
  ivory = 0xe8e9dc,
  black = 0x121a21;
const ball = new T.SphereGeometry(0.5, 20, 12);
const tube = new T.CylinderGeometry(1, 1, 1, 16);
const hoop = new T.TorusGeometry(1, 0.036, 6, 48);
const pi = Math.PI;

// Build an unbroken skin along the local X axis, stern to bow.
// Each cross-section has its own height, width and center line.
function skin(b, stations, tint, tile = 0, facets = 20, shape = null) {
  const ring =
    shape ||
    Array.from({ length: facets }, (_, i) => [
      Math.cos((2 * pi * i) / facets),
      Math.sin((2 * pi * i) / facets),
    ]);
  const pos = [],
    uv = [],
    index = [],
    n = ring.length;
  stations.forEach(([x, y, r, w], i) => {
    ring.forEach(([a, c], j) => {
      pos.push(x, y + a * r, c * w);
      uv.push(i / (stations.length - 1), j / n);
      if (i) {
        const l = (i - 1) * n + j,
          m = (i - 1) * n + ((j + 1) % n);
        index.push(l, m, l + n, m, m + n, l + n);
      }
    });
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const surface = shape ? g.toNonIndexed() : g;
  surface.computeVertexNormals();
  b.add(surface, 0, 0, 0, 1, 1, 1, tint, tile);
}
function mount(g, part, name, x, y, z = 0) {
  const m = part.mesh();
  m.name = name;
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
function submarine(b, fit, team) {
  const { box: B, can: C, slope: P, add } = b;
  const [l, w, x] = hulls[fit.hull],
    r = w * 0.5,
    kind = fit.hull;
  const nuclear = ["virginia", "yasen", "astute", "barracuda"].includes(kind);
  const cross = ["type212", "soryu", "kss", "barracuda", "collins"].includes(
    kind,
  );
  const legacy = kind === "romeo";
  const pump = ["virginia", "astute", "barracuda"].includes(kind);
  const rubber = nuclear ? 0x2c3742 : legacy ? 0x4b585b : 0x37434a;
  const y = 0.035;
  const spindle = [
    [-0.49, 0.05],
    [-0.463, 0.18],
    [-0.435, 0.25],
    [-0.36, 0.6],
    [-0.27, 0.89],
    [-0.18, 0.985],
    [-0.12, 1],
    [0.19, 1],
    [0.32, 0.986],
    [0.394, 0.92],
    [0.442, 0.79],
    [0.477, 0.56],
    [0.494, 0.3],
    [0.5, 0],
  ];
  skin(
    b,
    spindle.map(([a, d]) => [a * l, y, d * r, d * r]),
    rubber,
    1,
    32,
  );
  skin(
    b,
    [
      [0.396 * l, y, r * 0.932, r * 0.932],
      [0.444 * l, y, r * 0.798, r * 0.798],
      [0.478 * l, y, r * 0.572, r * 0.572],
      [0.496 * l, y, r * 0.31, r * 0.31],
      [0.502 * l, y, 0, 0],
    ],
    0x202932,
    0,
    32,
  );
  // Anechoic tile bands, center walkway, access hatches and flank arrays.
  for (const a of [-0.22, -0.12, 0.075, 0.319])
    add(
      tube,
      l * a,
      y,
      0,
      r * (a === -0.22 ? 0.965 : 1.004),
      0.023,
      r * (a === -0.22 ? 0.965 : 1.004),
      dark,
      0,
      pi / 2,
    );
  P(
    0,
    r + 0.01,
    0,
    l * 0.68,
    0.135,
    w * 0.47,
    l * 0.58,
    w * 0.31,
    dark,
    1,
    0.05,
  );
  for (const a of [-0.23, -0.12, 0.273]) {
    C(l * a, r + 0.087, 0, 0.125, 0.021, steel);
    C(l * a, r + 0.1, 0, 0.105, 0.014, dark);
  }
  for (const s of [-1, 1]) {
    B(-l * 0.01, 0.18, s * r * 0.94, l * 0.38, 0.13, 0.029, black, 2);
    for (let j = 0; j < 6; j++)
      B(
        l * (0.29 + j * 0.012),
        0.174,
        s * r * (0.959 - j * 0.006),
        0.04,
        0.017,
        0.024,
        steel,
      );
    // Only hull families with a separate vertical battery have these hatches.
    const rows = { virginia: 6, yasen: 4, kss: 3 }[kind] || 0;
    for (let j = 0; j < rows; j++) {
      const px =
        l * (kind === "virginia" ? 0.246 + j * 0.019 : -0.076 - j * 0.046);
      const radius = kind === "virginia" ? 0.061 : 0.117;
      C(px, r + 0.055, s * 0.139, radius, 0.031, steel);
      C(px, r + 0.074, s * 0.139, radius * 0.8, 0.013, dark);
    }
  }
  const ch = nuclear ? 0.68 : 0.62,
    cl = legacy ? 1.37 : nuclear ? 1.16 : 0.98;
  P(x, r + 0.2, 0, cl * 1.25, 0.39, 0.38, cl, 0.265, rubber, 1, 0.03);
  P(
    x + 0.04,
    r + ch * 0.65,
    0,
    cl,
    0.48,
    0.277,
    cl * 0.81,
    0.205,
    0x303a40,
    1,
    0.04,
  );
  B(x + 0.078, r + ch + 0.039, 0, cl * 0.83, 0.06, 0.21, black);
  B(x + 0.16, r + ch - 0.04, 0, cl * 0.34, 0.04, 0.226, glass, 4);
  for (let i = 0; i < 3; i++) {
    const h = [0.31, 0.22, 0.43][i],
      ax = x + 0.24 - 0.17 * i;
    C(ax, r + ch + h / 2, 0, 0.022, h, steel);
    C(ax, r + ch + h, 0, 0.026, 0.077, black);
    if (i === 2)
      B(ax + 0.027, r + ch + h + 0.045, 0, 0.098, 0.042, 0.045, dark);
  }
  const sailPlanes = ["yuan", "soryu", "kss", "romeo", "collins"].includes(
    kind,
  );
  for (const s of [-1, 1]) {
    const px = sailPlanes ? x : 0.345 * l;
    B(
      px,
      sailPlanes ? r + 0.35 : 0.19,
      s * w * 0.57,
      0.312,
      0.052,
      0.834 * w,
      dark,
      1,
      0,
      -0.14 * s,
    );
    B(x - 0.21, r + 0.46, s * 0.145, 0.17, 0.1, 0.014, team);
  }
  for (let i = 0; i < 4; i++) {
    const a = (cross ? 0.25 : 0) * pi + (i * pi) / 2;
    B(
      -0.39 * l,
      y + Math.cos(a) * r * 0.83,
      Math.sin(a) * r * 0.83,
      0.438,
      r * 1.65,
      0.065,
      rubber,
      1,
      0.23 * Math.cos(a),
      -0.23 * Math.sin(a),
      a,
    );
  }
  const stern = -0.475 * l;
  add(tube, stern, y, 0, 0.084, 0.407, 0.084, steel, 0, pi / 2);
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * pi) / 7;
    B(
      stern - 0.035,
      y + 0.16 * Math.cos(a),
      0.16 * Math.sin(a),
      0.065,
      0.26,
      0.103,
      0xb69151,
      0,
      0.28,
      0,
      a,
    );
  }
  if (pump) add(tube, stern + 0.01, y, 0, 0.309, 0.32, 0.309, dark, 2, pi / 2);
}
function destroyer(b, g, part, team) {
  const { box: B, can: C, slope: P, add } = b;
  const paint = 0x9cabb2,
    deck = 0x596970;
  // Faceted bow flare, sloped sides, transom stern and flight deck.
  const stations = [
    [-5.1, 0.79],
    [-4.27, 0.897],
    [-3.15, 0.94],
    [-0.7, 0.978],
    [1.91, 0.963],
    [2.8, 0.859],
    [3.71, 0.656],
    [4.59, 0.292],
    [5.17, 0.014],
  ];
  const section = [
    [1, -1],
    [1, 1],
    [0.44, 0.993],
    [-0.47, 0.84],
    [-1, 0.65],
    [-1, -0.65],
    [-0.47, -0.84],
    [0.44, -0.993],
  ];
  skin(
    b,
    [
      [-5.101, 0.24, 0, 0],
      ...stations.map(([x, w]) => [x, 0.239, 0.469, w]),
      [5.17, 0.24, 0, 0],
    ],
    paint,
    1,
    8,
    section,
  );
  skin(
    b,
    stations.map(([x, w]) => [x, 0.707, 0.01, w * 0.991]),
    deck,
    0,
    4,
    [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ],
  );
  for (const s of [-1, 1]) {
    for (let i = 1; i < stations.length; i++) {
      const [x1, z1] = stations[i - 1],
        [x2, z2] = stations[i],
        dx = x2 - x1,
        dz = z2 - z1;
      const angle = -s * Math.atan2(dz, dx);
      B(
        (x1 + x2) / 2,
        0.123,
        (z1 + z2) * s * 0.464,
        Math.hypot(dx, dz * 0.92),
        0.086,
        0.045,
        dark,
        0,
        0,
        angle * 0.92,
      );
      for (const dy of [0.75, 0.812])
        B(
          (x1 + x2) / 2,
          dy,
          (z1 + z2) * s * 0.492,
          Math.hypot(dx, dz),
          0.012,
          0.012,
          pale,
          0,
          0,
          angle,
        );
      for (let j = 0; j < Math.ceil(dx / 0.31); j++) {
        const v = j / Math.ceil(dx / 0.31);
        B(
          x1 + dx * v,
          0.76,
          (z1 + dz * v) * s * 0.984,
          0.014,
          0.13,
          0.012,
          steel,
        );
      }
    }
    for (let i = 0; i < 7; i++)
      B(-2.7 + i * 0.49, 0.55, s * 0.971, 0.19, 0.078, 0.022, dark, 2);
    B(3.65, 0.52, 0.668 * s, 0.215, 0.097, 0.044, dark, 2, 0, s * 0.29);
    // Hull number 101 follows the slope of the bow plating on each side.
    function stripe(x, y, l, h) {
      const z = (0.859 - 0.223 * (x - 2.8)) * (0.936 + (y - 0.245) * 0.26);
      B(x, y, s * (z + 0.012), l, h, 0.024, ivory, 0, 0, s * 0.216, -s * 0.2);
    }
    for (const a of [2.86, 3.23]) stripe(a, 0.439, 0.035, 0.248);
    for (const a of [2.982, 3.113]) stripe(a, 0.439, 0.028, 0.238);
    for (const y of [0.332, 0.546]) stripe(3.048, y, 0.143, 0.029);
    for (let j = 0; j < 5; j++) {
      const fx = 1.68 + 0.173 * j;
      B(
        fx,
        0.523,
        s * (0.971 - (fx > 1.91 ? (fx - 1.91) * 0.116 : 0)),
        0.087,
        0.057,
        0.024,
        dark,
        0,
        0,
        s * 0.09,
      );
    }
    B(-3.654, 0.465, s * 0.92, 0.409, 0.129, 0.031, steel, 2, 0, -s * 0.036);
  }
  // Two groups of flush launch cells, 64 forward and 48 aft.
  function cells(x, y, n) {
    B(x, y, 0, n * 0.168 + 0.054, 0.045, 1.25, black);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 8; j++) {
        const a = x + (i - (n - 1) / 2) * 0.168,
          c = (j - 3.5) * 0.149;
        B(
          a,
          y + 0.026,
          c,
          0.145,
          0.024,
          0.129,
          (i + j) % 3 ? steel : 0x87949b,
          1,
        );
        B(a + 0.055, y + 0.042, c, 0.018, 0.014, 0.079, pale);
      }
  }
  cells(2.59, 0.736, 8);
  P(-1.57, 0.848, 0, 1.31, 0.319, 1.66, 1.27, 1.49, paint, 1);
  cells(-1.57, 1.017, 6);
  // Upper works, angular bridge, aft hangar and integrated sensor mast.
  P(0.57, 1, 0, 2.54, 0.606, 1.86, 2.24, 1.56, paint, 1, -0.045);
  P(0.69, 1.47, 0, 1.77, 0.474, 1.57, 1.5, 1.36, pale, 1, -0.078);
  P(0.72, 1.766, 0, 1.51, 0.156, 1.36, 1.59, 1.49, glass, 4, 0.03);
  B(0.742, 1.86, 0, 1.67, 0.049, 1.57, pale);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 8; j++)
      B(0.093 + 0.194 * j, 1.767, side * 0.731, 0.021, 0.144, 0.068, pale);
    B(0.826, 1.688, side * 0.747, 1.475, 0.035, 0.085, steel);
    B(1.104, 1.932, side * 0.667, 0.324, 0.115, 0.131, steel, 2);
    B(0.832, 2.015, side * 0.656, 0.024, 0.293, 0.022, dark);
    B(
      0.832,
      2.154,
      side * 0.656,
      0.051,
      0.036,
      0.051,
      side > 0 ? 0xee542d : 0x46d395,
    );
    for (let j = 0; j < 3; j++) {
      B(
        -0.326 - 0.138 * j,
        1.6,
        side * 0.597,
        0.076,
        0.284,
        0.023,
        black,
        2,
        0,
        0.164,
        -side * 0.231,
      );
    }
  }
  for (let j = 0; j < 9; j++)
    B(1.52, 1.773, -0.599 + 0.15 * j, 0.065, 0.128, 0.023, pale);
  B(0.48, 2.789, 0, 0.391, 0.088, 0.384, steel, 2);
  B(0.928, 2.028, 0, 0.521, 0.312, 0.562, steel, 2, -0.21);
  P(0.422, 2.19, 0, 0.837, 0.71, 0.872, 0.509, 0.49, paint, 1, -0.055);
  P(0.392, 2.679, 0, 0.51, 0.325, 0.49, 0.29, 0.28, pale, 1);
  C(0.394, 3, 0, 0.033, 0.425, steel);
  B(0.394, 2.94, 0, 0.054, 0.037, 0.48, dark);
  const scanner = part();
  scanner.box(0, 0, 0, 0.094, 0.08, 0.635, dark, 2);
  mount(g, scanner, "scanner", 0.394, 3.15);
  for (let i = 0; i < 2; i++) {
    const x = -0.275 - i * 0.458;
    P(x, 1.503, 0, 0.45, 0.616, 1.273, 0.372, 0.786, steel, 1, -0.12);
    B(x - 0.12, 1.813, 0, 0.373, 0.061, 0.792, dark, 2);
  }
  P(-2.725, 0.997, 0, 1.12, 0.586, 1.72, 1.015, 1.55, paint, 1, 0.044);
  C(-2.86, 1.372, 0, 0.219, 0.181, pale);
  B(-2.86, 1.536, 0, 0.218, 0.18, 0.57, steel, 2);
  for (const s of [-1, 1]) {
    B(-3.261, 0.972, s * 0.383, 0.048, 0.48, 0.682, steel, 10);
    B(-2.65, 1.023, s * 0.825, 0.47, 0.121, 0.049, dark, 2);
    B(
      0.894,
      1.473,
      s * 0.744,
      0.479,
      0.387,
      0.036,
      0x697a83,
      1,
      0,
      0,
      -s * 0.216,
    );
    B(1.487, 1.46, s * 0.325, 0.052, 0.318, 0.52, steel, 1, -0.38);
    B(0.432, 2.23, s * 0.356, 0.41, 0.297, 0.048, steel, 1, 0, 0, -s * 0.257);
    B(0.337, 2.59, s * 0.39, 0.304, 0.044, 0.422, pale);
    add(ball, 0.312, 2.682, s * 0.478, 0.184, 0.189, 0.184, ivory);
    B(-0.417, 1.357, s * 0.77, 0.449, 0.22, 0.048, dark, 2);
    C(-0.723, 1.618, s * 0.65, 0.022, 0.646, steel);
    B(1.088, 1.175, s * 0.831, 0.373, 0.073, 0.051, team);
    B(-1.538, 0.88, s * 0.812, 0.547, 0.092, 0.044, steel, 2);
    B(-1.54, 1.056, s * 0.68, 1.18, 0.02, 0.018, ivory);
    B(-4.15, 0.73, s * 0.653, 1.64, 0.013, 0.032, ivory);
  }
  C(1.671, 1.326, 0, 0.183, 0.168, steel);
  add(ball, 1.668, 1.472, 0, 0.243, 0.221, 0.243, ivory);
  const gun = part();
  gun.can(0, 0.035, 0, 0.339, 0.117, steel);
  gun.slope(0, 0.19, 0, 0.621, 0.318, 0.614, 0.396, 0.389, pale, 1, -0.08);
  gun.box(0.517, 0.249, 0, 0.786, 0.065, 0.065, dark, 0, 0.1);
  gun.box(0.767, 0.273, 0, 0.237, 0.079, 0.078, steel, 0, 0.1);
  mount(g, gun, "bowGun", 3.72, 0.72);
  add(hoop, -4.174, 0.744, 0, 0.519, 0.519, 0.519, ivory, 0, 0, 0, pi / 2);
  B(-4.174, 0.753, 0, 0.043, 0.01, 0.486, ivory);
  for (const s of [-1, 1])
    B(-4.174, 0.749, s * 0.211, 0.468, 0.01, 0.039, ivory);
  B(-4.174, 0.73, 0, 1.634, 0.011, 1.43, 0x495862, 12);
  B(-4.973, 0.845, 0, 0.02, 0.264, 0.02, pale);
  B(-5.062, 0.917, 0, 0.164, 0.116, 0.025, team);
}

function helicopter(b, g, part, team, fit) {
  const { box: B, can: C, add } = b;
  const kind = fit.rotor,
    coax = kind === "kamov";
  const heavy = ["merlin", "king", "hip"].includes(kind),
    small = ["lynx", "dauphin"].includes(kind);
  const paint = {
    z20: 0x8d9fa6,
    hawk: 0x8d979d,
    kamov: 0x84969c,
    lynx: 0x7c8993,
    hip: 0x6e817f,
    merlin: 0x748489,
    king: 0x697b83,
    nh90: 0x879599,
    dauphin: 0x879497,
  }[kind];
  const y = 2.34,
    w = coax ? 0.526 : heavy ? 0.51 : small ? 0.354 : 0.431;
  const h = coax ? 0.609 : heavy ? 0.526 : small ? 0.363 : 0.453;
  const tail = coax ? -1.94 : heavy ? -3.29 : small ? -2.39 : -2.736;
  const nose = heavy ? 1.92 : coax ? 1.45 : small ? 1.42 : 1.68;
  const profile = [
    [-1.25, 0.18, 0.08, 0.074],
    [-1.14, 0.084, 0.65, 0.62],
    [-0.79, 0.015, 0.91, 0.94],
    [-0.32, 0, 0.986, 1],
    [0.31, 0, 1, 1],
    [0.64, -0.02, 0.95, 0.94],
    [0.76, -0.071, 0.789, 0.859],
    [0.858, -0.131, 0.562, 0.669],
    [0.956, -0.178, 0.338, 0.483],
    [1, -0.183, 0.158, 0.226],
    [1.008, -0.183, 0, 0],
  ];
  skin(
    b,
    profile.map(([x, a, r, d]) => [x < 0 ? x : x * nose, y + a, h * r, w * d]),
    paint,
    1,
    16,
  );
  // Wraparound cockpit, window frames and chin-mounted search radar.
  skin(
    b,
    [
      [0.422 * nose, y + 0.114, h * 0.79, w * 1.019],
      [0.637 * nose, y + 0.106, h * 0.82, w * 0.982],
      [0.77 * nose, y + 0.047, h * 0.694, w * 0.906],
      [0.868 * nose, y - 0.046, h * 0.533, w * 0.744],
      [0.918 * nose, y - 0.099, h * 0.281, w * 0.606],
    ],
    0x132f42,
    4,
    20,
  );
  B(
    nose * 0.773,
    y + 0.125 + h * 0.25,
    0,
    nose * 0.436,
    0.04,
    0.038,
    pale,
    0,
    -0.677,
  );
  B(nose * 0.849, y + 0.19, 0, nose * 0.131, 0.023, 0.024, dark, 0, -0.544);
  B(nose * 0.525, y + h * 0.926, 0, 0.414, 0.048, 0.5, paint);
  add(ball, nose * 0.76, y - 0.367, 0, 0.528, 0.27, 0.518, pale);
  C(nose * 0.76, y - 0.463, 0, 0.187, 0.039, steel);
  add(ball, nose * 0.97, y - 0.298, 0, 0.187, 0.198, 0.21, dark);
  B(nose * 0.982, y - 0.278, 0.063, 0.101, 0.073, 0.075, glass);
  const top = y + h,
    tailH = coax ? 0.324 : 0.725;
  skin(
    b,
    [
      [tail - 0.104, y + tailH * 0.41, 0.033, 0.039],
      [tail + 0.082, y + tailH * 0.39, 0.114, 0.094],
      [-1.47, y + 0.175, 0.198, 0.151],
      [-0.879, y + 0.037, h * 0.77, w * 0.789],
    ],
    paint,
    1,
  );
  for (const s of [-1, 1]) {
    B(
      0.644 * nose,
      y + 0.126,
      s * w * 0.943,
      0.04,
      0.407,
      0.044,
      pale,
      0,
      -0.158,
    );
    B(
      0.78 * nose,
      y + 0.097,
      s * w * 0.884,
      0.036,
      0.342,
      0.037,
      steel,
      0,
      -0.56,
      -s * 0.084,
      -s * 0.19,
    );
    B(0.515 * nose, y - 0.141, s * w * 0.871, nose * 0.289, 0.019, 0.061, pale);
    B(0.27, y + h * 0.02, s * (w + 0.042), 0.118, 0.032, 0.029, ivory);
    B(-0.686, y + 0.073, s * w * 0.867, 0.137, 0.245, 0.061, glass, 4);
    B(0.42 * nose, y + 0.103, s * w * 0.986, 0.029, 0.423, 0.042, steel);
    B(0.027, y + 0.003, s * w * 0.965, 0.978, 0.613, 0.044, steel, 1);
    B(0.04, y + 0.003, s * w * 0.991, 0.926, 0.578, 0.041, paint);
    for (let i = 0; i < 2; i++)
      B(
        -0.167 + i * 0.424,
        y + 0.096,
        s * w * 1.034,
        0.305,
        0.209,
        0.033,
        glass,
        4,
      );
    B(-0.323, y - 0.076, s * w * 1.046, 0.144, 0.022, 0.035, dark);
    B(-0.058, y - 0.282, s * w * 1.03, 0.93, 0.028, 0.049, pale);
    add(
      tube,
      -0.213,
      top - 0.022,
      s * w * 0.567,
      0.17,
      0.974,
      0.17,
      paint,
      1,
      pi / 2,
    );
    add(
      tube,
      0.284,
      top - 0.022,
      s * w * 0.567,
      0.149,
      0.034,
      0.143,
      black,
      2,
      pi / 2,
    );
    add(
      tube,
      -0.736,
      top + 0.019,
      s * w * 0.592,
      0.129,
      0.332,
      0.13,
      dark,
      0,
      pi / 2 - 0.129,
    );
    add(
      tube,
      -0.916,
      top + 0.046,
      s * w * 0.592,
      0.099,
      0.025,
      0.096,
      black,
      0,
      pi / 2 - 0.129,
    );
    // Pylons and paired lightweight stores.
    const z = w + 0.23;
    B(-0.105, y - 0.202, s * (w + 0.101), 0.285, 0.063, 0.498, steel);
    B(-0.105, y - 0.283, s * z, 0.344, 0.142, 0.058, dark);
    add(tube, -0.08, y - 0.386, s * z, 0.086, 0.96, 0.086, 0xb6c2b8, 0, pi / 2);
    add(tube, 0.284, y - 0.386, s * z, 0.09, 0.045, 0.09, 0xdba14a, 0, pi / 2);
    add(ball, 0.4, y - 0.386, s * z, 0.2, 0.17, 0.17, dark);
    B(-0.49, y - 0.386, s * z, 0.125, 0.248, 0.042, steel);
    B(-0.49, y - 0.386, s * z, 0.125, 0.04, 0.256, steel);
    const gearX = coax ? 0.8 : 0.559;
    B(
      gearX,
      y - h * 0.826,
      s * w * 0.936,
      0.055,
      0.435,
      0.06,
      steel,
      0,
      0.235,
      0,
      -s * 0.308,
    );
    C(
      gearX + 0.051,
      y - h - 0.148,
      s * (w + 0.092),
      0.131,
      0.099,
      black,
      7,
      pi / 2,
    );
    C(
      gearX + 0.051,
      y - h - 0.148,
      s * (w + 0.15),
      0.052,
      0.025,
      steel,
      0,
      pi / 2,
    );
    B(-0.866, y - 0.128, s * w * 0.908, 0.213, 0.086, 0.083, team);
    B(-0.988, y + 0.003, s * w * 0.842, 0.123, 0.035, 0.035, ivory);
    B(-0.873, top + 0.093, s * w * 0.32, 0.046, 0.201, 0.041, steel);
    add(
      ball,
      -0.849,
      top + 0.195,
      s * w * 0.32,
      0.071,
      0.055,
      0.071,
      s > 0 ? 0xfa3e24 : 0x48cc99,
    );
    if (coax || heavy) {
      add(ball, -0.694, y - 0.269, s * w * 1.09, 0.81, 0.231, 0.213, paint);
      B(-0.764, y - 0.419, s * w * 1.06, 0.05, 0.353, 0.064, steel);
      C(-0.764, y - h - 0.128, s * w * 1.07, 0.116, 0.09, black, 7, pi / 2);
    }
  }
  B(0.33, y + 0.312, w + 0.145, 0.14, 0.092, 0.304, steel);
  C(0.325, y + 0.178, w + 0.269, 0.047, 0.188, dark);
  C(-0.486, y - h - 0.042, 0, 0.169, 0.185, steel, 2);
  C(-0.486, y - h - 0.121, 0, 0.14, 0.055, dark);
  // The cable and transducer descend independently of the fuselage.
  const winch = part(),
    pod = part();
  winch.can(0, -0.5, 0, 0.014, 1, steel);
  pod.can(0, 0, 0, 0.098, 0.27, dark, 2);
  pod.can(0, 0.078, 0, 0.102, 0.05, 0xffbc42);
  pod.can(0, -0.118, 0, 0.101, 0.041, pale);
  mount(g, winch, "sonarCable", -0.486, y - h - 0.13).visible = false;
  mount(g, pod, "transducer", -0.486, y - h - 0.13).visible = false;
  const hub = top + 0.298;
  C(0, top + 0.084, 0, 0.073, coax ? 0.86 : 0.48, steel);
  const blade = coax ? 3 : kind === "z20" || heavy ? 5 : 4,
    r = coax ? 2.56 : heavy ? 3.11 : small ? 2.228 : 2.739;
  for (let j = 0; j < (coax ? 2 : 1); j++) {
    const rotor = part();
    rotor.can(0, 0, 0, 0.189, 0.104, steel);
    rotor.can(0, 0.054, 0, 0.104, 0.045, black);
    for (let i = 0; i < blade; i++) {
      const a = (2 * pi * i) / blade + j * 0.52;
      const line = (d, length, width, tint, dy = 0) =>
        rotor.box(
          d * Math.cos(a),
          dy,
          -d * Math.sin(a),
          length,
          0.027,
          width,
          tint,
          0,
          0,
          a,
        );
      line(0.194, 0.335, 0.053, steel);
      line((r + 0.26) / 2, r - 0.26, 0.125, dark);
      line(r - 0.093, 0.094, 0.126, 0xeab348, 0.005);
      line(r - 0.019, 0.038, 0.126, ivory, 0.005);
    }
    mount(g, rotor, "rotor", 0, hub + 0.219 * j).userData.direction = j
      ? -1
      : 1;
  }
  if (coax) {
    B(tail + 0.06, y + 0.134, 0, 0.372, 0.064, 1.895, paint, 1);
    for (const s of [-1, 1]) {
      B(tail, y + 0.323, s * 0.823, 0.341, 0.858, 0.049, paint, 1, 0.174);
      B(tail - 0.061, y + 0.704, s * 0.823, 0.351, 0.08, 0.057, team);
    }
  } else {
    B(tail + 0.263, y + 0.267, 0, 0.313, 0.051, 1.331, paint, 1);
    B(tail, y + 0.554, 0, 0.322, 0.876, 0.093, paint, 1, 0.373);
    B(tail - 0.119, y + 0.902, 0, 0.326, 0.087, 0.103, team, 0, 0.373);
    B(tail + 0.58, y + 0.242, 0, 0.121, 0.244, 0.235, team, 0, 0.037);
    C(tail - 0.089, y + 0.76, 0.09, 0.079, 0.228, steel, 1, pi / 2);
    const tailRotor = part();
    if (kind === "dauphin")
      add(hoop, tail - 0.09, y + 0.76, 0.131, 0.412, 0.412, 0.412, pale);
    const blades = kind === "dauphin" ? 10 : 4;
    for (let i = 0; i < blades; i++) {
      const a = (i * 2 * pi) / blades;
      tailRotor.box(
        0.199 * Math.cos(a),
        0.199 * Math.sin(a),
        0,
        0.396,
        0.054,
        0.025,
        black,
        0,
        a,
      );
      tailRotor.box(
        0.373 * Math.cos(a),
        0.373 * Math.sin(a),
        0.008,
        0.047,
        0.055,
        0.032,
        ivory,
        0,
        a,
      );
    }
    mount(g, tailRotor, "tail", tail - 0.089, y + 0.76, 0.2);
    if (!heavy) {
      B(-1.395, y - 0.183, 0, 0.048, 0.649, 0.053, steel, 0, -0.314);
      C(-1.496, y - 0.487, 0, 0.114, 0.087, black, 7, pi / 2);
    }
  }
}
export function maritimeModel(b, g, k, team, fit, part) {
  if (k === 52) submarine(b, fit, team);
  if (k === 53) helicopter(b, g, part, team, fit);
  if (k === 54) destroyer(b, g, part, team);
}
