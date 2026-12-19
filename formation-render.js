import { formationLod } from "./formation-lod.js";
import * as T from "three";
import { air, naval, building } from "./rules.js";

// Collapse vertices that project to a fraction of a pixel at this zoom.
// Work per articulated mesh, keeping the original face paint, UVs and normals.
// Reuse the index buffer across every soldier with this poseable part.
const proxies = new WeakMap();
function distantGeometry(source) {
  if (!source.index || source.index.count < 144) return source;
  if (proxies.has(source)) return proxies.get(source);
  const pos = source.attributes.position,
    index = source.index.array;
  const cells = new Map(),
    ids = new Int32Array(pos.count);
  const scale = source.attributes.surfaceID ? 8 : 10;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const key =
      Math.round(x * scale) +
      Math.round(y * scale) * 1024 +
      Math.round(z * scale) * 1048576;
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { x: 0, y: 0, z: 0, n: 0 }));
    cell.x += x;
    cell.y += y;
    cell.z += z;
    cell.n++;
    ids[i] = key;
  }
  const faces = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2];
    if (ids[a] !== ids[b] && ids[b] !== ids[c] && ids[a] !== ids[c])
      faces.push(a, b, c);
  }
  if (!faces.length || faces.length === index.length) {
    proxies.set(source, source);
    return source;
  }
  const proxy = new T.BufferGeometry(),
    snapped = pos.clone();
  for (let i = 0; i < pos.count; i++) {
    const cell = cells.get(ids[i]);
    snapped.setXYZ(i, cell.x / cell.n, cell.y / cell.n, cell.z / cell.n);
  }
  for (const [attr, data] of Object.entries(source.attributes))
    proxy.setAttribute(attr, attr === "position" ? snapped : data);
  proxy.setIndex(faces);
  proxies.set(source, proxy);
  return proxy;
}

// The simulation, hit testing and animation all retain their original objects.
// Only replace the draw submissions, after animation has set each local pose.
export function formationRenderer(scene, model) {
  const simplified = formationLod(model);
  const cached = new Map(),
    active = [],
    visible = [],
    hidden = [];
  const matrix = new T.Matrix4(),
    frustum = new T.Frustum();
  const bounds = new T.Sphere(new T.Vector3(), 4.5);
  let distant;
  function collect(part) {
    if (!part.isMesh) return;
    const geometry = distant ? distantGeometry(part.geometry) : part.geometry;
    add(geometry, part.material, part);
  }
  function add(geometry, material, part) {
    batchFor(geometry, material).parts.push(part);
  }
  function batchFor(geometry, material) {
    const key = geometry.id * 16777216 + material.id;
    let batch = cached.get(key);
    if (!batch) {
      batch = {
        geometry,
        material,
        parts: [],
        mesh: null,
        size: 0,
        transforms: null,
      };
      cached.set(key, batch);
    }
    if (!batch.parts.length && !batch.size) active.push(batch);
    return batch;
  }
  function pack(geometry, material, transform) {
    const batch = batchFor(geometry, material);
    const start = batch.size++ * 16;
    if (!batch.transforms || start >= batch.transforms.length) {
      const next = new Float32Array(Math.max(512, start * 2));
      if (batch.transforms) next.set(batch.transforms);
      batch.transforms = next;
    }
    transform.toArray(batch.transforms, start);
  }
  function upload(batch) {
    const { geometry, material, parts } = batch;
    const count = parts.length + batch.size;
    let mesh = batch.mesh;
    if (!mesh || mesh.instanceMatrix.count < count) {
      if (mesh) {
        scene.remove(mesh);
        mesh.dispose();
      }
      const capacity = Math.max(8, T.MathUtils.ceilPowerOfTwo(count));
      mesh = batch.mesh = new T.InstancedMesh(geometry, material, capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = mesh.matrixAutoUpdate = false;
      scene.add(mesh);
    }
    const morph = !!geometry.morphAttributes.position;
    for (let i = 0; i < parts.length; i++) {
      mesh.setMatrixAt(i, parts[i].matrixWorld);
      if (morph) mesh.setMorphAt(i, parts[i]);
    }
    if (morph) mesh.morphTexture.needsUpdate = true;
    if (batch.size)
      mesh.instanceMatrix.array.set(
        batch.transforms.subarray(0, batch.size * 16),
        parts.length * 16,
      );
    mesh.count = count;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, 16 * mesh.count);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = true;
    // Distant platoons still cast a soft contact shadow under each vehicle.
    mesh.castShadow = !distant && !!parts[0]?.castShadow;
    mesh.receiveShadow = !!parts[0]?.receiveShadow;
  }
  return (renderer, camera, units, zoom) => {
    if (units.length < 48) return renderer.render(scene, camera);
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    distant = zoom >= 96;
    try {
      for (const u of units) {
        if (!u.mount.visible || building(u.k) || naval(u.k) || air(u.k))
          continue;
        bounds.center.set(u.pos.x, u.mount.position.y + 1, u.pos.z);
        if (frustum.intersectsSphere(bounds)) visible.push(u);
        else {
          hidden.push(u.mount);
          u.mount.visible = false;
        }
      }
      if (visible.length < 36) for (const u of visible) u.compactPose = false;
      if (visible.length >= 36) {
        const pixels = renderer.domElement.width / (camera.right - camera.left);
        const mass = visible.length >= 300 && pixels < 18;
        for (const u of visible) {
          u.compactPose = mass && simplified(u, pack);
          if (!u.compactPose) {
            u.mount.updateMatrixWorld(true);
            u.g.traverseVisible(collect);
          }
          hidden.push(u.mount);
          u.mount.visible = false;
        }
        for (const batch of active) upload(batch);
      }
      renderer.render(scene, camera);
    } finally {
      for (const batch of active) {
        batch.size = batch.parts.length = 0;
        if (batch.mesh) batch.mesh.visible = false;
      }
      for (const mount of hidden) mount.visible = true;
      active.length = visible.length = hidden.length = 0;
    }
  };
}
