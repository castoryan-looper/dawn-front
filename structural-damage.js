import * as T from "three";

// Each frame comes from the pristine geometry. Identical damaged buildings
// share buffers, while each instance owns its flag, animation and smoke timers.
const variants = new WeakMap();
const char = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.91,
  metalness: 0.13,
  side: T.DoubleSide,
});
const up = new T.Vector3(0, 1, 0);
const block = new T.BoxGeometry().toNonIndexed().attributes.position;
const v = (...a) => new T.Vector3(...a);

export const damageGrade = (hp) =>
  hp <= 0.25 ? 3 : hp <= 0.5 ? 2 : hp <= 0.78 ? 1 : 0;

function fractured(source, grade, side, k) {
  let cache = variants.get(source);
  if (!cache) variants.set(source, (cache = new Map()));
  const key = grade * side;
  if (cache.has(key)) return cache.get(key);
  let seed = 0x51da42 + k * 37 + side;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const geo = source.clone();
  if (!source.boundingBox) source.computeBoundingBox();
  const bounds = source.boundingBox,
    size = bounds.getSize(v()),
    center = bounds.getCenter(v());
  const { position: pos, color } = geo.attributes;
  const halfX = size.x * 0.5,
    halfZ = size.z * 0.5;
  const sink = [0, 0.065, 0.33, 0.65][grade];
  const shade = [0, 0.16, 0.37, 0.62][grade];
  let first = 0;
  // Move whole components when they are small. Bend large roof sheets along
  // the damaged bay. The concrete footing stays fixed, including on slopes.
  const part = new T.Box3(),
    point = v();
  for (const end of source.userData.componentEnds) {
    part.makeEmpty();
    for (let i = first; i < end; i++)
      part.expandByPoint(point.fromBufferAttribute(pos, i));
    const pivot = part.getCenter(v());
    const small =
      part.max.x - part.min.x < 1.2 && part.max.z - part.min.z < 1.2;
    const twist = (random() - 0.5) * sink,
      soot = 0.77 + 0.34 * random();

    for (let i = first; i < end; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const u = (((small ? pivot.x : x) - center.x) / halfX) * side;
      const w = ((small ? pivot.z : z) - center.z) / halfZ;
      const damage = T.MathUtils.smoothstep(
        u * 0.58 + w * 0.51 + 0.33,
        -0.31,
        0.96,
      );
      const local =
        (0.12 + 0.88 * damage) * T.MathUtils.smoothstep(y, 0.17, 0.77);
      const height = Math.max(0, y - 0.2);
      const bend = height * local * sink;
      const crease = twist * local;
      pos.setXYZ(
        i,
        x + side * bend * 0.25 + crease * (z - pivot.z),
        y - bend + crease * (x - pivot.x),
        z + bend * 0.16 - crease * (x - pivot.x),
      );
      const lum = 1 - Math.min(0.95, shade * (0.49 + local * 1.33) * soot);
      color.setXYZ(
        i,
        color.getX(i) * lum,
        color.getY(i) * lum * (1 - shade * 0.17),
        color.getZ(i) * lum * (1 - shade * 0.23),
      );
    }
    first = end;
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  // Probe the finished mesh for an exposed panel. This also accommodates
  // the wall, low emplacements, dock, and different faction roof designs.
  const sample = new T.Mesh(geo, char);
  const cast = new T.Raycaster();
  const xyz = [],
    rgb = [],
    vents = [];
  const q = new T.Quaternion(),
    tint = new T.Color();
  function vertex(p, c) {
    tint.setHex(c);
    xyz.push(p.x, p.y, p.z);
    rgb.push(tint.r, tint.g, tint.b);
  }
  function beam(p, length, width, depth, angle, pitch, c) {
    q.setFromEuler(new T.Euler(pitch, angle, pitch * 0.37, "YXZ"));
    const scale = v(length, width, depth);
    for (let j = 0; j < block.count; j++)
      vertex(
        point
          .fromBufferAttribute(block, j)
          .multiply(scale)
          .applyQuaternion(q)
          .add(p),
        c,
      );
  }
  const rubble = [0x65594c, 0x92836e, 0x3e3932, 0x746856, 0x363837];
  function breach(origin, dir, radius, roof) {
    cast.set(origin, dir);
    const hit = cast.intersectObject(sample, false)[0];
    if (!hit) return;
    const n = hit.face.normal.clone();
    if (n.dot(dir) > 0) n.negate();
    const at = hit.point.clone().addScaledVector(n, 0.024);
    if (roof) vents.push(at);
    const axes = new T.Quaternion().setFromUnitVectors(up, n);
    // Fused black centre, chipped raised lip and jagged exposed masonry.
    const ring = [],
      rim = [];
    for (let j = 0; j < 19; j++) {
      const a = (j * 2 * Math.PI) / 19,
        r = radius * (0.73 + 0.45 * random());
      const leg = v(Math.cos(a) * r, 0, Math.sin(a) * r).applyQuaternion(axes);
      ring.push(
        at
          .clone()
          .addScaledVector(leg, 0.65)
          .addScaledVector(n, r * (0.05 + 0.18 * random())),
      );
      rim.push(at.clone().add(leg).addScaledVector(n, -0.022));
    }
    for (let j = 0; j < ring.length; j++) {
      const next = (j + 1) % ring.length;
      const c = j % 3 ? 0x191715 : 0x292420;
      vertex(at, 0x060504);
      vertex(ring[j], c);
      vertex(ring[next], c);
      for (const p of [
        ring[j],
        rim[j],
        rim[next],
        ring[j],
        rim[next],
        ring[next],
      ])
        vertex(p, j % 4 ? 0x42392f : 0x272524);
      if (roof && j % 3 === 0)
        beam(
          ring[j],
          radius * 0.54,
          0.063,
          0.115,
          j * 1.24,
          random() * 1.36,
          rubble[j % 5],
        );
    }
    if (roof && grade >= 2) {
      for (let j = 0; j < grade + 1; j++) {
        const p = ring[(j * 5 + 1) % ring.length];
        beam(
          p,
          radius * (0.84 + random()),
          0.062,
          0.071,
          random() * 3,
          random() * 2.8,
          0x322f2b,
        );
        beam(
          p,
          0.064,
          radius * (0.3 + 0.54 * random()),
          0.057,
          random() * 3,
          0.3 + random(),
          0x453b32,
        );
      }
    }
  }
  const top = bounds.max.y + 2;
  const r =
    Math.min(0.85, halfZ * 0.56, halfX * 0.52) * [0, 0.64, 0.94, 1.08][grade];
  const tx = center.x + halfX * side * 0.39,
    tz = k === 18 ? -1.33 : center.z + halfZ * 0.29;
  breach(v(tx, top, tz), v(0, -1, 0), r, true);
  if (!vents.length) breach(v(center.x, top, center.z), v(0, -1, 0), r, true);
  // The open basin of a shipyard has no roof on which to start a fire.
  if (!vents.length)
    breach(v(center.x, top, center.z - halfZ * 0.65), v(0, -1, 0), r, true);
  if (grade === 3)
    breach(
      v(center.x - halfX * 0.39, top, center.z - halfZ * 0.33),
      v(0, -1, 0),
      r * 0.72,
      true,
    );
  const level = Math.min(1.03, bounds.max.y * 0.44);
  breach(v(tx, level, bounds.max.z + 1), v(0, 0, -1), r * 0.81, false);
  if (grade > 1)
    breach(
      v(center.x + (halfX + 1) * side, level * 0.75, tz),
      v(-side, 0, 0),
      r * 0.71,
      false,
    );
  for (let i = 0; i < grade * 9; i++) {
    const along = random() * 1.24 - 0.32;
    const reach = 0.77 + random() * 0.37;
    const x = center.x + side * halfX * (i % 2 ? along : reach);
    const z = center.z + halfZ * (i % 2 ? reach : along);
    const h = 0.052 + random() * 0.072 * grade;
    beam(
      v(x, h * 0.64 + 0.058, z),
      h * 1.84,
      h,
      h * 1.03,
      random() * 6.28,
      random() * 0.72,
      rubble[i % 5],
    );
  }
  const trim = new T.BufferGeometry();
  trim.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  trim.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  trim.computeVertexNormals();
  const result = { geo, trim, vents };
  cache.set(key, result);
  return result;
}

function change(u, grade) {
  const mesh = u.shell.getObjectByName("structure");
  if (!mesh?.geometry.userData.componentEnds) return;
  const side = u.netId % 2 ? 1 : -1;
  const state = (u.wounds ??= { original: mesh.geometry });
  if (state.fragments) mesh.remove(state.fragments);
  const mast = mesh.getObjectByName("mast"),
    flag = mesh.getObjectByName("nationalFlag");
  const equipment =
    u.shell.getObjectByName("equipment") || u.shell.getObjectByName("array");
  if (mast && flag) {
    state.post ??= { mast: mast.position.clone(), flag: flag.position.clone() };
    const bend = [0, 0.028, 0.132, 0.34][grade] * side;
    const turn = new T.Quaternion().setFromAxisAngle(v(0, 0, 1), bend);
    const pivot = state.post.mast.clone().setY(0);
    for (const [part, pos] of [
      [mast, state.post.mast],
      [flag, state.post.flag],
    ]) {
      part.position.copy(pos).sub(pivot).applyQuaternion(turn).add(pivot);
      part.rotation.z = bend;
    }
  }
  if (equipment) {
    state.initialY ??= equipment.position.y;
    equipment.rotation.z = side * [0, 0, 0.087, 0.39][grade];
    equipment.position.y =
      state.initialY * (1 - [0, 0.018, 0.095, 0.315][grade]);
  }
  u.damageStage = grade;
  if (!grade) {
    mesh.geometry = state.original;
    u.wounds = null;
    return;
  }
  const variant = fractured(state.original, grade, side, u.k);
  mesh.geometry = variant.geo;
  const fragments = new T.Mesh(variant.trim, char);
  fragments.name = "exposedFrame";
  fragments.receiveShadow = fragments.castShadow = true;
  mesh.add(fragments);
  state.fragments = fragments;
  state.vents = variant.vents;
  state.nextSmoke = state.nextFire = 0;
}

// Purely visual, driven by the same replicated health value on host and peers.
export function showDamage(u, t, fx, detail) {
  if (u.assembly || u.h <= 0) return;
  const grade = damageGrade(u.h / u.a[3]);
  const old = u.damageStage || 0;
  if (grade !== old) change(u, grade);
  const state = u.wounds;
  if (!state || !detail || !state.vents.length || t < state.nextSmoke) return;
  state.nextSmoke = t + [0, 1.36, 0.42, 0.21][grade];
  state.vents.forEach((vent, i) => {
    const p = u.shell.localToWorld(vent.clone());
    const scale = u.k === 20 ? 0.52 : u.k === 3 ? 1.26 : 1;
    fx.puff(
      p,
      scale * [0, 0.78, 1.52, 2.08][grade],
      grade === 1 ? 0x8a8177 : grade === 2 ? 0x524a41 : 0x363330,
    );
    if (grade > 1 && t >= state.nextFire)
      fx.burn(
        p,
        scale * (grade === 3 ? (i ? 0.78 : 1.23) : 0.58),
        grade === 3 ? 1.75 : 1.58,
      );
  });
  if (t >= state.nextFire) state.nextFire = t + (grade === 3 ? 1.07 : 1.29);
}
