import * as T from "three";

// The unit forward axis is +X. Rigid details are baked by models.batch.
// Projected deck and wing polygons share the game's texture atlas.
const plate = 1,
  vent = 2,
  glass = 4,
  tyre = 7,
  camo = 8,
  wheel = 10,
  deck = 12,
  id = 13;
const steel = 0x373c3a,
  rubber = 0x252724,
  pale = 0xe0e1cf,
  amber = 0xffb445;
export function profile(part, outline, y, thickness, color, tile = plate) {
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, z)));
  const geom = new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
  });
  geom.rotateX(Math.PI / 2);
  geom.computeBoundingBox();
  const pos = geom.attributes.position,
    uv = geom.attributes.uv;
  const { min, max } = geom.boundingBox;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(
      i,
      (pos.getX(i) - min.x) / (max.x - min.x),
      (pos.getZ(i) - min.z) / (max.z - min.z),
    );
  }
  part.add(geom, 0, y, 0, 1, 1, 1, color, tile);
  geom.dispose();
}

import { fighter, identity } from "./jets.js";
export { fighter } from "./jets.js";
export { mainTank } from "./armor.js";
// Island layout, bow, deck width, funnel arrangement, bridge and turret layout.
const shipyard = {
  cn: [0.14, "ski", 1.03, 2, 1.06, 3],
  us: [-1.29, "angle", 1.14, 2, 0.91, 3],
  de: [-0.6, "angle", 0.97, 1, 1.03, 2],
  ru: [0.55, "ski", 1.11, 2, 1.2, 3],
  kp: [-0.8, "straight", 0.89, 1, 0.87, 2],
  af: [-0.23, "ski", 0.943, 1, 1.13, 3],
  eu: [-0.89, "split", 1.04, 2, 1.11, 3],
  in: [-0.14, "ski", 1.077, 2, 1.16, 2],
  saUnion: [-1.146, "straight", 1.005, 1, 0.95, 3],
  gb: [-0.02, "split", 1.106, 2, 1.19, 4],
  fr: [0.867, "angle", 0.994, 1, 1.08, 4],
  il: [-0.62, "straight", 0.947, 1, 1.17, 3],
  ir: [0.61, "ski", 0.96, 2, 0.918, 2],
  sa: [-0.2, "angle", 1.078, 1, 1.08, 3],
  ae: [0.5, "split", 0.978, 2, 1.067, 4],
  br: [-0.49, "angle", 1.02, 2, 0.965, 2],
  ar: [-0.881, "straight", 0.934, 1, 1.014, 2],
  jp: [0.031, "straight", 1.04, 3, 1.345, 3],
  kr: [-0.734, "angle", 1.083, 2, 0.978, 3],
  tr: [-0.47, "ski", 0.975, 2, 1.026, 3],
  pk: [-0.311, "straight", 0.942, 1, 0.93, 2],
  au: [0.274, "ski", 1.02, 2, 0.958, 2],
  eg: [0.511, "straight", 0.918, 2, 1.14, 3],
  za: [-0.975, "ski", 0.912, 1, 0.99, 2],
};
export function capitalShip(b, g, n, k, team, part, fit) {
  const carrier = k === 37;
  const { box: B, can: C, slope: S } = b;
  const yard = identity(n);
  const [island, bow, beam, stacks, bridge, defaultBarrels] = shipyard[yard];
  const battery = fit?.battery,
    barrels = battery?.barrels ?? defaultBarrels;
  // Distinct superstructures read even when the guns have turned broadside.
  const integrated = ["cn", "kr", "il", "tr", "ae"].includes(yard);
  const lattice = ["us", "br", "ar", "au", "sa"].includes(yard);
  const castle = ["gb", "fr", "eu", "de", "in"].includes(yard);
  const terraces = ["jp", "kp", "ru"].includes(yard);
  const planks = lattice
    ? 0xae987b
    : castle
      ? 0x89877c
      : integrated
        ? 0x74858e
        : 0x9ea4a2;
  const hull = new T.Color(0x5e686d).lerp(new T.Color(n.paint), 0.22).getHex(),
    trim = 0x9ea4a2,
    side = carrier ? beam : 0.85 * beam;
  const form = [
    [4.35 + (bridge - 1), 0],
    [3.77, -0.52 * beam],
    [2.53, -side],
    [-3, -side],
    [-4.04, -0.66],
    [-4.04, 0.66],
    [-3, side],
    [2.53, side],
    [3.77, 0.52 * beam],
  ];
  profile(b, form, 0.48, 0.54, hull);
  profile(b, form, 0.112, 0.09, team);
  profile(b, form, 0.544, 0.065, carrier ? trim : planks, deck);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 13; i++)
      B(
        -2.84 + i * 0.422,
        0.342,
        (side + 0.012) * s,
        0.18,
        0.064,
        0.029,
        i % 3 ? steel : amber,
      );
    for (const x of [-2.82, -1.31, 0.48, 1.84])
      B(x, 0.53, side * s, 0.5, 0.26, 0.142, trim, plate);
  }
  // Continuous lifelines around the weather deck. The deck edge on the
  // flight deck stays clear for aircraft.
  if (!carrier) {
    for (let j = 0; j < form.length; j++) {
      const [x0, z0] = form[j],
        [x1, z1] = form[(j + 1) % form.length];
      const span = Math.hypot(x1 - x0, z1 - z0),
        yaw = -Math.atan2(z1 - z0, x1 - x0);
      for (const h of [0.66, 0.753])
        B((x0 + x1) / 2, h, (z0 + z1) / 2, span, 0.016, 0.016, trim, 0, 0, yaw);
      const steps = Math.ceil(span / 0.46);
      for (let i = 0; i < steps; i++)
        C(
          x0 + ((x1 - x0) * i) / steps,
          0.647,
          z0 + ((z1 - z0) * i) / steps,
          0.014,
          0.221,
          trim,
        );
    }
    for (const s of [-1, 1]) {
      for (const x of [-2.07, 0.68, 1.91]) {
        C(x, 0.68, s * side * 0.79, 0.08, 0.229, steel, plate);
        C(x, 0.78, s * side * 0.79, 0.123, 0.08, trim);
      }
      B(-3.556, 0.623, s * 0.443, 0.48, 0.083, 0.17, steel, vent);
    }
  }
  if (carrier) {
    if (fit?.samDeck) {
      for (const s of [-1, 1]) {
        B(-2.12, 0.736, s * 1.303, 1.09, 0.341, 0.434, hull, plate);
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 2; j++) {
            const x = -2.53 + i * 0.202,
              z = s * (1.232 + j * 0.171);
            if (yard === "ru") C(x, 0.927, z, 0.073, 0.062, steel);
            else B(x, 0.927, z, 0.163, 0.062, 0.139, steel, plate);
          }
      }
    }
    S(0, 0.71, 0, 7.64, 0.366, 1.7, 8.11, 2.16, hull, vent);
    profile(
      b,
      [
        [4.33, -0.96],
        [3.98, -1.16],
        [1.28, -1.18],
        [
          bow === "angle" ? 1.65 : 0.46,
          bow === "straight" ? -1.18 : -1.47 * beam,
        ],
        [-3.85, bow === "straight" ? -1.18 : -1.47 * beam],
        [-4.263, -1.16],
        [-4.263, 0.884],
        [-3.95, 1.1],
        [3.95, 1.1 * beam],
        [4.33, 0.85],
      ],
      0.935,
      0.15,
      bow === "ski" ? 0x636b65 : bow === "angle" ? 0x454f55 : 0x596369,
      deck,
    );
    for (const z of [-0.72, 0.26]) {
      B(0.01, 0.952, z, 8.1, 0.021, 0.055, pale);
      for (let i = 0; i < 7; i++)
        B(0.62 + i * 0.49, 0.957, z + 0.104, 0.293, 0.018, 0.042, amber);
    }
    for (let i = 0; i < 6; i++)
      B(-3.92 + i * 0.118, 0.955, -0.221, 0.047, 0.022, 0.87, pale);
    if (bow === "angle" || bow === "ski") {
      for (const s of [-1, 1])
        B(
          -0.65,
          0.972,
          -0.553 + s * 0.334,
          6.39,
          0.021,
          0.038,
          pale,
          0,
          0,
          0.155,
        );
      B(-0.65, 0.974, -0.553, 6.39, 0.021, 0.04, amber, 0, 0, 0.155);
    }
    if (bow === "ski" || bow === "split") {
      B(3.54, 1.017, -0.301, 1.57, 0.142, 1.466, trim, deck, 0.137);
      for (const s of [-1, 1])
        B(3.54, 1.095, -0.301 + s * 0.564, 1.54, 0.023, 0.051, amber, 0, 0.137);
    }
    if (bow === "split") {
      S(1.31, 1.348, 0.764, 1.09, 0.808, 0.65, 0.733, 0.471, hull);
      B(1.31, 1.81, 0.764, 0.911, 0.149, 0.612, 0x405463, glass);
      C(1.31, 2.05, 0.764, 0.149, 0.349, pale);
      B(1.31, 1.93, 0.764, 1.039, 0.106, 0.621, trim);
    }
    if (bow === "angle") {
      B(1.31, 0.866, -1.43, 1.523, 0.287, 0.609, hull, plate);
      B(1.31, 1.017, -1.43, 1.477, 0.022, 0.551, trim, deck);
      for (const path of [-0.69, 0.05]) {
        B(2.45, 0.989, path, 3.32, 0.022, 0.063, steel);
        B(2.45, 1.004, path, 3.32, 0.013, 0.016, pale);
        for (let j = 0; j < 4; j++)
          B(3.74 + j * 0.097, 0.987, path + 0.11, 0.057, 0.022, 0.144, pale);
      }
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 13; j++)
        B(
          -3.63 + j * 0.556,
          0.966,
          s < 0 ? -1.05 : 0.52,
          0.172,
          0.025,
          0.056,
          team,
        );
    if (bow === "split") {
      for (const x of [2.42, 3.56]) {
        for (const s of [-1, 1])
          B(x + s * 0.159, 0.97, 0.786, 0.07, 0.028, 0.406, pale);
        B(x, 0.97, 0.786, 0.308, 0.029, 0.057, pale);
      }
    } else if (bow === "angle") {
      for (let i = 0; i < 6; i++)
        B(
          2.59 + i * 0.254,
          0.98,
          0.786,
          0.105,
          0.034,
          0.461,
          pale,
          0,
          0,
          -0.44,
        );
    } else B(3.5, 0.963, 0.655, 0.615, 0.02, 0.619, pale, id);
    for (let i = 0; i < 2; i++) {
      const mini = part();
      fighter(mini, n, 34, team, 0);
      const m = mini.mesh();
      m.name = "deck" + i;
      m.scale.setScalar(0.29);
      m.position.set(-2.62 + i * 1.32, 1.043, -0.14);
      g.add(m);
    }
    for (let i = 0; i < 3; i++) {
      const x = -3.45 + i * 0.89;
      B(x, 0.99, 0.738, 0.72, 0.092, 0.125, trim);
      B(x - 0.08, 1, 0.738, 0.207, 0.036, 0.654, trim, 0, 0, 0.07);
      B(x - 0.29, 1.064, 0.738, 0.153, 0.108, 0.065, team);
    }
  } else {
    // Bow faces +X. The two quadruple mounts on Richelieu both face forward.
    const stations =
      battery?.count === 2
        ? [2.86, 1.51]
        : battery?.count >= 4
          ? [3.06, 1.69, -1.79, -3.09]
          : integrated
            ? [2.63, -1.56, -2.88]
            : [2.68, 1.42, -2.79];
    if (battery?.count === 5) stations.splice(1, 1);
    if (battery?.count >= 5) stations.push(0.43, -0.54);
    for (const [i, x] of stations.entries()) {
      const wing = battery?.count >= 5 && i >= stations.length - 2;
      const z = wing ? (x > 0 ? 1 : -1) * side * 0.94 : 0;
      const raised = !wing && !battery?.level && Math.abs(x) < 2;
      const turret = part();
      for (const z of Array.from(
        { length: barrels },
        (_, j) => (j - (barrels - 1) / 2) * 0.223,
      ))
        turret.box(0.9, 0.23, z, 1.29, 0.095, 0.085, steel, plate, 0.07);
      turret.slope(
        0,
        0.243,
        0,
        0.966,
        0.42,
        barrels === 4 ? 1.12 : 0.901,
        integrated ? 0.51 : castle ? 0.91 : 0.68,
        barrels === 4 ? 0.955 : integrated ? 0.55 : 0.685,
        integrated ? 0x72838b : castle ? 0x535e66 : trim,
        plate,
        -0.093,
      );
      turret.box(-0.277, 0.47, 0, 0.16, 0.04, 0.64, team);
      for (const s of [-1, 1]) {
        turret.box(-0.14, 0.365, s * 0.383, 0.295, 0.163, 0.147, steel, vent);
        turret.can(0.047, 0.475, s * 0.198, 0.105, 0.053, trim, plate);
      }
      const m = turret.mesh();
      m.name = "battery" + i;
      m.position.set(x, raised ? 0.853 : 0.647, z);
      if (wing) m.scale.setScalar(0.64);
      // Cloning reconstructs Euler angles from the quaternion. YXZ keeps
      // aft-facing mounts on the same yaw axis as the aiming animation.
      m.rotation.set(0, x < 0 ? Math.PI : 0, 0, "YXZ");
      g.add(m);
      C(x, 0.636, z, wing ? 0.32 : 0.534, raised ? 0.49 : 0.175, hull, plate);
    }
    if (integrated) {
      // Two elevated aft mounts leave room for a recessed foredeck.
      for (const s of [-1, 1]) {
        B(1.465, 0.598, s * 0.346, 0.866, 0.091, 0.548, steel, vent);
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++)
            B(
              1.16 + i * 0.197,
              0.657,
              s * (0.164 + j * 0.188),
              0.157,
              0.041,
              0.149,
              trim,
            );
        B(-0.618, 1.017, s * 0.466, 0.341, 0.845, 0.315, hull, vent, 0.193);
        B(-0.69, 1.454, s * 0.466, 0.343, 0.109, 0.317, steel, vent, 0.193);
      }
    } else
      for (const x of Array.from({ length: stacks }, (_, i) =>
        battery?.count >= 4 ? -0.68 - i * 0.386 : -1.059 - i * 0.509,
      )) {
        if (castle) {
          B(x, 1.159, 0, 0.36, 1.245, 0.513, 0x4e575c, plate, 0.097);
          B(x - 0.056, 1.696, 0, 0.392, 0.132, 0.533, pale, plate, 0.097);
          B(x - 0.068, 1.842, 0, 0.394, 0.189, 0.52, steel, vent, 0.097);
        } else {
          C(x, 1.072, 0, 0.235, 0.96, hull);
          C(x, 1.548, 0, 0.248, 0.115, steel);
          if (lattice) {
            C(x, 1.626, 0, 0.222, 0.147, trim);
            C(x, 1.74, 0, 0.229, 0.118, steel);
          }
        }
      }
  }
  const x = carrier
      ? bow === "split"
        ? -1.2
        : island
      : integrated
        ? 0.152
        : -0.126 + island * 0.166,
    y = (carrier ? 0.95 : 0.56) + (bridge - 1) * 0.77,
    z = carrier ? 0.817 : 0;
  S(
    x,
    y + 0.316,
    z,
    1.76,
    0.64,
    carrier ? 0.537 : 1.198,
    1.21,
    carrier ? 0.41 : 0.777,
    hull,
    plate,
  );
  B(x, y + 0.72, z, 1.28, 0.227, 0.78, trim);
  B(x, y + 0.858, z, 1.19, 0.152, 0.736, 0x394d55, glass);
  B(x, y + 0.957, z, 1.35, 0.078, 0.829, trim);
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++)
      B(x + i * 0.157, y + 0.847, z + s * 0.376, 0.035, 0.163, 0.037, steel);
    B(x, y + 0.68, z + s * 0.43, 1.49, 0.057, 0.147, hull, plate);
    for (let j = 0; j < 5; j++)
      B(
        x - 0.43 + j * 0.22,
        y + 0.423,
        z + s * (carrier ? 0.23 : 0.493),
        0.13,
        0.079,
        0.102,
        steel,
        vent,
      );
    C(x - 0.55, y + 1.225, z + s * 0.36, 0.022, 0.462, steel);
    C(
      x - 0.55,
      y + 1.447,
      z + s * 0.36,
      0.039,
      0.071,
      s > 0 ? 0xd74d36 : 0x59c897,
    );
  }
  if (!carrier && integrated) {
    S(x, y + 1.405, 0, 1.084, 0.82, 0.802, 0.472, 0.398, hull, plate);
    for (const s of [-1, 1]) {
      B(
        x + 0.069,
        y + 1.309,
        0.353 * s,
        0.599,
        0.422,
        0.051,
        0x263943,
        vent,
        0,
        0,
        -s * 0.243,
      );
      B(x - 0.26, y + 0.683, 0.61 * s, 0.944, 0.179, 0.087, team);
    }
    S(x, y + 1.909, 0, 0.49, 0.275, 0.465, 0.211, 0.214, trim);
    C(x, y + 2.173, 0, 0.042, 0.377, steel);
    B(x, y + 2.318, 0, 0.079, 0.074, 0.812, hull);
  } else if (!carrier && castle) {
    B(x, y + 1.304, 0, 0.763, 0.698, 0.751, 0x56636a, plate);
    B(x, y + 1.411, 0, 0.791, 0.106, 0.781, 0x314045, glass);
    B(x, y + 1.551, 0, 0.934, 0.079, 0.911, trim);
    for (const s of [-1, 1]) {
      C(x + 0.332, y + 1.348, s * 0.378, 0.157, 0.484, trim);
      C(x + 0.332, y + 1.639, s * 0.378, 0.136, 0.12, team);
      B(x - 0.421, y + 1.093, s * 0.74, 0.457, 0.187, 0.607, hull);
    }
    C(x - 0.108, y + 1.893, 0, 0.053, 0.571, steel);
    B(x - 0.108, y + 2.133, 0, 0.227, 0.191, 0.675, trim, vent);
  } else if (!carrier && lattice) {
    for (const s of [-1, 1]) {
      B(
        x - 0.082,
        y + 1.49,
        s * 0.201,
        0.079,
        1.143,
        0.084,
        steel,
        1,
        0.19,
        0,
        -s * 0.32,
      );
      B(
        -1.953,
        1.357,
        s * 0.167,
        0.069,
        1.594,
        0.083,
        hull,
        plate,
        0.129,
        0,
        -s * 0.197,
      );
    }
    for (let j = 0; j < 3; j++)
      B(
        x - 0.066,
        y + 1.25 + j * 0.276,
        0,
        0.522,
        0.089,
        1.206 - j * 0.22,
        hull,
      );
    B(x, y + 2.125, 0, 0.491, 0.227, 0.71, steel, vent);
    B(-2.053, 2.12, 0, 0.322, 0.161, 0.909, trim);
    B(-2.053, 2.308, 0, 0.101, 0.271, 0.692, steel, vent);
    B(x - 0.422, y + 1.141, 0, 0.362, 0.244, 0.494, team);
  } else if (!carrier && terraces) {
    C(x, y + 1.761, 0, 0.225, 1.584, hull);
    for (let j = 0; j < 5; j++) {
      B(
        x,
        y + 1.075 + j * 0.311,
        0,
        1.113 - j * 0.129,
        0.129,
        1.282 - j * 0.143,
        trim,
      );
      B(
        x,
        y + 1.214 + j * 0.311,
        0,
        0.69 - j * 0.066,
        0.144,
        0.734 - j * 0.07,
        j === 2 ? team : hull,
        vent,
      );
    }
    C(x, y + 2.769, 0, 0.048, 0.623, steel);
  } else {
    B(x - 0.341, y + 1.167, z, 0.373, 0.38, 0.378, team, plate);
    C(x, y + 1.403, z, 0.048, 0.973, steel);
    B(x, y + 1.644, z, 0.09, 0.056, 0.819, trim);
    B(x, y + 1.87, z, 0.102, 0.31, 0.567 * beam, hull, vent);
  }
  if (!carrier) {
    for (const s of [-1, 1]) {
      for (const i of integrated ? [-1, 1] : [-1, 0, 1]) {
        const at = i * (lattice ? 0.779 : 0.54),
          offset = s * side * 0.864;
        C(at, 0.729, offset, lattice ? 0.189 : 0.14, 0.293, trim);
        if (lattice || castle) {
          B(at, 0.905, offset, 0.32, 0.168, 0.285, hull, plate);
          B(at, 0.946, offset + 0.183 * s, 0.068, 0.066, 0.36, steel);
        }
      }
      B(-0.37, 0.574, 0.72 * s, 2.56, 0.06, 0.113, n.paint, deck);
    }
    if (bridge > 1.03 && !integrated && !castle && !lattice && !terraces) {
      B(x, y + 1.219, z, 0.758, 0.134, 0.838, trim);
      B(x, y + 1.396, z, 0.495, 0.241, 0.396, hull, plate);
    }
  }
  if (carrier || !integrated) C(x + 0.391, y + 1.146, z, 0.147, 0.271, pale);
}
