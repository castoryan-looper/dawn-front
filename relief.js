// Terrain detail is deterministic and evaluated on a small shared lattice.
// Preserve the surveyed ridgelines, the level construction zones and bridge
// approaches. Both the visible surface and actors call the same sampler.
const { min, max, floor, abs } = Math;
export function localRelief(map) {
  const step = 4,
    width = 1153,
    height = 705;
  const cache = new Int16Array(width * height);
  const town = map.landCover ? atob(map.landCover) : "";
  const seed = map.seed | 0;
  function hash(x, z) {
    let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  function noise(x, z) {
    const a = floor(x),
      b = floor(z),
      u = smooth(x - a),
      v = smooth(z - b);
    return (
      ((1 - u) * hash(a, b) + u * hash(a + 1, b)) * (1 - v) +
      ((1 - u) * hash(a, b + 1) + u * hash(a + 1, b + 1)) * v
    );
  }
  const alpine = map.city?.style === "highland";
  function knot(i, j) {
    const k = i + j * width;
    if (cache[k]) return cache[k];

    let built = 0;
    if (town) {
      const m = (i >> 2) + 289 * (j >> 2),
        a = (i % 4) / 4,
        b = (j % 4) / 4;
      built =
        (1 - b) *
          ((1 - a) * (town.charCodeAt(m) === 50) +
            a * (town.charCodeAt(m + 1) === 50)) +
        b *
          ((1 - a) * (town.charCodeAt(m + 289) === 50) +
            a * (town.charCodeAt(m + 290) === 50));
    }
    const strength = (1 - built) * (alpine ? 1.88 : 1.08) + built * 0.26;
    const hills =
      4.42 * noise(i / 17, j / 17) +
      1.57 * noise((i + j * 0.35) / 6.7, j / 6.7);
    const ribs = 1.19 * noise(i / 2.6, j / 2.6) + 0.48 * hash(i, j);
    // Worn drainage hollows, a sunken centre with a broken rim.
    const bx = i >> 3,
      bz = j >> 3;
    const dx = (i & 7) - 2 - 3.7 * hash(bx, bz + 181);
    const dz = (j & 7) - 2 - 3.7 * hash(bx + 295, bz);
    const r2 = (dx * dx + dz * dz) * (0.42 + 0.52 * hash(bx, bz));
    const hollow = max(0, 1 - r2 * 0.61);
    const sink =
      max(0.42, 0.85 + hash(bx - 75, bz + 35)) *
      (0.37 * max(0, 1 - abs(r2 - 1.68)) - 1.62 * hollow * hollow);
    const val = (hills + ribs + sink) * strength;
    return (cache[k] = max(1, Math.round(2048 + val * 512)));
  }
  return (x, z) => {
    const u = min(width - 1, max(0, x / step + 576)),
      v = min(height - 1, max(0, z / step + 352));
    const i = min(width - 2, u | 0),
      j = min(height - 2, v | 0),
      fx = smooth(u - i),
      fz = smooth(v - j);
    return (
      (((1 - fx) * knot(i, j) + fx * knot(i + 1, j)) * (1 - fz) +
        ((1 - fx) * knot(i, j + 1) + fx * knot(i + 1, j + 1)) * fz -
        2048) /
      512
    );
  };
}
