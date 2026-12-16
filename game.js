import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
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
for (let f of factions)
  for (let id of ["side", "foe"]) el(id).add(new Option(f[0]));
el("foe").selectedIndex = 1;
for (let id of ["side", "foe"])
  el(id).onchange = () => {
    if (el("side").selectedIndex === el("foe").selectedIndex)
      el(id === "side" ? "foe" : "side").selectedIndex =
        (el(id).selectedIndex + 1) % factions.length;
    let f = factions[el("side").selectedIndex];
    el("bonus").textContent = f[3] + "　 /　" + f[4];
  };
el("side").onchange();
el("go").onclick = async () => {
  el("go").disabled = true;
  el("go").textContent = "正在载入战区…";
  const terrain = new Image();
  terrain.src = "terrain.png";
  await terrain.decode();

  run(
    el("region").selectedIndex,
    el("level").selectedIndex,
    el("mode").selectedIndex,
    terrain,
  );
};
function run(zone, difficulty, modern, terrain) {
  const sides = [el("side").selectedIndex, el("foe").selectedIndex],
    teams = sides.map((i) => factions[i]);

  const $ = (id) => document.getElementById(id),
    R = new T.WebGLRenderer({ antialias: true }),
    S = new T.Scene(),
    C = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 250);
  document.body.append(R.domElement);
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  S.background = new T.Color(0xe7bc89);
  S.add(new T.HemisphereLight(0xfff6e8, 0x9aaac8, 1.52));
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

  const bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.085);
  function surface(shadow) {
    let c = document.createElement("canvas");
    c.width = c.height = 256;
    let h = c.getContext("2d");
    if (shadow) {
      let g = h.createRadialGradient(128, 128, 20, 128, 128, 128);
      g.addColorStop(0, "#040c11cc");
      g.addColorStop(1, "#040c1100");
      h.fillStyle = g;
      h.fillRect(0, 0, 256, 256);
    } else {
      h.fillStyle = "#ededed";
      h.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5400; i++) {
        h.fillStyle = i % 2 ? "#151f331e" : "#ffffff66";
        h.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
      }
      h.strokeStyle = "#28344688";
      h.lineWidth = 3;
      h.strokeRect(7, 7, 242, 242);
      h.strokeRect(16, 16, 224, 224);
      for (let x of [25, 226])
        for (let y of [25, 226]) {
          h.fillStyle = "#62717e";
          h.fillRect(x, y, 6, 6);
        }
    }
    let texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  }
  let metal = surface(false),
    shade = new T.MeshBasicMaterial({
      map: surface(true),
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
        map: g !== S && g !== forest ? metal : null,
        metalness: 0.14,
        roughness: 0.64,
      })),
    );
    if (g !== S && g !== forest && geo === cube) {
      a.geometry = bevel;
    }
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
    red = 0xbd3526,
    blue = 0x2868a3,
    team = [red, blue];
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  seed = 42 + zone * 120;
  const V = (x, z) => new T.Vector3(x, 0, z),
    clamp = (x, m) => Math.max(-m, Math.min(m, x)),
    obstacles = [],
    forest = new T.Group();
  const ground = document.createElement("canvas");
  ground.width = ground.height = 2048;
  let gc = ground.getContext("2d");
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
  gc.scale(20, 20);
  const roads = [
    [
      [
        [-36, 0],
        [-16, 0],
        [0, 6],
        [16, 0],
        [36, 0],
      ],
      [
        [0, -23],
        [0, 23],
      ],
    ],
    [
      [
        [-36, 0],
        [-20, 0],
        [-9, -9],
        [9, -9],
        [20, 0],
        [36, 0],
      ],
      [
        [-20, 0],
        [-9, 9],
        [9, 9],
        [20, 0],
      ],
    ],
    [
      [
        [-36, 0],
        [36, 0],
      ],
      [
        [-11, -22],
        [-11, 22],
      ],
      [
        [11, -22],
        [11, 22],
      ],
    ],
  ][zone];
  for (let path of roads) {
    gc.beginPath();
    path.forEach(([x, z], i) => (i ? gc.lineTo(x, z) : gc.moveTo(x, z)));
    for (let [w, c] of [
      [4.9, "#302c2533"],
      [4.2, "#938e80"],
      [3.9, "#535859"],
      [3.6, "#c4be9e"],
      [3.48, "#444744"],
      [0.07, "#f8cf73"],
    ]) {
      gc.strokeStyle = c;
      gc.lineWidth = w;
      gc.setLineDash(w < 1 ? [1, 0.7] : []);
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
  let mapTex = new T.CanvasTexture(ground);
  mapTex.colorSpace = T.SRGBColorSpace;
  mapTex.anisotropy = 8;
  let floor = new T.Mesh(
    new T.PlaneGeometry(102.4, 102.4),
    new T.MeshStandardMaterial({ map: mapTex }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  S.add(floor);
  function grove(x, z, r) {
    for (let i = 0; i < 12; i++) {
      let a = rand() * 6.28,
        b = rand() * r,
        X = x + Math.sin(a) * b,
        Z = z + Math.cos(a) * b,
        h = rand() + 0.65;
      part(
        forest,
        [0x57584c, 0x747e87, 0x905439][zone],
        X,
        0,
        Z,
        h * 0.87,
        h * 0.8,
        h,
        rock,
      ).rotation.y = a;
      if (zone !== 2 && i % 2) {
        part(forest, 0x514539, X, h, Z, 0.18, h * 2, 0.18);
        for (let j = 0; j < 34; j++) {
          let level = j / 34,
            angle = j * 2.399,
            rad = h * (1 - level) * 0.46;
          let branch = part(
            forest,
            zone && j % 3 ? 0xc9d4de : [0x1c3026, 0x344330, 0x45543a][j % 3],
            X + rad * Math.cos(angle),
            h * (0.83 + 2.4 * level),
            Z + rad * Math.sin(angle),
            rad + 0.08,
            0.32 * h,
            rad * 0.48 + 0.05,
            rock,
          );
          branch.rotation.order = "YXZ";
          branch.rotation.y = -angle;
          branch.rotation.z = 0.46;
        }
      }
    }
  }
  const pine = new T.ConeGeometry(1, 1, 7);
  for (let i = -38; i <= 38; i += 3)
    for (let s of [-1, 1]) grove(i, s * (21 + rand() * 4), 3);
  for (let s of [-1, 1]) for (let i = -18; i <= 18; i += 4) grove(s * 35, i, 2);
  for (let [x, z] of [
    [
      [-9, -6],
      [9, -6],
      [-7, 11],
      [7, 11],
    ],
    [
      [0, 0],
      [-5, 0],
      [5, 0],
      [0, 14],
      [0, -14],
    ],
    [
      [-5, -6],
      [5, 6],
      [5, -13],
      [-5, 13],
    ],
  ][zone]) {
    obstacles.push({ pos: V(x, z), radius: 2.6 });
    grove(x, z, 2);
  }
  // Batch static scenery by geometry and material.

  for (let i = 0; i < 1250; i++) {
    let x = rand() * 62 - 31,
      z = rand() * 34 - 17;
    if (
      Math.abs(z) < 3 ||
      Math.abs(x) < 3 ||
      (Math.abs(z) > 6 && zone === 1) ||
      (Math.abs(x) > 8 && Math.abs(x) < 14 && zone === 2)
    )
      continue;
    let h = 0.1 + rand() * 0.26;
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
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = m.receiveShadow = true;
    S.add(m);
  }
  forest.clear();

  const stats = [
    ["履带装甲车", "装甲突击", 160, 230, 3, 6, 28, 1.1],
    ["侦察无人机", "快速侦察", 90, 72, 6, 5, 9, 0.45],
    ["装甲抢修车", "伴随维修", 120, 120, 3.7, 6, -14, 0.65],
    ["指挥部", "", 0, 1100, 0, 9, 18, 0.85],
    ["固定翼无人机", "空中支援", 145, 108, 7, 7, 20, 0.9],
    ["重型战车", "重型装甲", 285, 410, 2.6, 6, 41, 1.35],
    ["火力支援车", "远程支援", 245, 112, 3, 11, 37, 1.85],
    ["轻型巡逻车", "高速机动", 65, 82, 6.5, 4, 8, 0.48],
    ["精炼厂", "收入 +5/秒", 240, 460, 0, 0, 0, 1],
    ["重工厂", "解锁重装单位", 270, 540, 0, 0, 0, 1],
    ["机场", "解锁固定翼", 210, 410, 0, 0, 0, 1],
    ["警戒塔", "自动防御", 190, 360, 0, 9, 19, 0.82],
    ["发电站", "加速生产", 155, 350, 0, 0, 0, 1],
    ["维修站", "范围修复", 185, 340, 0, 8, -16, 0.75],
  ];
  const unitName = (k) => (teams[0][2] === k ? teams[0][3] : stats[k][0]);
  const air = (k) => k === 1 || k === 4,
    building = (k) => k === 3 || k >= 8;
  let units = [],
    nodes = [],
    fx = [],
    money = 920,
    t = 0,
    next = [55, 36, 22][difficulty],
    paused = false,
    end = "",
    zoom = 38,
    cx = -14,
    cz = 0;

  const models = new Map();
  function batchModel(g, key) {
    if (!models.has(key)) {
      const buckets = new Map();
      for (const o of g.children) {
        o.updateMatrix();
        let geo = o.geometry.index
          ? o.geometry.toNonIndexed()
          : o.geometry.clone();
        geo.applyMatrix4(o.matrix);
        if (!buckets.has(o.material)) buckets.set(o.material, []);
        buckets.get(o.material).push(geo);
      }
      let model = new T.Group();
      for (let [mat, geos] of buckets) {
        let m = new T.Mesh(mergeGeometries(geos), mat);
        m.castShadow = m.receiveShadow = true;
        model.add(m);
      }
      models.set(key, model);
    }
    g.clear();
    g.add(models.get(key).clone());
  }
  function spawn(k, s, x, z) {
    let g = new T.Group(),
      c = team[s],
      a = [...stats[k]],
      body = s ? teams[1][1] : teams[0][1];
    if (teams[s][2] === k) a[0] = teams[s][3];
    if (!building(k)) {
      if (sides[s] === 0 && !air(k)) a[3] = Math.round(a[3] * 1.15);
      if (sides[s] === 1 && air(k)) a[4] *= 1.2;
      if (sides[s] === 2 && k === 5) a[3] = Math.round(a[3] * 1.25);
      if (sides[s] === 4 && k === 7) a[4] *= 1.3;
      if (sides[s] === 5 && k === 2) a[6] *= 1.35;
      if (sides[s] === 6 && k === 1) a[3] = Math.round(a[3] * 1.35);
      if (sides[s] === 7 && !air(k)) a[4] *= 1.12;
    }
    S.add(g);
    g.position.set(x, 0, z);
    g.rotation.y = s ? Math.PI : 0;
    let p = (...args) => part(g, ...args);
    if (k === 3) {
      for (let j = -2; j <= 2; j++)
        for (let i of [-1, 1]) {
          p(dark, j * 0.74, 1.1, i * 2.37, 0.67, 0.68, 0.08);
          p(0x83d6f8, j * 0.74, 1.25, i * 2.42, 0.62, 0.14, 0.06);
        }
      for (let i of [-1, 1]) {
        p(body, i * 2.6, 0.5, 0, 0.8, 0.95, 3);
        p(dark, i * 2.6, 1, 0, 0.62, 0.16, 2.7);
      }
      p(dark, 0, 0.13, 0, 6, 0.26, 6);
      p(body, 0, 0.94, 0, 4.7, 1.5, 4.7);
      p(0x515852, 0, 1.78, 0, 5, 0.32, 5);
      p(c, 0, 1.72, 2.51, 4.6, 0.16, 0.06);
      for (let j of [-1, 1]) {
        p(dark, j * 1.6, 3.4, -1.67, 0.065, 3.3, 0.065);
        for (let i = 0; i < 4; i++)
          p(
            white,
            j * 1.6,
            4.9 - i * 0.24,
            -1.67,
            0.63 - i * 0.09,
            0.046,
            0.05,
          );
        p(0x788077, j * 1.47, 2.06, 1.42, 0.75, 0.35, 0.76);
      }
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
      p(k === 2 ? c : body, -0.3, 1.36, 0, 0.75, 0.5, 0.75, drum);
      if (k === 2) {
        p(white, -0.3, 1.64, 0, 0.58, 0.06, 0.17);
        p(white, -0.3, 1.64, 0, 0.17, 0.06, 0.58);
      } else
        for (let i of [-1, 1]) p(dark, 0.48, 1.42, i * 0.25, 1.6, 0.2, 0.18);
    }
    if (k >= 8) {
      g.clear();
      p(dark, 0, 0.14, 0, 4, 0.28, 4);
      p(body, 0, 0.36, 0, 3.7, 0.2, 3.7);
      for (let j of [-1, 1]) {
        p(c, 0, 0.48, j * 1.68, 3.5, 0.07, 0.19);
        if (k === 8 || k === 12) {
          p(dark, j * 0.85, 1.39, 0, 0.78, 2, 0.78, drum);
          p(k === 8 ? gold : 0x6fc7dd, j * 0.85, 1.6, 0, 0.81, 0.9, 0.81, drum);
          p(body, j * 0.85, 2.48, 0, 0.73, 0.22, 0.73, drum);
          if (k === 12) p(c, j * 0.85, 3, 0, 0.48, 1, 0.48, drum);
        }
        if (k === 9 || k === 13) {
          p(body, 0, 1.25, j * 1.2, 3.4, 1.7, 0.7);
          p(c, 0, 2.16, j * 1.2, 3.5, 0.22, 0.76);
        }
        if (k === 10) {
          p(white, 0, 0.55, j * 0.61, 2.2, 0.07, 0.2);
          p(dark, -1.45, 1.25, j * 1.4, 0.41, 1.5, 0.41);
          p(c, -1.45, 2, j * 1.4, 0.45, 0.2, 0.45);
        }
      }
      if (k === 9 || k === 13) {
        p(dark, -0.45, 1.92, 0, 2.5, 0.46, 2.6);
        for (let j = -3; j <= 3; j++)
          p(0x626f78, -0.6 + j * 0.32, 2.2, 0, 0.21, 0.09, 1.9);
        if (k === 13) {
          p(c, 0, 2.3, 0, 1.65, 0.1, 0.42);
          p(c, 0, 2.3, 0, 0.42, 0.1, 1.65);
        }
      }
      if (k === 10) p(white, 0, 0.55, 0, 0.2, 0.07, 1.23);
      if (k === 11) {
        p(dark, 0, 1.55, 0, 0.85, 2.4, 0.85, drum);
        p(c, 0, 2.67, 0, 1.25, 0.45, 1.25, drum);
        p(body, 0, 3, 0, 1, 0.44, 1, drum);
        p(0x65eafa, 0, 3.38, 0, 0.46, 0.52, 0.46, rock);
      }
    } else if (air(k)) {
      if (k === 4) g.clear();
      p(body, 0, 1.98, 0, k === 4 ? 1.9 : 1.1, 0.35, 0.36, rock);
      p(0x20475a, 0.37, 2.21, 0, 0.56, 0.19, 0.27, rock);
      for (let j of [-1, 1]) {
        p(body, -0.22, 1.94, j * 0.74, 0.82, 0.14, 1.55).rotation.y = -j * 0.58;
        p(c, -0.94, 2.02, j * 1.25, 0.86, 0.25, 0.25);
        p(0x66eaff, -1.4, 2.04, j * 1.25, 0.15, 0.17, 0.19);
        if (k === 1) p(dark, -0.64, 2.15, j * 1.18, 0.62, 0.07, 0.62, drum);
        else p(c, -1.15, 2.2, j * 0.42, 0.67, 0.48, 0.1).rotation.z = -0.38;
      }
      g.scale.setScalar(k === 1 ? 0.76 : 1);
    } else {
      for (let j of [-1, 1]) {
        p(dark, 0, 0.41, j * 0.72, 2.26, 0.62, 0.46);
        for (let i = -3; i <= 3; i++)
          p(
            0x64717b,
            i * 0.31,
            0.39,
            j * 0.968,
            0.145,
            0.06,
            0.145,
            drum,
          ).rotation.x = Math.PI / 2;
        p(body, 0, 0.76, j * 0.76, 2.28, 0.13, 0.41);
        p(c, -0.47, 0.88, j * 0.76, 0.38, 0.1, 0.4);
        p(0xffdc88, 1.12, 0.79, j * 0.72, 0.09, 0.17, 0.26);
      }
      p(0x344956, 0.32, 1.11, 0, 0.77, 0.38, 1.12, rock);
      if (k === 6) {
        for (let i of [-1, 1])
          p(body, -0.36, 1.68, i * 0.43, 1.6, 0.43, 0.53).rotation.z = 0.38;
        p(0x58e2ff, 0.42, 2, 0, 0.4, 0.3, 1.5);
      }
      if (k === 5) {
        p(body, 0, 1.52, 0, 1.55, 0.48, 1.45);
        p(c, -0.15, 1.81, 0, 0.32, 0.12, 1.45);
        g.scale.set(1.22, 1, 1.17);
      }
      if (k === 7) g.scale.set(0.72, 0.63, 0.68);
      if (k === 0 && sides[s] !== 0)
        for (let j of [-1, 1])
          for (let i of [-1, 1])
            p(body, i * 0.86, 0.78, j * 0.93, 0.4, 1.14, 0.38).rotation.z =
              i * 0.35;
    }

    if (k === 3) {
      p(dark, 0, 3.26, 0, 1.38, 0.22, 1.38, drum);
      p(body, 0, 3.4, 0, 1.2, 0.17, 1.2, drum);
      for (let j of [-1, 1]) {
        p(c, j * 2.52, 1.19, 0, 0.54, 0.3, 2.45);
        for (let i = -3; i <= 3; i++)
          p(dark, j * 2.52, 1.38, i * 0.28, 0.42, 0.07, 0.14);
        for (let i of [-1, 1]) {
          p(0xffbf4b, i * 2, 3.12, j * 2, 0.42, 0.14, 0.42);
          p(body, i * 2, 2.54, j * 2, 0.92, 0.18, 0.92);
        }
        p(0x80c7db, 0, 2.43, j * 1.8, 1.42, 0.32, 0.17);
      }
      p(dark, 0, 0.24, 2.94, 2.4, 0.25, 1.7);
      p(body, 0, 0.39, 2.98, 2.2, 0.12, 1.52);
      for (let j = -3; j <= 3; j++)
        p(0xeea832, j * 0.29, 0.49, 3.38, 0.14, 0.05, 0.45).rotation.y = -0.43;
    }
    if (k === 8 || k === 12) {
      for (let j of [-1, 1]) {
        p(dark, j * 0.85, 2.63, 0, 0.54, 0.15, 0.54, drum);
        for (let i = -2; i <= 2; i++)
          p(white, j * 0.85 + i * 0.16, 2.72, 0, 0.07, 0.06, 0.74);
        for (let i of [-1, 1]) p(c, j * 0.85, 0.96, i * 0.79, 0.17, 1.12, 0.16);
      }
      p(dark, 0, 0.7, 1.35, 2.65, 0.57, 0.57);
    }
    if ([0, 2, 7].includes(k)) {
      for (let i = -2; i <= 2; i++)
        p(dark, -0.89, 1.15, i * 0.14, 0.25, 0.09, 0.075);
      if (k !== 2) {
        p(body, -0.33, 1.6, 0, 0.63, 0.17, 0.63, drum);
        p(dark, -0.36, 1.72, 0, 0.38, 0.09, 0.38, drum);
        p(c, -0.36, 1.78, 0, 0.26, 0.09, 0.26, drum);
        p(0x64e2fc, 0.41, 1.32, 0, 0.14, 0.13, 0.55);
        p(dark, -0.65, 1.86, -0.47, 0.04, 1, 0.04);
      }
    }

    if (!building(k) && !air(k)) {
      g.scale.y *= 0.68;
      for (let j of [-1, 1]) {
        p(c, 0.04, 0.89, j * 0.8, 1.18, 0.12, 0.27);
        for (let i = 0; i < 5; i++)
          p(0x444b3f, -0.8 + i * 0.39, 0.6, 1.01 * j, 0.31, 0.38, 0.065);
        if (k === 7 || (k === 0 && sides[s] === 0))
          for (let i of [-0.82, -0.28, 0.28, 0.82]) {
            p(0x141616, i, 0.32, j, 0.31, 0.18, 0.31, drum).rotation.x = 1.57;
            p(body, i, 0.32, 1.11 * j, 0.17, 0.05, 0.17, drum).rotation.x =
              1.57;
          }
      }
    }
    if (building(k)) {
      let size = k === 3 ? 3.4 : 2.3;
      p(0x74736b, 0, 0.045, 0, size * 2, 0.08, size * 2);
      for (let j of [-1, 1]) {
        for (let i = -2; i <= 2; i++)
          p(
            0x333632,
            i * size * 0.36,
            0.101,
            j * size * 0.94,
            size * 0.22,
            0.04,
            0.08,
          );
        p(dark, j * size * 0.87, 0.49, -size * 0.86, 0.14, 0.99, 0.14);
        p(0xffbd68, j * size * 0.87, 1.05, -size * 0.86, 0.2, 0.13, 0.2);
      }
      g.scale.y = 0.87;
    }
    batchModel(g, k + ":" + s);
    let shadow = new T.Mesh(plane, shade);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.045;
    shadow.scale.setScalar(k === 3 ? 10 : building(k) ? 7 : 3.8);
    g.add(shadow);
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
  for (let s of [0, 1]) {
    let sign = s ? 1 : -1;
    spawn(8, s, sign * 24, -7);
    spawn(12, s, sign * 24, 7);
    for (let [i, k] of [0, 7, 2, 1, 0].entries())
      spawn(k, s, sign * (i === 2 ? 19 : 16), i * 2.7 - 5.4);
  }
  for (let [x, z] of [
    [
      [0, -10],
      [0, 10],
    ],
    [
      [0, -9],
      [0, 9],
      [-12, 0],
      [12, 0],
    ],
    [
      [0, 0],
      [-11, 10],
      [11, -10],
    ],
  ][zone]) {
    let pad = part(S, gold, x, 0.06, z, 3, 0.12, 3, drum);
    part(S, dark, x, 0.16, z, 2.65, 0.16, 2.65, drum);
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
    gem.position.set(x, 1.4, z);
    gem.scale.set(0.23, 0.36, 0.23);
    part(S, 0x626260, x, 0.61, z, 1.08, 0.85, 1.08, drum);
    for (let j of [-1, 1]) {
      part(S, 0x97947f, x + j * 0.84, 1.25, z, 0.24, 2.3, 0.24);
      part(S, 0xc29b57, x + j * 0.84, 1.74, z, 0.31, 0.61, 0.31);
    }
    part(S, dark, x, 2.39, z, 2.1, 0.25, 0.3);
    for (let j = 0; j < 8; j++) {
      let a = (j * Math.PI) / 4,
        dx = Math.cos(a),
        dz = Math.sin(a);
      part(
        S,
        0x6a777c,
        x + dx * 2.32,
        0.34,
        z + dz * 2.32,
        0.56,
        0.28,
        1.48,
      ).rotation.y = -a;
      part(
        S,
        gold,
        x + dx * 2.32,
        0.52,
        z + dz * 2.32,
        0.19,
        0.1,
        0.84,
      ).rotation.y = -a;
      part(
        S,
        0x9c7b42,
        x + dx * 1.28,
        0.56,
        z + dz * 1.28,
        0.33,
        0.32 + rand() * 0.7,
        0.34,
        rock,
      );
    }
    nodes.push({ pad, gem, pos: pad.position, s: -1 });
  }

  const army = () => units.filter((u) => !u.s && !building(u.k)),
    selected = () => army().filter((u) => u.ring.visible),
    dist = (a, b) => a.pos.distanceTo(b.pos),
    count = (k) => units.filter((u) => !u.s && u.k === k).length;
  const income = () =>
    5 + count(8) * 5 + nodes.filter((n) => n.s === 0).length * 7;
  let queue = [],
    plan = null,
    attack = false,
    tipUntil = 0,
    panX = 0,
    panZ = 0,
    groups = {},
    tab = false,
    keys = {},
    pulse = null;
  let audio = new AudioContext();
  function beep(freq = 600, length = 0.09) {
    let o = audio.createOscillator(),
      v = audio.createGain();
    o.type = "triangle";
    o.frequency.value = freq;
    v.gain.setValueAtTime(0.045, audio.currentTime);
    v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + length);
    o.connect(v);
    v.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + length);
  }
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
  studio.background = new T.Color(0x263b47);
  R.setSize(168, 104);
  for (let k = 0; k < stats.length; k++) {
    let u = spawn(k, 0, 0, 0);
    units.pop();
    studio.add(u.g);
    let y = air(k) ? 1.74 : building(k) ? 1.35 : 0.89;
    cam.position.set(6, 6 + y, 8);
    cam.lookAt(0, y, 0);
    cam.zoom = building(k) ? 0.98 : 1.67;
    cam.updateProjectionMatrix();
    R.render(studio, cam);
    thumbs[k] = R.domElement.toDataURL();
    studio.remove(u.g);
    u.ring.geometry.dispose();
    u.ring.material.dispose();
  }
  const needs = { 4: 10, 5: 9, 6: 9 };
  function order(k) {
    if (paused || end) return;
    if (money < stats[k][2]) return tip("资金不足");
    if (building(k)) {
      plan = k;
      attack = false;
      tip("在己方建筑附近左键建造 · 右键取消");
      return;
    }
    if (queue.length >= 9 || army().length + queue.length >= 40)
      return tip("队列或部队已满");
    money -= stats[k][2];
    queue.push({
      k,
      remaining: (stats[k][2] / 54) * (sides[0] === 3 && k === 6 ? 0.75 : 1),
    });
    beep(780);
    showQueue();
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
  function panel(sites) {
    tab = sites;
    $("troops").classList.toggle("active", !tab);
    $("sites").classList.toggle("active", tab);
    $("build").replaceChildren();
    for (let k of sites ? [8, 9, 10, 11, 12, 13] : [7, 0, 1, 2, 4, 5, 6]) {
      let a = stats[k],
        b = document.createElement("button");
      b.dataset.k = k;
      b.innerHTML =
        '<img src="' +
        thumbs[k] +
        '">' +
        unitName(k) +
        " <b>" +
        a[2] +
        "</b><small></small>";
      b.onclick = () => order(k);
      $("build").append(b);
    }
  }
  $("troops").onclick = () => panel(false);
  $("sites").onclick = () => panel(true);
  panel(false);
  let blocked = new Set();
  function rebuild() {
    blocked.clear();
    for (let o of [...obstacles, ...units.filter((u) => building(u.k))]) {
      let r = o.radius || (o.k === 3 ? 3.7 : 2.65);
      for (let x = -31; x <= 31; x++)
        for (let z = -16; z <= 16; z++)
          if (Math.hypot(x - o.pos.x, z - o.pos.z) < r)
            blocked.add(x + z * 100);
    }
    for (let u of units) u.path = null;
  }
  rebuild();
  // Breadth-first search, falling back to the nearest reachable cell.
  function pathTo(u, v) {
    if (air(u.k)) return [v.clone()];
    let x = Math.round(u.pos.x),
      z = Math.round(u.pos.z),
      todo = [[x, z]],
      prev = new Map([[x + 100 * z, null]]),
      closest = Infinity,
      last;
    for (let i = 0; i < todo.length; i++) {
      let [a, b] = todo[i],
        d = (a - v.x) ** 2 + (b - v.z) ** 2;
      if (d < closest) {
        closest = d;
        last = todo[i];
        if (d < 0.51) break;
      }
      for (let [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ]) {
        let m = a + dx,
          n = b + dz,
          key = m + n * 100;
        if (
          Math.abs(m) > 31 ||
          Math.abs(n) > 16 ||
          blocked.has(key) ||
          prev.has(key)
        )
          continue;
        prev.set(key, todo[i]);
        todo.push([m, n]);
      }
    }
    let route = [];
    while (last !== todo[0]) {
      route.push(V(...last));
      last = prev.get(last[0] + 100 * last[1]);
    }
    return route.reverse();
  }
  function move(u, v, dt) {
    if (!u.path || u.lastGoal.distanceTo(v) > 1.6) {
      u.path = pathTo(u, v);
      u.lastGoal = v.clone();
    }
    while (u.path.length && u.path[0].distanceTo(u.pos) < 0.42) u.path.shift();
    if (!u.path.length) {
      u.goal = null;
      u.path = null;
      return;
    }
    let dir = u.path[0].clone().sub(u.pos),
      angle = Math.atan2(-dir.z, dir.x) - u.g.rotation.y;
    u.g.rotation.y +=
      Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 12);
    u.pos.addScaledVector(dir.normalize(), Math.min(dir.length(), dt * u.a[4]));
  }
  function tick(dt) {
    t += dt;
    if (t > next) {
      next += [34, 24, 18][difficulty] * (sides[1] === 3 ? 0.9 : 1);
      for (
        let i = 0;
        i < 2 + difficulty && units.filter((u) => u.s).length < 31;
        i++
      )
        spawn(
          i === 0
            ? teams[1][2]
            : [0, 7, 4, 5, 6][Math.floor(rand() * (difficulty + 3))],
          1,
          19,
          -5 + i * 3,
        );
    }
    if (queue.length) {
      let q = queue[0];
      q.remaining -= dt * (1 + 0.22 * count(12));
      if (q.remaining <= 0) {
        let site = units.find((u) => !u.s && u.k === needs[q.k]) || bases[0];
        let spot = site.pos.clone();
        for (let i = 0; i < 80; i++) {
          let a = i * 2.4,
            r = 4 + i * 0.09;
          spot = V(
            Math.round(site.pos.x + r * Math.cos(a)),
            Math.round(site.pos.z + r * Math.sin(a)),
          );
          if (
            Math.abs(spot.x) <= 30 &&
            Math.abs(spot.z) <= 15 &&
            !blocked.has(spot.x + spot.z * 100) &&
            units.every((u) => u.pos.distanceTo(spot) > 1.4)
          )
            break;
        }
        spawn(q.k, 0, spot.x, spot.z);
        queue.shift();
        showQueue();
        beep(940);
        tip(unitName(q.k) + " 已就绪");
      }
    }
    for (let n of nodes) {
      n.gem.rotation.y = t;
      let near = new Set(
        units.filter((u) => !building(u.k) && dist(n, u) < 4).map((u) => u.s),
      );
      if (near.size === 1) n.s = [...near][0];
      n.pad.material = mats[team[n.s] ?? gold];
    }
    money += income() * dt;
    for (let u of units) {
      if (u.h <= 0 || !u.a[6]) continue;
      u.cd -= dt;
      if (air(u.k)) u.g.position.y = 0.16 * Math.sin(t * 3 + u.pos.x) + 0.2;
      let repair = u.a[6] < 0,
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
        let d = dist(u, v) - (v.k === 3 ? 2 : building(v.k) ? 1 : 0);
        if (d <= best) {
          target = v;
          best = d;
        }
      }
      if (u.target?.h <= 0) u.target = null;
      let focus =
        u.target &&
        dist(u, u.target) <=
          range + (u.target.k === 3 ? 2 : building(u.target.k) ? 1 : 0);
      if (focus) target = u.target;
      let dest =
        !focus &&
        (u.target?.pos ||
          ((!target || !u.advance) && u.goal) ||
          (!target && u.s && bases[0].pos));
      if (dest && !building(u.k)) move(u, dest, dt);
      if (target && u.cd <= 0) {
        u.cd = u.a[7];
        target.h = Math.min(target.a[3], target.h - u.a[6]);
        let point = (v) =>
          v.pos.clone().add(new T.Vector3(0, air(v.k) ? 1.85 : 1.3, 0));
        let line = new T.Line(
          new T.BufferGeometry().setFromPoints([point(u), point(target)]),
          new T.LineBasicMaterial({
            color: repair ? 0x33ff91 : u.s ? 0x70eeff : 0xffff8a,
          }),
        );
        S.add(line);
        fx.push({ line, life: 0.13 });
        if (Math.random() < 0.3) beep(130, 0.11);
      }
    }
    for (let u of units)
      if (u.h <= 0) {
        S.remove(u.g);
        u.ring.geometry.dispose();
        u.ring.material.dispose();
        let blast = new T.Mesh(
          rock,
          new T.MeshBasicMaterial({ color: 0xff9933, transparent: true }),
        );
        blast.position.copy(u.pos);
        blast.position.y = 1;
        S.add(blast);
        fx.push({ line: blast, life: 0.46, blast: true });
        beep(55, 0.42);
      }
    let changed = units.some((u) => u.h <= 0 && building(u.k));
    units = units.filter((u) => u.h > 0);
    if (changed) rebuild();
    fx = fx.filter((f) => {
      if (f.blast) {
        f.line.scale.setScalar(2.6 - 5 * f.life);
        f.line.material.opacity = f.life * 2;
      }
      if ((f.life -= dt) > 0) return true;
      S.remove(f.line);
      if (!f.blast) f.line.geometry.dispose();
      f.line.material.dispose();
      return false;
    });
    for (let u of units)
      if (!building(u.k)) {
        for (let v of units)
          if (u !== v && !building(v.k) && air(u.k) === air(v.k)) {
            let d = dist(u, v);
            if (d < 1.7) {
              let dir = u.pos.clone().sub(v.pos);
              if (!d) dir.x = rand() - 0.5;
              let p = u.pos
                .clone()
                .addScaledVector(dir.normalize(), (1.7 - d) * 0.26);
              if (
                air(u.k) ||
                !blocked.has(Math.round(p.x) + 100 * Math.round(p.z))
              )
                u.pos.copy(p);
            }
          }
        u.pos.x = clamp(u.pos.x, 31);
        u.pos.z = clamp(u.pos.z, 16);
      }
    end = bases[0].h <= 0 ? "基地失守" : bases[1].h <= 0 ? "行动胜利" : "";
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
    cx = clamp(cx, 29);
    cz = clamp(cz, 16);
    let w = zoom / 2,
      h = (w * H) / W;
    Object.assign(C, { left: -w, right: w, top: h, bottom: -h });
    C.position.set(cx + 19, 37, cz + 39);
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
    return ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0)),
      new T.Vector3(),
    );
  }
  function project(p, h = 0) {
    let v = p.clone();
    v.y += h;
    v.project(C);
    return [((1 + v.x) * W) / 2, 54 + ((1 - v.y) * H) / 2];
  }
  const screen = (u) =>
    project(u.pos, air(u.k) ? 1.8 : building(u.k) ? 1.6 : 1);
  function pick(x, y) {
    let closest = Infinity,
      result;
    for (let u of units) {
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
      u.target = u.k === 2 ? null : enemy;
      u.advance = attack;
      u.goal = u.target
        ? null
        : V(
            clamp(p.x + 2 * ((i % cols) - (cols - 1) / 2), 30),
            clamp(
              p.z +
                2 *
                  (Math.floor(i / cols) -
                    (Math.ceil(group.length / cols) - 1) / 2),
              15,
            ),
          );
    });
    pulse = { p, time: t, color: enemy ? "#ff835e" : "#aaff7e" };
    attack = false;
    beep(370);
  }
  function valid(p) {
    return (
      Math.abs(p.x) < 30 &&
      Math.abs(p.z) < 15 &&
      units.some((u) => building(u.k) && !u.s && u.pos.distanceTo(p) < 12) &&
      [...obstacles, ...units, ...nodes].every(
        (u) =>
          u.pos.distanceTo(p) >
          (u.radius
            ? 5.5
            : u.pad
              ? 5.7
              : u.k === 3
                ? 6
                : building(u.k)
                  ? 5
                  : 3.3),
      )
    );
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    let old = groundAt(e.clientX, e.clientY);
    zoom = Math.max(18, Math.min(78, zoom * Math.exp(e.deltaY * 0.001)));
    view();
    let d = old.sub(groundAt(e.clientX, e.clientY));
    cx += d.x;
    cz += d.z;
    view();
  };
  canvas.onpointerdown = (e) => {
    if (paused || end) return;
    if (e.button === 2) {
      if (plan || attack || !modern) {
        if (!plan && !attack) select([]);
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
      if (money < stats[plan][2]) return tip("资金不足");
      money -= stats[plan][2];
      spawn(plan, 0, p.x, p.z);
      rebuild();
      tip(stats[plan][0] + " 建造完成");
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
      panel(v.k === 3);
      tip(v.a[0] + " · 耐久 " + Math.ceil(v.h) + " / " + v.a[3]);
      return;
    }
    if (attack || !modern) command(p, v?.s ? v : null);
    else select([]);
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
    tip("进攻移动 · 左键指定地点");
  };
  $("stop").onclick = () => {
    clear();
    for (let u of selected()) u.goal = u.target = u.path = null;
  };
  $("home").onclick = () => {
    cx = -19;
    cz = 0;
  };
  window.onkeydown = (e) => {
    keys[e.code] = true;
    if (e.repeat) return;
    let key = e.code.replace("Key", ""),
      action = { F: "all", A: "attack", S: "stop", H: "home", P: "pause" }[key];
    if (action) $(action).click();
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
  map.onclick = (e) => {
    cx = (e.offsetX / map.clientWidth - 0.5) * 72;
    cz = (e.offsetY / map.clientHeight - 0.5) * 44;
    view();
  };
  $("name").textContent =
    teams[0][0] +
    " vs " +
    teams[1][0] +
    "　 /　" +
    $("region").selectedOptions[0].text;
  tip("左键框选部队 · " + (modern ? "右" : "左") + "键下令 · 占领金色节点");
  function draw() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    mc.drawImage(ground, 304, 584, 1440, 880, 0, 0, 206, 126);
    for (let u of [...nodes, ...units, ...obstacles]) {
      let w = u.radius ? 12 : u.pad ? 8 : building(u.k) ? 6 : 4;
      mc.fillStyle = u.radius
        ? "#213a30"
        : u.pad
          ? "#ffcb38"
          : u.s
            ? "#25bbff"
            : "#ff3d27";
      mc.fillRect(
        103 + u.pos.x * 2.86 - w / 2,
        63 + u.pos.z * 2.86 - w / 2,
        w,
        w,
      );
    }
    mc.beginPath();
    for (let [x, y] of [
      [0, 54],
      [W, 54],
      [W, innerHeight],
      [0, innerHeight],
    ]) {
      let p = groundAt(x, y);
      mc.lineTo(103 + p.x * 2.86, 63 + p.z * 2.86);
    }
    mc.closePath();
    mc.strokeStyle = "white";
    mc.stroke();
    for (let u of units) {
      if (!u.ring.visible && u.h === u.a[3] && !building(u.k)) continue;
      let [x, y] = project(u.pos, building(u.k) ? 3.8 : air(u.k) ? 2.7 : 2.1),
        w = building(u.k) ? 56 : 30;
      ctx.fillStyle = "#0e1720";
      ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
      ctx.fillStyle =
        u.h / u.a[3] < 0.28 ? "#ffab47" : u.s ? "#37bbff" : "#7adb78";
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
    if (plan) {
      let p = groundAt(...mouse);
      ctx.fillStyle = valid(p) ? "#68ff9c88" : "#ff563b88";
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
    $("count").textContent = "部队 " + army().length + "/40";
    $("time").textContent = new Date(t * 1000).toISOString().slice(14, 19);
    $("sel").textContent =
      selected().length === 1
        ? selected()[0].a[0]
        : "已选 " + selected().length;
    $("hp").textContent =
      "指挥部　我 " +
      Math.max(0, bases[0].h) +
      "　敌 " +
      Math.max(0, bases[1].h);
    $("msg").textContent = end || (paused ? "已暂停 · P 继续" : "");
    if (t > tipUntil) $("tip").textContent = "目标　摧毁敌方指挥部";
    $("attack").classList.toggle("active", attack);
    for (let b of $("build").children) {
      let k = +b.dataset.k,
        locked = needs[k] && !count(needs[k]);
      b.disabled = !!(paused || end || locked || money < stats[k][2]);
      b.classList.toggle("active", plan === k);
      b.lastChild.textContent = locked
        ? "需要" + stats[needs[k]][0]
        : stats[k][1];
    }
    $("progress").textContent = queue.length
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
      tick(dt);
      let dx = panX + (keys.ArrowRight || 0) - (keys.ArrowLeft || 0),
        dz = panZ + (keys.ArrowDown || 0) - (keys.ArrowUp || 0);
      cx += (dx + 0.487 * dz) * dt * 22;
      cz += (dz - 0.487 * dx) * dt * 22;
    }
    view();
    R.render(S, C);
    draw();
    requestAnimationFrame(frame);
  }
  el("menu").style.display = "none";
  requestAnimationFrame(frame);
}
