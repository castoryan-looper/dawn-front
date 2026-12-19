import * as T from "three";
import { human } from "./rules.js";

// Bake a neutral articulated model once per player and type. Vertex clustering
// spans adjoining parts, so boots, wheels and badges don't each cost a draw.
// Keep original face paint and split rotating turrets at their actual pivot.
function simplify(root, upper, turret, scale) {
  const cells = new Map(),
    faces = [],
    seen = new Set();
  const vertices = [],
    colors = [],
    p = new T.Vector3(),
    color = new T.Color();
  const inv = new T.Matrix4();
  if (turret) inv.copy(upper.matrixWorld).invert();
  const transform = new T.Matrix4();
  root.traverseVisible((part) => {
    if (!part.isMesh || !part.geometry.attributes.position) return;
    let top = false;
    for (let n = part; n; n = n.parent) if (n === upper) top = true;
    if (top !== turret) return;
    transform.multiplyMatrices(inv, part.matrixWorld);
    const { attributes, index } = part.geometry,
      pos = attributes.position;
    const ids = [];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(transform);
      const key =
        Math.round(p.x * scale) +
        Math.round(p.y * scale) * 1024 +
        Math.round(p.z * scale) * 1048576;
      let cell = cells.get(key);
      if (!cell)
        cells.set(
          key,
          (cell = { id: cells.size, point: new T.Vector3(), n: 0 }),
        );
      cell.point.add(p);
      cell.n++;
      ids.push(cell);
    }
    const count = index ? index.count : ids.length;
    for (let i = 0; i < count; i += 3) {
      const ia = index ? index.getX(i) : i,
        ib = index ? index.getX(i + 1) : i + 1,
        ic = index ? index.getX(i + 2) : i + 2;
      const a = ids[ia],
        b = ids[ib],
        c = ids[ic];
      if (a === b || b === c || a === c) continue;
      const key = a.id + 65536 * b.id + 4294967296 * c.id;
      if (seen.has(key)) continue;
      seen.add(key);
      faces.push(a, b, c);
      if (attributes.color) color.fromBufferAttribute(attributes.color, ia);
      else color.copy(part.material.color);
      for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b);
    }
  });
  if (!faces.length) return null;
  for (const cell of cells.values()) cell.point.divideScalar(cell.n);
  for (const { point } of faces) vertices.push(point.x, point.y, point.z);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
export function formationLod(model) {
  const world = new T.Matrix4(),
    out = new T.Matrix4(),
    local = new T.Matrix4(),
    prone = new T.Matrix4().makeRotationZ(-1.33).setPosition(0, 0.21, 0);
  const cache = new Map(),
    paint = new T.MeshLambertMaterial({ vertexColors: true });
  function build(u) {
    const root = model(u);
    root.updateMatrixWorld(true);
    const upper = root.getObjectByName("upper");
    const body = simplify(root, upper, false, human(u.k) ? 4.5 : 2.7);
    const turret = upper && simplify(root, upper, true, 3.8);
    return { body, turret };
  }
  return function submit(u, add) {
    if (!model || u.descending || u.k === 28 || u.k === 32) return false;
    const key = u.s * 128 + u.k;
    let lod = cache.get(key);
    if (!lod) cache.set(key, (lod = build(u)));
    if (!lod.body) return false;
    // These ground mounts have a translation, a uniform scale, and yaw.
    // Compose once without walking back through the scene for each joint.
    const offset = u.mount.position;
    world
      .makeRotationY(u.g.rotation.y)
      .scale(u.g.scale)
      .setPosition(u.pos.x + offset.x, u.pos.y + offset.y, u.pos.z + offset.z);
    if (u.braced && u.k === 14) {
      // An entire infantry line can go prone at once. Match walk() without
      // waking every limb and material in the full skeleton.
      add(lod.body, paint, out.multiplyMatrices(world, prone));
    } else add(lod.body, paint, world);
    if (lod.turret) {
      if (u.upper.parent === u.shell) {
        local.makeRotationY(u.upper.rotation.y).setPosition(u.upper.position);
        add(lod.turret, paint, out.multiplyMatrices(world, local));
      } else {
        u.upper.updateWorldMatrix(true, false);
        add(lod.turret, paint, u.upper.matrixWorld);
      }
    }
    for (const child of u.g.children) {
      if (child === u.shell || !child.visible || !child.isMesh) continue;
      if (!child.userData.fixedDecal) {
        child.updateMatrix();
        child.userData.fixedDecal = true;
      }
      add(
        child.geometry,
        child.material,
        out.multiplyMatrices(world, child.matrix),
      );
    }
    return true;
  };
}
