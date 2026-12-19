import { roadRadius } from "./streets.js";
import { air, naval, building, human } from "./rules.js";

// Movement factors for infantry, wheeled and tracked vehicles, followed by
// the fraction of incoming damage taken by infantry. No hard path blockers.
export const surfaces = {
  plain: ["开阔地", 1, 1, 1, 1],
  road: ["道路", 1.06, 1.24, 1.12, 1],
  woods: ["林地", 0.97, 0.69, 0.81, 0.77],
  brush: ["灌丛", 0.99, 0.87, 0.92, 0.9],
  crop: ["农田", 1, 0.91, 0.96, 0.96],
  town: ["街区", 1, 0.86, 0.89, 0.86],
  wet: ["湿地", 0.84, 0.63, 0.79, 0.95],
  shore: ["滩涂", 0.9, 0.72, 0.86, 1],
  sand: ["沙地", 0.92, 0.79, 0.91, 1],
  snow: ["积雪", 0.9, 0.78, 0.9, 1],
  rock: ["碎石地", 0.96, 0.81, 0.86, 0.94],
  sea: ["深水", 1, 1, 1, 1],
  shoal: ["浅水", 1, 1, 1, 1],
  sky: ["空中", 1, 1, 1, 1],
};
const classes = {
  10: "woods",
  20: "brush",
  30: "plain",
  40: "crop",
  50: "town",
  70: "snow",
  90: "wet",
  95: "woods",
  100: "brush",
};
export const tints = {
  woods: 0x365136,
  brush: 0x777745,
  crop: 0xb59f60,
  town: 0x766f65,
  wet: 0x3e6554,
  sand: 0xd3ac72,
  snow: 0xc9d3d8,
  rock: 0x847969,
};
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const { sin, cos, abs, hypot, round, floor } = Math;
export function landSampler(map) {
  const data =
    map.landCover &&
    Uint8Array.from(atob(map.landCover), (c) => c.charCodeAt(0));
  const [width, height] = map.size;
  const cold = map.theme === 1 && !map.id.startsWith("05-"),
    arid = map.theme === 2;
  const tropical = /^(15|16|17|27|28|29|30)-/.test(map.id);
  const ash = map.id.startsWith("37-");
  const seed = map.seed;
  function natural(x, z) {
    if (data) {
      // Soften survey grid edges without moving actual game shorelines.
      const i = clamp(
        round(144 + (288 * x) / width + 0.16 * sin(z * 0.61 + x * 0.32)),
        0,
        288,
      );
      const j = clamp(
        round(88 + (176 * z) / height + 0.16 * cos(x * 0.53 - z * 0.46)),
        0,
        176,
      );
      const c = data[i + j * 289];
      if (c === 60) return arid ? "sand" : "rock";
      if (c === 80) return "wet";
      if (classes[c]) return cold && c === 30 ? "snow" : classes[c];
    }
    const band =
      sin(x * 0.043 + seed + cos(z * 0.04)) +
      cos(z * 0.054 + sin(x * 0.068)) +
      0.42 * sin(x * 0.17 - z * 0.22);
    if (ash) return band > 1.26 ? "brush" : "rock";
    if (arid) return band > 1.83 ? "brush" : band < -0.98 ? "rock" : "sand";
    if (width < 4608) return cold ? "snow" : "plain";
    if (tropical) return band > 0.74 ? "woods" : band < -0.8 ? "sand" : "brush";
    return band > 0.78
      ? "woods"
      : band > 0.43
        ? "brush"
        : cold
          ? "snow"
          : band < -0.98
            ? "crop"
            : "plain";
  }
  return { natural, tropical, cold, arid };
}

// Index lines by area so moving a group never scans all map roads or trees.
function index() {
  const bins = new Map();
  const key = (x, z) => floor(x / 16) + floor(z / 16) * 512;
  return {
    put(x, z, a, b, r, item) {
      for (let i = Math.min(x, a) - r; i <= Math.max(x, a) + r + 16; i += 16)
        for (
          let j = Math.min(z, b) - r;
          j <= Math.max(z, b) + r + 16;
          j += 16
        ) {
          const id = key(i, j);
          if (!bins.has(id)) bins.set(id, []);
          bins.get(id).push(item);
        }
    },
    near: (x, z) => bins.get(key(x, z)),
  };
}
export function terrainRules(map, depth, elevation, water) {
  const env = landSampler(map);
  const widthOfClearing = map.size[0] === 108 ? 10 : 19;
  const roads = index(),
    edges = index();
  function line(x, z, a, b, r) {
    const dx = a - x,
      dz = b - z;
    roads.put(x, z, a, b, r, { x, z, dx, dz, d: dx * dx + dz * dz || 1, r });
  }
  for (const [i, path] of map.roads.entries())
    for (let j = 1; j < path.length; j++)
      line(
        ...path[j - 1],
        ...path[j],
        map.city
          ? roadRadius[map.city.ranks[i]]
          : map.size[0] === 108
            ? 1.98
            : i
              ? 1.03
              : 1.6,
      );
  for (const b of water?.bridges || []) {
    const { x, z, vertical, half, width } = b;
    const at = (t) => (vertical ? [x, z + t] : [x + t, z]);
    line(...at(-half), ...at(half), width * 0.5);
    for (const sign of [-1, 1]) {
      let prev = at(sign * half);
      for (let i = 1; i <= 96; i++) {
        const t = i * 0.75;
        const p = at(sign * (half + t));
        if (depth(...p) < 2) break;
        line(...prev, ...p, width * (0.49 - 0.295 * Math.min(1, t / 16)));
        prev = p;
      }
    }
  }
  function road(x, z) {
    const list = roads.near(x, z);
    if (!list) return false;
    for (const r of list) {
      const a = x - r.x,
        b = z - r.z,
        t = clamp((a * r.dx + b * r.dz) / r.d, 0, 1);
      if ((a - r.dx * t) ** 2 + (b - r.dz * t) ** 2 <= r.r * r.r) return true;
    }
    return false;
  }
  function grove(x, z, c) {
    edges.put(x, z, x, z, 5, { x, z, c });
  }
  function at(x, z, k) {
    if (air(k)) return "sky";
    const d = depth(x, z);
    if (naval(k)) return d > -8 ? "shoal" : "sea";
    if (road(x, z)) return "road";
    if (d <= 3.3) return "shore";
    const nearby = edges.near(x, z);
    if (nearby)
      for (const e of nearby)
        if ((e.x - x) ** 2 + (e.z - z) ** 2 < 22) return e.c;
    if (
      map.spawns.some(
        ([a, b]) => (a - x) ** 2 + (b - z) ** 2 < widthOfClearing ** 2,
      )
    )
      return "plain";
    return env.natural(x, z);
  }
  function sample(u) {
    const px = round(u.pos.x * 2),
      pz = round(u.pos.z * 2);
    if (u.ground?.px === px && u.ground.pz === pz && u.ground.k === u.k)
      return u.ground;
    const x = px / 2,
      z = pz / 2,
      c = at(x, z, u.k);
    const flat = c === "sky" || naval(u.k) || water?.deck(x, z);
    const rise = flat ? 0 : elevation(x, z);
    const dx = flat ? 0 : (elevation(x + 2, z) - elevation(x - 2, z)) / 4;
    const dz = flat ? 0 : (elevation(x, z + 2) - elevation(x, z - 2)) / 4;
    const type = human(u.k)
      ? 1
      : (u.tracked ?? [0, 5, 33].includes(u.k))
        ? 3
        : 2;
    let speed = surfaces[c][type];
    if (c === "shoal") speed = u.k === 23 ? 1.06 : u.k === 27 ? 1 : 0.81;
    const armor = human(u.k) ? surfaces[c][4] : 1;
    return (u.ground = { px, pz, k: u.k, c, type, speed, rise, dx, dz, armor });
  }
  function motion(u, dir, len) {
    if (air(u.k)) return 1;
    const a = sample(u);
    const uphill = (a.dx * dir.x + a.dz * dir.z) / (len || 1);
    const slope = clamp(
      1 - Math.max(0, uphill - 0.025) * [0, 0.68, 1.25, 0.88][a.type],
      0.76,
      1,
    );
    return a.speed * slope;
  }
  function protection(target, covered) {
    return human(target.k)
      ? Math.min(sample(target).armor, covered ? 0.84 : 1)
      : 1;
  }
  function advantage(u, v) {
    if (air(u.k) || air(v.k) || naval(u.k) || naval(v.k) || building(u.k))
      return 1;
    const diff = sample(u).rise - sample(v).rise;
    return diff > 1.15 ? 1.08 : 1;
  }
  function describe(u, covered) {
    const a = sample(u);
    let speed = a.speed;
    if (u.path?.length) {
      const dx = u.path[0].x - u.pos.x,
        dz = u.path[0].z - u.pos.z;
      speed = motion(u, { x: dx, z: dz }, hypot(dx, dz));
    }
    const info = [surfaces[a.c][0]];
    function part(label, v) {
      const n = round(100 * (v - 1));
      if (n) info.push(label + (n > 0 ? " +" : " −") + abs(n) + "%");
    }
    part("移速", speed);
    part(
      covered && a.armor > 0.84 ? "民居承伤" : "承伤",
      protection(u, covered),
    );
    if (u.contact && u.a[6] > 0) part("高地火力", advantage(u, u.contact));
    else if (hypot(a.dx, a.dz) > 0.06) info.push("坡地");
    return info.join("　");
  }
  return {
    ...env,
    road,
    at,
    grove,
    sample,
    motion,
    advantage,
    protection,
    describe,
  };
}

// Strategic readout shares the movement queries and bridge/cliff exceptions.
// Keep the component labels separate for all the UI languages.
export function terrainLabel(land, water, x, z) {
  if (water.deck?.(x, z)) return ["bridge", "桥梁"];
  const type = land.at(x, z, water.depth(x, z) < 0 ? 23 : 14);
  const name = surfaces[type][0];
  if (type === "sea" || type === "shoal" || type === "shore")
    return [type, name];
  if (water.cliff?.(x, z)) return ["cliff", "陡崖", "不可通行"];
  if ((water.altitude?.(x, z) ?? 0) >= 145) return [type, name, "山地"];
  const h = water.ground;
  if (Math.hypot(h(x + 2, z) - h(x - 2, z), h(x, z + 2) - h(x, z - 2)) > 0.24)
    return [type, name, "坡地"];
  return [type, name];
}
