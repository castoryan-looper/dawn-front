import * as T from "three";

// Three original silhouettes share a mirrored variable-chord wing builder.
export function bomber({ add, box: B, slope: P }, nation, team) {
  const y = 3.4;
  const flying =
      ["us", "il", "ae", "jp"].includes(nation.code) ||
      (!nation.code && nation.style === 5),
    dart = ["ru", "au", "in", "sa", "de", "tr", "pk"].includes(nation.code);
  const skin = flying ? 0x474e52 : dart ? 0xd4d7d3 : 0x98a6ac;
  const steel = flying ? 0x343a40 : 0x657178;
  function wing(
    s,
    z1,
    z2,
    front1,
    rear1,
    front2,
    rear2,
    h,
    thickness,
    color = skin,
  ) {
    const sheet = new T.BoxGeometry(1, 1, 1),
      p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const end = p.getZ(i) * s > 0;
      const front = p.getX(i) > 0;
      p.setXYZ(
        i,
        end ? (front ? front2 : rear2) : front ? front1 : rear1,
        p.getY(i) * thickness * (end ? 0.61 : 1),
        s * (end ? z2 : z1),
      );
    }
    sheet.computeVertexNormals();
    add(sheet, 0, h, 0, 1, 1, 1, color, 1);
  }
  function tube(profile, z, h, r, paint) {
    const part = new T.LatheGeometry(
      profile.map(([x, w]) => new T.Vector2(w * r, x)),
      20,
    ).rotateZ(-Math.PI / 2);
    add(part, 0, h, z, 1, 1, 1, paint, 1);
  }
  if (flying) {
    const ribs = [
      [0, 1.52, -0.98],
      [0.52, 1.05, -0.46],
      [1.04, 0.57, -1.01],
      [1.53, 0.14, -0.54],
      [2.66, -0.88, -1.17],
    ];
    for (const s of [-1, 1]) {
      for (let i = 1; i < ribs.length; i++) {
        const [z, x, a] = ribs[i - 1],
          [z2, x2, a2] = ribs[i];
        wing(s, z, z2, x, a, x2, a2, y, 0.23 - i * 0.04);
        wing(
          s,
          z,
          z2,
          x,
          a === x ? x : x - 0.047,
          x2,
          x2 - 0.047,
          y + 0.055,
          0.028,
          steel,
        );
      }
      P(
        0.03,
        y + 0.111,
        s * 0.541,
        1.46,
        0.135,
        0.49,
        0.98,
        0.315,
        steel,
        1,
        0.04,
      );
      B(0.55, y + 0.195, s * 0.546, 0.199, 0.048, 0.27, 0x131a20, 2);
      B(-0.73, y + 0.066, s * 0.85, 0.243, 0.02, 0.208, 0x21272d, 2);
      B(-0.691, y + 0.056, 1.86 * s, 0.09, 0.016, 0.353, team, 0, 0, s * 0.75);
    }
    P(0.414, y + 0.103, 0, 1.82, 0.212, 0.744, 0.834, 0.315, skin, 1, 0.13);
    B(0.893, y + 0.219, 0, 0.249, 0.055, 0.319, 0x19232a, 4, -0.12);
    return;
  }
  tube(
    [
      [-2.38, 0.04],
      [-1.81, 0.44],
      [-0.94, 0.88],
      [0.76, 1],
      [1.43, 0.88],
      [1.86, 0.62],
      [2.12, 0.34],
      [2.34, 0],
    ],
    0,
    y,
    0.221,
    skin,
  );
  P(-1.87, y + 0.476, 0, 0.869, 0.91, 0.082, 0.315, 0.045, skin, 1, -0.273);
  P(1.52, y + 0.186, 0, 0.77, 0.154, 0.31, 0.351, 0.23, skin, 1, -0.061);
  for (const s of [-1, 1]) {
    const root = dart ? 0.89 : 0.524;
    wing(s, 0.089, 0.794, root, -0.689, 0.248, -0.858, y, 0.17);
    wing(
      s,
      0.794,
      2.272,
      0.248,
      -0.858,
      dart ? -1.38 : -0.87,
      dart ? -1.632 : -1.147,
      y,
      0.109,
    );
    wing(s, 0.016, 0.993, -1.528, -2.069, -2.015, -2.242, y + 0.215, 0.075);
    B(-2.052, y + 0.71, s * 0.038, 0.278, 0.098, 0.017, team);
    B(
      1.652,
      y + 0.229,
      s * 0.079,
      0.185,
      0.061,
      0.098,
      0x1d2d33,
      4,
      -0.368,
      s * 0.31,
    );
    B(-0.79, y + 0.046, s * 1.856, 0.08, 0.015, 0.276, team, 0, 0, s * 0.47);
    if (dart) {
      B(-0.704, y - 0.158, s * 0.487, 1.61, 0.269, 0.489, steel, 1);
      for (const j of [0.363, 0.601])
        B(-1.52, y - 0.155, s * j, 0.089, 0.189, 0.189, 0x1d262e, 2);
    } else {
      tube(
        [
          [-0.91, 0.081],
          [-0.62, 0.125],
          [0.37, 0.166],
          [0.71, 0.15],
          [0.763, 0.135],
          [0.77, 0.12],
        ],
        s * 0.302,
        y - 0.033,
        1,
        skin,
      );
      B(0.763, y - 0.028, s * 0.301, 0.015, 0.187, 0.185, 0x20272b, 2);
      for (const j of [1.04, 1.39, 1.69]) {
        const x = 0.39 - j * 0.65;
        B(x, y - 0.066, s * j, 0.22, 0.135, 0.036, steel);
        B(x + 0.12, y - 0.16, s * j, 0.714, 0.09, 0.094, 0xb9c7c8, 1);
      }
    }
  }
}
