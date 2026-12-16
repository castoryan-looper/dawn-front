import { height } from "./rules.js";
import * as T from "three";
// Instanced world-space particles with a generated smoke and flash atlas.
function particleMap() {
  let c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  let h = c.getContext("2d");
  function ball(x, y, r, stops) {
    let g = h.createRadialGradient(x, y, 0, x, y, r);
    for (let [t, color] of stops) g.addColorStop(t, color);
    h.fillStyle = g;
    h.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 118; i++) {
    let theta = i * 2.4,
      r = Math.sqrt(Math.random()) * 65,
      x = 128 + r * Math.cos(theta),
      y = 128 + r * Math.sin(theta);
    let l = (110 + Math.random() * 115 + 32 * (1 - y / 128)) | 0;
    ball(x, y, 23 + Math.random() * 37, [
      [0, "rgba(" + [l, l, l, 0.53].join(",") + ")"],
      [1, "#88888800"],
    ]);
  }
  ball(384, 128, 128, [
    [0, "#fff"],
    [0.08, "#fffdf6"],
    [0.19, "#ffdf91da"],
    [0.42, "#ff891875"],
    [0.76, "#e6550e20"],
    [1, "#950c0000"],
  ]);
  h.save();
  h.translate(640, 128);
  h.scale(1, 0.13);
  ball(0, 0, 128, [
    [0, "#fff"],
    [0.35, "#ffeab9"],
    [1, "#ff9c0000"],
  ]);
  h.restore();
  for (let i = 0; i < 34; i++) {
    let a = i * 2.4,
      r = Math.random() * 71;
    ball(
      896 + Math.cos(a) * r,
      128 + Math.sin(a) * r,
      14 + Math.random() * 38,
      [
        [0, "#fffddafa"],
        [0.25, "#ffb22de0"],
        [0.68, "#ef510675"],
        [1, "#cb260000"],
      ],
    );
  }
  let tex = new T.CanvasTexture(c);
  return tex;
}
export function effects(scene, camera, audio) {
  const clouds = [],
    flights = [],
    scars = [];
  const atlas = particleMap(),
    limit = 600;
  let dummy = new T.Object3D();
  function sprites(glow) {
    let geo = new T.PlaneGeometry(),
      args = new T.InstancedBufferAttribute(new Float32Array(limit * 4), 4);
    geo.setAttribute("extra", args);
    let mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: glow ? T.AdditiveBlending : T.NormalBlending,
      uniforms: { sheet: { value: atlas } },
      vertexShader: `attribute vec4 extra;varying vec2 st;varying vec4 tint;
 void main(){st=vec2((uv.x+extra.x)*.25,uv.y);tint=vec4(instanceColor,extra.y);
 vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 float c=cos(extra.z),s=sin(extra.z);
 p.xy+=mat2(c,s,-s,c)*vec2(position.x,position.y*extra.w)*instanceMatrix[0][0];
 gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D sheet;varying vec2 st;varying vec4 tint;
 void main(){gl_FragColor=texture2D(sheet,st)*tint;}`,
    });
    let mesh = new T.InstancedMesh(geo, mat, limit);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.setColorAt(0, new T.Color());
    mesh.renderOrder = glow ? 4 : 3;
    scene.add(mesh);
    return { mesh, args };
  }
  let smoke = sprites(false),
    fire = sprites(true);
  function add(
    tile,
    p,
    v,
    life,
    size,
    growth,
    alpha,
    tint,
    gravity = 0,
    angle = Math.random() * 6.28,
  ) {
    if (clouds.length > limit * 1.35) return;
    clouds.push({
      tile,
      p: p.clone(),
      v,
      life,
      size,
      growth,
      alpha,
      tint: new T.Color(tint).convertLinearToSRGB(),
      gravity,
      angle,
      age: 0,
    });
  }
  const vec = (...args) => new T.Vector3(...args),
    rnd = (n = 1) => (Math.random() - 0.5) * 2 * n;
  function puff(p, size, tint = 0x8d8277) {
    add(
      0,
      p,
      vec(0.44 + rnd(0.44), 0.53 + rnd(0.32), rnd(0.3)),
      0.9 + Math.random() * 0.88,
      size * 0.43,
      size * 1.25,
      0.49,
      tint,
    );
  }
  function flash(p, size) {
    add(1, p, vec(), 0.136, size, 0.54, 1.47, 0xffffff);
  }
  function sparks(p, count, power) {
    for (let i = 0; i < count; i++)
      add(
        2,
        p,
        vec(rnd(3.7), 1.5 + Math.random() * 4, rnd(3.7)).multiplyScalar(power),
        0.2 + Math.random() * 0.36,
        0.26 + Math.random() * 0.36,
        -0.16,
        1.48,
        0xffc363,
        12,
      );
  }
  const stain = new T.MeshBasicMaterial({
    map: atlas,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    color: 0x181311,
  });
  const ground = new T.PlaneGeometry();
  let uv = ground.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.25);
  function destroy(p, large) {
    let center = p.clone();
    center.y += 1;
    let scale = large ? 1.78 : 1;
    audio.event("destroy", center, camera, scale);
    let mark = new T.Mesh(ground, stain);
    mark.rotation.x = -Math.PI / 2;
    mark.rotation.z = rnd(3);
    mark.position.copy(p);
    mark.position.y += 0.021;
    mark.scale.setScalar(4.4 * scale);
    scene.add(mark);
    scars.push(mark);
    if (scars.length > 48) scene.remove(scars.shift());
    flash(center, 6 * scale);
    sparks(center, 22, 1.46 * scale);
    for (let i = 0; i < 10; i++) {
      let px = center
        .clone()
        .add(vec(rnd(0.64), rnd(0.51), rnd(0.53)).multiplyScalar(scale));
      add(
        3,
        px,
        vec(rnd(1), Math.random() * 2, rnd(1)),
        0.36 + Math.random() * 0.34,
        1.74 * scale,
        1.83 * scale,
        1.35,
        0xffc46e,
      );
      add(
        0,
        px,
        vec(0.64 + rnd(0.6), 0.83 + Math.random() * 1.31, rnd(0.44)),
        2.2 + Math.random() * 1.32,
        1.49 * scale,
        2.45 * scale,
        0.71,
        i % 2 ? 0x4f4c47 : 0x75736b,
      );
    }
  }
  function aim(u) {
    let p = u.pos.clone();
    p.y += height(u.k) + u.mount.position.y;
    return p;
  }
  function launch(u, target, damage) {
    let start = aim(u),
      finish = aim(target);
    if (u.k === 0 || u.k === 5) start.y = 1.15 + u.mount.position.y;
    let dir = finish.clone().sub(start),
      heavy = u.k === 5 || u.k === 6,
      light = u.k === 7 || u.k === 1;
    let length = dir.length();
    dir.normalize();
    start.addScaledVector(
      dir,
      Math.min(
        0.4 * length,
        u.k === 5 ? 2.16 : u.k === 6 ? 0.92 : u.k === 0 ? 1.63 : 0.64,
      ),
    );
    if (damage < 0) {
      for (let j = 0; j < 3; j++)
        add(
          0,
          finish.clone().add(vec(rnd(0.35), 0, rnd(0.35))),
          vec(0, 0.91, 0),
          0.55,
          0.31,
          0.4,
          0.88,
          0x62ffac,
        );
      target.h = Math.min(target.a[3], target.h - damage);
      return;
    }
    audio.event(heavy ? "heavy" : "shot", start, camera, light ? 0.7 : 1);
    flash(start, heavy ? 2.51 : light ? 1.04 : 1.64);
    puff(start, heavy ? 1.19 : 0.52, 0xaaa294);
    flights.push({
      start,
      target,
      damage,
      finish,
      elapsed: 0,
      heavy,
      light,
      duration: Math.max(0.085, length / (heavy ? 36 : 53)),
    });
  }
  function step(dt) {
    for (let i = flights.length - 1; i >= 0; i--) {
      let f = flights[i];
      f.elapsed += dt;
      let t = Math.min(1, f.elapsed / f.duration),
        p = f.start.clone().lerp(aim(f.target), t);
      p.y += f.heavy ? 2.7 * t * (1 - t) : 0;
      if (t >= 1) {
        flights.splice(i, 1);
        if (f.target.h <= 0) continue;
        f.target.h -= f.damage;
        p.x += rnd(0.35);
        p.z += rnd(0.35);
        flash(p, f.heavy ? 2.75 : 1.1);
        sparks(p, f.heavy ? 9 : 4, f.heavy ? 1.24 : 0.76);
        puff(p, f.heavy ? 1.91 : 0.88);
        if (f.heavy) add(3, p, vec(0, 0.75, 0), 0.29, 1.47, 1, 0.87, 0xffc483);
        audio.event("impact", p, camera, f.heavy ? 1.4 : 0.67);
      } else {
        let a = f.start.clone().project(camera),
          b = p.clone().project(camera);
        let angle = Math.atan2(
          (b.y - a.y) * camera.top,
          (b.x - a.x) * camera.right,
        );
        add(
          2,
          p,
          vec(),
          0.041,
          f.heavy ? 0.94 : 0.64,
          0,
          1.64,
          0xffe4aa,
          0,
          angle,
        );
      }
    }
    for (let i = clouds.length - 1; i >= 0; i--) {
      let c = clouds[i];
      if (c.age === 0 && c.tile === 2 && !c.gravity) {
        c.age = 0.001;
        continue;
      }
      c.age += dt;
      c.v.y -= c.gravity * dt;
      c.p.addScaledVector(c.v, dt);
      if (c.age >= c.life || c.p.y < 0) clouds.splice(i, 1);
    }
  }
  function draw() {
    smoke.mesh.count = fire.mesh.count = 0;
    for (let c of clouds) {
      let { mesh, args } = c.tile ? fire : smoke;
      if (mesh.count >= limit) continue;
      let i = mesh.count++,
        age = c.age / c.life;
      dummy.position.copy(c.p);
      dummy.scale.setScalar(c.size + c.growth * age);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, c.tint);
      let theta = c.angle;
      if (c.gravity) {
        let d = c.v.clone().transformDirection(camera.matrixWorldInverse);
        theta = Math.atan2(d.y, d.x);
      }
      args.setXYZW(
        i,
        c.tile,
        c.alpha * (1 - age) ** (c.tile === 0 ? 1 : 1.35),
        theta + (c.tile === 0 ? age * 0.57 : 0),
        c.tile === 2 ? 0.76 : 1,
      );
    }
    for (let { mesh, args } of [smoke, fire]) {
      mesh.instanceMatrix.needsUpdate =
        mesh.instanceColor.needsUpdate =
        args.needsUpdate =
          true;
    }
  }
  return { launch, step, destroy, draw, puff };
}
