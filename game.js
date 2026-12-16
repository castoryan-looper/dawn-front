import { createLobby, colors, flag } from "./faction-menu.js";
import {
  air,
  naval,
  human,
  building,
  compatible,
  height,
  requirements,
  sections,
  duration,
  radius,
} from "./rules.js";
import { water, sight } from "./world.js";
import { imported, animate } from "./blender.js";
import {
  maps,
  battlefield,
  setupMaps,
  paintField,
  terrainMesh,
} from "./battlefields.js";
import { edgeAt } from "./maps/format.mjs";
import { navigatorFor } from "./navigation.js";
import { designation, role, label } from "./roster.js";
import { gallery } from "./gallery.js";
import { makeModels } from "./models.js";
import { effects } from "./effects.js";
import { createAudio } from "./sound.js";
import * as T from "three";
const el = (id) => document.getElementById(id);

const factions = [
  ["中国", 0x919873, 0, "轮式步兵战车", "车辆耐久 +15%"],
  ["北约联合部队", 0x81909b, 4, "多用途无人机", "空中单位速度 +20%"],
  ["俄罗斯", 0x777954, 5, "重型履带战车", "重型战车耐久 +25%"],
  ["朝鲜", 0x918463, 6, "履带式支援车", "支援车生产耗时 −25%"],
  ["非洲联军", 0xc4a475, 7, "沙地巡逻车", "巡逻车速度 +30%"],
  ["欧洲防务联盟", 0x789287, 2, "工兵抢修车", "维修效率 +35%"],
  ["印度", 0xbca67e, 1, "轻型无人机", "轻型无人机耐久 +35%"],
  ["南美联盟", 0x688367, 0, "丛林装甲车", "地面车辆速度 +12%"],
];
for (let f of factions) el("side").add(new Option(f[0]));
const lobby = createLobby(el, factions);
setupMaps(el, lobby);
gallery(factions);
el("go").onclick = async () => {
  const region = el("region").selectedIndex,
    players = lobby.snapshot();
  el("go").disabled = true;
  el("go").textContent = "正在载入战区…";
  const sound = createAudio();
  sound.resume();
  const terrain = new Image();
  terrain.src = "terrain.png";
  await terrain.decode();

  run(region, players, terrain, sound);
};
function run(region, players, terrain, sound) {
  const config = maps[region],
    field = battlefield(region),
    zone = config.theme;
  const [X, Z] = config.size.map((n) => n / 2),
    stride = X * 2 + 5;
  const coast = field?.coast || ((x) => edgeAt(config, x));
  const elev = field?.elevation || (() => 0);
  const above = (p) => p.clone().setY(elev(p.x, p.z));
  const px = field ? 3.2 : 16;
  const sides = players.map((p) => p.side),
    starts = players.map((p) => config.spawns[p.start]),
    [homeX, homeZ] = starts[0],
    teams = sides.map((i) => factions[i]);

  const $ = (id) => document.getElementById(id),
    R = new T.WebGLRenderer({ antialias: true }),
    S = new T.Scene(),
    C = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 6000);
  document.body.append(R.domElement);
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  S.background = new T.Color(0xe7bc89);
  S.add(new T.HemisphereLight(0xeaf2ff, 0xc6bba5, 1.81));
  const fog = sight(X, Z),
    waves = water(S, X, Z, coast);
  const sun = new T.DirectionalLight(0xffefd6, 2.52);
  sun.position.set(-58, 89, 46);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -66,
    right: 66,
    top: 66,
    bottom: -66,
  });
  sun.shadow.camera.far = 205;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.normalBias = 0.014;
  S.add(sun, sun.target);

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const sc = shadowCanvas.getContext("2d"),
    gradient = sc.createRadialGradient(64, 64, 9, 64, 64, 64);
  gradient.addColorStop(0, "#080c10d5");
  gradient.addColorStop(0.54, "#090e1259");
  gradient.addColorStop(1, "#0a0d1000");
  sc.fillStyle = gradient;
  sc.fillRect(0, 0, 128, 128);
  const shade = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
    }),
    plane = new T.PlaneGeometry();
  const cube = new T.BoxGeometry(),
    rock = new T.DodecahedronGeometry(),
    drum = new T.CylinderGeometry(1, 1, 1, 8),
    mats = {};
  function part(g, c, x, y, z, w, h, d, geo = cube) {
    let a = new T.Mesh(
      geo,
      (mats[c] ??= new T.MeshStandardMaterial({
        color: c,
        flatShading: true,

        metalness: 0.14,
        roughness: 0.64,
      })),
    );

    a.position.set(x, y, z);
    a.scale.set(w, h, d);
    a.castShadow = h > 0.12;
    a.receiveShadow = true;
    g.add(a);
    return a;
  }
  const dark = 0x20262a,
    white = 0xb4b6aa,
    gold = 0xffbc28,
    team = colors.map((c) => parseInt(c.slice(1), 16));
  for (let color of team) mats[color] = new T.MeshStandardMaterial({ color });
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  seed = config.seed;
  const V = (x, z) => new T.Vector3(x, 0, z),
    clamp = (x, m) => Math.max(-m, Math.min(m, x)),
    obstacles = [],
    forest = new T.Group();
  const ground = document.createElement("canvas");
  ground.width = ground.height = 2048;
  let gc = ground.getContext("2d");
  if (field) paintField(gc, field, rand);
  else {
    gc.fillStyle = ["#647958", "#c5d3db", "#bc8d61"][zone];
    gc.fillRect(0, 0, 2048, 2048);
    for (let scale of [128, 48, 16, 6, 2]) {
      let tex = document.createElement("canvas");
      tex.width = tex.height = Math.floor(2048 / scale);
      let ctx = tex.getContext("2d");
      for (let i = 0; i < tex.width; i++)
        for (let j = 0; j < tex.width; j++) {
          ctx.fillStyle = rand() > 0.5 ? "#fff" : "#000";
          ctx.globalAlpha = rand();
          ctx.fillRect(i, j, 1, 1);
        }
      gc.globalAlpha = 0.088;
      gc.drawImage(tex, 0, 0, 2048, 2048);
    }
    gc.globalAlpha = 1;
    gc.save();
    gc.globalAlpha = [0.93, 0.33, 0.51][zone];
    gc.filter = [
      "brightness(1.06)",
      "grayscale(1) brightness(1.95)",
      "sepia(1) brightness(1.3)",
    ][zone];
    gc.drawImage(terrain, 0, 0, 2048, 2048);
    gc.restore();
    gc.translate(1024, 1024);
    gc.scale(16, 16);
    const roads = config.roads;
    for (let path of roads) {
      gc.beginPath();
      path.forEach(([x, z], i) => (i ? gc.lineTo(x, z) : gc.moveTo(x, z)));
      for (let [w, c] of [
        [4.9, "#302c2533"],
        [4.2, "#766f60af"],
        [3.9, "#535859"],
        [3.58, "#c4be9e92"],
        [3.49, "#444744"],
        [2.93, "#28271e28"],
        [2.31, "#65696536"],
        [1.45, "#1212152d"],
        [0.91, "#98938331"],
        [0.07, "#f8cf73"],
      ]) {
        gc.strokeStyle = c;
        gc.lineWidth = w;
        gc.setLineDash(w < 0.4 ? [1, 0.7] : []);
        gc.stroke();
      }
    }
    for (let i = 0; i < 112000; i++) {
      gc.fillStyle = i % 2 ? "#100c042a" : "#fff2cd30";
      gc.fillRect(
        rand() * 92 - 46,
        rand() * 60 - 30,
        rand() * 0.12,
        rand() * 0.13,
      );
    }
  }
  // Shared concrete access roads break up the pristine ground around each base.
  for (let [a, b] of starts) {
    gc.save();
    gc.translate(a, b);
    for (let i = 0; i < 680; i++) {
      gc.fillStyle = "rgba(80,73,58," + rand() * 0.18 + ")";
      gc.beginPath();
      gc.arc(rand() * 9 - 4.5, rand() * 19 - 9.5, rand() * 0.92, 0, 7);
      gc.fill();
    }
    for (let i = -2; i < 2; i++)
      for (let z = -5; z < 5; z++) {
        gc.fillStyle = "rgba(138,137,125," + (0.54 + rand() * 0.27) + ")";
        gc.fillRect(i * 2, z * 2, 1.965, 1.968);
        gc.fillStyle = "#1e211f32";
        gc.fillRect(i * 2, z * 2, 0.047, 2);
      }
    for (let i of [-1, 1]) {
      gc.fillStyle = "#d1b66f";
      gc.fillRect(i * 3.77, -9.5, 0.052, 19);
    }
    gc.restore();
  }
  if (!field) {
    gc.save();
    gc.setTransform(1, 0, 0, 1, 0, 0);
    gc.globalAlpha = 0.19;
    gc.globalCompositeOperation = "multiply";
    gc.drawImage(terrain, 0, 0, 2048, 2048);
    gc.restore();
    for (let i = 0; i < 8500; i++) {
      let x = rand() * 116 - 58,
        z = coast(x) - 1 + rand() * 3 + Math.sin(x * 0.93) * 0.35;
      gc.fillStyle = i % 2 ? "#a69978b5" : "#765f4188";
      gc.fillRect(x, z, rand() * 0.65, 0.38);
    }
  }
  let mapTex = new T.CanvasTexture(ground);
  mapTex.colorSpace = T.SRGBColorSpace;
  mapTex.anisotropy = 8;
  const landMat = new T.MeshStandardMaterial({ map: mapTex });
  const floor = new T.Mesh(
    field
      ? terrainMesh(field, landMat, terrain)
      : new T.PlaneGeometry(128, 128),
    landMat,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  S.add(floor);
  // Each pine uses intersecting cutout boughs, replacing hundreds of solid blocks.
  const treeCanvas = document.createElement("canvas");
  treeCanvas.width = 256;
  treeCanvas.height = 512;
  const brush = treeCanvas.getContext("2d");
  function twig(x, y, len, angle, depth) {
    let X = x + Math.cos(angle) * len,
      Y = y + Math.sin(angle) * len;
    brush.lineWidth = depth + 1.1;
    brush.strokeStyle =
      depth === 2
        ? "#483f2f"
        : zone === 1 && rand() > 0.34
          ? "#d9e5e8"
          : ["#243822", "#4b5d33", "#596b49", "#293c2e"][
              Math.floor(rand() * 4)
            ];
    brush.beginPath();
    brush.moveTo(x, y);
    brush.lineTo(X, Y);
    brush.stroke();
    if (depth > 0)
      for (let i = 0; i < 9; i++)
        for (let sign of [-1, 1]) {
          let a = (i + rand()) / 10;
          twig(
            x + (X - x) * a,
            y + (Y - y) * a,
            len * (1 - a * 0.6) * (0.19 + rand() * 0.24),
            angle + sign * (0.36 + rand() * 0.62),
            depth - 1,
          );
        }
  }
  brush.fillStyle = "#403326";
  brush.fillRect(125, 18, 6, 494);
  for (let i = 0; i < 48; i++)
    for (let j of [-1, 1]) {
      let t = i / 48;
      twig(
        128,
        414 - 397 * t,
        (1 - t) * 85 * (0.64 + rand() * 0.62) + 7,
        j === 1 ? 0.27 - t * 0.6 : Math.PI - 0.27 + t * 0.6,
        2,
      );
    }
  let leaves = new T.CanvasTexture(treeCanvas);
  leaves.colorSpace = T.SRGBColorSpace;
  let treeMat = new T.MeshLambertMaterial({
    map: leaves,
    alphaTest: 0.43,
    side: T.DoubleSide,
  });
  const cliffs = [0, 1, 2].map(
    (i) =>
      imported("crag" + i, [0x928e81, 0xbcc8ce, 0xc28b66][zone], 0).children[0],
  );
  function grove(x, z, r) {
    for (let i = 0; i < 12; i++) {
      let a = rand() * 6.28,
        b = rand() * r,
        X = x + Math.sin(a) * b,
        Z = z + Math.cos(a) * b,
        h = rand() + 0.65;
      if (i < 3) {
        let slab = cliffs[i].clone();
        slab.scale.set(h * 0.87, h * 0.81, h);
        slab.position.set(X, -0.08, Z);
        slab.rotation.y = a;
        forest.add(slab);
      }
      if (zone !== 2 && i % 2)
        for (let face = 0; face < 3; face++) {
          let obj = new T.Mesh(plane, treeMat);
          obj.scale.set(h * 2.07, h * 3.75, 1);
          obj.rotation.y = a + (face * Math.PI) / 3;
          obj.position.set(X, h * 1.86, Z);
          forest.add(obj);
        }
    }
  }
  const pine = new T.ConeGeometry(1, 1, 7);
  if (!field) {
    for (let i = -57; i <= 57; i += 5) grove(i, -35, 2);
    for (let sign of [-1, 1])
      for (let j = -30; j < 13; j += 5) grove(sign * 56, j, 1.6);
  }
  for (let [x, z] of config.groves) {
    obstacles.push({ pos: V(x, z), radius: 2.6 });
    grove(x, z, 1.62);
  }
  // Batch static scenery by geometry and material.

  for (let i = 0; i < (field ? 5400 : 2480); i++) {
    let x = rand() * 106 - 53,
      z = rand() * 45 - 32;
    if (field) {
      if (i < 1800) {
        const [a, b] = starts[i % starts.length];
        x = a + rand() * 40 - 20;
        z = b + rand() * 34 - 17;
      } else {
        x = (2 * rand() - 1) * X;
        z = (2 * rand() - 1) * Z;
      }
      if (
        z > coast(x) - 2 ||
        starts.some(([a, b]) => Math.abs(a - x) < 5 && Math.abs(b - z) < 11)
      )
        continue;
    } else if (
      Math.abs(z) < 3 ||
      starts.some(([a, b]) => Math.abs(a - x) < 4.2 && Math.abs(b - z) < 10) ||
      (zone === 0 &&
        Math.abs(z - Math.max(0, 6 - 0.375 * Math.abs(x))) < 2.4) ||
      Math.abs(x) < 3 ||
      (Math.abs(z) > 6 && zone === 1) ||
      (Math.abs(x) > 8 && Math.abs(x) < 14 && zone === 2)
    )
      continue;
    let h = 0.05 + rand() * 0.16;
    if (zone === 0)
      for (let j = -1; j <= 1; j++)
        part(
          forest,
          j ? 0x505f32 : 0x9c9c51,
          x + j * 0.09,
          h * 0.36,
          z,
          0.06,
          h,
          0.06,
          pine,
        ).rotation.z = -j * 0.48;
    else
      part(
        forest,
        zone === 1 ? 0x8995a2 : 0x915734,
        x,
        0,
        z,
        h,
        h * 0.51,
        h * 0.7,
        rock,
      );
  }
  let batches = new Map();
  for (let obj of forest.children) {
    let key = obj.geometry.id + "-" + obj.material.id;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(obj);
  }
  for (let list of batches.values()) {
    let m = new T.InstancedMesh(
      list[0].geometry,
      list[0].material,
      list.length,
    );
    list.forEach((o, i) => {
      o.position.y += elev(o.position.x, o.position.z);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = m.receiveShadow = true;
    S.add(m);
  }
  forest.clear();

  const stats = [
    ["履带装甲车", "装甲突击", 160, 230, 3, 6, 12, 0.42],
    ["侦察无人机", "快速侦察", 90, 72, 6, 5, 5, 0.22],
    ["机动维修车", "伴随维修", 120, 120, 3.7, 6, -14, 0.65],
    ["指挥部", "", 0, 1100, 0, 9, 10, 0.45],
    ["固定翼无人机", "空中支援", 145, 108, 7, 7, 9, 0.36],
    ["重型战车", "重型装甲", 285, 410, 2.6, 6, 24, 0.72],
    ["火力支援车", "远程支援", 245, 112, 3, 11, 19, 0.84],
    ["轻型巡逻车", "高速机动", 65, 82, 6.5, 4, 3, 0.16],
    ["精炼厂", "收入 +5/秒", 240, 460, 0, 0, 0, 1],
    ["重工厂", "基础车辆", 270, 540, 0, 0, 0, 1],
    ["机场", "训练飞行单位", 210, 410, 0, 0, 0, 1],
    ["警戒塔", "自动防御", 190, 360, 0, 9, 8, 0.33],
    ["发电站", "加速生产", 155, 350, 0, 0, 0, 1],
    ["维修站", "范围修复", 185, 340, 0, 8, -16, 0.75],
    ["步兵", "地面作战", 50, 88, 3.55, 5, 4, 0.25],
    ["战地医护兵", "治疗步兵", 65, 70, 3.62, 5, -8, 0.43],
    ["工程兵", "维修建筑", 85, 82, 3.43, 6, -20, 0.51],
    ["兵营", "训练步兵", 125, 480, 0, 0, 0, 1],
    ["造船厂", "沿岸建造", 235, 640, 0, 0, 0, 1],
    ["雷达站", "扩视野 · 解锁高级", 205, 380, 0, 0, 0, 1],
    ["混凝土围墙", "阻挡地面单位", 30, 510, 0, 0, 0, 1],
    ["防御碉堡", "对地防御", 145, 610, 0, 8, 12, 0.4],
    ["防空阵地", "仅对空", 180, 415, 0, 13, 19, 0.32],
    ["近岸巡逻艇", "海岸巡逻", 160, 225, 6.3, 11, 12, 0.44],
    ["护卫舰", "近岸支援", 330, 495, 3.7, 17, 22, 0.6],
    ["救援直升机", "救助步兵与飞行器", 170, 145, 7.8, 6, -11, 0.42],
    ["运输机", "空运补给 +4/秒", 255, 210, 8.6, 0, 0, 1],
    ["港作拖轮", "维修船舶与船厂", 125, 172, 4.1, 6, -15, 0.5],
  ];
  const unitName = (k) => designation(sides[0], k);
  const sitePoint = (k, p) => (k === 18 ? V(p.x, coast(p.x)) : p);
  let units = [],
    nodes = [],
    money = 1550,
    t = 0,
    paused = false,
    end = "",
    zoom = 31,
    cx = homeX + 5,
    cz = homeZ;

  const getModel = makeModels(),
    fx = effects(S, C, sound);
  const ghostMaterials = [0xbf503e, 0x7ef7b3].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
  );
  let ghost = null;

  let job = null;
  function displayGhost() {
    if (ghost && (!plan || ghost.userData.kind !== plan)) {
      S.remove(ghost);
      ghost = null;
    }
    if (!plan) return;
    if (!ghost) {
      ghost = getModel(sides[0], plan, team[0]);
      ghost.userData.kind = plan;
      S.add(ghost);
    }
    let raw = groundAt(...mouse),
      p = sitePoint(plan, raw);
    ghost.visible = mouse[0] < W && mouse[1] > 54;
    ghost.position.copy(above(p));
    let mat = ghostMaterials[+valid(raw)];
    ghost.traverse((o) => {
      if (o.isMesh) {
        o.material = mat;
        o.castShadow = false;
      }
    });
  }
  function spawn(k, s, x, z) {
    let g = new T.Group(),
      c = team[s],
      a = [...stats[k]];
    a[0] = label(sides[s], k);
    if (!building(k)) {
      if (sides[s] === 0 && !air(k) && !naval(k) && !human(k))
        a[3] = Math.round(a[3] * 1.15);
      if (sides[s] === 1 && air(k)) a[4] *= 1.2;
      if (sides[s] === 2 && k === 5) a[3] = Math.round(a[3] * 1.25);
      if (sides[s] === 4 && k === 7) a[4] *= 1.3;
      if (sides[s] === 5 && k === 2) a[6] *= 1.35;
      if (sides[s] === 6 && k === 1) a[3] = Math.round(a[3] * 1.35);
      if (sides[s] === 7 && !air(k) && !naval(k) && !human(k)) a[4] *= 1.12;
    }
    const mount = new T.Group();
    mount.add(g);
    mount.position.y = elev(x, z);
    S.add(mount);
    g.position.set(x, 0, z);
    g.rotation.y = s && k !== 18 ? Math.PI : 0;
    const shell = getModel(sides[s], k, c);
    g.add(shell);
    const upper = shell.getObjectByName("upper");
    let shadow = new T.Mesh(plane, shade);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.045;
    shadow.scale.setScalar(
      human(k)
        ? 1.56
        : k === 3
          ? 10
          : k === 20
            ? 2.5
            : building(k)
              ? 7
              : naval(k)
                ? 5
                : 3.8,
    );
    g.add(shadow);
    let ring = new T.Mesh(
      new T.RingGeometry(1.38, 1.43, 56),
      new T.MeshBasicMaterial({ color: 0xa9ef9d }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    g.add(ring);
    ring.visible = false;
    ring.scale.setScalar(human(k) ? 0.48 : naval(k) ? 1.61 : 1);
    let u = {
      k,
      s,
      g,
      a,
      ring,
      mount,
      shell,
      upper,
      dust: 0,
      h: a[3],
      cd: 0,
      pos: g.position,
      goal: null,
      target: null,
    };
    units.push(u);
    return u;
  }
  let bases = starts.map(([x, z], s) => spawn(3, s, x, z));
  for (let [s, [x, z]] of starts.entries()) {
    let sign = s ? -1 : 1;
    spawn(8, s, x, z - 7);
    spawn(12, s, x, z + 7);
    for (let [i, k] of [0, 14, 2, 15, 7, 14].entries()) {
      const a = x + sign * (i === 2 ? 5 : 8);
      const u = spawn(k, s, a, Math.min(coast(a) - 1, z + (i - 2.5) * 2.06));
      if (s && starts.length > 2) u.holdUntil = 24 + 8 * s;
    }
  }
  const mine = imported("quarry", 0xaa9859, gold);
  const lighthouse = imported("beacon", 0x968672, gold);
  const freight = imported("containers", 0x71775c, gold);
  for (let [s, [a, b]] of starts.entries()) {
    const side = s ? -1 : 1;
    const x = field ? a + side * 19 : side * -[19, 23, 30][zone],
      z = coast(x) - 1.1;
    const props = [
      [lighthouse, x, z, 2.17],
      [freight, a + side * 10, b - 12, 2.41],
    ];
    for (let [model, x, z, r] of props) {
      if (
        Math.abs(x) > X - 2 ||
        z <= -Z + 1 ||
        z > coast(x) ||
        starts.some(([a, b]) => Math.hypot(a - x, b - z) < 10) ||
        obstacles.some((o) => o.pos.distanceTo(V(x, z)) < r + o.radius) ||
        config.mines.some(([a, b]) => Math.hypot(a - x, b - z) < 6)
      )
        continue;
      const obj = model.clone();
      obj.position.set(x, elev(x, z), z);
      obj.rotation.y = side * 0.26;
      S.add(obj);
      obstacles.push({ pos: V(x, z), radius: r });
    }
  }
  for (let [x, z] of config.mines) {
    let pad = part(S, gold, x, 0.06, z, 2.82, 0.12, 2.82, drum);
    let rig = mine.clone();
    rig.position.set(x, elev(x, z), z);
    pad.position.y += elev(x, z);
    S.add(rig);
    nodes.push({ pad, pos: V(x, z), s: -1 });
    obstacles.push({ pos: V(x, z), radius: 2.23, quarry: true });
  }
  const army = () => units.filter((u) => !u.s && !building(u.k)),
    selected = () => army().filter((u) => u.ring.visible),
    dist = (a, b) => a.pos.distanceTo(b.pos),
    count = (k) => units.filter((u) => !u.s && u.k === k).length;
  const income = () =>
    5 +
    count(26) * 4 +
    count(8) * 5 +
    nodes.filter((n) => n.s === 0).length * 7;
  let queue = [],
    plan = null,
    attack = false,
    tipUntil = 0,
    panX = 0,
    panZ = 0,
    groups = {},
    tab = "sites",
    keys = {},
    pulse = null;
  const beep = (pitch) => sound.ui(pitch);
  $("mute").onclick = () => {
    sound.resume();
    $("mute").textContent = sound.toggle() ? "开启声音" : "静音";
  };
  function tip(str) {
    $("tip").textContent = str;
    tipUntil = t + 4;
  }
  const thumbs = [],
    studio = new T.Scene(),
    cam = new T.OrthographicCamera(-3.4, 3.4, 2.1, -2.1, 0.1, 60);
  studio.add(new T.HemisphereLight(0xffffff, 0xacbbc1, 2));
  let key = new T.DirectionalLight(0xfff1da, 2.4);
  key.position.set(6, 8, 3);
  studio.add(key);
  studio.background = new T.Color(0x283a46);
  R.setSize(168, 104);
  for (let k = 0; k < stats.length; k++) {
    let u = spawn(k, 0, 0, 0);
    units.pop();
    S.remove(u.mount);
    studio.add(u.g);
    let y = height(k);
    cam.position.set(6, 6 + y, 8);
    cam.lookAt(0, y, 0);
    cam.zoom =
      k === 3
        ? 0.53
        : k === 26 || k === 18
          ? 0.61
          : building(k) || naval(k) || k === 25
            ? 0.81
            : human(k)
              ? 1.86
              : k === 5
                ? 1.28
                : 1.5;
    cam.updateProjectionMatrix();
    R.render(studio, cam);
    thumbs[k] = R.domElement.toDataURL();
    studio.remove(u.g);
    u.ring.geometry.dispose();
    u.ring.material.dispose();
  }
  const missing = (k, s = 0) =>
    (requirements[k] || []).filter(
      (id) => !units.some((u) => u.s === s && u.k === id && u.h > 0),
    );
  const needText = (k) => missing(k).map(unitName).join("、");

  function order(k) {
    if (paused || end) return;
    if (missing(k).length) return tip("需要 " + needText(k));
    if (building(k) && job) {
      if (job.k !== k) return tip("已有施工项目");
      if (job.left > 0) {
        job.hold = !job.hold;
        return;
      }
      plan = k;
      attack = false;
      if (k === 18) {
        let nearest = units
          .filter((u) => !u.s && building(u.k) && u.k !== 20)
          .sort(
            (a, b) => coast(a.pos.x) - a.pos.z - (coast(b.pos.x) - b.pos.z),
          )[0];
        cx = nearest?.pos.x ?? homeX;
        cz = coast(cx);
        zoom = 31;
        overview = null;
        view();
      }
      tip(
        k === 18
          ? "靠近己方海岸点击部署 · 右键取消预览"
          : "左键部署 · 右键收起预览",
      );
      return;
    }
    if (money < stats[k][2]) return tip("资金不足");
    if (building(k)) {
      let total = duration[k];
      money -= stats[k][2];
      job = { k, left: total, total, hold: false };
      beep(610);
      tip(unitName(k) + " 施工中 · 完成后点击部署");
      return;
    }
    if (queue.length >= 9 || army().length + queue.length >= 60)
      return tip("队列或部队已满");
    money -= stats[k][2];
    queue.push({
      k,
      remaining: (stats[k][2] / 54) * (sides[0] === 3 && k === 6 ? 0.75 : 1),
    });
    beep(780);
    showQueue();
  }
  function refund() {
    if (!job || paused || end) return;
    money += stats[job.k][2];
    job = null;
    clear();
    tip("施工已取消 · 资金已退回");
  }
  $("cancelBuild").onclick = refund;
  $("job").onclick = () => {
    if (job) order(job.k);
  };
  function renderJob() {
    $("construction").hidden = !job;
    if (!job) return;
    let text =
      job.left > 0
        ? (job.hold ? "继续" : "暂停") +
          " " +
          (job.left / (1 + 0.12 * count(12))).toFixed(1) +
          "s"
        : "点击部署";
    if (missing(job.k).length) text = "缺" + needText(job.k);
    $("job").textContent = unitName(job.k) + " · " + text;
    $("job").style.setProperty(
      "--done",
      (1 - job.left / job.total) * 100 + "%",
    );
    $("job").classList.toggle("active", job.left === 0);
  }
  function showQueue() {
    $("queue").innerHTML =
      "<small>生产队列　" +
      queue.length +
      ' / 9</small><div id="progress"></div>';
    queue.forEach(({ k }, i) => {
      let b = document.createElement("button");
      b.textContent = unitName(k) + " ×";
      b.title = "取消并退款";
      b.onclick = () => {
        if (paused || end) return;
        money += stats[k][2];
        queue.splice(i, 1);
        showQueue();
      };
      $("queue").append(b);
    });
  }
  showQueue();
  function panel(type) {
    tab = type;
    $("tech").textContent = {
      sites: "先建兵营或车辆厂 · 船厂靠岸",
      troops: "步兵需要兵营 · 车辆需要车辆厂",
      fleet: "空中单位需机场 · 舰船需船厂",
      defense: "鼠标悬停查看前置设施",
    }[type];
    for (let id of Object.keys(sections))
      $(id).classList.toggle("active", id === tab);
    $("build").replaceChildren();
    for (let k of sections[type]) {
      let sites = building(k);
      let a = stats[k],
        b = document.createElement("button");
      b.dataset.k = k;
      b.title = label(sides[0], k) + " · " + stats[k][1];
      b.innerHTML =
        '<img src="' +
        thumbs[k] +
        '">' +
        unitName(k) +
        " <b>" +
        a[2] +
        "</b><small></small>";
      b.onclick = () => order(k);
      if (sites) {
        b.title =
          stats[k][1] +
          " · 基础工期 " +
          duration[k] +
          " 秒 · 左键暂停或继续 · 右键取消退款";
        b.oncontextmenu = (e) => {
          e.preventDefault();
          if (job?.k === k) refund();
        };
      }
      b.title += " · 前置：" + (requirements[k] || []).map(unitName).join("、");
      b.onmouseenter = () =>
        tip(
          label(sides[0], k) +
            " · " +
            stats[k][1] +
            (missing(k).length ? " · 缺少 " + needText(k) : ""),
        );
      $("build").append(b);
    }
  }
  for (let type of Object.keys(sections)) $(type).onclick = () => panel(type);
  panel("sites");
  let blocked = new Set();
  function rebuild() {
    blocked.clear();
    for (let o of [...obstacles, ...units.filter((u) => building(u.k))]) {
      let r = o.radius || radius(o.k);
      for (let x = Math.floor(o.pos.x - r); x <= o.pos.x + r; x++)
        for (let z = Math.floor(o.pos.z - r); z <= o.pos.z + r; z++)
          if (Math.hypot(x - o.pos.x, z - o.pos.z) < r)
            blocked.add(x + z * stride);
    }
    for (let u of units) u.path = null;
  }
  rebuild();
  const pathTo = navigatorFor(X, Z, coast, blocked, stride);
  function move(u, v, dt) {
    if (u.retry > t && !u.path) return;

    if (!u.path || u.lastGoal.distanceTo(v) > 1.6) {
      u.path = pathTo(u, v);
      u.lastGoal = v.clone();
    }
    while (u.path.length && u.path[0].distanceTo(u.pos) < 0.42) u.path.shift();
    if (!u.path.length) {
      u.goal = null;
      u.path = null;
      u.retry = t + 0.55;
      return;
    }
    let dir = u.path[0].clone().sub(u.pos),
      angle = Math.atan2(-dir.z, dir.x) - u.g.rotation.y;
    u.g.rotation.y +=
      Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 12);
    let length = dir.length();
    u.lastMoved = t;
    u.pos.addScaledVector(dir.normalize(), Math.min(length, dt * u.a[4]));
    if (u.g.visible && !air(u.k) && !human(u.k) && u.dust <= 0) {
      u.dust = 0.2;
      let p = u.pos.clone().addScaledVector(dir, -1);
      p.y = elev(p.x, p.z) + 0.23;
      fx.puff(p, naval(u.k) ? 1.03 : 0.44, naval(u.k) ? 0xc9f2ff : 0xb0a585);
    }
  }
  // Both sides use the same facility gate and the same terrain checks.
  function produce(k, s) {
    let site = units.find((u) => u.s === s && u.k === requirements[k][0]);
    if (!site || missing(k, s).length) return false;
    for (let i = 0; i < 90; i++) {
      let a = i * 2.4,
        r = 4 + i * 0.09;
      let x = Math.round(site.pos.x + (s ? -1 : 1) * r * Math.cos(a)),
        z = Math.round(site.pos.z + (naval(k) ? 4 + (i % 4) : r * Math.sin(a)));
      let p = V(x, z);
      if (
        Math.abs(x) >= X ||
        Math.abs(z) >= Z ||
        (!air(k) && (naval(k) ? z < coast(x) + 2 : z >= coast(x))) ||
        blocked.has(x + z * stride) ||
        units.some((u) => u.pos.distanceTo(p) < 1.75)
      )
        continue;
      let u = spawn(k, s, x, z);

      return true;
    }
    return false;
  }
  const schedule = [
    [6, 17, 6, -6],
    [14, 9, 6, 2],
    [24, 10, 0, -14],
    [33, 18, 0, 0],
    [44, 19, 6, -13],
    [55, 21, -7, 6],
    [68, 22, -6, -8],
  ];
  const opponents = bases.slice(1).map((base, i) => ({
    s: i + 1,
    base,
    step: 0,
    wave: 0,
    difficulty: players[i + 1].difficulty,
    next: [53, 39, 29][players[i + 1].difficulty] + i * 9,
  }));
  const allianceCap = Math.max(20, Math.ceil(36 / Math.sqrt(opponents.length)));
  function manage(bot) {
    const { base, s, difficulty } = bot;
    if (base.h <= 0) return;
    const event = schedule[bot.step];
    if (event && t > event[0] + (s - 1) * 2) {
      const [, kind, dx, dz] = event;
      bot.step++;
      const x = base.pos.x + dx,
        z = kind === 18 ? coast(x) : base.pos.z + dz;
      if (
        !missing(kind, s).length &&
        z > -Z + 2 &&
        z < Z - 3 &&
        (kind === 18 || z < coast(x) - 2) &&
        (kind !== 18 || Math.abs(z - base.pos.z) < 19) &&
        !obstacles.some(
          (o) => o.pos.distanceTo(V(x, z)) < o.radius + radius(kind),
        )
      ) {
        spawn(kind, s, x, z);
        rebuild();
      }
    }
    if (t < bot.next) return;
    bot.next += [35, 27, 21][difficulty] * (1 + 0.13 * (opponents.length - 1));
    const pool = [14, 0, 7, 1, 4, 5, 6, 25].filter(
      (k) => !missing(k, s).length,
    );
    let size = units.filter((u) => u.s === s).length;
    for (
      let i = 0;
      i < (opponents.length > 3 ? 1 : 2) + difficulty && size < allianceCap;
      i++
    ) {
      const type =
        i === 0 && !missing(teams[s][2], s).length
          ? teams[s][2]
          : pool[Math.floor(rand() * pool.length)];
      if (type !== undefined && produce(type, s)) size++;
    }
    if (
      bot.wave++ % 2 === 0 &&
      size < allianceCap &&
      units.filter((u) => u.s === s && naval(u.k)).length < 3
    )
      produce(bot.wave > 1 ? 24 : 23, s);
  }
  function tick(dt) {
    t += dt;
    fx.step(dt);
    if (job && !job.hold && !missing(job.k).length && job.left > 0) {
      job.left = Math.max(0, job.left - dt * (1 + 0.12 * count(12)));
      if (!job.left) {
        tip(unitName(job.k) + " 已就绪 · 点击部署");
        beep(970);
      }
    }
    for (let bot of opponents) manage(bot);
    if (queue.length && !missing(queue[0].k).length) {
      let q = queue[0];
      q.remaining = Math.max(0, q.remaining - dt * (1 + 0.22 * count(12)));
      if (q.remaining <= 0 && produce(q.k, 0)) {
        queue.shift();
        showQueue();
        beep(940);
        tip(unitName(q.k) + " 已就绪");
      }
    }
    for (let n of nodes) {
      let near = new Set(
        units.filter((u) => !building(u.k) && dist(n, u) < 4).map((u) => u.s),
      );
      if (near.size === 1) n.s = [...near][0];
      if (fog.visible(n.pos)) n.pad.material = mats[team[n.s] ?? gold];
    }
    money += income() * dt;
    fog.update(units, t);

    for (let u of units) {
      if (u.h <= 0) continue;
      u.dust -= dt;
      if (u.g.visible && !human(u.k) && u.h < u.a[3] * 0.38 && u.dust <= 0) {
        u.dust = 0.23;
        let p = u.pos.clone();
        p.y += elev(p.x, p.z);
        p.y += building(u.k) ? 1.96 : air(u.k) ? 1.8 : 1;
        fx.puff(p, building(u.k) ? 2 : 1.1, 0x383636);
      }
      animate(u, t, dt);
      if (u.k === 26) {
        if (u.goal) {
          u.orbit = null;
          move(u, u.goal, dt);
        } else {
          if (!u.orbit) {
            u.phase = -u.g.rotation.y - Math.PI / 2;
            u.orbit = u.pos
              .clone()
              .sub(V(4.4 * Math.cos(u.phase), 4.4 * Math.sin(u.phase)));
          }
          u.phase += dt * 1.04;
          const a = u.phase;
          u.pos.set(
            clamp(u.orbit.x + 4.4 * Math.cos(a), X - 1),
            0,
            clamp(u.orbit.z + 4.4 * Math.sin(a), Z - 1),
          );
          u.g.rotation.y = -a - Math.PI / 2;
          u.shell.rotation.x = 0.151;
        }
        continue;
      }
      if (!u.a[6]) continue;
      u.cd = Math.max(-dt, u.cd - dt);
      if (air(u.k)) u.shell.position.y = 0.09 * Math.sin(t * 3 + u.pos.x);

      if (u.k === 1)
        for (let rotor of u.shell.children)
          if (rotor.name === "rotor")
            rotor.rotation.y += dt * (rotor.position.z > 0 ? 36 : -36);
      let repair = u.a[6] < 0,
        range = u.a[5],
        target = null,
        best = range;
      for (let v of units) {
        if (
          v === u ||
          !compatible(u.k, v.k) ||
          (!u.s && v.s && !v.g.visible) ||
          v.h <= 0 ||
          (repair ? v.s !== u.s || v.h >= v.a[3] : !!u.s === !!v.s)
        )
          continue;
        let d = dist(u, v) - (v.k === 3 ? 2 : building(v.k) ? 1 : 0);
        if (d <= best) {
          target = v;
          best = d;
        }
      }
      if (u.target && (u.target.h <= 0 || !u.target.g.visible)) u.target = null;
      let focus =
        u.target &&
        dist(u, u.target) <=
          range + (u.target.k === 3 ? 2 : building(u.target.k) ? 1 : 0);
      if (focus) target = u.target;
      let dest =
        !focus &&
        (u.target?.pos ||
          ((!target || !u.advance) && u.goal) ||
          (!target &&
            u.s &&
            !(t < u.holdUntil) &&
            (naval(u.k) ? V(homeX, coast(homeX) + 4) : bases[0].pos)));
      if (dest && !building(u.k)) move(u, dest, dt);
      if (u.upper) {
        let desired = target
          ? Math.atan2(u.pos.z - target.pos.z, target.pos.x - u.pos.x) -
            u.g.rotation.y
          : 0;
        let delta = desired - u.upper.rotation.y;
        u.upper.rotation.y +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 18);
      }
      if (target && u.cd <= 0) {
        u.cd = u.a[7] + u.cd;
        fx.launch(u, target, u.a[6]);
      }
    }
    for (let bot of opponents)
      if (bot.base.h <= 0 && !bot.eliminated) {
        bot.eliminated = true;
        tip(teams[bot.s][0] + " 已退出战斗");
        for (let u of units)
          if (u.s === bot.s && u !== bot.base) {
            u.h = 0;
            u.g.visible = false;
          }
        for (let n of nodes) if (n.s === bot.s) n.s = -1;
      }
    for (let u of units)
      if (u.h <= 0) {
        S.remove(u.mount);
        u.ring.geometry.dispose();
        u.ring.material.dispose();
        if (u.g.visible) {
          if (human(u.k)) fx.puff(above(u.pos), 1, 0xaba492);
          else fx.destroy(above(u.pos), building(u.k));
        }
      }
    let changed = units.some((u) => u.h <= 0 && building(u.k));
    units = units.filter((u) => u.h > 0);
    if (changed) rebuild();
    for (let u of units)
      if (!building(u.k)) {
        for (let v of units)
          if (
            u !== v &&
            !building(v.k) &&
            air(u.k) === air(v.k) &&
            naval(u.k) === naval(v.k)
          ) {
            let d = dist(u, v);
            const gap = (radius(u.k) + radius(v.k)) * 0.94;
            if (d < gap) {
              let dir = u.pos.clone().sub(v.pos);
              if (!d) dir.x = rand() - 0.5;
              let p = u.pos
                .clone()
                .addScaledVector(dir.normalize(), (gap - d) * 0.26);
              if (
                air(u.k) ||
                !blocked.has(Math.round(p.x) + stride * Math.round(p.z))
              )
                u.pos.copy(p);
            }
          }
        u.pos.x = clamp(u.pos.x, X - 1);
        if (naval(u.k) && coast(u.pos.x) > Z - 3) {
          const prev = u.waterPosition;
          if (prev) u.pos.copy(prev);
        } else if (naval(u.k))
          (u.waterPosition ??= new T.Vector3()).copy(u.pos);
        u.pos.z = clamp(u.pos.z, Z - 1);
        if (!air(u.k))
          u.pos.z = naval(u.k)
            ? Math.min(Z - 1, Math.max(coast(u.pos.x) + 2, u.pos.z))
            : Math.min(coast(u.pos.x) - 1, u.pos.z);
      }
    end =
      bases[0].h <= 0
        ? "基地失守"
        : opponents.every((bot) => bot.base.h <= 0)
          ? "行动胜利"
          : "";
  }

  const canvas = R.domElement,
    hud = $("overlay"),
    ctx = hud.getContext("2d"),
    map = $("map"),
    mc = map.getContext("2d");
  let W,
    H,
    mouse = [0, 0],
    start = null,
    box = $("box");
  function view() {
    cx = clamp(cx, X - 3);
    cz = clamp(cz, Z - 3);
    let w = zoom / 2,
      h = (w * H) / W;
    Object.assign(C, { left: -w, right: w, top: h, bottom: -h });
    const k = Math.max(1, zoom / 46, (zoom * H) / W / 46);
    C.position.set(cx + 19 * k, 37 * k, cz + 39 * k);
    sun.position.set(cx - 58, 89, cz + 46);
    sun.target.position.set(cx, 0, cz);
    sun.castShadow = zoom < 155;
    C.lookAt(cx, 0, cz);
    C.updateProjectionMatrix();
    C.updateMatrixWorld();
  }
  window.onresize = () => {
    W = innerWidth - 226;
    H = innerHeight - 54;
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    R.setSize(W, H);
    canvas.style.cssText =
      "position:fixed;left:0;top:54px;z-index:-1;width:" +
      W +
      "px;height:" +
      H +
      "px";
    hud.width = innerWidth;
    hud.height = innerHeight;
    view();
  };
  window.onresize();
  function groundAt(x, y) {
    let ray = new T.Raycaster();
    ray.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - ((y - 54) / H) * 2 }, C);
    let p = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0)),
      new T.Vector3(),
    );
    if (!field) return p;
    let ox = p.x,
      z = p.z;
    for (let i = 0; i < 4; i++) {
      const h = elev(p.x, p.z);
      p.set(ox + (h * 19) / 37, 0, z + (h * 39) / 37);
    }
    return p;
  }
  function project(p, h = 0, flat = false) {
    let v = p.clone();
    v.y += h + (flat ? 0 : elev(p.x, p.z));
    v.project(C);
    return [((1 + v.x) * W) / 2, 54 + ((1 - v.y) * H) / 2];
  }
  const screen = (u) => project(u.pos, height(u.k));
  function pick(x, y) {
    let closest = Infinity,
      result;
    for (let u of units) {
      if (!u.g.visible) continue;
      let [a, b] = screen(u),
        d = Math.hypot(x - a, y - b);
      if (
        d < closest &&
        d < Math.max(12, (W / zoom) * (building(u.k) ? 2.4 : 1.2))
      ) {
        closest = d;
        result = u;
      }
    }
    return result;
  }
  function select(list) {
    for (let u of army()) u.ring.visible = list.includes(u);
    beep(540);
  }
  function clear() {
    attack = false;
    plan = null;
    start = null;
    box.style.display = "none";
  }
  function command(p, enemy) {
    let group = selected(),
      cols = Math.ceil(Math.sqrt(group.length));
    if (!cols) return;
    group.sort((a, b) => a.pos.z - b.pos.z);
    group.forEach((u, i) => {
      u.path = null;
      u.retry = 0;
      u.target = u.a[6] > 0 && enemy && compatible(u.k, enemy.k) ? enemy : null;
      u.advance = attack;
      u.goal = u.target
        ? null
        : V(
            clamp(p.x + 2 * ((i % cols) - (cols - 1) / 2), X - 1),
            clamp(
              p.z +
                2 *
                  (Math.floor(i / cols) -
                    (Math.ceil(group.length / cols) - 1) / 2),
              Z - 1,
            ),
          );
      if (u.goal && !air(u.k))
        u.goal.z = naval(u.k)
          ? Math.min(Z - 1, Math.max(u.goal.z, coast(u.goal.x) + 2))
          : Math.min(u.goal.z, coast(u.goal.x) - 1);
    });
    pulse = { p, time: t, color: enemy ? "#ff835e" : "#aaff7e" };
    attack = false;
    beep(370);
  }
  function valid(raw) {
    if (
      !plan ||
      missing(plan).length ||
      (plan === 18 && Math.abs(raw.z - coast(raw.x)) > 3.3)
    )
      return false;
    const p = sitePoint(plan, raw);
    if (
      Math.abs(p.x) > X - 2.5 ||
      p.z < -Z + 2.5 ||
      p.z > Z - 3 ||
      (plan !== 18 && p.z > coast(p.x) - radius(plan)) ||
      !fog.visible(p)
    )
      return false;
    return (
      units.some(
        (u) => building(u.k) && u.k !== 20 && !u.s && u.pos.distanceTo(p) < 12,
      ) &&
      [...obstacles, ...units, ...nodes].every(
        (u) =>
          air(u.k) ||
          u.pos.distanceTo(p) >
            (u.radius || (u.pad ? 3 : radius(u.k))) +
              radius(plan) -
              (plan === 20 ? 0.28 : 0),
      )
    );
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    overview = null;
    let old = groundAt(e.clientX, e.clientY);
    zoom = Math.max(
      10,
      Math.min(field ? 920 : 156, zoom * Math.exp(e.deltaY * 0.001)),
    );
    view();
    let d = old.sub(groundAt(e.clientX, e.clientY));
    cx += d.x;
    cz += d.z;
    view();
  };
  canvas.onpointerdown = (e) => {
    if (paused || end) return;
    if (e.button !== 0 && e.button !== 2) return;
    if (e.button === 2) {
      if (plan) {
        clear();
        return;
      }
      let v = pick(e.clientX, e.clientY);
      command(groundAt(e.clientX, e.clientY), v?.s ? v : null);
      return;
    }
    if (e.button === 0) {
      start = [e.clientX, e.clientY];
      canvas.setPointerCapture(e.pointerId);
    }
  };
  window.onpointermove = (e) => {
    mouse = [e.clientX, e.clientY];
    panX = mouse[0] < 6 ? -1 : mouse[0] > innerWidth - 7 ? 1 : 0;
    panZ = mouse[1] < 6 ? -1 : mouse[1] > innerHeight - 7 ? 1 : 0;
    if (!start || plan) return;
    let [x, y] = start;
    box.style.cssText =
      "display:block;left:" +
      Math.min(e.clientX, x) +
      "px;top:" +
      Math.min(e.clientY, y) +
      "px;width:" +
      Math.abs(e.clientX - x) +
      "px;height:" +
      Math.abs(e.clientY - y) +
      "px";
  };
  document.onmouseleave = () => (panX = panZ = 0);
  canvas.onpointerup = (e) => {
    if (!start || e.button !== 0) return;
    let [x, y] = start;
    start = null;
    box.style.display = "none";
    if (paused || end) return;
    let p = groundAt(x, y),
      v = pick(x, y);
    if (plan) {
      if (!valid(p)) return tip("位置不可用 · 靠近基地并避开其他物体");
      if (!job || job.k !== plan || job.left > 0) return;
      job = null;
      p = sitePoint(plan, p);
      spawn(plan, 0, p.x, p.z);
      rebuild();
      tip(unitName(plan) + " 建造完成");
      clear();
      beep(820);
      return;
    }
    if (Math.hypot(x - e.clientX, y - e.clientY) > 6) {
      select(
        army().filter((u) => {
          let [a, b] = screen(u);
          return (
            (e.shiftKey && u.ring.visible) ||
            ((a - x) * (a - e.clientX) <= 0 && (b - y) * (b - e.clientY) <= 0)
          );
        }),
      );
      return;
    }
    if (!attack && v && !v.s && !building(v.k)) {
      if (e.shiftKey) v.ring.visible = !v.ring.visible;
      else select([v]);
      return;
    }
    if (!attack && v && !v.s && building(v.k)) {
      panel(
        v.k === 3
          ? "sites"
          : v.k === 18 || v.k === 10
            ? "fleet"
            : sections.defense.includes(v.k)
              ? "defense"
              : "troops",
      );
      tip(v.a[0] + " · 耐久 " + Math.ceil(v.h) + " / " + v.a[3]);
      return;
    }
    if (!attack) select([]);
  };
  canvas.ondblclick = (e) => {
    let v = pick(e.clientX, e.clientY);
    if (!v || v.s || building(v.k)) return;
    select(
      army().filter((u) => {
        let [x, y] = screen(u);
        return u.k === v.k && x > 0 && x < W && y > 54 && y < innerHeight;
      }),
    );
  };
  $("pause").onclick = () => {
    paused = !paused;
    clear();
    $("pause").textContent = paused ? "继续 P" : "暂停 P";
  };
  $("all").onclick = () => select(army());
  $("attack").onclick = () => {
    plan = null;
    attack = true;
    tip("进攻移动 · 右键指定地点");
  };
  $("stop").onclick = () => {
    clear();
    for (let u of selected()) u.goal = u.target = u.path = null;
  };
  $("home").onclick = () => {
    cx = homeX + 5;
    cz = homeZ;
    zoom = 31;
    overview = null;
  };
  let overview = null;
  window.onkeydown = (e) => {
    keys[e.code] = true;
    if (e.repeat) return;
    let key = e.code.replace("Key", ""),
      action = { F: "all", A: "attack", S: "stop", H: "home", P: "pause" }[key];
    if (action) $(action).click();
    if (key === "M") {
      if (overview) {
        [cx, cz, zoom] = overview;
        overview = null;
      } else {
        overview = [cx, cz, zoom];
        cx = 0;
        cz = 0;
        zoom = Math.max(
          (X * 0.9 + Z * 0.44) * 2.24,
          ((X * 0.44 + Z * 0.9) * 1.46 * W) / H,
        );
      }
      view();
    }
    if (key === "Escape") clear();
    if (key.startsWith("Digit")) {
      e.preventDefault();
      if (e.ctrlKey) {
        groups[key] = selected();
        tip("编队 " + e.key + " 已保存");
      } else if (groups[key]) select(groups[key]);
    }
    if (key === "Space") {
      e.preventDefault();
      let a = selected();
      if (a.length) {
        if (overview) {
          zoom = overview[2];
          overview = null;
        }
        cx = a[0].pos.x;
        cz = a[0].pos.z;
      }
    }
  };
  window.onkeyup = (e) => (keys[e.code] = false);
  window.onblur = () => {
    keys = {};
    panX = panZ = 0;
    clear();
  };
  function locate(e) {
    return V(
      (e.offsetX / map.clientWidth - 0.5) * 2 * X,
      (e.offsetY / map.clientHeight - 0.5) * 2 * Z,
    );
  }
  map.onclick = (e) => {
    if (overview) {
      zoom = overview[2];
      overview = null;
    }
    let p = locate(e);
    cx = p.x;
    cz = p.z;
    view();
  };
  map.oncontextmenu = (e) => {
    e.preventDefault();
    if (!paused && !end && !plan) command(locate(e), null);
  };
  $("name").textContent =
    teams[0][0] +
    " vs " +
    (opponents.length === 1 ? teams[1][0] : opponents.length + " 支联军") +
    "　 /　" +
    config.name;
  $("name").prepend(flag(sides[0]));
  tip(
    field
      ? "M 全图 · H 基地 · 小地图右键下令"
      : "左键框选 · 右键下令 · 先建兵营或车辆厂",
  );
  fog.update(units, 0);
  function draw() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    mc.drawImage(
      ground,
      1024 - X * px,
      1024 - Z * px,
      X * 2 * px,
      Z * 2 * px,
      0,
      0,
      206,
      126,
    );
    mc.fillStyle = "#12607b";
    mc.beginPath();
    mc.moveTo(0, 126);
    for (let x = 0; x <= 206; x += 2)
      mc.lineTo(x, 63 + (coast(((x - 103) * X) / 103) * 63) / Z);
    mc.lineTo(206, 126);
    mc.fill();
    for (let u of [...nodes, ...units, ...obstacles]) {
      if (u.quarry || (u.g && !u.g.visible)) continue;
      let w = field
        ? u.radius
          ? 1
          : u.pad
            ? 3
            : u.k === 3
              ? 5
              : 2
        : u.radius
          ? 12
          : u.pad
            ? 8
            : building(u.k)
              ? 6
              : 4;
      mc.fillStyle = u.radius
        ? "#213a30"
        : u.pad
          ? "#ffcb38"
          : u.s
            ? colors[u.s]
            : "#ff3d27";
      mc.fillRect(
        103 + (u.pos.x * 103) / X - w / 2,
        63 + (u.pos.z * 63) / Z - w / 2,
        w,
        w,
      );
    }
    fog.draw(ctx, mc, (p) => project(p, 0, true));
    mc.beginPath();
    for (let [x, y] of [
      [0, 54],
      [W, 54],
      [W, innerHeight],
      [0, innerHeight],
    ]) {
      let p = groundAt(x, y);
      mc.lineTo(103 + (p.x * 103) / X, 63 + (p.z * 63) / Z);
    }
    mc.closePath();
    mc.strokeStyle = "white";
    mc.stroke();
    for (let u of units) {
      if (!u.g.visible) continue;
      if (!u.ring.visible && u.h === u.a[3] && u.k !== 3) continue;
      let [x, y] = project(
          u.pos,
          u.k === 3 ? 5.95 : building(u.k) ? 4.2 : height(u.k) + 1.29,
        ),
        w = building(u.k) ? 56 : 30;
      ctx.fillStyle = "#0e1720";
      ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
      ctx.fillStyle =
        u.h / u.a[3] < 0.28 ? "#ffab47" : u.s ? colors[u.s] : "#7adb78";
      ctx.fillRect(x - w / 2, y, (w * u.h) / u.a[3], 4);
    }
    if (pulse && t - pulse.time < 0.65) {
      ctx.strokeStyle = pulse.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(
        ...project(pulse.p),
        24 - 26 * (t - pulse.time),
        16 - 16 * (t - pulse.time),
        0,
        0,
        7,
      );
      ctx.stroke();
    }
    if (plan && mouse[0] < W && mouse[1] > 54) {
      let raw = groundAt(...mouse),
        p = sitePoint(plan, raw);
      ctx.fillStyle = valid(raw) ? "#68ff9c2e" : "#ff563b33";
      ctx.beginPath();
      for (let [x, z] of [
        [-2, -2],
        [2, -2],
        [2, 2],
        [-2, 2],
      ])
        ctx.lineTo(...project(p.clone().add(V(x, z))));
      ctx.fill();
    }
    canvas.style.cursor =
      plan || attack || pick(...mouse)?.s
        ? "crosshair"
        : pick(...mouse)
          ? "pointer"
          : "default";
    $("cash").textContent = "◆ " + Math.floor(money) + "　+" + income() + "/秒";
    $("count").textContent = "部队 " + army().length + "/60";
    $("time").textContent = new Date(t * 1000).toISOString().slice(14, 19);
    $("sel").textContent =
      selected().length === 1
        ? selected()[0].a[0]
        : "已选 " + selected().length;
    $("hp").textContent =
      "指挥部　我 " +
      Math.ceil(Math.max(0, bases[0].h)) +
      (opponents.length === 1
        ? "　敌 " +
          (bases[1].g.visible ? Math.ceil(Math.max(0, bases[1].h)) : "未知")
        : "　敌余 " +
          opponents.filter((b) => !b.eliminated).length +
          "/" +
          opponents.length);
    $("msg").textContent = end || (paused ? "已暂停 · P 继续" : "");
    if (t > tipUntil) $("tip").textContent = "目标　摧毁全部敌方指挥部";
    $("attack").classList.toggle("active", attack);
    for (let b of $("build").children) {
      let k = +b.dataset.k,
        locked = missing(k).length;
      let current = job?.k === k;
      b.disabled = !!(
        paused ||
        end ||
        locked ||
        (!current && (money < stats[k][2] || (building(k) && job)))
      );
      b.classList.toggle("active", current);
      b.lastChild.textContent = current
        ? job.left === 0
          ? "就绪 · 部署"
          : job.hold
            ? "已暂停"
            : Math.floor(100 * (1 - job.left / job.total)) + "%"
        : locked
          ? "需" + unitName(missing(k)[0])
          : building(k)
            ? stats[k][1]
            : role(sides[0], k);
    }
    renderJob();
    $("progress").textContent =
      queue.length && missing(queue[0].k).length
        ? "暂停 · 缺" + needText(queue[0].k)
        : queue.length
          ? unitName(queue[0].k) +
            " · " +
            (queue[0].remaining / (1 + 0.22 * count(12))).toFixed(1) +
            " 秒"
          : "点击单位加入队列";
  }
  let last = performance.now();
  function frame(now) {
    let dt = Math.max(0, Math.min(0.12, (now - last) / 1000));
    last = now;
    if (!paused && !end) {
      for (let rem = dt; rem > 0 && !end; rem -= 0.035)
        tick(Math.min(0.035, rem));
      let dx = panX + (keys.ArrowRight || 0) - (keys.ArrowLeft || 0),
        dz = panZ + (keys.ArrowDown || 0) - (keys.ArrowUp || 0);
      cx += (dx + 0.487 * dz) * dt * Math.max(22, zoom * 0.55);
      cz += (dz - 0.487 * dx) * dt * Math.max(22, zoom * 0.55);
    }
    view();
    if (end && !paused) fx.step(dt);
    let rumble = 0;
    if (!paused && !end)
      for (let u of units)
        if (u.g.visible && !air(u.k) && !human(u.k) && t - u.lastMoved < 0.15) {
          const distance = Math.hypot(u.pos.x - cx, u.pos.z - cz);
          rumble += Math.max(0, 1 - distance / (zoom * 0.6));
        }
    sound.engine(Math.min(1, rumble * 0.33));
    waves(t);
    fog.update(units, t);
    for (let u of units) u.mount.position.y = elev(u.pos.x, u.pos.z);
    displayGhost();
    fx.draw();
    R.render(S, C);
    draw();
    requestAnimationFrame(frame);
  }
  el("menu").style.display = "none";
  requestAnimationFrame(frame);
}
