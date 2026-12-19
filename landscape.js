import * as T from "three";

// Statically batched hamlets, field boundaries and shelter belts.
// Their collision footprints use the same game coordinates as the visible buildings.
export function landscape({
  config,
  district,
  waterways,
  coast,
  forest,
  part,
  obstacles,
  grove,
  V,
  rand,
}) {
  const roofColors = [0x795346, 0x594f48, 0x575d5a, 0x7f644e];
  const walls = [0xada28b, 0xafa691, 0xafa499, 0x91836f];
  const shelters = [];
  const roof = new T.BoxGeometry();
  function clear(x, z, pad) {
    if (district?.overlaps(x, z, 5)) return false;
    return (
      (waterways
        ? waterways.depth(x, z) > 6 &&
          !waterways.cliff(x, z) &&
          !waterways.bridges.some(
            (b) =>
              Math.abs(x - b.x) < (b.vertical ? 7 : b.half + 54) &&
              Math.abs(z - b.z) < (b.vertical ? b.half + 54 : 7),
          )
        : Math.abs(x) < config.size[0] / 2 - 4 &&
          z > -config.size[1] / 2 + 5 &&
          z < coast(x) - 5) &&
      !(config.facilities || []).some(
        ([, a, b]) => Math.hypot(x - a, z - b) < 7,
      ) &&
      !config.spawns.some(([a, b]) => Math.hypot(x - a, z - b) < pad) &&
      !config.mines.some(([a, b]) => Math.hypot(x - a, z - b) < 6) &&
      !obstacles.some(
        (o) => Math.hypot(x - o.pos.x, z - o.pos.z) < o.radius + 3,
      )
    );
  }
  const wood = 0x564535,
    glass = 0x263134;
  function house(x, z, style) {
    const w = 3.6 + rand() * 1.05,
      d = 2.55,
      h = 1.29 + 0.78 * (style % 2);
    const put = (color, a, b, c, u, v, q) =>
      part(forest, color, x + a, b, z + c, u, v, q);
    put(0x605b4d, 0, 0.11, 0, w + 0.36, 0.38, d + 0.28);
    put(walls[style], 0, h * 0.5 + 0.1, 0, w, h, d);
    for (const s of [-1, 1]) {
      let slab = put(
        roofColors[style],
        0,
        h + 0.39,
        0.69 * s,
        w + 0.44,
        0.122,
        1.64,
      );
      slab.rotation.x = 0.446 * s;
      for (let i = -1; i < 2; i++) {
        const a = w * i * 0.314;
        for (let row = 0; row <= style % 2; row++) {
          const y = h - 0.31 - row * 0.85;
          if (i === 0 && row === style % 2) {
            put(wood, 0, 0.52, s * 1.29, 0.55, 0.91, 0.05);
            continue;
          }
          put(glass, a, y, 1.29 * s, 0.503, 0.47, 0.043);
          put(0x8e8d7e, a, y, 1.32 * s, 0.036, 0.48, 0.035);
          put(0xc6bda8, a, y - 0.25, 1.32 * s, 0.61, 0.059, 0.101);
        }
      }
      for (let i = -1; i <= 1; i++)
        put(
          glass,
          (w * 0.5 + 0.01) * s,
          h - 0.34,
          i * 0.73,
          0.044,
          0.418,
          0.335,
        );
      for (let i = 0; i < 6; i++)
        put(
          walls[style],
          w * 0.489 * s,
          h + 0.13 + i * 0.093,
          0,
          0.084,
          0.119,
          2.5 - 0.39 * i,
        );
      for (let i = -4; i <= 4; i++)
        put(
          0x554f47,
          w * i * 0.121,
          h + 0.451,
          0.716 * s,
          0.027,
          0.027,
          1.608,
        ).rotation.x = 0.446 * s;
      put(0x5d5c52, 0, h + 0.046, s * 1.451, w + 0.39, 0.098, 0.122);
      put(0x68675f, w * 0.457 * s, h * 0.52, s * 1.361, 0.082, h, 0.087);
      put(0x6b655c, 0, 0.161, s * 1.474, 0.95, 0.13, 0.422);
      put(
        roofColors[style],
        0,
        1.039,
        s * 1.461,
        0.962,
        0.075,
        0.557,
      ).rotation.x = s * 0.175;
      for (let j of [-1, 1]) {
        put(wood, j * 0.373, 0.944, s * 1.432, 0.042, 0.303, 0.058).rotation.x =
          -s * 0.913;
        put(wood, w * j * 0.315, h - 0.32, 1.318 * s, 0.555, 0.035, 0.044);
        for (let q of [-1, 1])
          put(
            wood,
            w * j * 0.315 + q * 0.32,
            h - 0.314,
            1.315 * s,
            0.096,
            0.474,
            0.038,
          );
      }
      if (style % 2) put(wood, 0, h - 0.861, 1.285 * s, w + 0.075, 0.076, 0.08);
    }
    put(0x624d41, 0, h + 0.755, 0, w + 0.54, 0.113, 0.138);
    put(0x675346, -w * 0.33, h + 0.59, 0.37, 0.341, 0.973, 0.29);
    put(0x46413d, -w * 0.33, h + 1.08, 0.37, 0.388, 0.098, 0.349);
    const o = {
      pos: V(x, z),
      radius: 2.46,
      shelter: true,
      w,
      roof: h + 0.78,
      style,
    };
    obstacles.push(o);
    shelters.push(o);
  }
  if (config.size[0] === 108) {
    for (const [i, [a, b]] of config.spawns.entries()) {
      const sign = a > 0 ? -1 : 1;
      let placed = 0;
      for (const [dx, dz] of [
        [12, 2],
        [13, 5],
        [13, -13],
        [18, 7],
        [22, -13],
        [23, -23],
        [4, -17],
        [15, -22],
        [-7, 10],
      ]) {
        const x = a + dx * sign,
          z = b + dz;
        if (!clear(x, z, 11.5)) continue;
        house(x, z, (placed + i * 2) % 4);
        if (++placed >= 3) break;
      }
    }
    for (const x of [-11, 11]) if (clear(x, 2, 15)) house(x, 2, 1);
    return shelters;
  }
  for (const [i, [a, b]] of config.spawns.entries()) {
    const sign = i ? -1 : 1;
    for (const [dx, dz] of [
      [-13, -5],
      [-13, 2],
      [17, 6],
      [19, -13],
    ]) {
      const x = a + sign * dx,
        z = b + dz;
      if (clear(x, z, 12)) house(x, z, (i + 2 + Math.floor(rand() * 3)) % 4);
    }
    for (let [dx, dz] of [
      [-9, -12],
      [-10, 9],
      [11, 10],
      [19, -2],
      [6, -16],
      [-17, 2],
    ]) {
      const x = a + dx * sign,
        z = b + dz;
      if (!clear(x, z, 11)) continue;
      grove(x, z, 2.23);
      obstacles.push({ pos: V(x, z), radius: 2.1 });
    }
  }
  if (waterways) {
    for (const { x, z, vertical, half } of waterways.bridges) {
      for (const side of [-1, 1])
        for (let i = 0; i < 13; i++) {
          const d = (half + 9 + rand() * 26) * side,
            off = (rand() < 0.5 ? -1 : 1) * (10 + rand() * 26);
          const a = x + (vertical ? off : d),
            b = z + (vertical ? d : off);
          if (!clear(a, b, 20)) continue;
          if (i < 3) house(a, b, Math.floor(rand() * 4));
          else {
            grove(a, b, 2.07);
            obstacles.push({ pos: V(a, b), radius: 1.92 });
          }
        }
    }
    return shelters;
  }
  for (let i = 0; i < 42; i++) {
    const a = rand() * 536 - 268,
      b = -148 + rand() * 168;
    for (let j = 0; j < 6; j++) {
      const x = a + (j % 3) * 6.7 + rand(),
        z = b + Math.floor(j / 3) * 8.3;
      if (clear(x, z, 26)) house(x, z, (i + j) % 4);
    }
  }
  for (let i = 0; i < 116; i++) {
    const a = rand() * 554 - 277,
      b = -161 + rand() * 203;
    const angle = rand() * Math.PI;
    for (let j = 0; j < 6; j++) {
      const x = a + 4.7 * j * Math.cos(angle) + rand(),
        z = b + 4.7 * j * Math.sin(angle) + rand();
      if (!clear(x, z, 22)) continue;
      grove(x, z, 2.18);
      obstacles.push({ pos: V(x, z), radius: 1.78 });
    }
  }
  return shelters;
}

// Short-range interactions query a local cell list instead of the whole roster.
export function neighbourhood() {
  const grid = new Map();
  // All units sharing a sector inspect the same snapshot during this tick.
  const queries = new Map(),
    pool = [];
  function recycle(table) {
    for (const list of table.values()) {
      list.length = 0;
      pool.push(list);
    }
    table.clear();
  }
  const id = (x, z) => x + z * 256;
  function index(units) {
    recycle(grid);
    recycle(queries);
    for (const u of units) {
      if (u.inside || u.h <= 0) continue;
      let key = id(Math.floor(u.pos.x / 23), Math.floor(u.pos.z / 23));
      if (!grid.has(key)) grid.set(key, pool.pop() || []);
      grid.get(key).push(u);
    }
  }
  function around(u, hostileTo) {
    const x = Math.floor(u.pos.x / 23),
      z = Math.floor(u.pos.z / 23);
    const cells =
      u.k === 59 ||
      u.k === 22 ||
      u.k === 46 ||
      u.k === 36 ||
      u.k === 37 ||
      u.k === 51 ||
      u.k === 54 ||
      u.k === 53 ||
      u.k === 55 ||
      u.k === 24
        ? 2
        : 1;
    const key =
      id(x, z) + cells * 100000 + (hostileTo ? (u.s + 1) * 400000 : 0);
    if (queries.has(key)) return queries.get(key);
    const result = pool.pop() || [];
    queries.set(key, result);
    // Never remove allies from the shared list for healing, splash or
    // avoidance. Cache a separate list per firing side and cell.
    if (hostileTo) {
      for (const v of around(u)) if (!hostileTo(u.s, v.s)) result.push(v);
      return result;
    }
    for (let i = x - cells; i <= x + cells; i++)
      for (let j = z - cells; j <= z + cells; j++) {
        const bin = grid.get(id(i, j));
        if (bin) result.push(...bin);
      }
    return result;
  }
  return { index, around };
}

// Collision and firing ranges differ by an order of magnitude. Build
// compact linked lists at the new positions after movement, so congestion
// remains local even when several hundred units occupy one firing sector.
export function collisionGrid() {
  const cells = new Map();
  const key = (x, z, layer) => x + 8192 * z + layer * 67108864;
  function insert(u, layer, size) {
    const cell = layer >= 2 ? 6 : 2;
    const x = Math.floor(u.pos.x / cell),
      z = Math.floor(u.pos.z / cell);
    const id = key(x, z, layer);
    u.space = size;
    u.layer = layer;
    u.bin = id;
    u.nextBody = cells.get(id);
    cells.set(id, u);
  }
  const offsets = [-8193, -1, 8191, -8192, 0, 8192, -8191, 1, 8193];
  function separate(u, lateral, free, rand, point) {
    if (!lateral) return;
    for (let i = 0; i < 9; i++)
      for (let v = cells.get(u.bin + offsets[i]); v; v = v.nextBody) {
        if (v === u) continue;
        const dx = u.pos.x - v.pos.x,
          dz = u.pos.z - v.pos.z;
        const gap = (u.space + v.space) * 0.94;
        const squared = dx * dx + dz * dz;
        if (squared >= gap * gap) continue;
        const d = Math.sqrt(squared),
          push = Math.min(lateral, (gap - d) * 0.26);
        point.copy(u.pos);
        if (d) {
          point.x += dx * (push / d);
          point.z += dz * (push / d);
        } else point.x += rand() < 0.5 ? -push : push;
        if (u.layer === 1 || free(point, u.k)) {
          u.pos.copy(point);
          lateral -= push;
          if (lateral <= 0) return;
        }
      }
  }
  return { clear: () => cells.clear(), insert, separate };
}
