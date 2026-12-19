import * as T from "three";
import { air, naval, human, height } from "./rules.js";

// Reparent only the model. A wreck never owns a selection ring, net ID,
// collision volume, orders or a target, even while a projectile is inbound.
const burnt = new WeakMap();
function char(shell) {
  shell.traverse((o) => {
    if (o.name === "nationalPatch") o.visible = false;
    if (!o.isMesh || !o.visible) return;
    const m = o.material;
    if (!burnt.has(m)) {
      const b = m.clone();
      b.color?.multiplyScalar(0.21);
      b.emissive?.setHex(0x0c0401);
      b.roughness = 0.94;
      burnt.set(m, b);
    }
    o.material = burnt.get(m);
  });
}
const smooth = T.MathUtils.smoothstep;
const random = (a, b) => a + Math.random() * (b - a);
const v = (...args) => new T.Vector3(...args);
const point = new T.Object3D(),
  color = new T.Color();
const chunk = new T.DodecahedronGeometry(1, 0);
const soot = new T.MeshStandardMaterial({ roughness: 0.78 });
// Broken foam fronts, with diffuse wake inside the first crest. A shared
// radial mask and a small opacity palette keep repeated splashes cheap.
const rim = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
function foamTexture() {
  const n = 128,
    data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / 64 - 1,
      y = Math.floor(i / n) / 64 - 1;
    const a = Math.atan2(y, x);
    const r =
      Math.hypot(x, y) +
      0.035 * Math.sin(13 * a + 3 * x) +
      0.027 * Math.sin(a * 29) +
      0.017 * Math.cos(41 * y);
    const rough =
      0.5 +
      0.22 * Math.sin(89 * x + 64 * y) +
      0.13 * Math.cos(72 * y) +
      random(-0.39, 0.33);
    const front = Math.exp(-(((r - 0.861) / 0.075) ** 2));
    const wake = Math.exp(-(((r - 0.61) / 0.225) ** 2));
    const opacity =
      (front + 0.51 * wake) * (rough + 0.29 * Math.sin(a * 8 + 2 * y));
    data.set([235, 253, 255, 255 * T.MathUtils.clamp(opacity, 0, 1)], 4 * i);
  }
  const tex = new T.DataTexture(data, n, n);
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const foam = foamTexture();
const whitecap = Array.from(
  { length: 16 },
  (_, i) =>
    new T.MeshBasicMaterial({
      map: foam,
      transparent: true,
      opacity: (16 - i) * 0.059,
      depthWrite: false,
      color: 0xdbfaff,
    }),
);
export function aftermath(
  scene,
  { add, sparks, flash, burn, destroy, sound },
  { elevation = () => 0, water = () => false } = {},
) {
  const actors = [],
    pieces = [],
    rings = [];
  const debris = new T.InstancedMesh(chunk, soot, 420);
  debris.name = "debris";
  debris.count = 0;
  debris.frustumCulled = false;
  scene.add(debris);
  function scatter(p, amount, scale, blood = false, normal = null) {
    for (let i = 0; i < amount; i++) {
      const a = random(0, 6.28),
        velocity = random(0.6, 3.8) * scale;
      const r = random(0.04, 0.143) * scale;
      if (pieces.length >= 420) pieces.shift();
      pieces.push({
        p: p.clone(),
        v: v(
          Math.cos(a) * velocity,
          random(0.8, 5.8) * scale,
          Math.sin(a) * velocity,
        ),
        r,
        angle: a,
        t: 0,
        life: random(3, 6),
        blood,
        landed: false,
        bounce: !blood,
        c: blood
          ? [0x9a0f09, 0x6c0906, 0xbe3530, 0x430908][i % 4]
          : [0x443d38, 0x7a7369, 0x2a2827, 0x78361e][i % 4],
      });
      if (normal)
        pieces.at(-1).v.addScaledVector(normal, random(1.5, 4.8) * scale);
    }
  }
  function spray(p, scale = 1, quiet = false) {
    const at = v(p.x, 0.066, p.z);
    if (!quiet) sound("splash", at, Math.min(scale, 1.22));
    if (rings.length >= 24) scene.remove(rings.shift().mesh);
    const mesh = new T.Mesh(rim, whitecap[0]);
    mesh.rotation.y = random(0, 6.28);
    mesh.position.copy(at);
    scene.add(mesh);
    rings.push({ mesh, t: 0, scale });
    for (let i = 0; i < Math.ceil(scale * 18); i++) {
      const angle = i * 2.4,
        n = random(0.31, 1.81) * scale;
      add(
        0,
        at,
        v(n * Math.cos(angle), random(2.6, 7.2) * scale, n * Math.sin(angle)),
        random(0.47, 1.3),
        0.31 * scale,
        0.88 * scale,
        0.94,
        i % 2 ? 0xe5faff : 0xa5d5df,
        6.3 * scale,
      );
    }
  }
  function blast(p, s) {
    flash(p, 2.85 * s);
    sparks(p, Math.round(11 * s), 1.3 * s);
    add(3, p, v(0, 1.32, 0), 0.49, 1.71 * s, 1.76 * s, 1.29, 0xff982c);
    for (let i = 0; i < 4; i++)
      add(
        0,
        p,
        v(random(-0.7, 0.7), random(0.84, 2.27), random(-0.65, 0.65)),
        1.81,
        0.89 * s,
        1.64 * s,
        0.76,
        0x49433e,
      );
  }
  function wreck(a, p) {
    const { root } = a;
    char(root);
    destroy(p, false);
    const at = p.clone();
    at.y += 0.56;
    sound("rupture", at);
    scatter(at, 14, 1);
    a.base = p.y;
    a.phase = "wreck";
    a.t = 0;
    a.life = 13;
    a.secondary = random(0.48, 1.13);
    root.rotation.z = a.flying ? -0.231 : 0.061 * a.side;
    root.rotation.x = a.flying ? 0.59 * a.side : 0.126 * a.side;
    root.position.y = p.y + (a.flying ? 0.26 : -0.055);
    root.scale.y *= a.flying ? 0.62 : 0.86;
    const turret = root.getObjectByName("upper");
    if (turret) {
      // Retain world transform on ejection, then settle separately.
      root.updateWorldMatrix(true, true);
      scene.attach(turret);
      a.turret = turret;
      a.throw = v(random(-2, 2), random(3.9, 5.9), a.side * random(0.89, 1.74));
    }
  }
  function remove(a) {
    scene.remove(a.root);
    if (a.turret) scene.remove(a.turret);
  }
  function lost(u, p) {
    if (actors.length >= 64) remove(actors.shift());
    const { shell, k, size } = u,
      root = new T.Group(),
      flying = air(k);
    const a = {
      root,
      k,
      flying,
      base: p.y,
      side: Math.random() < 0.5 ? 1 : -1,
      t: 0,
      next: 0,
      life: 7,
    };
    actors.push(a);
    root.position.copy(p);
    root.rotation.set(0, u.g.rotation.y, 0, "YXZ");
    root.scale.setScalar(size);
    root.add(shell);
    scene.add(root);
    if (flying && u.landed > 0.52) {
      root.position.y += 0.2;
      shell.position.y -= height(k);
      root.scale.multiplyScalar(0.56);
      wreck(a, p);
    } else if (flying) {
      const h = height(k);
      shell.position.y -= h;
      root.position.y += size * h;
      a.phase = "fall";
      a.y = root.position.y;
      a.speed = [34, 35, 26, 4, 48, 49, 50].includes(k)
        ? 6.1
        : k === 40
          ? 1.91
          : 3.85;
      a.spin = k === 25 ? 3.3 : 0.55;
      a.rotor = shell.getObjectByName("rotor");
      blast(root.position, 0.6);
      sound("fall", root.position);
    } else if (naval(k)) {
      a.phase = "sink";
      a.life = [36, 37, 51, 54].includes(k) ? 6.15 : 4.16;
      root.position.y = 0;
      a.next = 0.27;
      if (u.sortie)
        for (const s of u.sortie)
          if (s.mesh.position.distanceTo(s.home) > 0.15) s.mesh.visible = false;
      blast(root.position.clone().setY(0.74), 1.14);
      sound("hull", root.position);
      spray(root.position, 1.29);
    } else if (human(k)) {
      a.phase = "casualty";
      a.life = 7.2;
      a.limbs = [-1, 1].map((s) => ({
        s,
        arm: shell.getObjectByName("arm" + s),
        leg: shell.getObjectByName("thigh" + s),
        knee: shell.getObjectByName("shin" + s),
      }));
      const at = p.clone();
      at.y += size * 1.21;
      sound("cry", p);
      scatter(at, u.overkill ? 17 : 8, u.overkill ? 0.57 : 0.36, true);
      // Low, spreading dark stain at the point of collapse.
      pieces.push({
        p: p.clone().setY(p.y + 0.022),
        landed: true,
        angle: root.rotation.y,
        r: size * 1.03,
        c: 0x640c0a,
        blood: true,
        stain: true,
        t: 0,
        life: 8.4,
      });
      if (pieces.length > 420) pieces.shift();
    } else wreck(a, p);
    root.name = a.phase;
  }
  function actor(a, dt) {
    const { root, side, base } = a,
      p = root.position,
      t = (a.t += dt),
      f = t / a.life;
    if (a.phase === "fall") {
      root.rotation.y += side * dt * a.spin;
      root.rotation.x += side * dt * (1.52 + t * 1.85);
      root.rotation.z = -0.075 - 0.93 * t * t;
      if (a.rotor) a.rotor.rotation.y += dt * 31;
      const d = dt * a.speed * (1 - 0.48 * Math.min(1, t));
      p.x += d * Math.cos(root.rotation.y);
      p.z -= d * Math.sin(root.rotation.y);
      p.y = a.y + 0.47 * t - 3.33 * t * t;
      if (t >= a.next) {
        a.next = t + 0.033;
        add(3, p, v(0, 0.48, 0), 0.27, 0.98, 0.41, 1.15, 0xff9328);
        add(0, p, v(0.2, 0.84, 0.13), 1.53, 0.59, 1.46, 0.92, 0x3b3735);
      }
      const wet = water(p.x, p.z),
        floor = wet ? 0 : elevation(p.x, p.z);
      if (p.y <= floor + 0.19 || t > 2) {
        p.y = floor;
        if (wet) {
          blast(p, 1);
          spray(p, 1.4);
          return false;
        }
        wreck(a, p.clone());
        root.name = a.phase;
      }
    } else if (a.phase === "sink") {
      root.rotation.x = side * (0.061 * Math.sin(t * 4) + 1.36 * f * f);
      root.rotation.z = -0.64 * smooth(f, 0.15, 1);
      p.y = -0.18 * f - 4.72 * Math.pow(f, 3.36);
      if (t >= a.next) {
        a.next = t + random(0.39, 0.76);
        const at = root.localToWorld(
          v(random(-2.35, 2.31), 0.86, random(-0.69, 0.69)),
        );
        if (f < 0.54) {
          blast(at, 0.85);
          sound("rupture", at, 0.66);
          scatter(at, 5, 0.62);
        }
        spray(at, f > 0.58 ? 1.08 : 0.68, f < 0.58);
      }
      if (!a.broken && f > 0.48) {
        a.broken = true;
        char(root);
        sound("hull", p, 0.72);
      }
    } else if (a.phase === "casualty") {
      const drop = smooth(t, 0.045, 0.55);
      root.rotation.z = side * drop * 1.52;
      root.rotation.x = 0.23 * drop;
      p.y = base + 0.096 * drop - 0.055 * Math.sin(drop * Math.PI);
      for (const { s, arm, leg, knee } of a.limbs) {
        if (arm) {
          arm.rotation.z = -side * (0.52 + s * 0.31) * drop;
          arm.rotation.x = s * drop * 0.87;
        }
        if (leg) leg.rotation.z = -side * (0.28 + s * 0.16) * drop;
        if (knee) knee.rotation.z = side * (0.27 + s * 0.19) * drop;
      }
      if (f > 0.84) p.y -= 0.27 * smooth(f, 0.84, 1);
    } else {
      if (t >= a.secondary) {
        a.secondary = Infinity;
        const at = p.clone().add(v(0.19, 0.56, 0));
        blast(at, 0.74);
        sound("rupture", at, 0.68);
        burn(at, 0.65, 3.9);
      }
      const gun = a.turret;
      if (gun && a.throw) {
        gun.position.addScaledVector(a.throw, dt);
        gun.rotation.x += dt * 3.12;
        gun.rotation.z -= side * dt * 2.26;
        a.throw.y -= dt * 10.71;
        const floor = elevation(gun.position.x, gun.position.z) + 0.15;
        if (gun.position.y < floor && a.throw.y < 0) {
          gun.position.y = floor;
          a.throw = null;
        }
      }
      if (f > 0.84) {
        p.y -= dt * 0.79;
        if (gun) gun.position.y -= dt * 0.58;
      }
    }
    return a.t < a.life;
  }
  function step(dt) {
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i];
      if (!actor(a, dt)) {
        remove(a);
        actors.splice(i, 1);
      }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const a = rings[i],
        f = (a.t += dt) / 1.36;
      if (f >= 1) {
        scene.remove(a.mesh);
        rings.splice(i, 1);
        continue;
      }
      a.mesh.scale.setScalar((0.22 + 2.97 * f) * a.scale);
      a.mesh.material = whitecap[Math.floor(f * 16)];
    }
    debris.count = 0;
    for (let i = pieces.length - 1; i >= 0; i--) {
      const a = pieces[i],
        p = a.p,
        t = (a.t += dt);
      if (t >= a.life) {
        pieces.splice(i, 1);
        continue;
      }
      if (!a.landed) {
        a.v.y -= dt * 9.1;
        p.addScaledVector(a.v, dt);
        a.angle += dt * 5.7;
        const floor = elevation(p.x, p.z);
        if (p.y <= floor + 0.021) {
          p.y = floor + 0.021;
          if (a.bounce) {
            a.v.multiplyScalar(0.34);
            a.v.y *= -1;
            a.bounce = false;
          } else a.landed = true;
        }
      }
      const r = a.r * (1 - smooth(t / a.life, 0.78, 1));
      point.position.copy(p);
      if (a.blood && a.landed) {
        const s = r * (a.stain ? smooth(t, 0, 0.63) : 1.31);
        point.rotation.set(0, a.angle, 0);
        point.scale.set(s * 1.27, 0.015, s * 0.79);
      } else {
        point.rotation.set(a.angle * 1.84, a.angle, 0);
        point.scale.set(r * 1.58, r * 0.61, r);
      }
      point.updateMatrix();
      debris.setMatrixAt(debris.count, point.matrix);
      debris.setColorAt(debris.count++, color.setHex(a.c));
    }
    if (debris.count)
      debris.instanceMatrix.needsUpdate =
        debris.instanceColor.needsUpdate = true;
  }
  return { lost, step, blast, spray, scatter };
}
