import { profile } from "./arsenal.js";
import { Color } from "three";
const signs = [-1, 1],
  grey = 0xbac6c4,
  deck = 0x495962,
  glass = 0x142e36,
  white = 0xe9ead8,
  charcoal = 0x23282a,
  gold = 0xffb335;
function attach(g, component, name, x, y, z) {
  const m = component.mesh();
  m.name = name;
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
function deckHelo(part, g, index) {
  const body = part(),
    fan = part();
  const { box: B, slope: P, can: C } = body;
  P(0.06, 0.19, 0, 0.88, 0.26, 0.29, 0.59, 0.25, 0x617268, 1);
  P(0.38, 0.212, 0, 0.25, 0.2, 0.273, 0.14, 0.2, glass, 4, -0.058);
  B(-0.57, 0.252, 0, 0.81, 0.076, 0.076, 0x536353, 1, -0.14);
  B(-0.9, 0.36, 0, 0.117, 0.25, 0.048, 0x536353, 1, -0.28);
  B(-0.786, 0.316, 0, 0.12, 0.04, 0.41, 0x636d66);
  B(0.035, 0.185, 0, 0.153, 0.046, 0.75, 0x7e8584, 1);
  C(0, 0.405, 0, 0.032, 0.192, charcoal);
  for (const s of signs) {
    B(0.07, 0.221, s * 0.14, 0.35, 0.086, 0.026, glass, 4);
    B(0.058, 0.137, s * 0.28, 0.358, 0.085, 0.098, deck);
    B(0.05, 0.038, s * 0.157, 0.635, 0.04, 0.039, charcoal);
    B(0, 0.092, s * 0.123, 0.041, 0.113, 0.038, charcoal);
  }
  for (let n = 0; n < 2; n++)
    fan.box(
      0,
      0,
      0,
      1.67,
      0.014,
      0.041,
      charcoal,
      0,
      0,
      (Math.PI * n) / 2 + index * 0.72,
    );
  const heli = attach(
    g,
    body,
    "deck" + index,
    index ? 1.72 : -1.36,
    1.113,
    -0.47,
  );
  attach(heli, fan, "mainRotor", 0, 0.495, 0);
}
function warship(b, g, k, team, fit, part, paint) {
  const { box: B, can: C, slope: P } = b,
    assault = k === 36,
    supply = k === 56;
  const hull = new Color(0x879ca6).lerp(new Color(paint), 0.19).getHex();
  const L = assault ? 5.23 : supply ? 4.47 : 3.94,
    W = assault ? 1.094 : supply ? 0.94 : 0.78,
    H = assault ? 1.02 : 0.63;
  const shape = [
    [-1, -0.8],
    [-0.89, -1],
    [0.3, -1],
    [0.62, -0.88],
    [0.85, -0.52],
    [1, -0.04],
    [1, 0.04],
    [0.85, 0.52],
    [0.62, 0.88],
    [0.3, 1],
    [-0.89, 1],
    [-1, 0.8],
  ].map(([x, z]) => [L * x, W * z]);
  profile(b, shape, 0.123, 0.21, 0x9d513d);
  profile(b, shape, H, H - 0.12, hull);
  profile(b, shape, H + 0.034, 0.035, deck, 12);
  for (const s of signs) {
    for (let n = 0; n < 13; n++)
      B(
        L * (-0.84 + n * 0.086),
        H - 0.135,
        s * W,
        0.137,
        0.078,
        0.022,
        n % 5 ? glass : gold,
        4,
      );
    B(-L * 0.645, 0.256, s * W, 0.918, 0.083, 0.022, team);
  }
  function windows(x, y, z, length, w) {
    P(x, y, z, length, 0.33, w, length - 0.19, w - 0.16, grey, 1);
    B(x, y + 0.143, z, length - 0.076, 0.118, w - 0.078, glass, 4);
    B(x, y + 0.242, z, length, 0.092, w, grey, 1);
    for (const s of signs)
      for (let i = 1; i <= 5; i++)
        B(
          x + (i / 6 - 0.5) * length,
          y + 0.138,
          z + s * (w / 2 - 0.044),
          0.03,
          0.12,
          0.03,
          grey,
        );
  }
  function radar(x, y, z, width) {
    P(x, y + 0.39, z, 0.326, 0.78, 0.3, 0.168, 0.157, hull);
    C(x, y + 0.794, z, 0.034, 0.364, charcoal);
    const top = part();
    top.box(0, 0, 0, width, 0.152, 0.116, grey, 2);
    top.box(0, 0.075, 0, width, 0.042, 0.126, team);
    attach(g, top, "scanner", x, y + 0.936, z);
  }
  if (assault) {
    // Full length straight flight deck, offset starboard island, paired
    // elevators and six individual landing circles.
    const top = [
      [-5.29, -1.29],
      [4.81, -1.29],
      [5.23, -0.86],
      [5.23, 0.86],
      [4.81, 1.29],
      [-5.29, 1.29],
    ];
    profile(b, top, 1.1, 0.1, 0x59666c, 12);
    for (const s of signs) {
      B(-0.19, 1.11, s * 1.206, 10.02, 0.015, 0.049, white);
      for (let i = 0; i < 7; i++) {
        B(-4.36 + i * 1.388, 0.922, s * 1.147, 0.88, 0.145, 0.276, hull, 1);
        B(-4.36 + i * 1.388, 0.85, s * 1.185, 0.53, 0.232, 0.176, 0x3c4850, 2);
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = -4.42 + i * 1.55;
      for (let j = 0; j < 14; j++) {
        const a = (j * Math.PI) / 7;
        B(
          x + 0.52 * Math.cos(a),
          1.111,
          -0.368 + 0.52 * Math.sin(a),
          0.24,
          0.014,
          0.046,
          white,
          0,
          0,
          Math.PI / 2 - a,
        );
      }
      B(x, 1.117, -0.368, 0.045, 0.014, 0.445, gold);
      for (const s of signs)
        B(x + s * 0.125, 1.117, -0.368, 0.26, 0.014, 0.05, gold);
      B(x, 1.114, 0.333, 0.84, 0.015, 0.045, white);
    }
    for (const x of [-3.73, 3.21])
      B(x, 1.12, 0.731, 1.09, 0.034, 0.646, 0x859496, 12);
    B(-0.22, 1.458, 0.866, 3.62, 0.675, 0.679, hull, 1);
    windows(0.921, 1.922, 0.854, 1.325, 0.8);
    windows(-1.372, 1.811, 0.87, 1.05, 0.724);
    radar(0.42, 2.165, 0.88, 0.865);
    for (const x of [-0.789, -0.28]) {
      P(x, 1.973, 0.902, 0.462, 0.697, 0.528, 0.362, 0.382, grey, 1);
      B(x, 2.32, 0.902, 0.36, 0.102, 0.397, charcoal, 2);
    }
    B(-0.392, 1.517, 1.216, 1.574, 0.113, 0.031, team);
    for (const s of signs) {
      for (const x of [-3.64, -1.25, 1.16]) {
        B(x, 0.558, 1.1 * s, 0.885, 0.345, 0.046, 0x46545d, 2);
        P(x, 0.539, 1.139 * s, 0.565, 0.116, 0.114, 0.77, 0.186, 0xcbc5aa);
        B(x, 0.633, 1.15 * s, 0.464, 0.077, 0.149, hull);
      }
      for (let n = 0; n < 9; n++)
        B(
          -4.89 + n * 0.878,
          1.136,
          1.262 * s,
          0.045,
          0.091,
          0.046,
          n % 3 ? white : gold,
        );
      for (let n = 0; n < 9; n++)
        B(-1.65 + 0.33 * n, 1.516, 0.521, 0.16, 0.082, 0.026, glass, 4);
      C(-4.5, 0.978, s * 1.183, 0.151, 0.23, grey);
    }
    B(-5.233, 0.435, 0, 0.114, 0.687, 1.397, 0x39454d, 2);
    B(-5.309, 0.861, 0, 0.06, 0.069, 1.63, team);
    for (let i = 0; i < 2; i++) deckHelo(part, g, i);
    return;
  }
  if (supply) {
    // Separated forward bridge, transfer gantries, hose reels, aft plant and pad.
    P(1.9, 1.014, 0, 1.64, 0.756, 1.35, 1.36, 1.12, hull, 1);
    windows(1.96, 1.51, 0, 1.388, 1.391);
    radar(1.66, 1.714, 0, 1.05);
    B(-2.34, 1.023, 0, 1.408, 0.796, 1.547, grey, 1);
    B(-2.35, 1.154, 0, 1.423, 0.154, 1.566, team);
    for (const s of signs) {
      P(-2.57, 1.628, s * 0.469, 0.54, 0.572, 0.42, 0.46, 0.365, hull, 1);
      B(-2.57, 1.951, s * 0.469, 0.474, 0.112, 0.379, charcoal, 2);
      B(0.0, 0.72, s * 0.41, 3.14, 0.09, 0.109, gold);
    }
    for (const x of [-1.28, -0.166, 0.79]) {
      B(x, 0.853, 0, 0.555, 0.353, 1.34, 0x708287, 2);
      for (const s of signs) {
        B(x, 1.405, s * 0.574, 0.11, 1.475, 0.119, gold);
        C(x, 1.23, s * 0.678, 0.173, 0.201, 0x303b3a, 7, Math.PI / 2);
        B(x + 0.161, 1.597, s * 0.557, 0.041, 1.265, 0.055, grey, 1, 0.31);
        B(x, 1.841, s * 0.737, 0.126, 0.111, 0.7, gold);
        B(x, 1.621, s * 1.052, 0.035, 0.4, 0.035, charcoal);
      }
      B(x, 2.08, 0, 0.187, 0.091, 1.488, gold);
    }
    B(-3.72, 0.701, 0, 1.447, 0.046, 1.393, 0x53655e, 12);
    B(-3.72, 0.73, 0, 0.056, 0.022, 0.676, white);
    for (const s of signs)
      B(-3.72, 0.73, s * 0.257, 0.596, 0.024, 0.057, white);
    return;
  }
  // Picket ship. The Chinese variant uses two groups of round launcher
  // clusters and four angled array faces. Other navies use rectangular cells.
  const mast = fit.radar === 1 ? 0.27 : 0.45;
  P(mast, 1, 0, 1.52, 0.71, 1.33, 1.256, 1.056, hull, 1);
  windows(mast, 1.49, 0, 1.137, 1.168);
  P(mast - 0.29, 1.938, 0, 0.624, 0.624, 0.638, 0.4, 0.457, hull, 1);
  for (const s of signs) {
    for (const x of [-1, 1])
      B(
        mast + x * 0.545,
        1.27,
        s * 0.468,
        0.415,
        0.37,
        0.13,
        0x576d7a,
        2,
        0,
        -x * s * 0.749,
      );
    B(mast, 0.927, s * 0.649, 1.377, 0.079, 0.049, team);
    P(
      -0.774,
      1.208,
      s * 0.295,
      0.793,
      1.07,
      0.41,
      0.457,
      0.296,
      grey,
      1,
      -0.173,
    );
    B(-0.947, 1.751, s * 0.295, 0.466, 0.111, 0.301, charcoal, 2);
  }
  radar(mast - 0.3, 2.095, 0, fit.radar === 2 ? 1.33 : 1.037);
  B(-2.096, 1, 0, 1.443, 0.749, 1.312, hull, 1);
  B(-2.821, 0.971, 0, 0.031, 0.553, 0.93, deck, 2);
  for (const [x, y, n] of [
    [1.836, 0.682, 3],
    [-1.881, 1.387, 2],
  ]) {
    for (let row = 0; row < n; row++)
      for (const s of signs) {
        const dx = x + 0.346 * (row - (n - 1) / 2);
        if (fit.systems?.roundCells) {
          C(dx, y + 0.049, s * 0.21, 0.167, 0.095, charcoal);
          for (let i = 0; i < 6; i++)
            C(
              dx + 0.104 * Math.sin((i * Math.PI) / 3),
              y + 0.104,
              s * 0.21 + 0.104 * Math.cos((i * Math.PI) / 3),
              0.042,
              0.038,
              grey,
            );
        } else
          for (let i = 0; i < 3; i++)
            B(
              dx,
              y + 0.045,
              s * (0.087 + i * 0.158),
              0.307,
              0.085,
              0.139,
              0x41535b,
              2,
            );
      }
  }
  const gun = part();
  gun.slope(0, 0.104, 0, 0.522, 0.252, 0.498, 0.367, 0.332, grey);
  gun.box(0.333, 0.214, 0, 0.685, 0.059, 0.061, deck, 0, 0.129);
  attach(g, gun, "bowGun", 2.79, 0.68, 0);
}
function rescue(b, k, team, paint) {
  const { box: B, can: C, slope: P } = b;
  const heavy = k === 58,
    tire = heavy ? 0.195 : 0.246,
    length = heavy ? 3.19 : 2.65;
  const body = new Color(paint).lerp(new Color(0x788461), 0.23).getHex();
  P(0, 0.51, 0, length, 0.434, 1.252, length - 0.242, 1.311, body, 8);
  for (const side of signs) {
    const z = side * 0.633;
    if (heavy) B(0, 0.247, z, length, 0.37, 0.32, charcoal, 7);
    for (let i = 0; i < (heavy ? 7 : 4); i++) {
      const x = heavy ? -1.324 + i * 0.441 : -1.017 + i * 0.673;
      const end = b.wheel(x, tire);
      C(x, tire, z, tire, 0.284, charcoal, 7, Math.PI / 2);
      C(x, tire, z + side * 0.128, tire * 0.698, 0.079, body, 10, Math.PI / 2);
      C(x, tire, z + side * 0.157, tire * 0.283, 0.046, deck, 1, Math.PI / 2);
      end();
    }
    B(-0.064, 0.67, z, length - 0.236, 0.123, 0.207, body);
    B(-0.13, 0.691, z + side * 0.105, 0.755, 0.071, 0.025, team);
    B(length / 2, 0.572, side * 0.404, 0.091, 0.121, 0.177, white);
    B(-length / 2, 0.529, side * 0.553, 0.041, 0.105, 0.123, 0xd8401d);
  }
  if (!heavy) {
    P(-0.354, 1.028, 0, 1.774, 0.818, 1.254, 1.664, 1.038, 0xe0e0c6, 1);
    P(0.759, 0.918, 0, 0.925, 0.529, 1.249, 0.54, 0.983, body, 8, -0.075);
    B(1.11, 0.961, 0, 0.097, 0.226, 0.909, glass, 4, 0.475);
    B(0.671, 1.223, 0, 0.194, 0.083, 0.681, 0x3f93be);
    B(-1.236, 0.987, 0, 0.071, 0.69, 0.797, 0x909785, 1);
    for (const s of signs) {
      B(0.752, 0.972, s * 0.561, 0.385, 0.222, 0.083, glass, 4);
      // Green medical marking is visible overhead and on either side.
      B(-0.417, 1.09, s * 0.591, 0.15, 0.519, 0.044, 0x118059);
      B(-0.417, 1.08, s * 0.595, 0.547, 0.148, 0.045, 0x118059);
    }
    B(-0.456, 1.45, 0, 0.205, 0.03, 0.794, 0x128562);
    B(-0.456, 1.451, 0, 0.796, 0.031, 0.205, 0x128562);
  } else {
    P(0.246, 0.969, 0, 1.911, 0.583, 1.325, 1.381, 1.108, body, 8);
    B(-1.151, 0.801, 0, 0.754, 0.211, 1.087, body, 2);
    C(0.624, 1.297, -0.215, 0.232, 0.134, body);
    for (const s of signs) {
      B(0.636, 1.048, s * 0.606, 0.38, 0.154, 0.092, glass, 4);
      B(-0.957, 0.822, s * 0.617, 0.911, 0.2, 0.276, 0x516053);
      B(1.442, 0.346, s * 0.418, 0.601, 0.134, 0.094, deck);
    }
    B(1.741, 0.362, 0, 0.183, 0.658, 1.79, 0x706854, 1, 0.254);
    B(1.802, 0.083, 0, 0.215, 0.099, 1.818, deck);
    C(-0.112, 1.292, 0.315, 0.32, 0.238, deck);
    B(-0.541, 1.71, 0.318, 1.269, 0.237, 0.196, 0xd89529, 1, -0.612);
    B(-1.391, 1.934, 0.318, 0.956, 0.169, 0.172, gold, 1, 0.31);
    B(-1.783, 1.545, 0.317, 0.052, 0.534, 0.04, charcoal);
    C(-1.78, 1.258, 0.318, 0.093, 0.112, gold, 0, Math.PI / 2);
  }
}
export function supportModel(b, g, k, team, fit, part, nation) {
  if (k >= 57) rescue(b, k, team, nation.paint);
  else warship(b, g, k, team, fit, part, nation.paint);
}
