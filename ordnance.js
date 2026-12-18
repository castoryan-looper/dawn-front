import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const axis = new T.Vector3(1, 0, 0);
function round(type) {
  const bomb = type === "bomb",
    missile = type === "missile";
  const r = bomb ? 0.123 : missile ? 0.072 : 0.085;
  const length = bomb ? 0.62 : missile ? 0.87 : 0.39;
  const pieces = [];
  function part(geo, c, x = 0) {
    geo.translate(x, 0, 0);
    const colors = [],
      tint = new T.Color(c);
    for (let i = 0; i < geo.attributes.position.count; i++)
      colors.push(tint.r, tint.g, tint.b);
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    pieces.push(geo);
  }
  function body(front, back, len, x, c) {
    part(
      new T.CylinderGeometry(front, back, len, 10).rotateZ(-Math.PI / 2),
      c,
      x,
    );
  }
  body(r, r, length, 0, bomb ? 0x445533 : missile ? 0xe0e5dd : 0xffc355);
  body(
    0.012,
    r,
    r * 2.25,
    length * 0.5 + r * 1.125,
    missile ? 0xd64e22 : 0xa0a7a0,
  );
  body(r * 1.05, r * 1.05, r * 0.67, length * 0.36, 0xffce34);
  body(r * 0.61, r, r * 1.1, -length * 0.5 - r * 0.55, 0x33393a);
  if (bomb || missile)
    for (const s of [0, Math.PI / 2]) {
      part(
        new T.BoxGeometry(0.19, r * 3.82, 0.031).rotateX(s),
        bomb ? 0xccaf5f : 0x778388,
        -length * 0.44,
      );
      if (missile)
        part(
          new T.BoxGeometry(0.132, 0.322, 0.019).rotateX(s),
          0xc3cac9,
          -0.072,
        );
    }
  return mergeGeometries(pieces);
}
const geometry = {
  bomb: round("bomb"),
  missile: round("missile"),
  shell: round("shell"),
};
const skin = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.52,
  metalness: 0.17,
});
export function typeFor(k) {
  if (k === 37 || k === 50) return "bomb";
  if ([6, 22, 24, 34, 35, 38, 43, 51].includes(k)) return "missile";
  if ([23, 36, 46].includes(k)) return "shell";
}
export function flightTime(type, length, heavy) {
  if (type === "bomb") return 0.57;
  if (type === "shell")
    return T.MathUtils.clamp(0.18 + length / 31, 0.25, 0.89);
  if (type === "missile")
    return T.MathUtils.clamp(0.11 + length / 33, 0.22, 0.75);
  return Math.max(0.085, length / (heavy ? 36 : 53));
}
// Share a single draw call per weapon. Simulation and damage also run off-screen.
export function ordnance(scene, add) {
  const batches = {};
  for (const [key, geo] of Object.entries(geometry)) {
    const m = new T.InstancedMesh(geo, skin, 96);
    m.name = key;
    m.count = 0;
    m.frustumCulled = false;
    scene.add(m);
    batches[key] = m;
  }
  const pose = new T.Object3D(),
    delta = new T.Vector3(),
    jet = new T.Vector3();
  function begin() {
    for (const mesh of Object.values(batches)) mesh.count = 0;
  }
  function fly(f, p, t) {
    const mesh = batches[f.type],
      bomb = f.type === "bomb",
      missile = f.type === "missile";
    const arc = bomb
      ? Math.max(0.7, f.start.y - p.y)
      : missile
        ? Math.min(6.6, f.span * 0.41)
        : Math.min(11.8, f.span * 0.61);
    delta.subVectors(p, f.start);
    p.lerpVectors(f.start, p, t);
    p.y += arc * t * (1 - t);
    delta.y += arc * (1 - 2 * t);
    if (t === 1 || !f.visible) return;
    delta.normalize();
    if (mesh.count < mesh.instanceMatrix.count) {
      pose.position.copy(p);
      pose.quaternion.setFromUnitVectors(axis, delta);
      pose.scale.setScalar(bomb ? 0.87 : f.shooter.k === 36 ? 1.24 : 1);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count++, pose.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
    jet.copy(p).addScaledVector(delta, bomb ? -0.314 : missile ? -0.53 : -0.24);
    if (!bomb) {
      const from = f.trail ?? f.start;
      const n = Math.min(
        10,
        Math.ceil(from.distanceTo(jet) / (missile ? 0.22 : 0.31)),
      );
      for (let i = 0; i < n; i++) {
        const q = from.clone().lerp(jet, (i + 1) / n);
        if (missile)
          add(
            0,
            q,
            new T.Vector3(0.03, 0.29, 0.04),
            0.83,
            0.191,
            0.69,
            0.67,
            0xe3e2d7,
          );
        else add(1, q, new T.Vector3(), 0.135, 0.24, 0.095, 0.77, 0xff942c);
      }
      f.trail = jet.clone();
      add(
        1,
        jet,
        new T.Vector3(),
        0.084,
        missile ? 0.92 : 0.57,
        0.17,
        1.46,
        0xffbf48,
      );
    } else add(1, jet, new T.Vector3(), 0.054, 0.29, 0.09, 0.72, 0xffce66);
  }
  return { begin, fly };
}
