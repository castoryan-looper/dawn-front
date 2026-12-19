import { missileMount } from "./ship-systems.js";
import { impactMarks, wallContact } from "./impacts.js";
import { airHeight } from "./sorties.js";
import { aftermath } from "./aftermath.js";
import { torpedoShot } from "./maritime.js";
import { ordnance, typeFor, flightTime } from "./ordnance.js";
import { combatBonus } from "./veterancy.js";
import { bodyType } from "./balance.js";
import { height, building, naval, air } from "./rules.js";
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
  // Bake turbulent detail once. Six octaves give the smoke a ragged perimeter.
  const field = h.getImageData(0, 0, 1024, 256),
    px = field.data;
  const hash = (x, y) => {
    let v = Math.sin(x * 132.17 + y * 246.83) * 45692.195;
    return v - Math.floor(v);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  function noise(x, y) {
    const a = Math.floor(x),
      b = Math.floor(y);
    let u = x - a,
      v = y - b;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return lerp(
      lerp(hash(a, b), hash(a + 1, b), u),
      lerp(hash(a, b + 1), hash(a + 1, b + 1), u),
      v,
    );
  }
  function cloud(x, y) {
    let amp = 0.52,
      v = 0;
    for (let i = 0; i < 6; i++) {
      v += amp * noise(x, y);
      amp *= 0.496;
      x = x * 2.08 + 21;
      y = y * 2.08 + 33;
    }
    return v;
  }
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const u = x / 128 - 1,
        v = y / 128 - 1,
        f = cloud(x / 46, y / 46),
        r = Math.hypot(u, v);
      const density = Math.min(
        1,
        Math.max(0, (0.91 - r + (f - 0.47) * 0.85) * 2.6),
      );
      const value =
        255 *
        Math.max(0.19, Math.min(1, 0.39 + f * 0.71 - v * 0.21 - u * 0.11));
      const i = 4 * (y * 1024 + x);
      px[i] = px[i + 1] = px[i + 2] = value;
      px[i + 3] = 235 * density * Math.min(1, (1 - r) * 6);
      const j = i + 3072;
      const heat = Math.max(
        0,
        1 - Math.hypot(u * 1.12, v * 0.92) + (f - 0.49) * 0.95,
      );
      px[j] = 255;
      px[j + 1] = Math.min(248, heat * 198);
      px[j + 2] = Math.max(0, heat - 0.64) * 269;
      px[j + 3] =
        255 *
        Math.min(1, Math.max(0, (heat - 0.17) * 1.95)) *
        Math.max(0, Math.min(1, (1 - r) * 8));
    }
  h.putImageData(field, 0, 0);
  let tex = new T.CanvasTexture(c);
  return tex;
}
export function effects(scene, camera, audio, destroyed, terrain) {
  const clouds = [],
    flights = [],
    scars = [];
  const atlas = particleMap(),
    limit = 1300;
  const fires = [],
    pulses = [];
  const scarsOnWalls = impactMarks(scene);
  const onScreen = terrain?.onScreen ?? (() => true);
  const closeToCamera = terrain?.near ?? (() => true);
  const lights = Array.from({ length: 3 }, () => {
    const light = new T.PointLight(0xff9335, 0, 7, 1.75);
    scene.add(light);
    return light;
  });
  let clock = 0;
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
      vertexShader: `attribute vec4 extra;varying vec2 st;varying vec4 tint;varying float glint;
 void main(){glint=max(0.,extra.x-3.);st=mix(vec2((uv.x+extra.x)*.25,uv.y),uv,min(1.,glint));tint=vec4(instanceColor,extra.y);
 vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 float c=cos(extra.z),s=sin(extra.z);
 p.xy+=mat2(c,s,-s,c)*vec2(position.x,position.y*extra.w)*instanceMatrix[0][0];
 gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D sheet;varying vec2 st;varying vec4 tint;varying float glint;
 void main(){
   if(glint>1.5){
     vec2 p=st*2.-1.;
     float crystal=1.-smoothstep(.38,.54,abs(p.x)+abs(p.y)*.84);
     float halo=exp(-dot(p,p)*3.);
     gl_FragColor=vec4(tint.rgb,tint.a*(crystal*(.76+.23*step(0.,p.y))+.26*halo));
   }else if(glint>.5){
     vec2 p=abs(st*2.-1.);
     float r=length(p);
     float crossLight=exp(-min(p.x,p.y)*19.)*max(0.,1.-r);
     gl_FragColor=vec4(tint.rgb,tint.a*(crossLight+exp(-6.*r)));
   }else gl_FragColor=texture2D(sheet,st)*tint;
 }`,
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
  function glint(cell, color) {
    const p = cell.pos
      .clone()
      .add(vec(rnd(0.32), cell.y + 0.28 + cell.last * 0.43, rnd(0.32)));
    add(4, p, vec(0, 0.52, 0), 0.63, 0.78, -0.47, 1.18, color, 0, 0.16);
  }
  function gather(u, ground) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const p = vec(-0.52 + rnd(0.62), 0.32, side * 1.43)
      .multiplyScalar(u.size)
      .applyQuaternion(u.g.quaternion)
      .add(ground);
    const into = vec(-0.6 + rnd(0.4), 1.68, rnd(0.36))
      .multiplyScalar(u.size)
      .applyQuaternion(u.g.quaternion)
      .add(ground);
    const duration = 0.52;
    const velocity = into.sub(p).divideScalar(duration);
    velocity.y += 0.5 * 31 * duration;
    add(5, p, velocity, duration, 0.26, -0.055, 1.05, u.deposit.color, 31);
    add(0, p, vec(rnd(0.22), 0.33, rnd(0.22)), 0.45, 0.25, 0.54, 0.4, 0xc2aa79);
  }
  function foundation(origin, size, k) {
    const dock = k === 18;
    audio.event("foundation", origin, camera, k === 20 ? 0.45 : 1, k);
    const count = k === 20 ? 6 : 18;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const dir = vec(Math.cos(a), 0, Math.sin(a));
      const p = origin.clone().addScaledVector(dir, size * 0.85);
      p.y += 0.15;
      dir.multiplyScalar(size * (0.86 + rnd(0.23))).y = 0.33 + rnd(0.22);
      add(
        0,
        p,
        dir,
        0.91 + rnd(0.12),
        0.46 * size,
        0.77 * size,
        0.53,
        dock ? 0xb3e5ef : 0xd4b889,
      );
    }
  }
  function weld(p, small) {
    add(4, p, vec(), 0.16, small ? 0.51 : 1.11, -0.3, 1.55, 0xc5ecff, 0, 0.2);
    sparks(p, small ? 1 : 3, small ? 0.23 : 0.44);
  }
  function latch(p, kind) {
    audio.event("latch", p, camera, kind === 20 ? 0.4 : 1, kind);
  }
  function dust(p, drift, size, color, water = false) {
    // Ground contact produces short, low puffs. Keep space for combat effects.
    if (clouds.length > limit * 0.45) return;
    add(
      0,
      p,
      drift,
      (water ? 0.56 : 0.87) + rnd(0.12),
      size * 0.56,
      size * 1.31,
      water ? 0.59 : 0.41,
      color,
    );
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
  function burn(p, scale = 1, duration = 3) {
    if (fires.length >= 20) fires.shift();
    fires.push({
      p: p.clone(),
      scale,
      duration,
      age: 0,
      wait: 0,
      seed: rnd(12),
    });
  }
  function afterburn(dt) {
    clock += dt;
    for (const l of lights) l.intensity = 0;
    let n = 0;
    // Share the fixed three-light budget with persistent fires.
    for (let i = pulses.length - 1; i >= 0; i--) {
      const s = pulses[i];
      s.age += dt;
      if (s.age >= s.life) {
        pulses.splice(i, 1);
        continue;
      }
      const light = lights[n++];
      light.position.copy(s.p);
      light.intensity = s.power * (1 - s.age / s.life) ** 2;
    }
    for (let i = fires.length - 1; i >= 0; i--) {
      const f = fires[i];
      f.age += dt;
      f.wait -= dt;
      const x = f.age / f.duration,
        scale = f.scale,
        energy = 1 - x;
      if (x >= 1) {
        fires.splice(i, 1);
        continue;
      }
      const jitter = Math.sin(f.seed + clock * 19) * 0.11 + 0.88;
      if (n < lights.length) {
        const light = lights[n++];
        light.position.copy(f.p);
        light.position.y += 1.16 * scale;
        light.intensity = (x < 0.068 ? 35 : 9) * scale * energy * jitter;
      }
      if (f.wait > 0) continue;
      f.wait = 0.075 + 0.064 * x;
      const origin = f.p
        .clone()
        .add(vec(rnd(0.49) * scale, 0.25, rnd(0.46) * scale));
      if (x < 0.86) {
        add(
          3,
          origin,
          vec(0.42 + rnd(0.31), 1.52 + rnd(0.53), rnd(0.27)),
          0.39 + rnd(0.14),
          1.3 * scale * jitter * energy,
          0.83 * scale,
          1.25 * energy,
          0xffbc53,
          0,
          rnd(0.36),
        );
        if (Math.random() < 0.32)
          add(
            2,
            origin,
            vec(0.58 + rnd(0.68), 2.2 + rnd(0.8), rnd(0.45)),
            0.94,
            0.15,
            -0.06,
            1.2,
            0xff8e32,
            1.33,
          );
      }
      origin.y += 0.64 * scale;
      add(
        0,
        origin,
        vec(0.78 + rnd(0.21), 1.08 + rnd(0.36), 0.15 + rnd(0.24)),
        2.45 + rnd(0.61),
        1.09 * scale,
        2.2 * scale,
        0.66 * energy,
        x < 0.45 ? 0x373630 : 0x726a60,
      );
    }
  }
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
    burn(p, scale, large ? 6.5 : 3.8);
    for (let i = 0; i < 11; i++) {
      const angle = (2 * Math.PI * i) / 11;
      const wind = vec(
        2.45 * Math.cos(angle),
        0.35 + rnd(0.16),
        2.45 * Math.sin(angle),
      );
      const dust = p.clone().add(vec(0, 0.22, 0));
      add(
        0,
        dust,
        wind,
        1.14 + rnd(0.24),
        0.52 * scale,
        1.75 * scale,
        0.54,
        0x9e8968,
      );
    }
    flash(center, 5.1 * scale);
    sparks(center, 16, 1.46 * scale);
    for (let i = 0; i < 6; i++) {
      let px = center
        .clone()
        .add(vec(rnd(0.64), rnd(0.51), rnd(0.53)).multiplyScalar(scale));
      add(
        3,
        px,
        vec(rnd(1), Math.random() * 2, rnd(1)),
        0.36 + Math.random() * 0.34,
        1.48 * scale,
        1.45 * scale,
        0.94,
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
  const sound = (key, p, scale = 1, k = 0) =>
    audio.event(key, p, camera, scale, k);
  const debris = aftermath(
    scene,
    { add, sparks, flash, burn, destroy, sound },
    terrain,
  );
  const rounds = ordnance(scene, add);
  function lost(u, p) {
    if (building(u.k)) {
      if (closeToCamera(p)) {
        const scale = u.k === 20 ? 0.57 : u.k === 3 ? 1.46 : 1.03;
        debris.scatter(
          p.clone().add(vec(0, 1.32 * scale, 0)),
          Math.ceil(25 * scale),
          scale * 1.52,
        );
      }
      destroy(p, true);
    } else debris.lost(u, p);
  }
  function flyby(p, launch) {
    if (launch) sound("jet", p, 0.77);
    add(0, p, vec(0.13, 0.18, 0), 0.6, 0.14, 0.38, 0.44, 0xb6d5e8);
    add(1, p, vec(), 0.095, 0.48, 0.21, 1.07, 0x99dfff);
  }
  function aim(u) {
    let p = u.pos.clone();
    p.y += airHeight(u) + u.mount.position.y;
    return p;
  }
  function launch(
    u,
    target,
    damage,
    muzzle,
    delay = 0,
    drop = null,
    gun = false,
  ) {
    const mount = missileMount(u, target),
      underwater = torpedoShot(u, target);
    const rocket = underwater && u.fit?.systems?.sub === "B";
    const assisted = underwater && u.fit?.systems?.sub === "A";
    if (!muzzle && mount === "V" && u.k === 37)
      muzzle = u.shell.localToWorld(new T.Vector3(-2.13, 0.97, 1.23));
    if (!muzzle && mount === "V" && u.k === 52) {
      muzzle = u.shell.localToWorld(
        new T.Vector3(u.fit.hull === "virginia" ? 2.12 : -1.15, 0.65, 0.14),
      );
      muzzle.y = Math.max(0.11, muzzle.y);
    }
    if (
      !muzzle &&
      !gun &&
      !underwater &&
      (u.k === 24 || (u.k === 23 && mount === "D"))
    ) {
      const vertical = mount === "V";
      if (u.fit?.systems?.mount === "P" && air(target.k))
        muzzle = u.shell.localToWorld(new T.Vector3(-2.06, 1.04, 0));
      else
        muzzle = u.shell.localToWorld(
          new T.Vector3(
            vertical
              ? 0.84
              : mount === "R"
                ? u.fit.systems.mount === "R"
                  ? 1.69
                  : -1.89
                : -1.06,
            vertical ? 0.87 : mount === "R" ? 1.21 : 1.06,
            mount === "D" ? 0.44 : 0,
          ),
        );
    }
    if (!muzzle && u.k === 23) {
      const gun = u.shell.getObjectByName("bowGun");
      if (gun) muzzle = gun.localToWorld(new T.Vector3(0.825, 0.17, 0));
    }
    if (!muzzle && u.k === 59)
      muzzle = u.shell.localToWorld(new T.Vector3(0.54, 2.02, 0.16));
    if (!muzzle && u.k === 51)
      muzzle = u.shell.localToWorld(new T.Vector3(1.63, 0.77, 0));
    let start = muzzle || aim(u),
      finish = drop?.point || aim(target);
    if (u.k === 0 || u.k === 5) start.y = 1.15 * u.size + u.mount.position.y;
    const type = gun
      ? "shell"
      : underwater
        ? "torpedo"
        : mount === "V" || u.fit?.heloDeck || (u.k === 23 && mount === "D")
          ? "missile"
          : typeFor(u.k);
    if (u.k === 38 || u.k === 39) start.y = u.mount.position.y + 1.57 * u.size;
    if (u.k === 39 || u.k === 43) {
      u.pod = -(u.pod || 1);
      const yaw = u.g.rotation.y + (u.upper?.rotation.y || 0);
      const offset = u.size * u.pod * (u.k === 43 ? 0.9 : 0.46);
      start.x += Math.sin(yaw) * offset;
      start.z += Math.cos(yaw) * offset;
    }
    if ([38, 41, 42].includes(u.k)) u.kick = 1;
    let dir = finish.clone().sub(start),
      heavy = [5, 6, 33, 36, 37, 44, 46].includes(u.k),
      light = [1, 7, 40, 41, 42].includes(u.k);
    let length = dir.length();
    dir.normalize();
    if (!muzzle)
      start.addScaledVector(
        dir,
        Math.min(
          0.4 * length,
          u.k === 33
            ? 2.77 * u.size
            : u.k === 5
              ? 2.16
              : u.k === 6
                ? 0.92
                : u.k === 0
                  ? 1.63
                  : 0.64,
        ),
      );
    if (damage < 0) {
      target.h = Math.min(target.a[3], target.h - damage);
      if (!onScreen(target.pos)) return;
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
      if (u.g.visible || target.g.visible)
        audio.event("support", finish, camera, 0.48, u.k);
      return;
    }
    const visible = u.g.visible || target.g.visible;
    // Only move the visual endpoint. Flight time, accuracy, damage, and any
    // area effect remain tied to the simulation's original aim and distance.
    const wall =
      !drop &&
      target.g.visible &&
      building(target.k) &&
      type !== "torpedo" &&
      closeToCamera(target.pos)
        ? wallContact(target, start, type)
        : null;
    const vertical = type === "missile" && (u.k === 59 || mount === "V");
    flights.push({
      vertical,
      rocket,
      assisted,
      gun,
      cell:
        delay > 0 && (type === "missile" || rocket) && naval(u.k)
          ? u.shell.worldToLocal(start.clone())
          : null,
      wall,
      drop,
      shooter: u,
      visible,
      start,
      target,
      damage,
      finish,
      elapsed: -delay,
      heavy,
      light,
      type,
      span: length,
      tracer: u.k === 39 || u.k === 45,
      duration: flightTime(type, length, heavy) + (vertical ? 0.31 : 0),
    });
  }
  function discharge(f) {
    const { start, type, shooter: u, heavy, light } = f;
    if (f.rocket || f.assisted) {
      sound("boost", start, f.assisted ? 0.88 : 0.58, u.k);
      flash(start, f.assisted ? 2.3 : 1.2);
      puff(start, 1.12, 0xd0cac0);
      return;
    }
    if (type === "torpedo") {
      sound("torpedo", start, 0.92, u.k);
      if (u.k !== 53) debris.spray(start, 0.36);
      return;
    }
    if (type === "bomb") {
      sound("whistle", start);
      return;
    }
    const navalGun = type === "shell" && naval(u.k);
    if (f.vertical) {
      if (u.k === 52) debris.spray(start, 1.07);
      for (let i = 0; i < 6; i++)
        add(
          0,
          start,
          vec(rnd(1.2), 1.1 + Math.random() * 1.5, rnd(1.2)),
          0.76,
          0.47,
          1.13,
          0.76,
          0xd9d2b6,
        );
      flash(start, 2.32);
    }
    if (type === "missile")
      sound("boost", start, u.k === 54 ? 1.06 : 0.84, u.k);
    else if (navalGun) sound("broadside", start, u.k === 36 ? 1 : 0.59, u.k);
    else sound("shot", start, light ? 0.7 : 1, u.k);
    flash(start, navalGun ? 3.26 : heavy ? 2.51 : light ? 1.04 : 1.64);
    puff(start, heavy ? 1.19 : 0.52, 0xaaa294);
    if (navalGun) {
      const d = f.finish.clone().sub(start).normalize();
      for (let i = -2; i <= 2; i++) {
        const drift = d
          .clone()
          .multiplyScalar(2.7)
          .add(vec(-d.z * i, 0.52, d.x * i));
        add(3, start, drift, 0.154, 1.05, 0.75, 1.12, 0xffbd51);
        add(0, start, drift, 0.94, 0.63, 1.41, 0.81, 0xb3aaa0);
      }
    }
  }
  function shatter(f, p) {
    const site = building(f.target.k);
    const energy =
      f.type === "bomb"
        ? 1.55
        : f.type === "shell"
          ? 1.28
          : f.type
            ? 1.13
            : f.heavy
              ? 1
              : f.light
                ? 0.48
                : 0.35;
    const n = f.wall?.n ?? f.start.clone().sub(p).normalize();
    const center = p.clone().addScaledVector(n, 0.12);
    if (f.wall) scarsOnWalls.add(f.target, f.wall, energy * 1.11);
    // A directional fan of glowing metal followed by slower grit and dust.
    const hard = energy >= 1;
    if (hard) {
      if (pulses.length >= 2) pulses.shift();
      const pulse = {
        p: center
          .clone()
          .addScaledVector(n, 0.74)
          .add(vec(0, 0.42, 0)),
        power: 29 * energy,
        age: 0,
        life: 0.19,
      };
      pulses.push(pulse);
      const l = lights[pulses.length - 1];
      l.position.copy(pulse.p);
      l.intensity = pulse.power;
      if (site)
        debris.scatter(center, Math.ceil(7 * energy), 0.98 * energy, false, n);
      for (let j = 0; j < 5; j++) {
        const velocity = n.clone().multiplyScalar(1.34 + Math.random() * 2.49);
        velocity
          .add(vec(rnd(1.78), rnd(0.92) + 1.17, rnd(1.78)))
          .multiplyScalar(energy);
        add(
          0,
          center,
          velocity,
          0.81 + Math.random() * 0.74,
          0.43 * energy,
          1.59 * energy,
          0.55,
          site ? 0xa89882 : 0x665e58,
        );
      }
      for (let j = 0; j < 3; j++) {
        const streak = n
          .clone()
          .multiplyScalar(3.67)
          .add(vec(rnd(2), 0.52 + rnd(1.22), rnd(2)));
        add(
          3,
          center,
          streak,
          0.23 + Math.random() * 0.18,
          0.7 * energy,
          0.93 * energy,
          0.92,
          0xffac53,
          1.7,
        );
      }
    }
    for (let i = 0; i < Math.ceil(energy * 10); i++) {
      const kick = 2 + Math.random() * 5.3;
      const velocity = n
        .clone()
        .multiplyScalar(kick)
        .add(vec(rnd(4), 1.6 + rnd(4), rnd(4)));
      velocity.multiplyScalar(0.55 + 0.57 * energy);
      add(
        2,
        center,
        velocity,
        0.18 + Math.random() * 0.47,
        energy * (0.39 + Math.random() * 0.65),
        -0.17,
        1.48,
        i % 3 === 0 ? 0xfff0b0 : 0xff9b36,
        14,
      );
    }
  }
  function step(dt) {
    afterburn(dt);
    scarsOnWalls.step(dt);
    debris.step(dt);
    rounds.begin();
    // Bound cosmetic work, including sound polyphony, independently of
    // physical shots. Stable compaction keeps simultaneous hit ordering.
    let flashes = terrain?.mass?.() ? 58 : Infinity,
      impacts = flashes,
      trails = flashes * 3,
      removed = 0;
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      f.elapsed += dt;
      if (f.elapsed < 0) continue;
      if (!f.fired) {
        if (f.cell) {
          if (f.shooter.h <= 0) {
            flights[i] = null;
            removed++;
            continue;
          }
          f.start.copy(f.shooter.shell.localToWorld(f.cell));
        }
        f.fired = true;
        if (f.visible && onScreen(f.start) && flashes-- > 0) discharge(f);
      }
      const t = Math.min(1, f.elapsed / f.duration);
      const draw =
        f.visible &&
        (onScreen(f.start) || onScreen(f.target.pos)) &&
        trails-- > 0;
      if (t < 1 && !draw) continue;
      const p = f.wall
        ? f.wall.p.clone()
        : !f.drop && f.target.h > 0
          ? aim(f.target)
          : f.finish.clone();
      if (f.type) {
        if (draw) rounds.fly(f, p, t);
        if (draw && f.assisted && t >= 0.72 && !f.splashed && f.visible) {
          f.splashed = true;
          debris.spray(p, 0.75);
          sound("splash", p, 0.72);
        }
      } else {
        p.lerpVectors(f.start, p, t);
        if (f.heavy) p.y += 2.7 * t * (1 - t);
      }
      if (t >= 1) {
        flights[i] = null;
        removed++;
        function hit(v, damage) {
          if (v.h <= 0 || damage <= 0 || (v.dived && f.type !== "torpedo"))
            return;
          const shield = terrain?.intercept?.(v, f.type);
          if (shield) {
            damage *= 0.68;
            if (draw && shield.g.visible && v === f.target) {
              const from = aim(shield),
                to = aim(v);
              to.y += 1.55;
              for (let i = 0; i < 9; i++)
                add(
                  2,
                  from.clone().lerp(to, i / 9),
                  vec(0, 0.3, 0),
                  0.15,
                  0.23,
                  0,
                  1.2,
                  0x9cfff0,
                );
              flash(to, 1.56);
            }
          }
          v.h -= damage * combatBonus(f.shooter, v);
          terrain?.onHit?.(v, f.shooter, f.start);
          if (v.h <= 0) {
            v.overkill = !!f.type || f.heavy;
            destroyed?.(f.shooter, v);
          }
        }
        if (f.drop) f.drop.impact?.(hit);
        else {
          const impact = f.target.h > 0 ? f.target.pos : f.finish;
          hit(f.target, f.damage);
          if (f.damage > 0 && f.type && f.type !== "torpedo")
            terrain?.splash?.(f, impact, hit);
        }
        if (
          (!f.visible && !f.target.g.visible) ||
          !onScreen(p) ||
          impacts-- <= 0
        )
          continue;
        if (!f.wall) {
          p.x += rnd(0.35);
          p.z += rnd(0.35);
        }
        if (
          f.type !== "torpedo" &&
          f.target.g.visible &&
          closeToCamera(p) &&
          (building(f.target.k) || f.heavy || f.type)
        )
          shatter(f, p);
        if (f.type === "torpedo") {
          debris.spray(p, 1.44);
          flash(p, 1.2);
          sound("splash", p, 1.12);
          sound("hull", p, 1);
          continue;
        }
        if (f.type) {
          const scale =
            f.vertical && [54, 59].includes(f.shooter.k)
              ? 1.18
              : f.type === "bomb"
                ? 1.34
                : f.type === "shell" && f.heavy
                  ? 1.04
                  : 0.75;
          debris.blast(p, scale);
          if (naval(f.target.k) || f.target.k === 18) {
            const side = rnd() > 0 ? 1 : -1;
            const yaw = f.target.g.rotation.y;
            debris.spray(
              p.clone().add(vec(Math.sin(yaw) * side, 0, Math.cos(yaw) * side)),
              scale,
            );
          }
          sound(
            f.type === "missile"
              ? "warhead"
              : f.type === "bomb"
                ? "bombHit"
                : "shellHit",
            p,
            scale,
          );
          continue;
        }
        flash(p, f.heavy ? 2.75 : 1.1);
        if (!f.wall) sparks(p, f.heavy ? 6 : 4, f.heavy ? 1.24 : 0.76);
        puff(p, f.heavy ? 1.91 : 0.88);
        if (f.heavy) add(3, p, vec(0, 0.75, 0), 0.29, 1.47, 1, 0.87, 0xffc483);
        audio.event(
          "impact",
          p,
          camera,
          f.heavy ? 1.4 : 0.67,
          bodyType(f.target.k),
        );
      } else {
        if (!f.visible || f.type) continue;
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
          f.tracer ? 0xb7eafd : 0xffe4aa,
          0,
          angle,
        );
      }
    }
    if (removed) {
      let write = 0;
      for (const flight of flights) if (flight) flights[write++] = flight;
      flights.length = write;
    }
    for (let i = clouds.length - 1; i >= 0; i--) {
      let c = clouds[i];
      if (c.age === 0 && c.tile === 2 && !c.gravity) {
        c.age = 0.001;
        continue;
      }
      c.age += dt;
      if (c.tile === 0) {
        c.v.x += (1.12 - c.v.x) * dt * 0.58;
        c.v.z += (0.18 - c.v.z) * dt * 0.57;
        c.v.y += dt * (0.32 - 0.42 * c.v.y);
      }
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
        c.alpha *
          (c.tile === 5
            ? 1 - age ** 5
            : (1 - age) ** (c.tile === 0 ? 1 : 1.35)),
        theta + (c.tile === 0 ? age * 0.57 : 0),
        c.tile === 2 ? 0.76 : c.tile === 3 ? 1.31 + age * 0.62 : 1,
      );
    }
    for (let { mesh, args } of [smoke, fire]) {
      mesh.instanceMatrix.needsUpdate =
        mesh.instanceColor.needsUpdate =
        args.needsUpdate =
          true;
    }
  }
  return {
    launch,
    flyby,
    step,
    destroy,
    lost,
    draw,
    puff,
    burn,
    glint,
    gather,
    foundation,
    weld,
    latch,
    dust,
  };
}
