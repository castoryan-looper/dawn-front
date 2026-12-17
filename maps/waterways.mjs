// Positive distances are land. Channels run perpendicular to their coordinate axis.
const { abs, sin, min, hypot } = Math;
export function channelAt([axis, center, half, bend, period, phase], t) {
  const p = t / period + phase;
  return (
    center +
    bend * (sin(p) + 0.22 * sin(p * 2.36 + 1.2) + 0.077 * sin(p * 4.16 - 0.93))
  );
}
export function bankWidth(c, t) {
  return (
    c[2] * (1 + 0.18 * sin(t / 81 + c[5]) + 0.14 * sin(t / 43 - c[5])) +
    0.53 * sin(t / 8) +
    0.27 * sin(t / 2.8)
  );
}
export function basin(map) {
  if (map.theater) {
    const { coast, height, spans } = map.theater;
    const depth = raster(coast, Int8Array);
    const altitude = raster(height, Uint8Array);
    const bridges = spans.map(([x, z, axis, half, width]) => ({
      x,
      z,
      vertical: !!axis,
      half,
      width,
    }));
    return { depth, altitude, ...crossings(bridges) };
  }
  const [X, Z] = map.size.map((v) => v / 2);
  const { channels, seed } = map;
  const outer = (x, z) =>
    min(
      X - 100 - abs(x),
      Z - 99 - abs(z),
      0.69 * (X + Z - 585 - abs(x) - abs(z)),
    ) +
    51 * sin(x / 122 + seed) * sin(z / 165) +
    28 * sin(x / 80 + z / 71) +
    9 * sin(x / 23 - z / 31);
  function depth(x, z) {
    let d = outer(x, z);
    for (const c of channels) {
      const t = c[0] === "z" ? x : z;
      const cross = c[0] === "z" ? z : x;
      d = min(d, abs(cross - channelAt(c, t)) - bankWidth(c, t));
    }
    for (const [a, b, r] of map.bays || [])
      d = min(
        d,
        hypot(x - a, z - b) -
          r *
            (1 +
              0.083 * sin(x / 23 + z / 71) +
              0.093 * Math.cos(z / 47 - x / 35) +
              0.08 * sin(z / 14)),
      );
    return d;
  }
  const bridges = map.bridges.map(([index, along, width]) => {
    const c = channels[index],
      vertical = c[0] === "z";
    const mid = channelAt(c, along),
      half = bankWidth(c, along);
    const x = vertical ? along : mid,
      z = vertical ? mid : along;
    return { x, z, vertical, half: half + 5, width };
  });
  return { depth, ...crossings(bridges) };
}
function crossings(bridges) {
  function deck(x, z) {
    for (const b of bridges) {
      if (
        abs(x - b.x) <= (b.vertical ? b.width * 0.5 : b.half) &&
        abs(z - b.z) <= (b.vertical ? b.half : b.width * 0.5)
      )
        return b;
    }
    return null;
  }
  return { bridges, deck };
}

// Both grids include their last column and row. Interpolate across each 16×16
// patch so distant charts, close meshes, build checks and A* see the same shore.
function raster(source, ArrayType) {
  const pixels = atob(source);
  const values = new ArrayType(289 * 177);
  for (let i = 0; i < values.length; i++) values[i] = pixels.charCodeAt(i);
  return (x, z) => {
    const u = min(288, Math.max(0, x / 16 + 144));
    const v = min(176, Math.max(0, z / 16 + 88));
    const a = min(287, u | 0),
      b = min(175, v | 0);
    const i = b * 289 + a,
      f = u - a,
      g = v - b;
    return (
      (values[i] * (1 - f) + values[i + 1] * f) * (1 - g) +
      (values[i + 289] * (1 - f) + values[i + 290] * f) * g
    );
  };
}
