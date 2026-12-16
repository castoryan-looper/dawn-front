import * as T from "three";
const $ = (id) => document.getElementById(id),
  R = new T.WebGLRenderer({ antialias: true }),
  S = new T.Scene(),
  C = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 250);
document.body.append(R.domElement);
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
S.background = new T.Color(0xe7bc89);
S.add(new T.HemisphereLight(0xfff6e8, 0xc4ac9e, 1.7));
const sun = new T.DirectionalLight(0xffedd1, 2.25);
sun.position.set(-30, 46, 24);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -52,
  right: 52,
  top: 52,
  bottom: -52,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.035;
S.add(sun);
const cube = new T.BoxGeometry(),
  rock = new T.DodecahedronGeometry(),
  drum = new T.CylinderGeometry(1, 1, 1, 8),
  mats = {};
function part(g, c, x, y, z, w, h, d, geo = cube) {
  let a = new T.Mesh(
    geo,
    (mats[c] ??= new T.MeshStandardMaterial({ color: c, flatShading: true })),
  );
  a.position.set(x, y, z);
  a.scale.set(w, h, d);
  a.castShadow = h > 0.12;
  a.receiveShadow = true;
  g.add(a);
  return a;
}
const dark = 0x24333c,
  white = 0xe3e4d9,
  gold = 0xffbc28,
  red = 0xe63223,
  blue = 0x087ae0,
  team = [red, blue];
let seed = 42;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
part(S, 0xd59860, 0, -0.51, 0, 180, 1, 150);
for (let i = 0; i < 370; i++) {
  let x = rand() * 104 - 52,
    z = rand() * 76 - 38,
    r =
      Math.abs(z) > 17 || Math.abs(x) > 32
        ? 1 + rand() * 4
        : 0.08 + rand() * 0.24;
  part(
    S,
    [0xb27149, 0x975136, 0xe5ac71, 0xbf8050][i % 4],
    x,
    -0.1,
    z,
    r,
    r * 0.84,
    r * 0.77,
    rock,
  ).rotation.y = x;
}
part(S, 0x665f58, 0, 0.005, 0, 66, 0.04, 5);
for (let side of [-1, 1]) {
  part(S, 0xe4c49a, 0, 0.03, side * 2.24, 66, 0.02, 0.09);
  for (let x = -30; x <= 30; x += 3)
    part(S, 0xf2cb89, x, 0.03, 0, 1.45, 0.02, 0.1);
  for (let i = 0; i < 12; i++) {
    let x = rand() * 58 - 29,
      z = side * (13 + rand() * 3);
    part(S, 0x775443, x, 1, z, 0.24, 2, 0.24);
    for (let j = 0; j < 6; j++) {
      let a = (j * Math.PI) / 3;
      let p = part(
        S,
        j % 2 ? 0x63805a : 0x385948,
        x + 0.68 * Math.cos(a),
        2.1,
        z + 0.68 * Math.sin(a),
        1,
        0.22,
        0.38,
        rock,
      );
      p.rotation.y = -a;
    }
  }
}
const stats = [
  ["玄甲", "重型机甲", 160, 230, 3, 6, 28, 1.1],
  ["飞鸢", "巡航无人机", 90, 72, 6, 5, 9, 0.45],
  ["云盾", "维修车", 120, 120, 3.7, 6, -14, 0.65],
  ["中枢", "", 0, 1100, 0, 9, 18, 0.85],
];
let units = [],
  nodes = [],
  fx = [],
  money = 640,
  t = 0,
  next = 27,
  paused = false,
  end = "",
  zoom = 68,
  cx = 0,
  cz = -2;
function spawn(k, s, x, z) {
  let g = new T.Group(),
    c = team[s],
    a = stats[k],
    body = s ? 0x6595b1 : 0xe1d8bf;
  S.add(g);
  g.position.set(x, 0, z);
  g.rotation.y = s ? Math.PI : 0;
  let p = (...args) => part(g, ...args);
  if (k === 3) {
    p(dark, 0, 0.13, 0, 6, 0.26, 6);
    p(body, 0, 0.94, 0, 4.7, 1.5, 4.7);
    p(c, 0, 1.78, 0, 5, 0.32, 5);
    p(dark, 0, 2.4, 0, 1.9, 1, 1.9, drum);
    p(white, 0, 3, 0, 1.65, 0.35, 1.65, drum);
    for (let i of [-1, 1])
      for (let j of [-1, 1]) {
        p(dark, 2 * i, 1.4, j * 2, 0.8, 2.8, 0.8);
        p(c, 2 * i, 2.9, j * 2, 0.85, 0.28, 0.85);
      }
    p(dark, 0, 4, 0, 0.12, 2, 0.12);
    p(c, 0.76, 4.65, 0, 1.5, 0.8, 0.09);
  } else if (k === 1) {
    p(dark, 0, 1.85, 0, 1.55, 0.4, 0.62, rock);
    for (let i of [-1, 1]) {
      p(c, -0.12, 1.86, i * 0.72, 0.65, 0.16, 1.3).rotation.y = -i * 0.46;
      p(white, -0.65, 2, i * 0.48, 0.55, 0.48, 0.12);
    }
  } else {
    for (let i of [-1, 1])
      for (let j of [-1, 1]) {
        p(dark, i * 0.65, 0.32, j * 0.65, 0.8, 0.6, 0.43);
        p(c, i * 0.65, 0.69, j * 0.65, 0.61, 0.32, 0.45);
      }
    p(body, 0, 0.86, 0, 2, 0.53, 1.24);
    p(dark, 0.56, 1.17, 0, 0.66, 0.26, 1);
    p(c, -0.3, 1.36, 0, 0.75, 0.5, 0.75, drum);
    if (k === 2) {
      p(white, -0.3, 1.64, 0, 0.58, 0.06, 0.17);
      p(white, -0.3, 1.64, 0, 0.17, 0.06, 0.58);
    } else for (let i of [-1, 1]) p(dark, 0.48, 1.42, i * 0.25, 1.6, 0.2, 0.18);
  }
  let ring = new T.Mesh(
    new T.RingGeometry(1.22, 1.31, 40),
    new T.MeshBasicMaterial({ color: 0xffed89 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  g.add(ring);
  ring.visible = false;
  let u = {
    k,
    s,
    g,
    a,
    ring,
    h: a[3],
    cd: 0,
    pos: g.position,
    goal: null,
    target: null,
  };
  units.push(u);
  return u;
}
let bases = [spawn(3, 0, -24, 0), spawn(3, 1, 24, 0)];
for (let s of [0, 1])
  for (let i = 0; i < 5; i++)
    spawn(
      [0, 1, 2, 1, 0][i],
      s,
      (s ? 1 : -1) * (i === 2 ? 19 : 16),
      i * 2.7 - 5.4,
    );
for (let z of [-9, 9]) {
  let pad = part(S, gold, 0, 0.06, z, 3, 0.12, 3, drum);
  part(S, dark, 0, 0.16, z, 2.65, 0.16, 2.65, drum);
  let gem = part(
    S,
    gold,
    0,
    1.42,
    z,
    0.67,
    1,
    0.67,
    new T.OctahedronGeometry(),
  );
  nodes.push({ pad, gem, pos: pad.position, s: -1 });
}
function buy(k) {
  if (paused || end || money < stats[k][2] || army().length >= 30) return;
  money -= stats[k][2];
  spawn(k, 0, -20, rand() * 12 - 6);
}
const army = () => units.filter((u) => !u.s && u.k !== 3),
  selected = () => army().filter((u) => u.ring.visible);
for (let k = 0; k < 3; k++) {
  let a = stats[k],
    b = document.createElement("button");
  b.innerHTML =
    a[0] +
    "　<b>◆ " +
    a[2] +
    "</b><small>" +
    (k + 1) +
    " / " +
    a[1] +
    "</small>";
  b.onclick = () => buy(k);
  $("build").append(b);
}
$("all").onclick = () => army().forEach((u) => (u.ring.visible = true));
$("all").click();
const dist = (u, v) => u.pos.distanceTo(v.pos);
function tick(dt) {
  t += dt;
  if (t > next) {
    next += 23;
    for (let i = 0; i < 2 && units.filter((u) => u.s).length < 26; i++)
      spawn(i === 1 ? 1 : 0, 1, 20, i * 4 - 4);
  }
  for (let n of nodes) {
    n.gem.rotation.y = t;
    let near = new Set(units.filter((u) => dist(n, u) < 4).map((u) => u.s));
    if (near.size === 1) n.s = [...near][0];
    n.pad.material = mats[team[n.s] ?? gold];
  }
  money += dt * (6 + nodes.filter((n) => n.s === 0).length * 7);
  for (let u of units) {
    if (u.h <= 0) continue;
    u.cd -= dt;
    let repair = u.k === 2,
      range = u.a[5],
      target = null,
      best = range;
    for (let v of units) {
      if (
        v === u ||
        v.h <= 0 ||
        (repair ? v.s !== u.s || v.h >= v.a[3] : u.s === v.s)
      )
        continue;
      let d = dist(u, v) - (v.k === 3 ? 2 : 0);
      if (d <= best) {
        target = v;
        best = d;
      }
    }
    if (u.target?.h <= 0) u.target = null;
    if (u.target && dist(u, u.target) <= range + (u.target.k === 3 ? 2 : 0))
      target = u.target;
    let dest = u.goal || (!target && (u.target?.pos || (u.s && bases[0].pos)));
    if (dest && u.k !== 3) {
      let delta = dest.clone().sub(u.pos);
      if (delta.length() < 0.22) u.goal = null;
      else {
        u.g.rotation.y = Math.atan2(-delta.z, delta.x);
        u.pos.addScaledVector(delta.normalize(), dt * u.a[4]);
      }
    }
    if (target && u.cd <= 0) {
      u.cd = u.a[7];
      target.h = Math.min(target.a[3], target.h - u.a[6]);
      let point = (v) =>
        v.pos.clone().add(new T.Vector3(0, v.k === 1 ? 1.85 : 1.3, 0));
      let line = new T.Line(
        new T.BufferGeometry().setFromPoints([point(u), point(target)]),
        new T.LineBasicMaterial({
          color: repair ? 0x33ff91 : u.s ? 0x70eeff : 0xffff8a,
        }),
      );
      S.add(line);
      fx.push({ line, life: 0.16 });
    }
  }
  for (let u of units)
    if (u.h <= 0) {
      S.remove(u.g);
      u.ring.geometry.dispose();
      u.ring.material.dispose();
    }
  units = units.filter((u) => u.h > 0);
  fx = fx.filter((f) => {
    if ((f.life -= dt) > 0) return true;
    S.remove(f.line);
    f.line.geometry.dispose();
    f.line.material.dispose();
    return false;
  });
  for (let u of units)
    if (u.k !== 3)
      for (let v of units)
        if (u !== v) {
          let d = dist(u, v),
            min = v.k === 3 ? 3.5 : 1.6;
          if (d < min)
            u.pos.addScaledVector(
              u.pos.clone().sub(v.pos).normalize(),
              (min - d) * 0.25,
            );
        }
  end = bases[0].h <= 0 ? "基地失守" : bases[1].h <= 0 ? "行动胜利" : "";
}
const keys = {},
  clamp = (x, m) => Math.max(-m, Math.min(m, x));
function view() {
  cx = clamp(cx, 26);
  cz = clamp(cz, 14);
  let w = zoom / 2,
    h = (w * innerHeight) / innerWidth;
  Object.assign(C, { left: -w, right: w, top: h, bottom: -h });
  C.position.set(cx + 11, 46, cz + 37);
  C.lookAt(cx, 0, cz);
  C.updateProjectionMatrix();
  C.updateMatrixWorld();
}
window.onresize = () => {
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.setSize(innerWidth, innerHeight);
  view();
};
window.onresize();
$("pause").onclick = () => {
  paused = !paused;
  $("pause").textContent = paused ? "继续 P" : "暂停 P";
};
window.onkeydown = (e) => {
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "KeyP") $("pause").click();
  if (e.code === "KeyF") $("all").click();
  if (+e.key >= 1 && +e.key <= 3) buy(+e.key - 1);
};
window.onkeyup = (e) => (keys[e.code] = false);
window.onblur = () => {
  for (let k in keys) keys[k] = false;
};
let canvas = R.domElement,
  start = null,
  box = $("box");
canvas.onwheel = (e) => {
  zoom = Math.min(84, Math.max(16, zoom + Math.sign(e.deltaY) * 4));
  view();
};
canvas.oncontextmenu = (e) => e.preventDefault();
function screen(u) {
  let v = u.pos.clone();
  v.y = u.k === 1 ? 1.85 : 1;
  v.project(C);
  return [((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2];
}
canvas.onpointerdown = (e) => {
  if (e.button === 0) {
    start = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (e.button !== 2 || end) return;
  let ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    C,
  );
  let v = ray.ray.intersectPlane(
    new T.Plane(new T.Vector3(0, 1, 0)),
    new T.Vector3(),
  );
  let enemy = units.find((u) => {
    let [x, y] = screen(u);
    return (
      u.s &&
      Math.hypot(x - e.clientX, y - e.clientY) <
        (innerWidth / zoom) * (u.k === 3 ? 3 : 1.5)
    );
  });
  let group = selected(),
    cols = Math.ceil(Math.sqrt(group.length));
  group.forEach((u, i) => {
    u.target = u.k === 2 ? null : enemy;
    u.goal = u.target
      ? null
      : new T.Vector3(
          clamp(v.x + 2 * ((i % cols) - (cols - 1) / 2), 30),
          0,
          clamp(
            v.z +
              2 *
                (Math.floor(i / cols) -
                  (Math.ceil(group.length / cols) - 1) / 2),
            15,
          ),
        );
  });
};
canvas.onpointermove = (e) => {
  if (!start) return;
  let [x, y] = start;
  box.style.cssText =
    "left:" +
    Math.min(e.clientX, x) +
    "px;top:" +
    Math.min(e.clientY, y) +
    "px;width:" +
    Math.abs(e.clientX - x) +
    "px;height:" +
    Math.abs(e.clientY - y) +
    "px";
};
canvas.onpointerup = (e) => {
  if (!start) return;
  let [x, y] = start;
  start = null;
  box.style.display = "none";
  let best = Infinity,
    pick;
  for (let u of army()) {
    let [a, b] = screen(u),
      d = Math.hypot(a - x, b - y);
    if (d < best) {
      best = d;
      pick = u;
    }
    u.ring.visible =
      (a - x) * (a - e.clientX) <= 0 && (b - y) * (b - e.clientY) <= 0;
  }
  if (
    Math.hypot(x - e.clientX, y - e.clientY) < 6 &&
    best < Math.max(22, (innerWidth / zoom) * 1.4)
  )
    pick.ring.visible = true;
};
const map = $("map"),
  ctx = map.getContext("2d");
map.onclick = (e) => {
  cx = (e.offsetX - 72) / 2;
  cz = (e.offsetY - 42) / 2;
  view();
};
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused && !end) tick(dt);
  cx += ((keys.KeyD || 0) - (keys.KeyA || 0)) * dt * 20;
  cz += ((keys.KeyS || 0) - (keys.KeyW || 0)) * dt * 20;
  view();
  ctx.fillStyle = "#162328";
  ctx.fillRect(0, 0, 144, 84);
  for (let u of [...nodes, ...units]) {
    ctx.fillStyle = u.pad ? "#ffcc55" : u.s ? "#52bcff" : "#ff5846";
    let w = u.k === 3 ? 10 : u.pad ? 7 : 4;
    ctx.fillRect(72 + 2 * u.pos.x - w / 2, 42 + 2 * u.pos.z - w / 2, w, w);
  }
  ctx.strokeStyle = "#ffffff88";
  ctx.strokeRect(
    72 + 2 * cx - zoom,
    42 + 2 * cz - 2 * C.top,
    zoom * 2,
    C.top * 4,
  );
  $("sel").textContent = "已选 " + selected().length + " 个单位";
  $("cash").textContent =
    "◆ " +
    Math.floor(money) +
    "　+" +
    (6 + nodes.filter((n) => !n.s).length * 7) +
    "/秒";
  $("count").textContent = "部队 " + army().length + "/30";
  $("time").textContent = new Date(t * 1000).toISOString().slice(14, 19);
  $("hp").textContent =
    "我方 " + Math.max(0, bases[0].h) + " / 敌方 " + Math.max(0, bases[1].h);
  $("msg").textContent = end || (paused ? "已暂停 · P 继续" : "");
  Array.from($("build").children).forEach(
    (b, k) =>
      (b.disabled =
        paused || !!end || money < stats[k][2] || army().length >= 30),
  );
  R.render(S, C);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);


