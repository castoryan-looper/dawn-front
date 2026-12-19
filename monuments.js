import library from "./art/landmarks.js";
import { surfaceMaps } from "./surfaces.js";
import * as T from "three";

// Original theatre-scale silhouettes. Bake the architecture, ornament and
// foundations into one flat-shaded vertex-colour draw per point of interest.
export function monument(id) {
  const positions = [],
    colors = [],
    obj = new T.Object3D(),
    p = new T.Vector3();
  const box = new T.BoxGeometry(),
    white = 0xe6d8bd,
    sand = 0xc8a877,
    shade = 0x695846,
    black = 0x343638,
    red = 0x993526,
    brick = 0xa45a41,
    gold = 0xeab44a,
    blue = 0x306a91,
    jade = 0x578377,
    steel = 0x717775,
    glass = 0x527687,
    slate = 0x474d55,
    stone = 0xbdb6a8;
  function part(g, x, y, z, w, h, d, c, rot = 0) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    if (typeof rot === "number") obj.rotation.set(0, rot, 0);
    else obj.quaternion.copy(rot);
    obj.updateMatrix();
    const tint = new T.Color(c),
      a = g.attributes.position;
    for (let i = 0; i < (g.index ? g.index.count : a.count); i++) {
      p.fromBufferAttribute(a, g.index ? g.index.getX(i) : i).applyMatrix4(
        obj.matrix,
      );
      positions.push(p.x, p.y, p.z);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const B = (...args) => part(box, ...args);
  const C = (x, y, z, r, t, h, c, n = 16) =>
    part(new T.CylinderGeometry(t, r, h, n), x, y, z, 1, 1, 1, c);
  const D = (x, y, z, r, h, c) =>
    part(
      new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      x,
      y,
      z,
      r,
      h,
      r,
      c,
    );
  const R = (x, y, z, w, h, d, c, top = 0.36) =>
    part(
      new T.CylinderGeometry(Math.SQRT1_2 * top, Math.SQRT1_2, 1, 4).rotateY(
        Math.PI / 4,
      ),
      x,
      y,
      z,
      w,
      h,
      d,
      c,
    );
  function beam(a, b, w, c) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a));
    const mid = new T.Vector3(...a).lerp(new T.Vector3(...b), 0.5);
    B(
      ...mid.toArray(),
      w,
      dir.length(),
      w,
      c,
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
  }
  function hall(x, z, w, h, d, c, stories = 2, y = 0) {
    B(x, y + h / 2, z, w, h, d, c);
    B(x, y + h, z, w + 0.35, 0.24, d + 0.35, white);
    B(x, y + h - 0.192, z, w + 0.19, 0.116, d + 0.215, shade);
    B(x, y + 0.265, z, w + 0.24, 0.46, d + 0.224, stone);
    for (let f = 1; f < stories; f++)
      B(x, y + (f * h) / stories, z, w + 0.175, 0.084, d + 0.157, white);
    for (const s of [-1, 1])
      for (const v of [-1, 1]) {
        B(
          x + s * (w * 0.5 - 0.09),
          y + h * 0.497,
          z + v * (d * 0.5 - 0.08),
          0.35,
          h + 0.021,
          0.33,
          white,
        );
        B(
          x + s * (w * 0.5 - 0.09),
          y + h - 0.38,
          z + v * (d * 0.5 - 0.08),
          0.444,
          0.236,
          0.44,
          stone,
        );
      }
    for (const side of [-1, 1])
      for (let j = 0; j < stories; j++) {
        const a = y + ((j + 0.52) * h) / stories;
        for (let i = 0, n = Math.floor(w / 1.08); i < n; i++)
          B(
            x + w * ((i + 0.5) / n - 0.5),
            a,
            z + (side * d) / 2,
            0.5,
            (0.55 * h) / stories,
            0.075,
            slate,
          );
        for (let i = 0, n = Math.floor(d / 1.15); i < n; i++)
          B(
            x + (side * w) / 2,
            a,
            z + d * ((i + 0.5) / n - 0.5),
            0.075,
            (0.55 * h) / stories,
            0.55,
            slate,
          );
      }
  }
  function spire(x, y, z, r, h, c) {
    C(x, y + h / 2, z, r, 0.045, h, c, 10);
    C(x, y + h, z, 0.11, 0.11, 0.38, gold, 8);
  }
  function pillars(w, y, h, z, n, c = white) {
    for (let i = 0; i < n; i++) {
      const x = w * (i / (n - 1) - 0.5);
      C(x, y + h / 2, z, 0.22, 0.18, h, c, 16);
      C(x, y + 0.161, z, 0.316, 0.274, 0.255, stone);
      C(x, y + h - 0.339, z, 0.197, 0.276, 0.214, white);
      B(x, y + 0.076, z, 0.735, 0.157, 0.741, white);
      B(x, y + h - 0.15, z, 0.57, 0.31, 0.58, c);
    }
  }
  function clock(x, y, z, c) {
    B(x, y, z, 2.45, 2.6, 2.45, c);
    for (let j = 0; j < 4; j++) {
      const dir = new T.Vector3(
        Math.sin((j * Math.PI) / 2),
        0,
        Math.cos((j * Math.PI) / 2),
      );
      const q = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir,
      );
      for (let n = 0; n < 2; n++)
        part(
          new T.CylinderGeometry(n ? 0.84 : 0.97, n ? 0.84 : 0.97, 0.08, 20),
          x + dir.x * (1.25 + n * 0.052),
          y,
          z + dir.z * (1.25 + n * 0.052),
          1,
          1,
          1,
          n ? white : black,
          q,
        );
      B(
        x + dir.x * 1.37,
        y + 0.29,
        z + dir.z * 1.37,
        0.086,
        0.69,
        0.086,
        black,
      );
      B(
        x + dir.x * 1.37 + dir.z * 0.2,
        y,
        z + dir.z * 1.37 - dir.x * 0.2,
        0.49,
        0.085,
        0.08,
        black,
        (j * Math.PI) / 2,
      );
    }
  }
  function gate(w, h, c) {
    B(0, h * 0.5, 0, w, h, 5, c);
    for (const s of [-1, 1])
      for (let j = -1; j < 2; j++) {
        B(j * w * 0.24, h * 0.27, s * 2.51, 1.31, h * 0.54, 0.09, black);
        part(
          new T.CylinderGeometry(0.65, 0.65, 0.11, 16),
          j * w * 0.24,
          h * 0.54,
          s * 2.51,
          1,
          1,
          1,
          black,
          new T.Quaternion().setFromAxisAngle(
            new T.Vector3(1, 0, 0),
            Math.PI / 2,
          ),
        );
      }
  }
  function dome(x, y, z, r, c) {
    C(x, y + r * 0.33, z, r, r, 0.68 * r, white);
    C(x, y + 0.63 * r, z, r * 1.06, r * 1.06, 0.19, c);
    D(x, y + 0.7 * r, z, r, r, c);
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      C(
        x + r * Math.sin(a),
        y + 0.32 * r,
        z + r * Math.cos(a),
        0.073,
        0.068,
        r * 0.62,
        stone,
        8,
      );
      const rib = (b) => [
        x + (r + 0.016) * Math.sin(a) * Math.cos(b),
        y + r * (0.7 + Math.sin(b)),
        z + (r + 0.016) * Math.cos(a) * Math.cos(b),
      ];
      for (let k = 0; k < 7; k++)
        beam(
          rib((k * Math.PI) / 14),
          rib(((k + 1) * Math.PI) / 14),
          0.069,
          stone,
        );
    }
    spire(x, y + 1.67 * r, z, 0.18, 0.94, gold);
  }
  const has = (...ids) => ids.includes(id);
  const baked = library.models[id];
  if (baked) {
    const [count, bytes] = baked,
      data = Uint8Array.from(atob(bytes), (b) => b.charCodeAt(0));
    const raw = new DataView(data.buffer);
    const paint = library.colors.map((c) => new T.Color(c));
    for (let i = count * 6; i < data.length; i += 7) {
      const tint = paint[raw.getUint8(i + 6)];
      for (let j = 0; j < 6; j += 2) {
        const k = raw.getUint16(i + j, true) * 6;
        positions.push(
          raw.getInt16(k, true) / 1000,
          raw.getInt16(k + 2, true) / 1000,
          raw.getInt16(k + 4, true) / 1000,
        );
        colors.push(tint.r, tint.g, tint.b);
      }
    }
  } else if (has("freedom", "pyramid", "cctv")) {
    if (id === "cctv") {
      beam([-4, 0, -2], [-1, 14, -3], 3.7, glass);
      beam([4, 0, 2], [3, 12, 0], 3.7, glass);
      beam([-1, 13, -3], [3, 12, -3], 3.8, steel);
      B(2.95, 12.4, -1.6, 3.74, 3.6, 4.8, glass);
      for (let i = 0; i < 5; i++)
        for (const s of [-1, 1])
          beam(
            [-5.6 + i * 0.58, 2.6 * i + (s + 1) * 1.3, -i * 0.17],
            [-1.75 + i * 0.58, 2.6 * i + (1 - s) * 1.3, -(i + 1) * 0.17],
            0.1,
            stone,
          );
    } else if (id === "pyramid") {
      R(0, 9, 0, 7, 18, 7, white, 0.012);
      spire(0, 17, 0, 0.2, 2, white);
      for (let s of [-1, 1]) B(s * 1.54, 8, 0, 1, 10, 1.75, stone);
    } else if (id === "freedom") {
      B(0, 2, 0, 6, 4, 6, steel);
      C(0, 10, 0, 4.1, 2.44, 14, glass, 8);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        beam(
          [4.1 * Math.cos(a), 3, 4.1 * Math.sin(a)],
          [2.44 * Math.cos(a + 0.785), 17, 2.44 * Math.sin(a + 0.785)],
          0.12,
          stone,
        );
      }
      spire(0, 17, 0, 0.18, 5, white);
    }
  } else if (id === "liberty") {
    R(0, 1.9, 0, 7, 3.8, 7, stone, 0.7);
    B(0, 4, 0, 6, 0.56, 6, white);
    C(0, 7.24, 0, 2.15, 0.92, 6.32, jade, 9);
    C(0, 11.1, 0, 0.81, 0.79, 1.49, jade);
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI) / 6;
      beam(
        [0, 11.42, 0],
        [2.08 * Math.cos(a), 11.42 + 1.7 * Math.sin(a), 0],
        0.135,
        jade,
      );
    }
    beam([-1, 9, 0], [-2.1, 13.7, 0.17], 0.67, jade);
    C(-2.1, 14, 0.17, 0.3, 0.7, 0.94, jade);
    D(-2.1, 14.48, 0.17, 0.55, 1.2, gold);
    beam([0.8, 9.7, 0], [1.64, 8.5, 0.9], 0.76, jade);
    B(1.5, 9, 1, 1.38, 2, 0.36, 0x467367);
  } else if (has("arc", "brandenburg", "arch", "victory")) {
    if (id === "arc") {
      for (const s of [-1, 1]) {
        B(s * 3.8, 3, 0, 3.4, 6, 4, white);
        B(s * 3.8, 0.29, 0, 3.72, 0.6, 4.3, stone);
        for (const v of [-1, 1]) {
          B(s * 3.8, 2.64, v * 2, 1.85, 4, 0.18, stone);
          D(s * 3.8, 3.2, v * 2.14, 0.72, 1.13, sand);
        }
      }
      for (let i = 0; i < 22; i++) {
        const x = ((i + 0.5) * 4.2) / 22 - 2.1,
          h = 4 + Math.sqrt(4.41 - x * x);
        B(x, (h + 7) * 0.5, 0, 0.203, 7 - h, 4, white);
      }
      B(0, 7.25, 0, 11.4, 0.51, 4.43, sand);
      B(0, 8.14, 0, 11, 1.32, 4, white);
      for (let i = -5; i <= 5; i++) B(i, 8.1, 0, 0.14, 1.16, 4.18, stone);
      B(0, 8.9, 0, 11.6, 0.21, 4.5, white);
    } else if (id === "brandenburg") {
      for (const s of [-1, 1]) pillars(10, 0, 5.5, 1.56 * s, 6);
      B(0, 5.6, 0, 11.6, 1, 4.27, sand);
      B(0, 6.22, 0, 12, 0.34, 4.49, white);
      B(0, 6.64, 0, 8.42, 0.7, 4.1, sand);
      for (let i = -1.5; i <= 1.5; i++) {
        B(i, 7.64, 0, 0.52, 1.01, 1.4, jade);
        B(i, 8.31, 0.51, 0.41, 0.61, 0.7, jade);
      }
      spire(0, 7.51, -0.6, 0.09, 2.25, jade);
    } else if (id === "victory") {
      B(0, 1.4, 0, 6, 2.8, 6, brick);
      C(0, 3, 0, 3, 3, 0.4, white);
      C(0, 8, 0, 1.3, 0.92, 10, sand);
      for (let y = 4; y <= 13; y += 3) C(0, y, 0, 1.4, 1.4, 0.19, gold);
      C(0, 14.4, 0, 0.81, 0.36, 2.68, gold);
      D(0, 15.8, 0, 0.45, 0.73, gold);
      for (let s of [-1, 1])
        beam([0, 15, 0], [s * 1.77, 16.2, -0.76], 0.47, gold);
    } else
      for (const v of [-1, 1]) {
        beam([v * 5, 0, 0], [-v * 3, 10, v * 0.29], 0.51, steel);
        beam([v * 4.5, 0, 0], [v * 2.8, 3, 0], 1.21, shade);
        beam([v * 4.45, 3.23, 0], [v * 1.3, 1.3, 0], 0.32, gold);
      }
  } else if (has("customs", "ferry", "kremlin", "clock")) {
    const c = id === "kremlin" ? red : stone;
    if (id !== "clock") hall(0, 0, 12, 3.9, 4, c, 3);
    const x = 0,
      h = has("kremlin") ? 11 : 8;
    hall(x, 1, 2.87, h, 2.84, c, 6);
    for (const s of [-1, 1])
      for (const v of [-1, 1])
        B(x + s * 1.3, h / 2, 1 + v * 1.35, 0.26, h + 0.88, 0.27, white);
    clock(x, h + 1, 1, c);
    B(x, h + 2.4, 1, 3.12, 0.35, 3.12, white);
    R(x, h + 3.8, 1, 2.93, 2.62, 2.93, id === "kremlin" ? jade : slate, 0.11);
    spire(x, h + 5, 1, 0.17, 1.39, gold);
  } else if (has("keep", "pass", "citadel", "nineveh")) {
    const c = id === "pass" ? shade : id === "citadel" ? sand : stone;
    if (id === "pass") {
      for (let s of [-1, 1])
        for (let i = 0; i < 4; i++)
          B(
            s * (i + 2),
            0.64 + i * 0.13,
            1 - i * 0.75,
            2.44,
            1.25 + i * 0.26,
            1.85,
            shade,
          );
      B(-1, 1.5, -1, 3.6, 3.2, 3.5, stone);
      R(-1, 3.8, -1, 4.77, 1.14, 4.61, slate);
      C(0.61, 4.3, -1, 0.07, 0.07, 8.7, black);
      B(1.71, 7.7, -1, 2.27, 1.54, 0.1, red);
    } else {
      gate(12, 4.15, c);
      for (let x = -6; x <= 6; x++) B(x, 4.48, 2.38, 0.56, 0.72, 0.56, c);
      for (let s of [-1, 1])
        for (let v of [-1, 1]) {
          if (id === "citadel") C(s * 5, 3, v * 2.41, 1.55, 1.57, 6, c, 10);
          else B(s * 5, 3, v * 2.41, 2.81, 6, 2.81, c);
          if (id === "keep") spire(s * 5, 5.92, v * 2.41, 1.52, 2.7, slate);
          else
            for (let j = -1; j <= 1; j++)
              B(s * 5 + j, 6.2, v * 2.41, 0.58, 0.66, 2.7, c);
        }
      if (id === "citadel") dome(0, 4, 0, 2.23, steel);
    }
  } else if (has("colosseum", "rotunda")) {
    if (id === "colosseum") {
      for (let i = 0; i < 36; i++) {
        const a = (i * Math.PI) / 18,
          x = Math.sin(a) * 6,
          z = Math.cos(a) * 4.7;
        const floors = Math.cos(a) > 0.29 ? 2 : 3;
        for (let j = 0; j < floors; j++) {
          B(x, j * 1.8 + 0.92, z, 0.43, 1.84, 1.05, sand, a);
          B(x, j * 1.8 + 1.62, z, 1.24, 0.55, 1.16, white, a);
          B(x * 0.75, j * 1.15 + 0.57, z * 0.75, 1.13, 1.2, 0.73, stone, a);
        }
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        C(Math.sin(a) * 3.7, 3.25, Math.cos(a) * 3.7, 0.51, 0.46, 6.5, sand);
      }
      C(0, 6.6, 0, 4.6, 4.6, 1, white);
      D(0, 7, 0, 4.3, 2.8, brick);
    }
  } else if (has("blue", "sophia", "grand", "nuri", "martyr")) {
    const c = id === "sophia" ? brick : id === "blue" ? stone : sand;
    if (id === "martyr") {
      for (let s of [-1, 1]) {
        part(
          new T.SphereGeometry(
            1,
            16,
            12,
            s > 0 ? Math.PI / 2 : -Math.PI / 2,
            Math.PI,
            0,
            Math.PI / 2,
          ),
          -s * 1.28,
          0,
          -s * 0.91,
          4.24,
          8,
          4.24,
          0x168b95,
        );
      }
      C(0, 4, 0, 0.11, 0.1, 8, black);
    } else {
      B(0, 1.86, 0, 8.7, 3.76, 7.91, c);
      for (let s of [-1, 1])
        for (let v of [-1, 1]) D(2.38 * s, 3.72, 2 * v, 2.28, 2.04, steel);
      dome(
        0,
        4.45,
        0,
        id === "nuri" ? 2.2 : 3.46,
        id === "nuri" ? jade : steel,
      );
      const n = { nuri: 1, blue: 6, grand: 2, sophia: 4 }[id];
      for (let i = 0; i < n; i++) {
        const x = (i % 2 ? 1 : -1) * 5.3,
          z = i < 2 ? -3.9 : i < 4 ? 4.28 : 0,
          h = id === "nuri" ? 12 : 9;
        C(x, h / 2, z, 0.62, 0.32, h, c);
        C(x, h * 0.7, z, 0.7, 0.7, 0.33, white);
        C(x, h, z, 0.55, 0.55, 0.3, c);
        spire(x, h, z, 0.55, 2.53, slate);
      }
    }
  } else if (
    has(
      "dome",
      "peter",
      "dom",
      "stpaul",
      "station",
      "pantheon",
      "reichstag",
      "bolshoi",
      "basil",
    )
  ) {
    if (id === "basil") {
      for (let i = 0; i <= 8; i++) {
        const x = i === 8 ? 0 : 4 * Math.sin(i * 0.7854),
          z = i === 8 ? 0 : 4 * Math.cos(i * 0.7854),
          h = i === 8 ? 11 : i % 2 ? 5 : 7;
        C(x, h / 2, z, 1.56, 1.12, h, red, 8);
        const c = [gold, jade, blue, brick][i % 4];
        for (let j = 0; j < 3; j++)
          C(x, h - 2 * j, z, 1.45, 1.44, 0.24, white, 8);
        C(x, h + 0.44, z, 0.86, 1.47, 0.84, c);
        spire(x, h + 0.84, z, 1.48, 2.3, c);
      }
    } else {
      const h = id === "station" ? 3.4 : 4.8;
      if (id === "pantheon") {
        C(0, 2, -1, 4, 4, 4, sand);
        D(0, 4, -1, 4, 2.18, stone);
      } else hall(0, -0.3, 12, h, 6, id === "station" ? brick : white, 3);
      pillars(7, 0, h, 3.36, 8);
      B(0, h, 3.36, 8, 0.65, 2.56, sand);
      R(0, h + 1, 3.36, 8.1, 1.46, 2.6, white, 0.09);
      if (id === "reichstag") {
        for (let s of [-1, 1])
          for (let v of [-1, 1]) {
            B(5 * s, 3, 2.57 * v, 2, 6, 2.13, stone);
            R(5 * s, 6.55, 2.57 * v, 2.22, 1.22, 2.42, slate);
          }
        D(0, h, 0, 2.94, 3.2, glass);
      } else if (!has("bolshoi", "pantheon")) {
        dome(
          0,
          h,
          -0.5,
          has("station") ? 2.5 : 3.42,
          id === "dom" ? jade : steel,
        );
        if (has("dom", "stpaul", "peter"))
          for (const v of [-1, 1]) dome(v * 4.73, h, 1.91, 1.16, jade);
      }
    }
  } else if (has("kuwait", "cairotower", "sky", "galata")) {
    if (id === "kuwait")
      for (let i = 0; i < 3; i++) {
        const x = [-3, 1, 4][i],
          h = [15, 19, 11][i];
        spire(x, 0, 0, 0.72, h, white);
        if (i !== 2)
          part(
            new T.SphereGeometry(1, 16, 12),
            x,
            h * 0.52,
            0,
            2.1,
            2.14,
            2.1,
            blue,
          );
        if (i === 1)
          part(
            new T.SphereGeometry(1, 16, 12),
            x,
            14.8,
            0,
            1.26,
            1.23,
            1.26,
            jade,
          );
      }
    else if (id === "galata") {
      C(0, 4.8, 0, 3.23, 2.72, 9.6, sand);
      C(0, 9.54, 0, 3, 3, 0.43, white);
      spire(0, 9.7, 0, 3.1, 4.77, slate);
      for (let i = 0; i < 12; i++)
        B(
          2.74 * Math.sin(0.524 * i),
          8,
          2.74 * Math.cos(0.524 * i),
          0.44,
          1.17,
          0.19,
          black,
          i * 0.524,
        );
    } else {
      const c = id === "sky" ? white : sand;
      C(0, 7, 0, 1.68, 1.09, 14, c);
      C(0, 13, 0, 1.6, 2.37, 2, glass);
      C(0, 14.5, 0, 2.48, 2.48, 0.98, c);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.524;
        beam(
          [1.9 * Math.cos(a), 0, 1.9 * Math.sin(a)],
          [1.6 * Math.cos(a + 0.57), 12, 1.6 * Math.sin(a + 0.57)],
          0.16,
          white,
        );
      }
      if (id === "sky") {
        C(0, 16, 0, 1, 0.79, 4, steel);
        C(0, 17, 0, 1.63, 1.63, 0.82, glass);
      }
      spire(0, 15, 0, 0.38, id === "sky" ? 7 : 3, c);
    }
  } else if (id === "pyramids") {
    for (const [x, z, w] of [
      [-3.3, -1.9, 7.75],
      [3.6, 1.8, 5.94],
      [-3.3, 4.04, 3.55],
    ]) {
      R(x, 0.36 * w, z, w, 0.72 * w, w, 0xd0a260, 0.002);
      R(x, 0.662 * w, z, w * 0.18, w * 0.131, w * 0.18, 0xe6cb91, 0.002);
    }
  } else if (id === "notredame") {
    hall(0, -1, 7, 5, 10, white, 3);
    R(0, 6, -1, 6.94, 2.37, 9.92, slate, 0.17);
    for (let s of [-1, 1]) {
      hall(s * 2.79, 3, 2.88, 9, 2.77, white, 4);
      for (let i = -1; i <= 1; i++)
        B(2.8 * s + i, 8.98, 3, 0.17, 0.86, 3, stone);
    }
    D(0, 4.6, 4.06, 1, 1.17, glass);
    spire(0, 6, -1, 0.72, 5, slate);
  } else if (has("haye", "farm", "village", "octagon", "barn", "chapel")) {
    const c = id === "farm" ? brick : id === "barn" ? red : white;
    hall(0, -1, 8.6, 3.09, 4, c);
    R(0, 4, -1, 9.35, 1.98, 4.53, id === "farm" ? brick : slate, 0.16);
    if (id === "chapel") {
      hall(0, 1.76, 2.57, 6, 2.3, stone, 3);
      spire(0, 5.99, 1.72, 1.72, 4, slate);
    } else if (id === "octagon") {
      C(1, 3.39, -1, 2, 2, 2, white, 8);
      C(1, 4.87, -1, 2.59, 0.45, 1.37, slate, 8);
    } else
      for (const s of [-1, 1]) {
        hall(s * 5.06, 2.66, 2.87, 2, 4.55, c, 1);
        R(s * 5.06, 2.62, 2.66, 3.38, 1.33, 5.22, slate, 0.21);
      }
  } else if (has("louvre", "seminary", "cathay", "buckingham", "warehouse")) {
    const h = id === "warehouse" ? 6 : 4.5;
    hall(
      0,
      0,
      12,
      h,
      6.4,
      has("seminary", "warehouse") ? brick : white,
      id === "warehouse" ? 5 : 3,
    );
    if (id === "louvre" || id === "seminary") {
      R(0, h + 0.98, 0, 12.6, 1.9, 6.55, slate, 0.52);
      hall(0, 0, 3.51, 2.67, 3.21, white, 1, h);
      dome(0, h + 2.64, 0, 1.55, slate);
    }
    if (id === "cathay") {
      hall(0, 0, 6, 3.2, 5.57, stone, 2, h);
      R(0, h + 5, 0, 6.5, 3.87, 6.5, jade, 0.12);
    }
    if (id === "buckingham") pillars(6, 0, h, 3.62, 6);
    if (id === "warehouse")
      for (let x = -6; x <= 6; x += 2) B(x, 3, 0, 0.23, 6, 6.82, stone);
  } else throw new Error("Unknown landmark " + id);
  B(
    0,
    -1.47,
    0,
    13.8,
    3.06,
    10.96,
    has("pyramids", "nuri", "pass") ? sand : stone,
  );

  for (const sign of [-1, 1]) {
    B(sign * 6.83, 0.09, 0, 0.19, 0.108, 10.9, stone);
    B(0, 0.09, sign * 5.39, 13.51, 0.114, 0.207, stone);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const stonework = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
  });
  stonework.customProgramCacheKey = () => "landmark-stone";
  stonework.onBeforeCompile = (s) => {
    const varying = "varying vec3 localPoint;\n";
    const textured = surfaceMaps(s, {
      plasterLand: "plastered_wall_02-Diffuse",
      stoneLand: "brushed_concrete-Diffuse",
    });
    s.vertexShader =
      varying +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      localPoint=position;`,
      );
    s.fragmentShader =
      varying +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec3 p=localPoint;
      ${
        textured
          ? `
        vec3 planeDir=abs(normalize(cross(dFdx(p),dFdy(p))));
        vec2 coord=planeDir.y>.63?p.xz:planeDir.x>planeDir.z?p.zy:p.xy;
        float castLight=texture2D(stoneLand,coord*.52).g;
        float lime=texture2D(plasterLand,coord*.311).r;
        diffuseColor.rgb*=clamp(.284+.674*castLight+.446*lime,.68,1.24);
        vec2 tiles=coord*vec2(1.79,3.57);
        tiles.x+=.5*mod(floor(tiles.y),2.);
        vec2 joints=smoothstep(vec2(.0),max(fwidth(tiles)*.85,vec2(.026)),fract(tiles));
        diffuseColor.rgb*=1.-(1.-min(joints.x,joints.y))*(1.-smoothstep(.1,.32,length(fwidth(tiles))))*.137;
      `
          : ""
      }
      vec3 grain=fract(floor(p*7.)*vec3(.151,.327,.243));
      float grit=fract(dot(grain,grain.yzx+6.734));
      float shadow=smoothstep(.02,1.53,p.y);
      diffuseColor.rgb*=mix(.7,1.,shadow)*(.91+grit*.14);
      if(p.y<.08){
        vec2 paving=p.xz*vec2(.72,1.12);
        paving.x+=.5*mod(floor(paving.y),2.);
        vec2 joint=smoothstep(vec2(.0),max(fwidth(paving),vec2(.034)),fract(paving));
        diffuseColor.rgb*=.69+.32*min(joint.x,joint.y);
      }`,
      );
  };
  const mesh = new T.Mesh(g, stonework);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = id;
  return mesh;
}
