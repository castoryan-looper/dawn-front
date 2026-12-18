import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Shared trusswork, gearbox and a separately animated drilling carriage.
const rigs = new Map();
function model(diamond) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.54,
    metalness: 0.27,
  });
  const gun = 0x29343c,
    pale = 0xcacfc6,
    steel = 0x62747a,
    signal = diamond ? 0x32caeb : 0xffab1c;
  const parts = [];
  function part(geo, x, y, z, color, rx = 0, rz = 0) {
    geo.rotateX(rx);
    geo.rotateZ(rz);
    geo.translate(x, y, z);
    const rgb = [],
      c = new T.Color(color);
    for (let i = 0; i < geo.attributes.position.count; i++)
      rgb.push(c.r, c.g, c.b);
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    parts.push(geo);
  }
  const box = (x, y, z, w, h, d, c, rx, rz) =>
    part(new T.BoxGeometry(w, h, d), x, y, z, c, rx, rz);
  const tube = (x, y, z, r, h, c, rx) =>
    part(new T.CylinderGeometry(r, r, h, 12), x, y, z, c, rx);
  function mesh() {
    const m = new T.Mesh(mergeGeometries(parts), mat);
    m.castShadow = m.receiveShadow = true;
    parts.length = 0;
    return m;
  }
  box(0, 0.085, 0, 1.72, 0.18, 1.56, steel);
  tube(0, 0.24, 0, 0.53, 0.21, gun);
  tube(0, 0.38, 0, 0.37, 0.12, signal);
  for (const s of [-1, 1]) {
    box(0.05, 0.27, 0.69 * s, 1.48, 0.19, 0.132, signal);
    box(-0.64, 0.56, 0.29 * s, 0.37, 0.78, 0.42, gun);
    box(-0.64, 0.93, 0.29 * s, 0.4, 0.094, 0.43, pale);
    tube(-0.645, 1.19, s * 0.26, 0.071, 0.54, steel);
    for (const q of [-1, 1]) {
      box(
        q * 0.33,
        1.5,
        s * 0.33,
        0.077,
        2.65,
        0.077,
        pale,
        -s * 0.119,
        q * 0.119,
      );
      box(q * 0.76, 0.182, s * 0.7, 0.29, 0.316, 0.28, gun);
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.58 + i * 0.57,
        r = 0.48 - (y - 0.22) * 0.12;
      box(
        0,
        y,
        s * r,
        0.066,
        Math.hypot(2 * r, 0.54),
        0.058,
        steel,
        -s * 0.12,
        (i % 2 ? -1 : 1) * Math.atan((2 * r) / 0.54),
      );
      box(
        s * r,
        y,
        0,
        0.058,
        Math.hypot(2 * r, 0.54),
        0.066,
        steel,
        (i % 2 ? -1 : 1) * Math.atan((2 * r) / 0.54),
        s * 0.12,
      );
      box(
        0,
        y + 0.265,
        s * (r - 0.036),
        2 * r,
        0.064,
        0.06,
        i % 2 ? signal : gun,
      );
      box(
        s * (r - 0.036),
        y + 0.265,
        0,
        0.06,
        0.064,
        2 * r,
        i % 2 ? signal : gun,
      );
    }
  }
  box(0, 2.84, 0, 0.66, 0.14, 0.64, gun);
  tube(0, 3.012, 0, 0.21, 0.24, signal, Math.PI / 2);
  box(0.27, 3.04, 0.2, 0.071, 0.44, 0.072, pale);
  tube(0.27, 3.295, 0.2, 0.079, 0.13, 0xff5034);
  tube(0, 1.5, 0, 0.05, 2.62, gun);
  const tower = mesh();
  tube(0, -0.244, 0, 0.093, 1.328, steel);
  tube(0, 0.32, 0, 0.169, 0.46, signal);
  for (const y of [0.14, 0.49]) tube(0, y, 0, 0.19, 0.089, gun);
  const bit = mesh();
  bit.name = "borer";
  tower.add(bit);
  return tower;
}
export function derrick(diamond, enabled) {
  if (!rigs.has(diamond)) rigs.set(diamond, model(diamond));
  const rig = rigs.get(diamond).clone();
  rig.name = "derrick";
  const bit = rig.getObjectByName("borer");
  rig.userData.enabled = !!enabled;
  rig.cycle = (t, active) => {
    const running = enabled && active;
    bit.position.y = running ? 1.38 + 0.475 * Math.sin(t * 5.4) : 1.57;
    bit.rotation.y = running ? t * 4 : 0;
  };
  rig.cycle(0, false);
  return rig;
}
