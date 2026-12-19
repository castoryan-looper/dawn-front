import * as T from "three";

// The same model is used by many installations. Cache a few local contact
// points on each of the intact and fractured meshes, never a unit position.
const contacts = new WeakMap();
const probe = new T.Raycaster();
const forward = new T.Vector3(0, 0, 1);

export function wallContact(target, start, type) {
  const body = target.shell?.getObjectByName("structure");
  if (!body?.visible || target.assembly) return;
  const g = body.geometry;
  let table = contacts.get(g);
  if (!table) contacts.set(g, (table = new Map()));
  const local = body.worldToLocal(start.clone());
  const sector = Math.round((Math.atan2(local.z, local.x) * 8) / Math.PI);
  const slot = Math.floor(Math.random() * 3) - 1;
  const steep =
    type === "bomb" ? 2 : type === "shell" || type === "missile" ? 1 : 0;
  const key = sector * 16 + steep * 3 + slot;
  if (!table.has(key)) {
    if (!g.boundingBox) g.computeBoundingBox();
    const bounds = g.boundingBox,
      size = bounds.getSize(new T.Vector3());
    const center = bounds.getCenter(new T.Vector3());
    const angle = (sector * Math.PI) / 8,
      x = Math.cos(angle),
      z = Math.sin(angle);
    const outward = new T.Vector3(x, [0.065, 0.78, 8][steep], z).normalize();
    const span = Math.min(size.x, size.z);
    center.x -= slot * z * span * 0.17;
    center.z += slot * x * span * 0.17;
    center.y = Math.min(bounds.max.y * 0.58, 1.22) + slot * 0.11;
    if (target.k === 18) center.z = -1.36;
    probe.set(center.clone().addScaledVector(outward, 12), outward.negate());
    const surface = new T.Mesh(g, body.material);
    const hit = probe.intersectObject(surface, false)[0];
    table.set(key, hit ? { p: hit.point, n: hit.face.normal } : null);
  }
  const saved = table.get(key);
  if (!saved) return;
  const n = saved.n.clone().transformDirection(body.matrixWorld);
  return {
    p: saved.p.clone().applyMatrix4(body.matrixWorld).addScaledVector(n, 0.023),
    n,
  };
}

// One draw for all recent breaches. Heat fades to a rough soot mark. Decals
// retire as soon as their panel moves, is repaired, or leaves vision.
export function impactMarks(scene) {
  const limit = 80,
    marks = [],
    geo = new T.PlaneGeometry();
  const heat = new T.InstancedBufferAttribute(new Float32Array(limit * 2), 2);
  geo.setAttribute("heat", heat);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader:
      "attribute vec2 heat; varying vec2 st,life;void main(){st=uv*2.-1.;life=heat;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
    fragmentShader: [
      "varying vec2 st,life;",
      "void main(){",
      "float a=atan(st.y,st.x);",
      "float r=length(st)*(1.+.11*sin(7.*a)+.12*sin(13.*a)+.072*sin(22.*a));",
      "float edge=1.-smoothstep(.54,.96,r);",
      "float cracks=pow(max(0.,cos(a*8.+.95*sin(a*5.)+r*4.)),17.);",
      "float ember=exp(-9.*abs(r-.3))+.36*cracks;",
      "vec3 color=vec3(.065,.05,.04)+vec3(1.,.35,.065)*life.x*ember;",
      "gl_FragColor=vec4(color,life.y*edge*(.86+cracks*.13));}",
    ].join("\n"),
  });
  const mesh = new T.InstancedMesh(geo, material, limit);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.name = "impactScars";
  mesh.renderOrder = 1;
  scene.add(mesh);
  const transform = new T.Object3D();
  function add(u, hit, scale) {
    if (marks.length >= limit) marks.shift();
    transform.position.copy(hit.p);
    transform.quaternion.setFromUnitVectors(forward, hit.n);
    transform.rotateZ(Math.random() * Math.PI * 2);
    transform.scale.setScalar(scale);
    transform.updateMatrix();
    marks.push({
      unit: u,
      stage: u.damageStage,
      remaining: 7,
      matrix: transform.matrix.clone(),
    });
  }
  function step(dt) {
    mesh.count = 0;
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i],
        u = m.unit;
      m.remaining -= dt;
      if (
        m.remaining <= 0 ||
        u.h <= 0 ||
        u.h >= u.a[3] ||
        m.stage !== u.damageStage ||
        !u.g.visible
      ) {
        marks.splice(i, 1);
        continue;
      }
      if (!u.mount.visible) continue;
      mesh.setMatrixAt(mesh.count, m.matrix);
      heat.setXY(
        mesh.count++,
        Math.max(0, m.remaining - 6.24) * 1.56,
        Math.min(1, m.remaining),
      );
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = heat.needsUpdate = true;
  }
  return { add, step };
}
