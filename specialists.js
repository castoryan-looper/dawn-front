import { Group } from "three";
import { loft } from "./silhouette.js";
import { identity } from "./jets.js";
import { loadAsset } from "./blender.js";
import { teams } from "./reinforcements.js";
const black = 0x202928,
  metal = 0x404b4b;
// National kit: headwear, pack, turret sensor and rotorcraft tail.
const gear = {
  cn: [0, 2, 1, 1],
  us: [1, 3, 2, 0],
  ru: [3, 1, 3, 3],
  kp: [4, 0, 0, 2],
  af: [2, 3, 2, 2],
  eu: [1, 1, 0, 1],
  in: [4, 2, 1, 0],
  saUnion: [3, 2, 1, 1],
  gb: [2, 2, 2, 2],
  fr: [3, 3, 3, 2],
  de: [1, 0, 1, 0],
  il: [4, 3, 2, 3],
  ir: [1, 2, 1, 3],
  sa: [0, 3, 3, 1],
  ae: [4, 1, 2, 2],
  br: [2, 1, 3, 3],
  ar: [0, 1, 1, 0],
  jp: [0, 0, 0, 0],
  kr: [3, 0, 0, 2],
  tr: [2, 0, 0, 2],
  pk: [1, 4, 1, 3],
  au: [3, 4, 1, 0],
  eg: [2, 4, 0, 1],
  za: [0, 4, 0, 1],
};
function operator(n, k, team, part, kit) {
  const [lens, pack] = kit,
    tint = k === 41 ? 0x26362f : k === 42 ? 0x39353d : n.paint;
  const g = loadAsset(n.style, 14, tint, team, metal),
    b = part(),
    B = b.box,
    C = b.can;
  // Retain the articulated limb hierarchy while adding separate personalised gear.
  const body = g.getObjectByName("body");
  const id = identity(n),
    [helmet, rig] = gear[id];
  if (k !== 42) {
    if (helmet === 0) {
      B(0.187, 1.692, 0, 0.146, 0.068, 0.31, tint, 8);
      B(0.143, 1.763, 0, 0.102, 0.059, 0.177, team);
    }
    if (helmet === 1)
      for (const s of [-1, 1])
        B(0.205, 1.683, s * 0.073, 0.199, 0.093, 0.108, metal, 2);
    if (helmet === 2) {
      C(-0.011, 1.644, 0, 0.271, 0.041, tint, 8);
      C(-0.011, 1.691, 0, 0.203, 0.11, n.paint, 8);
    }
    if (helmet === 3) {
      B(0.04, 1.718, 0, 0.261, 0.111, 0.31, metal);
      B(0.19, 1.624, 0, 0.128, 0.16, 0.295, lens, 4);
    }
    if (helmet === 4) {
      C(-0.042, 1.658, 0, 0.229, 0.22, n.paint, 8);
      B(0, 1.737, 0, 0.422, 0.061, 0.116, team);
    }
  }
  for (let i = 0; i <= rig; i++)
    B(-0.12 + i * 0.067, 1.006, -0.207, 0.056, 0.185, 0.095, metal, 1);
  if (k === 38) {
    B(0.083, 1.52, -0.38, 1.44, 0.201, 0.208, n.paint, 8, 0.225);
    for (const x of [-0.473, 0.61])
      B(x, 1.52 + x * 0.224, -0.31, 0.104, 0.241, 0.248, black, 1, 0.225);
    B(-0.263, 1.246, 0.08, 0.211, 0.715, 0.356, n.paint, 8);
    B(0.699, 1.68, -0.31, 0.158, 0.179, 0.141, team, 1, 0.235);
  }
  if (k === 40) {
    for (const s of [-1, 1]) {
      C(-0.309, 1.163, 0.292 * s, 0.169, 0.794, metal, 1);
      C(-0.307, 1.48, 0.292 * s, 0.18, 0.224, team);
      C(-0.308, 0.792, 0.292 * s, 0.164, 0.129, black);
      B(
        -0.302,
        1.38,
        0.543 * s,
        0.326,
        0.129,
        0.416 + pack * 0.059,
        tint,
        1,
        0,
        0.41 * s,
      );
      const flame = part();
      flame.slope(0, -0.18, 0, 0.032, 0.374, 0.032, 0.218, 0.217, 0xff842d);
      flame.can(0, -0.038, 0, 0.097, 0.127, 0xffeb8c);
      const trail = flame.mesh();
      trail.name = "boost";
      trail.position.set(-0.31, 0.722, s * 0.292);
      g.add(trail);
      g.getObjectByName("thigh" + s).rotation.z = 0.42 + s * 0.132;
      g.getObjectByName("shin" + s).rotation.z = -0.96;
    }
  }
  if (k === 41) {
    const diver = id === "us",
      alpine = id === "cn";
    if (diver) {
      // Rebreather, twin bottles and a low-profile hood.
      C(-0.03, 1.658, 0, 0.214, 0.18, black);
      B(0.207, 1.486, 0, 0.154, 0.112, 0.157, metal);
      for (const s of [-1, 1]) {
        C(-0.334, 1.187, 0.156 * s, 0.137, 0.638, 0x35444c);
        C(-0.334, 1.471, 0.156 * s, 0.124, 0.062, 0xa2c5c2);
        C(-0.334, 1.545, 0.156 * s, 0.065, 0.101, black);
        C(-0.334, 1.164, 0.156 * s, 0.143, 0.143, black);
        B(-0.069, 1.451, s * 0.198, 0.524, 0.069, 0.064, black, 1, -0.109);
        B(0.172, 1.448, s * 0.127, 0.093, 0.067, 0.216, black);
      }
    } else {
      B(-0.255, 1.158, 0, 0.232, 0.502, 0.445, n.paint, 8);
      if (alpine) {
        C(-0.016, 1.701, 0, 0.237, 0.156, 0xadb5a6, 8);
        C(0, 1.655, 0, 0.265, 0.061, 0x646e5a, 8);
        B(-0.275, 1.084, 0, 0.243, 0.356, 0.481, 0xbcc5be, 8);
        B(-0.351, 1.372, 0, 0.219, 0.17, 0.584, 0x737e6a, 8);
        for (let j = -1; j <= 1; j++) {
          B(0.243, 1.702, j * 0.105, 0.204, 0.093, 0.085, black);
          B(0.35, 1.702, j * 0.105, 0.014, 0.063, 0.058, lens, 4);
        }
        B(0.532, 1.282, -0.085, 0.273, 0.093, 0.114, black);
        B(0.976, 1.157, -0.086, 0.311, 0.106, 0.105, black);
      }
    }
    if (!diver) B(-0.285, 1.602, -0.177, 0.028, 0.591, 0.029, black);
    for (let i = 0; i < 3; i++)
      B(0.188, 1.202, (i - 1) * 0.151, 0.143, 0.231, 0.122, 0x3d4b41, 2);
    if (!diver && !alpine)
      for (const s of [-1, 1])
        C(-0.27, 1.234, s * 0.193, 0.08, 0.435, metal, 1);
    B(0.431, 1.152, -0.086, 0.737, 0.138, 0.136, black);
    if (!diver) B(0.832, 1.153, -0.086, 0.25, 0.08, 0.079, metal);
    B(0.413, 1.269, -0.086, 0.183, 0.099, 0.085, metal);
    B(0.308, 1.095, -0.139, 0.127, 0.251, 0.154, black);
    B(0.323, 1.097, 0.07, 0.216, 0.13, 0.245, n.paint, 8);
  }
  if (k === 42) {
    const sidearm = part();
    sidearm.box(0.276, -0.391, -0.019, 0.318, 0.089, 0.082, black, 1);
    sidearm.box(0.162, -0.447, -0.019, 0.074, 0.126, 0.069, metal);
    g.getObjectByName("arm-1").add(sidearm.mesh());
    C(-0.01, 1.728, 0, 0.224, 0.112, team);
    C(-0.018, 1.782, 0.013, 0.217, 0.069, team);
    B(0.185, 1.756, 0.061, 0.033, 0.077, 0.088, 0xffc16f);
    C(-0.205, 1.595, 0, 0.124, 0.243, 0x41291d);
    B(-0.299, 1.354, 0.06, 0.149, 0.423, 0.141, 0x41291d, 1, -0.187);
    B(-0.242, 1.26, 0, 0.121, 0.391, 0.445, n.paint, 8);
    C(-0.006, 1.419, 0, 0.245, 0.097, 0xd39b48);
    B(-0.279, 1.264, -0.173, 0.072, 0.444, 0.112, 0xca753d, 1, 0.318);
    for (let j = 0; j <= helmet; j++)
      B(-0.041 + j * 0.039, 1.417, 0.246, 0.027, 0.041, 0.024, 0xffda7a);
    for (const s of [-1, 1])
      B(-0.061, 0.827, 0.222 * s, 0.147, 0.279, 0.158, black);
  }
  B(0.182, 1.569, 0, 0.093, 0.104, 0.34, lens, 4);
  for (const s of [-1, 1]) {
    B(-0.018, 1.559, s * 0.207, 0.149, 0.209, 0.076, black);
    for (let i = 0; i <= pack % 3; i++)
      B(-0.096, 1.017 + i * 0.089, 0.235 * s, 0.179, 0.068, 0.085, n.paint, 1);
  }
  // Relative to the exported torso pivot.
  const load = b.mesh();
  load.position.copy(body.position).multiplyScalar(-1);
  body.add(load);
  if (k === 40) g.position.y = 2.35;
  return g;
}
export function specialModel(n, k, team, part) {
  const row = teams[identity(n)],
    kit = row.slice(6),
    [lens, pack, blades] = kit;
  const [helm, rack, array, tailKit] = gear[identity(n)];
  if (k !== 39 && k !== 43) return operator(n, k, team, part, kit);
  const g = new Group(),
    b = part(),
    B = b.box,
    C = b.can,
    S = b.slope,
    a = n.paint;
  if (k === 39) {
    const l = 2.46 + 0.093 * pack;
    S(0, 0.551, 0, l, 0.642, 1.26, l - 0.22, 1.044, a, 8);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 0.603,
          end = b.wheel(x, 0.32, 0.309);
        C(x, 0.32, 0.639 * s, 0.31, 0.215, black, 7, Math.PI / 2);
        C(x, 0.32, 0.753 * s, 0.183, 0.036, a, 10, Math.PI / 2);
        end();
      }
      B(0, 0.71, 0.652 * s, l, 0.205, 0.324, a, 8);
      B(0.29, 0.713, 0.822 * s, 0.448, 0.155, 0.048, team);
    }
    B(0.813, 0.926, 0, 0.515, 0.135, 0.818, black, 4);
    const top = part();
    top.can(0, 0.13, 0, 0.567, 0.28, metal, 1);
    for (const s of [-1, 1]) {
      top.box(0, 0.472, s * 0.463, 1.136, 0.343, 0.381, a, 8, 0.355);
      top.box(0.515, 0.666, s * 0.463, 0.167, 0.355, 0.403, team, 1, 0.355);
      for (let i = 0; i < 2; i++)
        top.box(
          0.908,
          0.763,
          s * (0.368 + 0.175 * i),
          0.661,
          0.065,
          0.077,
          black,
          1,
          0.355,
        );
    }
    top.box(-0.41, 0.719, 0, 0.089, 0.771, 0.079, metal);
    const radar = part();
    if (array === 0 || array === 2)
      radar.can(0, 0, 0, 0.356, 0.273, lens, array === 2 ? 2 : 1);
    else radar.box(0, 0, 0, 0.134, 0.382, array === 1 ? 1.012 : 0.767, lens, 2);
    for (let j = 0; j <= helm; j++)
      B(
        -l * 0.387,
        0.994,
        0.16 * (j - helm / 2),
        0.289,
        0.276,
        0.128,
        metal,
        2,
      );
    for (let j = 0; j <= rack; j++)
      B(-0.147 + j * 0.137, 0.884, 0.548, 0.116, 0.157, 0.119, a, 8);
    const tower = top.mesh();
    tower.name = "upper";
    const scanner = radar.mesh();
    scanner.name = "scanner";
    scanner.position.set(-0.404, 1.105, 0);
    tower.add(scanner);
    tower.position.y = 0.856;
    g.add(tower);
  } else {
    const y = 2.11,
      coax = blades === 6,
      long = n.code === "cn",
      apache = n.code === "us",
      d = coax ? 0.511 : 0.344,
      body = long ? 1.915 : apache ? 1.712 : 1.54 + pack * 0.054;
    const shape = (path, c, t = 1, z = 0) =>
      loft(
        b,
        path.map(([x, h, w, r]) => [x, y + h, w, r]),
        c,
        t,
        z,
        10,
      );
    shape(
      [
        [-2.39, 0.17, 0.068, 0.094],
        [-0.726, 0.03, 0.22, 0.175],
        [-0.436, 0.016, d, 0.422],
        [0.56, -0.042, d, 0.444],
        [body, -0.114, 0.129, 0.142],
      ],
      a,
      8,
    );
    shape(
      [
        [0.116, 0.183, d * 0.77, 0.17],
        [0.468, 0.254, d * 0.86, 0.298],
        [1.174, 0.104, d * 0.74, 0.241],
        [body - 0.05, -0.041, 0.131, 0.075],
      ],
      0x263e4b,
      4,
    );
    B(0.87, y + 0.273, 0, 0.088, 0.264, d * 1.764, a, 1, -0.503);
    C(body - 0.172, y - 0.307, 0, 0.177, 0.216, metal);
    B(body + 0.052, y - 0.334, 0, 0.497, 0.067, 0.083, black);
    for (const s of [-1, 1]) {
      B(-0.283, y + 0.245, 0.315 * s, 0.981, 0.32, 0.346, a, 2);
      B(-0.003, y - 0.074, 0.832 * s, 0.517, 0.126, 1.116, a, 8, 0, s * 0.132);
      for (const z of [0.68, 1.103])
        B(0.045, y - 0.232, z * s, 0.737, 0.213, 0.24, metal, 2);
      B(0.02, y, 0.89 * s, 0.341, 0.037, 0.209, team);
      C(0.477, y - 0.479, 0.333 * s, 0.139, 0.089, black, 7, Math.PI / 2);
    }
    S(-2.201, y + 0.372, 0, 0.553, 0.641, 0.154, 0.254, 0.089, a, 1, -0.123);
    B(-2.147, y + 0.307, 0, 0.304, 0.064, 0.898 + tailKit * 0.15, team);
    for (let j = 0; j <= helm; j++)
      B(-1.24 - 0.083 * j, y + 0.132, 0, 0.04, 0.217, 0.196, team);
    for (let j = 0; j <= rack; j++)
      B(-0.174 - 0.131 * j, y + 0.363, 0, 0.089, 0.194, 0.348, metal, 2);
    if (!coax) {
      const tail = part();
      for (let i = 0; i < 2; i++)
        tail.box(0, 0, 0, 0.87, 0.058, 0.038, black, 0, i * 1.571);
      const mesh = tail.mesh();
      mesh.name = "tail";
      mesh.position.set(-2.296, y + 0.499, 0.137);
      g.add(mesh);
    }
    C(0, y + 0.526, 0, 0.052, 0.72, metal);
    for (let i = 0; i < (coax ? 2 : 1); i++) {
      const rotor = part(),
        count = coax ? 3 : blades;
      for (let j = 0; j < count; j++) {
        const angle = (2 * Math.PI * j) / count,
          l = long ? 2.318 : 2.11;
        rotor.box(
          (Math.cos(angle) * l) / 2,
          0,
          (-Math.sin(angle) * l) / 2,
          l,
          0.042,
          0.131,
          black,
          1,
          0,
          angle,
        );
        rotor.box(
          Math.cos(angle) * l,
          0,
          -Math.sin(angle) * l,
          0.142,
          0.047,
          0.134,
          team,
          1,
          0,
          angle,
        );
      }
      const m = rotor.mesh();
      m.name = "rotor";
      m.position.set(0, y + 0.71 + i * 0.157, 0);
      m.userData.direction = i ? -1 : 1;
      g.add(m);
    }
    if (apache) C(0, y + 0.998, 0, 0.271, 0.155, metal);
  }
  g.add(b.mesh());
  return g;
}
