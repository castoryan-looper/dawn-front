import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const axis = new T.Vector3(1, 0, 0);
function round(type) {
  const torpedo = type === "torpedo",
    bomb = type === "bomb",
    missile = type === "missile";
  const r = torpedo ? 0.093 : bomb ? 0.123 : missile ? 0.072 : 0.085;
  const length = torpedo ? 1.04 : bomb ? 0.62 : missile ? 0.87 : 0.39;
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
  body(
    r,
    r,
    length,
    0,
    torpedo ? 0x37545c : bomb ? 0x445533 : missile ? 0xe0e5dd : 0xffc355,
  );
  body(
    0.012,
    r,
    r * 2.25,
    length * 0.5 + r * 1.125,
    torpedo ? 0xff8e32 : missile ? 0xd64e22 : 0xa0a7a0,
  );
  body(r * 1.05, r * 1.05, r * 0.67, length * 0.36, 0xffce34);
  body(r * 0.61, r, r * 1.1, -length * 0.5 - r * 0.55, 0x33393a);
  if (torpedo || bomb || missile)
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
  torpedo: round("torpedo"),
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
  if ([6, 22, 24, 34, 35, 38, 43, 51, 54, 55, 59].includes(k)) return "missile";
  if ([23, 36, 46].includes(k)) return "shell";
}
// A short vertical boost clears the deck before the vehicle pitches over.
// Position and tangent stay continuous across the end of the boost.
export function verticalTrack(start, p, dir, t) {
  const boost = 0.23,
    height = 2.15;
  dir.subVectors(p, start);
  if (t <= boost) {
    p.copy(start);
    p.y += (height * t) / boost;
    dir.set(0, 1, 0);
    return;
  }
  const s = (t - boost) / (1 - boost),
    up = (height * (1 - boost)) / boost;
  const along = s * s * (2 - s),
    tangent = s * (4 - 3 * s);
  p.lerpVectors(start, p, along);
  p.y += height * (1 - along) + up * s * (1 - s);
  dir.multiplyScalar(tangent);
  dir.y += up * (1 - 2 * s) - height * tangent;
}
export function flightTime(type, length, heavy) {
  if (type === "torpedo")
    return T.MathUtils.clamp(0.3 + length / 12, 0.4, 1.75);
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
    const boost = f.assisted && t < 0.72;
    const missile = f.type === "missile" || f.rocket || boost;
    const mesh = batches[missile ? "missile" : f.type],
      bomb = f.type === "bomb";
    const torpedo = f.type === "torpedo" && !missile;
    const arc = torpedo
      ? 0
      : bomb
        ? Math.max(0.7, f.start.y - p.y)
        : missile
          ? Math.min(6.6, f.span * 0.41)
          : Math.min(11.8, f.span * 0.61);
    delta.subVectors(p, f.start);
    if (boost) {
      p.lerpVectors(f.start, p, 0.72);
      p.y = 0.11;
      verticalTrack(f.start, p, delta, t / 0.72);
    } else if (f.vertical) verticalTrack(f.start, p, delta, t);
    else {
      p.lerpVectors(f.start, p, t);
      const lift = f.rocket ? Math.min(9, f.span * 0.85) : arc;
      p.y += lift * t * (1 - t);
      delta.y += lift * (1 - 2 * t);
    }
    if (torpedo) {
      // Air-dropped torpedoes clear the coast in flight, then run flat.
      const drop = f.start.y > 0.2;
      const falling = drop && t < 0.72;
      p.y = falling ? 0.11 + (f.start.y - 0.11) * (1 - (t / 0.72) ** 2) : 0.11;
      delta.y = falling ? (-2 * (f.start.y - 0.11) * t) / 0.72 ** 2 : 0;
    }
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
    if (torpedo) {
      if (p.y > 0.12) return;
      jet.copy(p).addScaledVector(delta, -0.55);
      if (!f.trail && f.start.y > 0.2)
        for (let i = 0; i < 6; i++)
          add(
            0,
            jet,
            new T.Vector3(Math.cos(i), 1.35, Math.sin(i)),
            0.38,
            0.18,
            0.37,
            0.75,
            0xb1f1ff,
          );
      const from = f.trail ?? jet;
      const n = Math.min(
        10,
        Math.max(1, Math.ceil(from.distanceTo(jet) / 0.17)),
      );
      for (let i = 1; i <= n; i++)
        add(
          0,
          from.clone().lerp(jet, i / n),
          new T.Vector3(0, 0.06, 0),
          0.56,
          0.12,
          0.34,
          0.91,
          0xa3f4ff,
        );
      f.trail = jet.clone();
      return;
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
