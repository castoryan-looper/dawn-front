// Production landmarks. The silhouette and roof colour encode the service;
// cladding, trim and national flags still identify the owner.
import { architecturalProfile } from "./architecture.js";
const steel = 0x344351,
  dark = 0x192630,
  zinc = 0x9aacb8,
  white = 0xfff9df,
  amber = 0xffb221,
  glass = 0x6797a4,
  concrete = 0xa6a895,
  signs = [-1, 1];

export function productionSite(
  { box: B, can: C, slope: P },
  g,
  nation,
  k,
  team,
  batch,
) {
  const paint = nation.paint,
    style = nation.style;
  const [facade, module, trim] = architecturalProfile(nation);
  B(0, 0.07, 0, 4.32, 0.21, 4.32, steel, 14);
  B(0, 0.18, 0, 4.22, 0.075, 4.22, concrete, 6);
  for (const s of signs) {
    B(0, 0.233, 2.06 * s, 4.15, 0.04, 0.085, zinc, 1);
    B(2.06 * s, 0.233, 0, 0.085, 0.04, 4.15, zinc, 1);
    for (const d of signs) B(1.94 * d, 0.26, 1.94 * s, 0.23, 0.12, 0.23, team);
  }
  const device = (b, x, y, z) => {
    const m = b.mesh();
    m.name = "equipment";
    m.position.set(x, y, z);
    g.add(m);
  };
  const corners = (x, z, w, d, y, h, c) => {
    for (const i of signs)
      for (const j of signs) B(x + i * w, y, z + j * d, 0.101, h, 0.101, c, 1);
  };
  if (k === 17) {
    // Paired barracks, raised chevrons, drill yard and a braced observation tower.
    const green = [0x517b48, 0x3e745d, 0x77854b, 0x608245][style % 4];
    const a = 0.43 + facade * 0.036 + module * 0.009;
    for (const s of signs) {
      const x = -0.57,
        z = 0.89 * s;
      B(x, 0.36, z, 2.71, 0.32, 1.51, steel, 14);
      B(x, 0.9, z, 2.6, 1.0, 1.39, paint, 3);
      B(x, 1.03, z + s * 0.7, 2.53, 0.37, 0.05, glass, 4);
      for (let j = -3; j <= 3; j++)
        B(x + j * 0.358, 0.99, z + s * 0.74, 0.06, 0.61, 0.078, zinc);
      corners(x, z, 1.28, 0.68, 0.89, 1.08, white);
      B(0.745, 0.77, z, 0.09, 1.03, 0.51, dark, 10);
      B(0.863, 1.325, z, 0.39, 0.087, 1.13, team);
      B(0.93, 0.29, z, 0.44, 0.163, 0.76, concrete, 14);
      P(
        x,
        1.4 + 0.41 * Math.tan(a),
        z,
        2.69,
        0.82 * Math.tan(a),
        1.6,
        2.69,
        0.01,
        paint,
        3,
      );
      const ridge = 1.43 + 0.82 * Math.tan(a);
      for (const d of signs) {
        const rz = z + d * 0.413,
          y = 1.43 + 0.407 * Math.tan(a);
        B(x, y, rz, 2.88, 0.12, 1.015, green, 11, 0, 0, d * a);
        for (const j of [-1, 1])
          B(
            x + j * 1.391,
            y + 0.022,
            rz,
            0.09,
            0.14,
            1.03,
            steel,
            1,
            0,
            0,
            d * a,
          );
        // White double stripes follow the slope of both roof faces.
        for (const j of [-0.31, 0.12])
          B(x + j, y + 0.081, rz, 0.155, 0.029, 1.0, white, 0, 0, 0, d * a);
      }
      // Standing seams on both pitches, gutters and a downpipe by the door.
      for (const d of signs) {
        for (let i = -4; i <= 4; i++)
          B(
            x + i * 0.317,
            1.499 + 0.407 * Math.tan(a),
            z + d * 0.413,
            0.026,
            0.032,
            1.002,
            0x667455,
            1,
            0,
            0,
            d * a,
          );
        B(x, 1.396, z + d * 0.865, 2.89, 0.073, 0.069, steel, 1);
      }
      C(0.581, 0.842, z + s * 0.827, 0.044, 1.157, steel, 1);
      B(-1.196, 0.701, z + s * 0.855, 0.745, 0.74, 0.184, 0x595f53, 1);
      for (let i = 0; i < 6; i++)
        B(
          -1.196,
          0.453 + i * 0.091,
          z + s * 0.968,
          0.653,
          0.039,
          0.102,
          zinc,
          1,
          0,
          0,
          s * 0.28,
        );
      B(x, ridge + 0.022, z, 2.92, 0.11, 0.08, green);
      C(-1.44, ridge + 0.136, z, 0.113, 0.32, steel, 1);
      C(-1.44, ridge + 0.312, z, 0.16, 0.064, zinc);
    }
    for (let i = 0; i < 4; i++) {
      B(1.52, 0.255, 0.18 + i * 0.44, 0.85, 0.038, 0.048, white);
      for (const s of signs)
        B(1.52 + s * 0.28, 0.269, 0.23 + i * 0.44, 0.066, 0.017, 0.15, white);
    }
    const x = 1.45,
      z = -1.21;
    corners(x, z, 0.39, 0.39, 1.43, 2.42, steel);
    for (const s of signs)
      for (const d of signs) {
        B(x, 1.42, z + s * 0.39, 0.077, 2.27, 0.086, zinc, 1, d * 0.337);
        B(x + s * 0.39, 1.42, z, 0.086, 2.27, 0.077, zinc, 1, 0, 0, d * 0.337);
      }
    B(x, 2.54, z, 1.28, 0.16, 1.28, dark, 1);
    B(x, 2.76, z, 0.99, 0.35, 0.99, team, 3);
    B(x, 3.11, z, 0.96, 0.4, 0.96, glass, 4);
    corners(x, z, 0.48, 0.48, 3.11, 0.48, white);
    P(x, 3.54, z, 1.36, 0.45, 1.36, 0.32, 0.32, green, 11);
    C(x, 3.9, z, 0.038, 0.44, steel);
    C(x, 4.11, z, 0.07, 0.11, amber);
  } else if (k === 9) {
    // The crane spans the loading bay. Two heat-banded stacks break the skyline.
    const orange = style % 2 ? 0xce7627 : 0xc45924;
    B(-0.63, 0.97, 0, 2.57, 1.53, 3.32, paint, 3);
    B(-0.63, 1.78, 0, 2.74, 0.19, 3.57, steel, 1);
    for (let i = 0; i < 3; i++) {
      const x = -1.53 + i * 0.86;
      B(x, 1.99, 0, 0.79, 0.37, 3.21, glass, 4);
      B(x, 2.17, 0, 0.91, 0.105, 3.43, orange, 11, 0.245);
      // Sawtooth roof with inset north lights, flashing and mullions.
      B(x + 0.054, 2.257, 0, 0.476, 0.046, 2.628, steel, 1, 0.245);
      for (let j = -3; j <= 3; j++)
        B(
          x + 0.047,
          2.283,
          j * 0.368,
          0.393,
          0.023,
          0.328,
          j % 3 ? 0x668188 : 0x4d6268,
          4,
          0.245,
        );
      B(x - 0.421, 2.127, 0, 0.051, 0.051, 3.342, 0x945330, 1, 0.245);
      B(x + 0.39, 2.33, 0, 0.079, 0.042, 3.396, 0xb49267, 1, 0.245);
      for (const s of signs)
        B(x, 2.17, s * 1.7, 0.91, 0.132, 0.069, zinc, 1, 0.245);
    }
    for (const s of signs) {
      const z = s * 1.57;
      B(-0.47, 0.62, z, 2.59, 0.7, 0.53, steel, 2);
      B(-0.47, 1.32, z, 2.73, 0.45, 0.49, glass, 4);
      for (let i = 0; i < 5; i++)
        B(-1.56 + i * 0.54, 1.01, z + s * 0.25, 0.11, 1.48, 0.108, zinc, 1);
      B(-0.35, 1.63, z + s * 0.25, 2.78, 0.17, 0.14, team);
      const x = -1.41,
        h = (s === 1 ? 3.83 : 4.33) + (facade - 2) * 0.085 + module * 0.044;
      C(x, 2.03, z, 0.32, 0.95, dark, 1);
      C(x, (h + 2.3) / 2, z, 0.218, h - 2.3, steel, 3);
      for (const [j, c] of [white, orange, white, orange].entries())
        C(x, h - 0.19 * j, z, 0.23, 0.193, c);
      C(x, h + 0.11, z, 0.253, 0.08, trim);
      C(x, h + 0.153, z, 0.185, 0.01, 0x151419);
      // Stack inspection ladder, safety bands, intake duct and service pipes.
      const top = h - 0.684;
      for (const q of signs)
        B(
          x + 0.277,
          (top + 2.33) / 2,
          z + q * 0.109,
          0.025,
          top - 2.33,
          0.026,
          zinc,
          1,
        );
      for (let cy = 2.418; cy < top; cy += 0.146)
        B(x + 0.28, cy, z, 0.029, 0.028, 0.22, steel, 1);
      for (const dy of [2.56, top - 0.133, top + 0.133])
        C(x, dy, z, 0.246, 0.044, 0x80867b, 1);
      B(-0.535, 1.342, s * 1.858, 0.804, 0.598, 0.2, steel, 1);
      for (let j = 0; j < 6; j++)
        B(
          -0.535,
          1.132 + j * 0.082,
          s * 1.98,
          0.722,
          0.033,
          0.117,
          zinc,
          1,
          0,
          0,
          s * 0.34,
        );
      for (const shift of [0, 0.144]) {
        C(0.279 + shift, 1.099, s * 1.921, 0.046, 1.568, 0x917960, 1);
        for (const dy of [0.621, 1.55])
          C(0.279 + shift, dy, s * 1.921, 0.058, 0.071, steel);
      }
      B(1.28, 0.25, s * 0.63, 1.51, 0.05, 0.125, steel, 1);
      B(1.28, 0.26, s * 0.86, 1.47, 0.043, 0.086, amber);
      B(1.54, 1.46, s * 1.52, 0.17, 2.52, 0.27, orange, 1);
      B(1.54, 0.52, s * 1.52, 0.46, 0.61, 0.48, white, 5);
      B(1.54, 2.76, s * 1.52, 0.43, 0.31, 0.43, steel, 1);
      B(1.54, 2.22, s * 1.21, 0.13, 0.97, 0.13, orange, 1, 0, 0, s * 0.68);
      B(1.54, 2.984, s * 1.72, 0.14, 0.16, 0.14, amber);
    }
    B(0.68, 1, 0, 0.075, 1.43, 2.35, 0x141a1c, 10);
    B(0.726, 1.63, 0, 0.128, 0.343, 2.39, white, 5);
    for (const i of signs)
      B(1.54, 2.72 + i * 0.189, 0, 0.33, 0.102, 3.76, orange, 1);
    for (let j = -4; j <= 4; j++)
      B(
        1.54,
        2.72,
        j * 0.38,
        0.145,
        0.515,
        0.096,
        amber,
        1,
        0,
        0,
        j % 2 ? 0.77 : -0.77,
      );
    // A partially assembled tracked chassis at the doors.
    for (const s of signs) {
      B(1.05, 0.47, s * 0.498, 1.59, 0.411, 0.245, dark, 7);
      for (let j = 0; j < 5; j++)
        C(0.51 + j * 0.286, 0.45, s * 0.63, 0.135, 0.064, zinc, 1, Math.PI / 2);
    }
    P(1.07, 0.715, 0, 1.68, 0.31, 1.08, 1.23, 0.88, paint, 1, -0.19);
    C(0.96, 0.912, 0, 0.35, 0.127, steel, 1);
    C(0.96, 0.98, 0, 0.267, 0.022, dark);
    const b = batch();
    b.box(0, 0, 0, 0.49, 0.32, 0.66, white, 5);
    for (const s of signs) b.can(0, -0.35, s * 0.115, 0.027, 0.56, dark);
    b.box(0, -0.7, 0, 0.19, 0.219, 0.388, orange, 1);
    b.can(0, -0.84, 0, 0.066, 0.145, steel);
    device(b, 1.54, 2.51, 0);
  } else {
    // Ribbed arch hangar, glazed control cab, rotating approach radar and expandable apron.
    const blue = style % 2 ? 0x365f9c : 0x2376a0;
    B(0, 0.247, 0.91, 4.01, 0.066, 1.99, 0x3a4652, 12);
    for (const s of signs) {
      B(0, 0.291, 0.91 + s * 0.881, 3.92, 0.018, 0.047, white);
      for (let j = -4; j <= 4; j++)
        B(
          j * 0.421,
          0.32,
          0.91 + s * 0.927,
          0.094,
          0.081,
          0.072,
          j % 2 ? glass : amber,
        );
      for (let j = -2; j <= 2; j++)
        B(s * 1.69, 0.297, 0.91 + j * 0.276, 0.389, 0.019, 0.141, white);
    }
    for (let j = -3; j <= 3; j++)
      B(j * 0.398, 0.294, 0.91, 0.225, 0.019, 0.049, amber);
    B(-0.57, 0.75, -1.01, 2.73, 1.09, 1.52, paint, 3);
    for (let j = -4; j <= 4; j++) {
      const a = j * 0.31;
      B(
        -0.57 + 1.381 * Math.sin(a),
        1.17 + 0.922 * Math.cos(a),
        -1.01,
        0.466,
        0.142,
        1.78,
        blue,
        11,
        -a * 0.81,
      );
      for (const s of signs)
        B(
          -0.57 + 1.38 * Math.sin(a),
          1.17 + 0.93 * Math.cos(a),
          -1.01 + s * 0.872,
          0.473,
          0.15,
          0.093,
          white,
          1,
          -a * 0.81,
        );
    }
    P(-0.57, 1.676, -1.02, 2.71, 0.837, 1.57, 1.01, 1.57, steel, 3);
    B(-0.57, 0.93, -0.204, 2.186, 1.32, 0.147, dark, 10);
    B(-0.57, 1.596, -0.098, 2.28, 0.163, 0.135, team);
    for (const s of signs)
      B(-0.57 + s * 1.16, 0.92, -0.17, 0.155, 1.361, 0.218, white, 3);
    const x = 1.391,
      z = -1.14;
    P(
      x,
      1.53,
      z,
      1.06 + facade * 0.038,
      2.62,
      1.14 + module * 0.05,
      0.643 + facade * 0.019,
      0.643 + module * 0.025,
      white,
      3,
    );
    B(x, 1.64, z + 0.47, 0.257, 2.756, 0.152, blue, 1);
    C(x, 2.86, z, 0.762, 0.19, steel, 1);
    C(x, 3.09, z, 0.578, 0.35, blue, 1);
    C(x, 3.47, z, 0.636, 0.427, glass, 4);
    for (let i = 0; i < 8; i++)
      C(
        x + Math.sin(i * 0.785) * 0.628,
        3.47,
        z + Math.cos(i * 0.785) * 0.628,
        0.038,
        0.482,
        steel,
      );
    C(x, 3.741, z, 0.732, 0.153, blue, 1);
    C(x, 3.858, z, 0.472, 0.097, white);
    const b = batch();
    b.can(0, 0.163, 0, 0.068, 0.367, steel);
    b.box(0, 0.38, 0, 1.07, 0.255, 0.127, glass, 2);
    b.box(0, 0.528, 0, 1.101, 0.054, 0.141, blue);
    b.can(0.48, 0.606, 0, 0.047, 0.131, amber);
    device(b, x, 3.89, z);
    // Two pairs of alternate stands open in the service lane on upgrade.
    for (let tier = 1; tier <= 2; tier++) {
      const extra = batch();
      for (let i = 2 * tier - 2; i < 2 * tier; i++) {
        const cx = (i - 1.5) * 0.866;
        extra.box(cx, 0.312, 0.458, 0.825, 0.018, 0.746, 0x4a5960, 12);
        extra.box(cx, 0.327, 0.459, 0.552, 0.011, 0.054, amber);
        extra.box(cx, 0.327, 0.621, 0.05, 0.011, 0.358, amber);
        for (const s of signs)
          extra.box(cx + s * 0.39, 0.329, 0.46, 0.028, 0.012, 0.736, white);
        extra.box(cx, 0.331, 0.142, 0.107, 0.06, 0.045, 0x28d5bb);
      }
      const marking = extra.mesh();
      marking.name = "stands" + tier;
      marking.visible = false;
      g.add(marking);
    }
    for (let i = 0; i < 4; i++) {
      const cx = (i - 1.5) * 0.866;
      B(cx, 0.307, 1.35, 0.618, 0.015, 0.053, amber);
      B(cx, 0.31, 1.55, 0.052, 0.013, 0.45, amber);
      for (const side of signs)
        B(cx + side * 0.39, 0.309, 1.35, 0.027, 0.016, 0.82, white);
    }
  }
}
