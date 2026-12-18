import * as T from "three";

// Original low-poly tanker family. The circular sections, swept planform,
// engine spacing and high/low tail are kept in a single instanced material.
export function tanker(
  { box: B, add, slope: P, can: C },
  nation,
  team,
  radar = false,
) {
  const high =
    ["cn", "ru", "pk", "in"].includes(nation.code) ||
    (radar && nation.code === "eg");
  const quad =
    (high && !(radar && nation.code === "eg")) ||
    (radar ? ["us", "fr", "sa"].includes(nation.code) : nation.code === "tr");
  const paint = new T.Color(0xb0bcc1).lerp(new T.Color(nation.paint), 0.32),
    edge = 0x77858a,
    dark = 0x24333b,
    trim = 0xe2e8e7,
    y = 3.4,
    wing = y + (high ? 0.245 : -0.19);
  function loft(x, h, z, profile, color, segments = 18, tile = 1) {
    const geo = new T.LatheGeometry(
      profile.map(([along, radius]) => new T.Vector2(radius, along)),
      segments,
    );
    geo.rotateZ(-Math.PI / 2);
    add(geo, x, h, z, 1, 1, 1, color, tile);
  }
  loft(
    0,
    y,
    0,
    [
      [-2.08, 0.013],
      [-1.81, 0.122],
      [-1.16, 0.284],
      [-0.92, 0.31],
      [1.09, 0.31],
      [1.36, 0.292],
      [1.57, 0.226],
      [1.78, 0.148],
      [1.88, 0.075],
      [1.9, 0],
    ],
    paint,
    24,
  );
  function foil(x, h, z, root, tip, sweep, span, rise) {
    const geo = new T.BoxGeometry(1, 1, 1),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const end = p.getZ(i) * Math.sign(span) > 0;
      p.setXYZ(
        i,
        p.getX(i) * (end ? tip : root) - (end ? sweep : 0),
        p.getY(i) * (end ? 0.035 : 0.135) + (end ? rise : 0),
        p.getZ(i) * Math.abs(span) + span * 0.5,
      );
    }
    geo.computeVertexNormals();
    add(geo, x, h, z, 1, 1, 1, paint, 1);
  }
  P(-1.54, y + 0.501, 0, 0.735, 0.95, 0.095, 0.33, 0.051, paint, 1, -0.301);
  for (const s of [-1, 1]) {
    foil(0.05, wing, 0.19 * s, 1.11, 0.212, 0.955, 2.055 * s, 0.146);
    foil(
      -1.63,
      y + (high ? 0.939 : 0.175),
      0.01 * s,
      0.542,
      0.179,
      0.367,
      0.829 * s,
      0.048,
    );
    B(-1.768, y + 0.759, 0.042 * s, 0.313, 0.128, 0.014, team, 0, 0, 0, 0);
    B(
      1.47,
      y + 0.149,
      0.155 * s,
      0.298,
      0.114,
      0.102,
      dark,
      4,
      -0.193,
      0.42 * s,
    );
    B(0.405, y + 0.043, 0.307 * s, 1.827, 0.027, 0.012, edge);
    B(1.07, y, 0.311 * s, 0.145, 0.25, 0.014, trim, 1);
    for (let i = 0; i < 4; i++)
      B(0.81 - i * 0.29, y + 0.043, 0.311 * s, 0.066, 0.058, 0.015, dark, 4);
    B(
      -0.884,
      wing + 0.156,
      2.202 * s,
      0.26,
      0.09,
      0.046,
      s > 0 ? 0xf23827 : 0x30e1a3,
    );
    B(
      -0.67,
      wing + 0.147,
      1.892 * s,
      0.141,
      0.029,
      0.387,
      team,
      0,
      0,
      0.434 * s,
    );
    for (let i = 0; i < (quad ? 2 : 1); i++) {
      const x = 0.427 - i * 0.409,
        z = (0.787 + i * 0.621) * s,
        h = wing - 0.234 + i * 0.071,
        r = quad ? 0.136 : 0.194;
      B(x - 0.172, h + 0.153, z, 0.46, 0.187, 0.066, edge);
      loft(
        x,
        h,
        z,
        [
          [-0.416, 0.066],
          [-0.31, r * 0.69],
          [-0.12, r * 0.72],
          [-0.08, r],
          [0.22, r],
          [0.266, r * 0.91],
          [0.265, r * 0.76],
        ],
        paint,
      );
      loft(
        x + 0.26,
        h,
        z,
        [
          [-0.012, 0],
          [0, r * 0.77],
        ],
        dark,
        16,
        2,
      );
      loft(
        x + 0.265,
        h,
        z,
        [
          [0, r * 0.26],
          [0.037, 0],
        ],
        edge,
        12,
      );
    }
    if (radar) {
      if (nation.code === "cn")
        for (const offset of [0, 1]) {
          const x = 0.427 - offset * 0.409,
            z = (0.787 + offset * 0.621) * s,
            h = wing - 0.234 + offset * 0.071;
          for (let i = 0; i < 3; i++)
            B(
              x + 0.309,
              h,
              z,
              0.042,
              0.739,
              0.056,
              dark,
              1,
              0,
              0,
              (i * Math.PI) / 3,
            );
        }
      continue;
    }
    // Hose pods with a dark collar at each outlet.
    loft(
      -0.771,
      wing - 0.036,
      s * 1.633,
      [
        [-0.38, 0.034],
        [-0.192, 0.065],
        [0.197, 0.062],
        [0.309, 0],
      ],
      edge,
      12,
    );
    B(-1.076, wing - 0.036, s * 1.633, 0.058, 0.113, 0.109, 0xfcb94b);
  }
  B(1.59, y + 0.105, 0, 0.131, 0.115, 0.286, dark, 4, -0.43);
  if (radar) {
    for (const s of [-1, 1])
      B(-0.517, y + 0.481, 0.19 * s, 0.32, 0.54, 0.071, edge, 1, -0.21);
    if (["tr", "kr", "au"].includes(nation.code)) {
      B(-0.468, y + 0.745, 0, 1.77, 0.147, 0.351, edge, 1);
      B(-0.468, y + 0.835, 0, 1.78, 0.052, 0.36, paint, 1);
    } else {
      const bright = nation.code === "cn";
      C(-0.517, y + 0.76, 0, 0.788, 0.119, bright ? 0xaeb8b9 : dark, 1);
      C(-0.517, y + 0.829, 0, 0.718, 0.046, bright ? 0xb6c3c2 : 0x283036, 1);
      C(-0.517, y + 0.863, 0, 0.573, 0.024, bright ? 0xb6c3c2 : dark, 1);
      C(-0.517, y + 0.878, 0, 0.161, 0.024, edge, 1);
      if (bright)
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3;
          B(
            -0.517 + 0.412 * Math.cos(a),
            y + 0.885,
            -0.412 * Math.sin(a),
            0.548,
            0.013,
            0.026,
            edge,
            0,
            0,
            a,
          );
        }
      else B(-0.517, y + 0.884, 0, 1.414, 0.012, 0.153, trim);
    }
    return;
  }
  B(-1.935, y - 0.221, 0, 1.06, 0.061, 0.067, edge, 1, 0.391);
  B(-2.431, y - 0.427, 0, 0.145, 0.07, 0.079, 0xf5b640);
  B(-2.291, y - 0.342, 0, 0.13, 0.035, 0.388, edge, 1);
  B(0.386, y + 0.333, 0, 0.111, 0.077, 0.029, trim);
}
