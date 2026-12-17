import * as T from "three";
// Small faceted shells for the overhead camera. Vertex data is baked into the
// existing rigid mesh so the seams and paint never add a draw call per panel.
export function shell(b, loops, tint, tile = 1) {
  const points = [],
    uvs = [];
  const triangle = (a, c, d) => {
    points.push(...a, ...c, ...d);
    uvs.push(0, 0, 1, 0, 1, 1);
  };
  const N = loops[0].length;
  for (let j = 1; j < loops.length; j++) {
    const v = loops[j - 1],
      w = loops[j];
    for (let i = 0; i < N; i++) {
      const next = (i + 1) % N;
      triangle(v[i], w[i], w[next]);
      triangle(v[i], w[next], v[next]);
    }
  }
  const a = loops[0],
    d = loops.at(-1);
  for (let i = 1; i < N - 1; i++) {
    triangle(a[0], a[i], a[i + 1]);
    triangle(d[0], d[i + 1], d[i]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  b.add(g, 0, 0, 0, 1, 1, 1, tint, tile);
  g.dispose();
}
// Cross-sections progress aft to nose along +X.
export function loft(b, frames, c, tile = 1, z = 0, sides = 10) {
  const sections = frames.map(([x, y, w, h]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i * Math.PI * 2) / sides;
      return [x, y + Math.cos(a) * h, z - Math.sin(a) * w];
    }),
  );
  shell(b, sections, c, tile);
}
export function panel(b, outline, y, h, c, tile = 1) {
  const area = outline.reduce((a, [x, z], i) => {
    const [nx, nz] = outline[(i + 1) % outline.length];
    return a + x * nz - nx * z;
  }, 0);
  const edge = area > 0 ? outline : [...outline].reverse();
  shell(
    b,
    [y - h, y].map((v) => edge.map(([x, z]) => [x, v, z])),
    c,
    tile,
  );
}
