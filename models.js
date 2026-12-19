import {supportModel} from "./support-models.js";
import { maritimeModel } from "./maritime-models.js";
import { equipment } from "./equipment.js";
import { bomber } from "./bomber.js";
import { tanker } from "./tanker.js";
import { productionSite } from "./production-sites.js";
import { refinery, detailBuilding } from "./architecture.js";
import { specialModel } from "./specialists.js";
import { loadAsset } from "./blender.js";
import { building } from "./rules.js";
import { wheelMotion } from "./wheels.js";
import { nations } from "./nations.js";
import { mainTank, fighter, capitalShip } from "./arsenal.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";

// One texture sheet and one draw call per rigid group. Texture tiles are
// authored in canvas coordinates so the offline build has no asset loader.
const [
  PAINT,
  PLATE,
  VENT,
  SIDING,
  GLASS,
  HAZARD,
  PAVING,
  RUBBER,
  CAMO,
  SOLAR,
  ROLL,
  ROOF,
  DECK,
  STENCIL,
  CONCRETE,
  FAN,
] = Array.from({ length: 16 }, (_, i) => i);
function atlas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext("2d");
  let seed = 7341;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function rect(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function dot(color, x, y, r) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  for (let tile = 0; tile < 16; tile++) {
    c.save();
    c.translate((tile % 4) * 512, (tile >> 2) * 512);
    c.beginPath();
    c.rect(0, 0, 512, 512);
    c.clip();
    rect("#fafafa", 0, 0, 512, 512);
    if (tile === PAVING || tile === CONCRETE) {
      for (let x = 0; x < 512; x += 128)
        for (let y = 0; y < 512; y += 128) {
          rect("rgba(15,20,24," + random() * 0.18 + ")", x, y, 128, 128);
          rect("#ffffff82", x, y, 128, 5);
          rect("#22252a90", x, y, 3, 128);
          rect("#232328a0", x, y, 128, 3);
          if (tile === CONCRETE)
            for (let i of [17, 111])
              for (let j of [17, 111]) dot("#25282788", x + i, y + j, 3);
        }
      if (tile === PAVING) {
        for (let i of [18, 486]) rect("#fff1a6", i, 20, 5, 470);
        for (let i = 0; i < 22; i++) {
          let x = 120 + random() * 260;
          rect(
            "#20242921",
            x,
            random() * 200,
            3 + random() * 7,
            200 + random() * 140,
          );
        }
      }
    }
    if (tile === GLASS) {
      let g = c.createLinearGradient(0, 0, 94, 480);
      g.addColorStop(0, "#192c36");
      g.addColorStop(0.26, "#8da9b0");
      g.addColorStop(0.29, "#425967");
      g.addColorStop(0.9, "#132431");
      rect(g, 0, 0, 512, 512);
      for (let i = 0; i < 512; i += 85) {
        rect("#0b161e", i, 0, 9, 512);
        rect("#abbdc2", i + 9, 0, 2, 512);
      }
    }
    if (tile === VENT || tile === ROLL || tile === ROOF) {
      for (let y = 0; y < 512; y += tile === ROOF ? 48 : 32) {
        rect(
          tile === VENT ? "#15191d" : "#60676c",
          0,
          y,
          512,
          tile === VENT ? 24 : 6,
        );
        rect("#bdbfbf", 0, y + 7, 512, tile === VENT ? 2 : 9);
        if (tile === ROOF)
          for (let x = 0; x < 512; x += 42) rect("#473c322e", x, y, 7, 48);
      }
    }
    if (tile === SIDING || tile === RUBBER) {
      for (let x = 0; x < 512; x += 24) {
        rect("#11161c66", x, 0, 6, 512);
        rect("#17191d33", x + 6, 0, 6, 512);
      }
    }
    if (tile === HAZARD) {
      rect("#f0b54b", 0, 0, 512, 512);
      c.save();
      c.transform(1, 0, -0.18, 1, 0, 0);
      for (let i = 0; i < 700; i += 78) rect("#202327", i, 0, 40, 512);
      c.restore();
    }
    if (tile === CAMO) {
      // Continuous sprayed paint under the world-scale camouflage bands.
      for (let i = 0; i < 84; i++) {
        const x = random() * 512,
          y = random() * 512;
        const patch = c.createRadialGradient(x, y, 3, x, y, 42 + random() * 91);
        patch.addColorStop(0, i % 3 ? "#514f3b35" : "#232d354a");
        patch.addColorStop(1, "#44493800");
        c.fillStyle = patch;
        c.fillRect(0, 0, 512, 512);
      }
    }
    if (tile === SOLAR) {
      rect("#293c4e", 0, 0, 512, 512);
      for (let i = 0; i < 512; i += 32) {
        rect("#b5c2cd", i, 0, 2, 512);
        rect("#b5c2cd", 0, i, 512, 2);
      }
      for (let i = 0; i < 512; i += 128) rect("#c8d3d9", i, 0, 7, 512);
    }
    if (tile === FAN) {
      dot("#383d3e", 256, 256, 238);
      for (let i = 0; i < 12; i++) {
        c.save();
        c.translate(256, 256);
        c.rotate((i * Math.PI) / 6);
        rect("#a0a5a1", 25, -17, 180, 52);
        c.restore();
      }
      dot("#5b625c", 256, 256, 64);
      for (let r = 66; r < 245; r += 22) {
        c.strokeStyle = "#22272a";
        c.lineWidth = 6;
        c.beginPath();
        c.arc(256, 256, r, 0, 7);
        c.stroke();
      }
    }
    if (tile === PLATE || tile === DECK) {
      for (let i of [8, 21, 490, 503]) {
        rect("#38424aab", i, 8, 4, 496);
        rect("#38424aab", 8, i, 496, 4);
      }
      for (let i of [40, 256, 472])
        for (let j of [40, 472]) {
          dot("#373c42", i, j, 10);
          dot("#d4d7d4", i, j - 3, 6);
        }
      if (tile === DECK)
        for (let i = 0; i < 512; i += 32)
          for (let j = 0; j < 512; j += 32) rect("#33393c62", i, j, 15, 5);
    }
    if (tile === STENCIL) {
      rect("#3b4547", 0, 0, 512, 512);
      c.font = "bold 310px monospace";
      c.fillStyle = "#f8edcd";
      c.fillText("07", 65, 365);
    }
    for (let i = 0; i < 2600; i++) {
      let x = random() * 512,
        y = random() * 512;
      rect(i % 2 ? "#1f181322" : "#ffffff28", x, y, random() * 7, random() * 7);
      if (i < 45) rect("#43341d24", x, y, 2, random() * 69);
    }
    let g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#16181a31");
    g.addColorStop(0.06, "#ffffff00");
    g.addColorStop(0.76, "#080c0a00");
    g.addColorStop(1, "#1315144d");
    rect(g, 0, 0, 512, 512);
    c.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
const angle = Math.PI / 2,
  signs = [-1, 1],
  black = 0x202326,
  iron = 0x4b5351,
  alum = 0xc1c3b9,
  concrete = 0xaaa798,
  white = 0xffffff,
  amber = 0xffb749;
const chamfer = new RoundedBoxGeometry(1, 1, 1, 1, 0.052),
  hub = new T.CylinderGeometry(1, 1, 1, 10),
  boxGeo = new T.BoxGeometry(),
  cylGeo = new T.CylinderGeometry(1, 1, 1, 16),
  sphere = new T.SphereGeometry(1, 16, 10);
const matrix = new T.Matrix4(),
  normal = new T.Matrix3(),
  vert = new T.Vector3(),
  up = new T.Vector3(),
  color = new T.Color();
function batch(material, staged = false) {
  const tiers = staged ? [[], [], [], []] : null;
  const componentEnds = staged ? [] : null;
  const axles = [];
  function wheel(x, y, r = y) {
    const first = xyz.length / 3;
    return () => axles.push({ x, y, r, first, end: xyz.length / 3 });
  }
  let xyz = [],
    norm = [],
    uv = [],
    rgb = [],
    ids = [];
  function add(geo, x, y, z, w, h, d, tint, tile = 0, rz = 0, ry = 0, rx = 0) {
    const { position: p, normal: n, uv: t } = geo.attributes;
    matrix
      .makeRotationFromEuler(new T.Euler(rx, ry, rz, "YXZ"))
      .scale(vert.set(w, h, d))
      .setPosition(x, y, z);
    normal.getNormalMatrix(matrix);
    color.set(tint);
    let base = xyz.length / 3;
    for (let i = 0; i < p.count; i++) {
      vert.fromBufferAttribute(p, i).applyMatrix4(matrix);
      up.fromBufferAttribute(n, i).applyNormalMatrix(normal);
      let ao = 0.61 + 0.39 * Math.min(1, Math.max(0, vert.y) * 1.59);
      xyz.push(vert.x, vert.y, vert.z);
      norm.push(up.x, up.y, up.z);
      rgb.push(color.r * ao, color.g * ao, color.b * ao);
      uv.push(
        ((tile % 4) + 0.01 + t.getX(i) * 0.98) * 0.25,
        (3 - (tile >> 2) + 0.01 + t.getY(i) * 0.98) * 0.25,
      );
    }
    // Keep complete pieces together, including their trim and shadow faces.
    // The finished model is still a single draw call.
    if (componentEnds) componentEnds.push(xyz.length / 3);
    const bottom = y - h / 2;
    const out = tiers
      ? tiers[y + h / 2 < 0.37 ? 0 : bottom < 0.53 ? 1 : bottom < 1.54 ? 2 : 3]
      : ids;
    if (geo.index) for (let idx of geo.index.array) out.push(base + idx);
    else for (let i = 0; i < p.count; i++) out.push(base + i);
  }
  const box = (...a) =>
      add(
        a[4] > 0.19 && a[3] > 0.2 && a[5] > 0.2 && a[3] < 2.6
          ? chamfer
          : boxGeo,
        ...a,
      ),
    can = (x, y, z, r, h, c, t = 0, rx = 0) =>
      add(cylGeo, x, y, z, r, h, r, c, t, 0, 0, rx);
  function slope(x, y, z, w, h, d, tw, td, c, t = 0, dx = 0, dz = 0) {
    let g = boxGeo.clone(),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let upper = p.getY(i) > 0;
      p.setXYZ(
        i,
        p.getX(i) * (upper ? tw : w) + (upper ? dx : 0),
        p.getY(i) * h,
        p.getZ(i) * (upper ? td : d) + (upper ? dz : 0),
      );
    }
    g.computeVertexNormals();
    add(g, x, y, z, 1, 1, 1, c, t);
  }
  function mesh() {
    let geo = new T.BufferGeometry();
    for (let [id, a, count] of [
      ["position", xyz, 3],
      ["normal", norm, 3],
      ["color", rgb, 3],
      ["uv", uv, 2],
    ])
      geo.setAttribute(id, new T.Float32BufferAttribute(a, count));
    if (tiers) {
      geo.userData.tiers = tiers.map((tier) => tier.length);
      geo.userData.componentEnds = componentEnds;
      geo.setIndex(tiers.flat());
    } else geo.setIndex(ids);
    if (axles.length)
      wheelMotion(geo, axles[0].r, (bind) => {
        for (const axle of axles)
          for (let i = axle.first; i < axle.end; i++) bind(i, axle.x, axle.y);
      });
    let m = new T.Mesh(geo, material);
    if (tiers) m.name = "structure";
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  return { box, can, slope, add, mesh, wheel };
}
// Body, secondary paint, roof, structural highlights
const colors = [
  [0x87926e, 0x576552, 0x455663, 0xb4bca3],
  [0x8f9da1, 0x485766, 0xa4b4c1, 0xd5dad4],
  [0x777e54, 0x494f3b, 0x72513f, 0xa29978],
  [0x928168, 0x524536, 0x5e6358, 0xb1aa94],
  [0xd0a475, 0x876447, 0xc2a16e, 0xe7c99b],
  [0x8eaaa5, 0x465d58, 0x495867, 0xd5dbd4],
  [0xb2996b, 0x685b42, 0xb76a46, 0xd6bb8f],
  [0x638064, 0x324c41, 0x626d53, 0xa2ac8d],
];
import { dress } from "./livery.js";
import { emplacement } from "./emplacements.js";
export function makeModels() {
  const material = new T.MeshStandardMaterial({
    map: atlas(),
    vertexColors: true,
    metalness: 0.13,
    roughness: 0.72,
  });
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 artPos;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nartPos=position;",
      );
    s.fragmentShader =
      "varying vec3 artPos;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    vec3 p=fract(floor(artPos*146.)*vec3(.103,.116,.123));
    p+=dot(p,p.yzx+33.33);
    float grit=mix(.5,fract((p.x+p.y)*p.z),1.-smoothstep(.003,.02,length(fwidth(artPos))));
    float nearFade=1.-smoothstep(.005,.039,length(fwidth(artPos)));
    diffuseColor.rgb*=1.+.21*(grit-.5)*nearFade;
    float weather=(1.-smoothstep(.12,.68,artPos.y))*.195;
    // Rain runs vertically down panels. Break up the concrete and roof colours
    // at a lower frequency than the tiny paint grain.
    float across=artPos.x+artPos.z;
    float streak=sin(across*67.+1.7*sin(across*19.))+sin(across*103.);
    float mottled=sin(artPos.x*5.+artPos.y*9.)*sin(artPos.z*7.+artPos.x*8.);
    float stains=smoothstep(.55,1.7,streak)*(.57+.43*cos(artPos.y*5.+across));
    diffuseColor.rgb*=.953+.083*mottled-stains*(.11+.13*nearFade);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.128,.075,.045),stains*.056);

    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.103,.072),weather*(.6+grit*.5));
    if(floor(vMapUv.x*4.)==0.&&floor(vMapUv.y*4.)==2.){
      vec3 sky=reflect(-normalize(vViewPosition),normalize(vNormal));
      diffuseColor.rgb+=vec3(.072,.116,.152)*smoothstep(-.16,.8,sky.y);
    }`,
      );
  };
  const cache = new Map();
  return function model(f, k, team, neutral = false) {
    const country = f;
    let key = [f, k, team, neutral].join("/");
    const storeModel = (g) => {
      if (!neutral) dress(g, country, k);
      cache.set(key, g);
      return g.clone();
    };
    if (!cache.has(key)) {
      let g = new T.Group(),
        base = batch(material, building(k)),
        cap = batch(material);
      const nation = nations[f];
      if (k === 59) {
        emplacement(base,nation,k,team);
        g.add(base.mesh());
        return storeModel(g);
      }
      if(k>=55||equipment(f,k)?.heloDeck){
        supportModel(base,g,k,team,equipment(f,k),()=>batch(material),nation);
        g.add(base.mesh());
        return storeModel(g);
      }
      if (k === 52 || k === 53 || k === 54) {
        maritimeModel(base, g, k, team, equipment(f, k), () => batch(material));
        g.add(base.mesh());
        return storeModel(g);
      }
      if (k === 51) {
        vessel(base, nation.style, k, team, g, material, equipment(f, k));
        g.add(base.mesh());
        return storeModel(g);
      }
      if (k >= 48) {
        if (k === 50) bomber(base, nation, team);
        else tanker(base, nation, team, k === 49);
        g.add(base.mesh());
        return storeModel(g);
      }
      if (k >= 44) {
        emplacement(base, nation, k, team);
        g.add(base.mesh());
        return storeModel(g);
      }
      if (k >= 38) {
        const special = specialModel(nation, k, team, () => batch(material));
        return storeModel(special);
      }
      if ([9, 10, 17].includes(k)) {
        productionSite(base, g, nation, k, team, () => batch(material));
        g.add(base.mesh());
        return storeModel(g);
      }
      f = nation.style;
      const blender = loadAsset(f, k, nation.paint, team, colors[f][1]);
      if (blender) {
        return storeModel(blender);
      }
      if (k === 33) mainTank(base, cap, nation, team);
      else if (k === 34 || k === 35) fighter(base, nation, k, team);
      else if (k === 36 || k === 37)
        capitalShip(base, g, nation, k, team, () => batch(material),equipment(country,k));
      else if (k >= 17 && k <= 22) outpost(base, f, k, team, g, material);
      else if (k === 23 || k === 24)
        vessel(base, f, k, team, g, material, equipment(country, k));
      else if (k === 8) refinery(base, nation, team, g, () => batch(material));
      else if (k === 3 || (k >= 9 && k <= 13)) facility(base, f, k, team);
      else if (k === 1 || k === 4) airframe(base, f, k, team, g, material);
      else if (k === 32) constructionRig(base, f, team);
      else vehicle(base, cap, f, k, team);
      if ([0, 5, 6, 7, 33].includes(k))
        vehicleDetails(base, cap, k, equipment(country, k), nation.paint);
      if (building(k) && k !== 8) detailBuilding(base, nation, k, team);
      g.add(base.mesh());
      if ([0, 5, 6, 7, 33].includes(k)) {
        let top = cap.mesh();
        top.name = "upper";
        top.position.y =
          k === 33 ? 0.92 : k === 5 ? 0.84 : k === 7 ? 0.69 : 0.81;
        g.add(top);
      }
      return storeModel(g);
    }
    return cache.get(key).clone();
  };
}
// Field equipment changes the silhouette and the way the platform reads at RTS distance.
function vehicleDetails(base, turret, kind, fit, paint) {
  const main = kind === 33,
    heavy = kind === 5 || main,
    small = kind === 7;
  const width = main ? 0.98 : heavy ? 0.86 : small ? 0.49 : 0.69;
  const length = main ? 1.55 : heavy ? 1.24 : small ? 0.71 : 1.02;
  const khaki = new T.Color(paint).lerp(new T.Color(0x737960), 0.24);
  for (const side of signs) {
    if (fit.id === "a") {
      for (let i = 0; i < 4; i++)
        base.box(
          -length * 0.69 + i * length * 0.44,
          0.73,
          width * side,
          0.35,
          0.19,
          0.12,
          khaki,
          CAMO,
          0.03,
        );
      turret.box(
        -0.19,
        0.21,
        side * (width * 0.48),
        0.46,
        0.22,
        0.075,
        iron,
        PLATE,
      );
    }
    if (fit.id === "b") {
      // Externally mounted lockers and extra ordnance cases.
      base.box(
        -length * 0.83,
        0.95,
        side * width * 0.65,
        0.36,
        0.27,
        0.33,
        khaki,
        PLATE,
      );
      base.box(
        -length * 0.83,
        1.1,
        side * width * 0.65,
        0.36,
        0.04,
        0.34,
        iron,
        VENT,
      );
    }
    if (fit.id === "c") {
      for (let i = 0; i < 3; i++)
        turret.box(
          -0.32 + i * 0.23,
          0.29,
          side * width * 0.43,
          0.23,
          0.085,
          0.28,
          khaki,
          CAMO,
          0.06,
          side * 0.05,
        );
    }
    if (fit.id === "m")
      base.box(
        -length * 0.88,
        0.8,
        side * width * 0.6,
        0.27,
        0.24,
        0.19,
        khaki,
        PLATE,
      );
    if (fit.id === "r") {
      base.box(
        -length * 0.8,
        0.95,
        side * width * 0.54,
        0.43,
        0.18,
        0.27,
        khaki,
        ROLL,
      );
      base.can(-length * 0.95, 1.06, side * width * 0.54, 0.059, 0.16, alum);
    }
  }
  if (fit.id === "p") {
    turret.box(-0.25, 0.43, 0.19, 0.16, 0.2, 0.16, khaki, PLATE);
    turret.box(-0.14, 0.47, 0.19, 0.04, 0.083, 0.12, white, GLASS);
    turret.can(-0.4, 0.49, -0.23, 0.019, 0.38, iron);
  }
}
function vehicle(
  { box: B, can: C, slope: P, wheel: beginWheel },
  cap,
  f,
  k,
  team,
) {
  let [a, b, roof, l] = colors[f];
  const heavy = k === 5,
    small = k === 7,
    service = k === 2,
    support = k === 6;
  const wheel = small || (!heavy && [0, 1, 4, 5, 6, 7].includes(f));
  const L =
    (small ? 1.93 : heavy ? 3.06 : service ? 2.59 : 2.68) *
    [1, 0.98, 1.05, 0.93, 1.04, 1.02, 1, 0.96][f];
  const D =
      (small ? 1.03 : heavy ? 1.81 : 1.4) *
      [1, 1.04, 1.04, 1, 0.92, 1, 0.97, 0.96][f],
    z = D * 0.5,
    x = L * 0.5;
  const paint = [0, 2, 6, 7].includes(f) ? CAMO : PLATE;
  B(0, 0.4, 0, L * 0.9, 0.39, D * 0.8, black);
  P(
    0,
    0.62,
    0,
    L,
    0.38,
    D,
    L * (small ? 0.86 : 0.83),
    D * 0.89,
    a,
    paint,
    -0.075,
  );
  for (let j of signs) {
    if (wheel) {
      let n = small ? 2 : [4, 4, 3, 3, 2, 3, 4, 3][f],
        r = small ? 0.27 : n >= 4 ? 0.293 : 0.34;
      for (let i = 0; i < n; i++) {
        let X = (i / (n - 1) - 0.5) * (L - 0.65);
        const finish = beginWheel(X, r);
        C(X, r, j * (z - 0.01), r, 0.245, black, RUBBER, angle);
        for (let q = 0; q < 14; q++) {
          const a = (q * Math.PI) / 7;
          B(
            X + r * 0.98 * Math.cos(a),
            r + r * 0.98 * Math.sin(a),
            j * z,
            0.033,
            0.061,
            0.232,
            0x212323,
            RUBBER,
            a,
          );
        }
        C(X, r, j * (z + 0.118), r * 0.7, 0.025, 0x393934, PLATE, angle);
        C(X, r, j * (z + 0.14), r * 0.49, 0.039, a, PLATE, angle);
        C(X, r, j * (z + 0.163), r * 0.225, 0.036, iron, 0, angle);
        for (let m = 0; m < 6; m++) {
          let theta = (m * Math.PI) / 3;
          B(
            X + r * 0.375 * Math.cos(theta),
            r + r * 0.375 * Math.sin(theta),
            j * (z + 0.166),
            0.029,
            0.029,
            0.02,
            black,
            0,
            theta,
          );
        }
        finish();
        for (let m of [-1, 1])
          B(
            X + m * r * 0.79,
            r * 1.63,
            j * z,
            0.18,
            0.053,
            0.29,
            b,
            PLATE,
            -m * 0.74,
          );
      }
    } else {
      B(0, 0.305, z * j, L * 0.93, 0.51, 0.33, black, RUBBER);
      for (let i = -3; i <= 3; i++) {
        const finish = beginWheel(i * L * 0.128, 0.266, 0.226);
        C(i * L * 0.128, 0.266, j * (z + 0.15), 0.226, 0.046, iron, 0, angle);
        C(i * L * 0.128, 0.266, j * (z + 0.18), 0.147, 0.024, b, PLATE, angle);
        B(
          i * L * 0.128 + 0.083,
          0.266,
          j * (z + 0.195),
          0.061,
          0.041,
          0.014,
          iron,
        );
        finish();
      }
      for (let i = -7; i <= 7; i++)
        B(i * L * 0.062, 0.09, j * z, 0.073, 0.13, 0.37, 0x363632);
    }
    B(0, 0.665, j * z, L * 0.99, 0.09, 0.34, b, DECK);
    for (let i = -2; i <= 2; i++) {
      let h = heavy ? 0.34 : 0.17;
      B(
        i * L * 0.178,
        0.69 - h / 3,
        j * (z + 0.105),
        L * 0.169,
        h,
        0.12,
        i === 1 ? team : i % 2 ? a : b,
        PLATE,
      );
    }
    B(-x * 0.83, 0.814, j * z, 0.29, 0.23, 0.22, b, PLATE);
    B(x - 0.018, 0.567, j * z * 0.75, 0.07, 0.094, 0.21, 0xffe2ab);
    B(-x + 0.016, 0.56, j * z * 0.68, 0.067, 0.115, 0.14, 0xa32612);
    B(-x * 0.69, 0.835, j * z * 0.48, 0.44, 0.063, 0.37, iron, VENT);
  }
  B(x, 0.365, 0, 0.125, 0.126, D * 0.84, iron, PLATE);
  for (let j of signs) {
    B(x + 0.065, 0.375, j * z * 0.68, 0.063, 0.093, 0.12, black, VENT);
    B(x + 0.04, 0.555, j * z * 0.76, 0.04, 0.144, 0.235, iron, PLATE);
    B(x + 0.075, 0.556, j * z * 0.76, 0.043, 0.081, 0.172, 0xffedc9);
    B(-x + 0.04, 0.81, j * z, 0.021, 0.106, 0.117, 0xc33821);
    B(-x * 0.68, 0.945, j * z, 0.24, 0.046, 0.14, iron, VENT);
  }
  if (!small && !service) {
    for (let j of signs) {
      B(L * 0.295, 0.834, j * z * 0.46, 0.369, 0.054, 0.392, a, PLATE);
      B(L * 0.354, 0.899, j * z * 0.46, 0.111, 0.121, 0.324, b, PLATE);
      B(
        L * 0.375 + 0.015,
        0.909,
        j * z * 0.46,
        0.049,
        0.071,
        0.258,
        white,
        GLASS,
      );
    }
    B(L * 0.317, 0.837, 0, 0.31, 0.061, 0.213, iron, VENT);
    for (let j = -2; j <= 2; j++)
      B(L * 0.415, 0.724, j * 0.14, 0.1, 0.046, 0.09, b, 0, -0.9);
  }
  if (service || small) {
    let y = small ? 0.93 : 1.01;
    P(0.37, y, 0, 0.88, 0.57, D * 0.92, 0.56, D * 0.84, a, PLATE, -0.12);
    B(0.678, y + 0.08, 0, 0.038, 0.3, D * 0.75, white, GLASS, -0.45);
    for (let j of signs)
      B(0.33, y + 0.084, j * D * 0.445, 0.53, 0.27, 0.04, white, GLASS);
    B(0.237, y + 0.32, 0, 0.75, 0.08, D * 0.96, b, PLATE);
    if (service) {
      B(-0.59, 1.019, 0, 1.12, 0.52, D * 0.94, l, SIDING);
      for (let j of signs) {
        B(-0.6, 1, j * z, 0.99, 0.19, 0.075, team);
        B(-0.59, 1, j * (z + 0.01), 0.18, 0.5, 0.08, team);
      }
      B(-0.67, 1.306, 0, 0.84, 0.066, 0.81, a, PLATE);
      B(-0.67, 1.357, 0, 0.59, 0.039, 0.16, white);
      B(-0.67, 1.36, 0, 0.16, 0.04, 0.58, white);
      B(-0.6, 1.46, -z * 0.86, 1.25, 0.13, 0.14, amber, PLATE, 0.09);
      B(-1.14, 1.14, -z * 0.86, 0.13, 0.58, 0.14, iron);
    } else {
      B(-0.626, 0.83, 0, 0.64, 0.09, D, iron, DECK);
      for (let j of signs) B(-0.62, 0.936, j * z, 0.68, 0.19, 0.09, a, SIDING);
    }
  }
  // Distinct stowage, rooflines and side profiles
  switch (f) {
    case 0:
      for (let j of signs) B(0.12, 0.79, j * z, 0.94, 0.09, 0.17, l, PLATE);
      break;
    case 1:
      for (let j of signs)
        B(-x * 0.57, 0.84, j * z, 0.83, 0.26, 0.23, l, SIDING);
      break;
    case 2:
      for (let j of signs) C(-x, 0.78, j * 0.43, 0.215, 0.56, b, RUBBER, angle);
      break;
    case 3:
      for (let j of signs)
        B(0, 0.58, j * (z + 0.19), L * 0.84, 0.32, 0.038, b, SIDING);
      break;
    case 4:
      for (let j of signs) {
        B(-0.12, 0.98, j * z, L * 0.68, 0.06, 0.074, l);
        for (let i of signs) B(i * 0.62, 0.79, j * z, 0.053, 0.48, 0.06, iron);
      }
      break;
    case 5:
      for (let j of signs)
        P(0, 0.73, j * z, L * 0.9, 0.2, 0.28, L * 0.71, 0.11, l, PLATE);
      break;
    case 6:
      for (let j of signs)
        C(-x * 0.67, 0.9, j * z, 0.148, 0.37, a, ROLL, angle);
      break;
    case 7:
      for (let j of signs) B(-0.43, 0.88, j * z, 0.94, 0.27, 0.27, b, CAMO);
      break;
  }
  B(-x * 0.76, 1.19, -z * 0.84, 0.014, 1.08, 0.014, black, 0, 0.12);
  C(-x * 0.74, 0.91, -z * 0.84, 0.053, 0.3, iron);
  if (service) {
    if (f === 0 || f === 5) {
      B(-0.49, 1.47, z * 0.92, 1.01, 0.14, 0.16, b, PLATE);
      B(-0.59, 1.23, z + 0.09, 0.92, 0.11, 0.066, white);
    }
    if (f === 1 || f === 4) {
      B(-0.62, 1.55, 0, 0.87, 0.13, D * 0.82, l, DECK);
      for (let j of signs) B(-0.63, 1.66, j * 0.41, 0.75, 0.08, 0.09, team);
    }
    if (f === 2 || f === 3) {
      for (let j of signs)
        C(-1.19, 1.07, j * 0.33, 0.238, 0.61, a, ROLL, angle);
    }
    if (f === 6 || f === 7) {
      B(-0.64, 1.69, 0, 1.3, 0.1, 1.38, b, CAMO);
      for (let i of signs)
        for (let j of signs)
          B(-0.64 + i * 0.51, 1.41, j * 0.63, 0.05, 0.5, 0.05, iron);
    }
    return;
  }
  const { box, can, slope, add } = cap;
  if (small) {
    box(-0.66, 0.31, 0, 0.46, 0.31, 0.67, b, PLATE);
    box(-0.66, 0.51, 0, 0.47, 0.12, 0.69, team);
    if (f === 2 || f === 3 || f === 7)
      box(-0.64, 0.53, 0, 0.69, 0.24, 0.86, b, CAMO);
    if (f === 4 || f === 6) can(-0.62, 0.63, 0, 0.312, 0.17, iron, RUBBER);
    return;
  }
  can(0, 0.047, 0, D * 0.37, 0.13, iron, ROLL);
  if (support) {
    if (f === 3 || f === 2) can(0, 0.116, 0, 0.69, 0.171, b, ROLL);
    if (f === 1 || f === 5)
      for (let j of signs)
        box(-0.33, 0.37, j * 0.645, 1.74, 0.43, 0.124, l, SIDING, 0.22);
    for (let j of signs) {
      box(-0.16, 0.43, 0.32 * j, 1.86, 0.44, 0.57, a, PLATE, 0.22);
      box(0.762, 0.625, 0.32 * j, 0.05, 0.35, 0.52, black, VENT, 0.22);
      box(-0.48, 0.42, 0.32 * j, 0.17, 0.5, 0.6, team, 0, 0.22);
    }
    return;
  }
  const w = heavy ? 1.65 : 1.16,
    d = heavy ? 1.35 : 0.99,
    height = heavy ? 0.445 : 0.375;
  if (f === 2 || f === 6)
    add(sphere, 0, 0.17, 0, w * 0.55, height, d * 0.61, a, paint);
  else
    slope(
      -0.03,
      0.26,
      0,
      w,
      height,
      d,
      w * [0.73, 0.92, 0.7, 0.55, 0.66, 0.75, 0.6, 0.83][f],
      d * (f === 1 ? 0.96 : 0.72),
      a,
      paint,
      -0.09,
    );
  for (let j of signs) {
    box(-0.26, 0.285, j * d * 0.5, w * 0.51, 0.27, 0.147, b, PLATE);
    box(-0.185, 0.312, j * (d * 0.5 + 0.082), w * 0.23, 0.156, 0.024, team);
  }
  can(-0.19, 0.494, -0.18, 0.235, 0.084, b, PLATE);
  can(-0.19, 0.552, -0.18, 0.185, 0.042, l, PLATE);
  box(0.14, 0.52, 0.19, 0.32, 0.15, 0.18, iron, PLATE);
  box(0.31, 0.525, 0.19, 0.029, 0.082, 0.141, white, GLASS);
  box(-0.62, 0.38, 0, 0.28, 0.36, 0.78, b, SIDING);
  box(0.53, 0.308, 0, 0.52, 0.248, 0.347, b, PLATE);
  let len = heavy ? 1.45 : 0.92;
  add(cylGeo, 0.72 + len / 2, 0.313, 0, 0.061, len, 0.061, iron, 0, angle);
  add(cylGeo, 0.8, 0.313, 0, 0.081, 0.36, 0.081, b, PLATE, angle);
  add(cylGeo, 0.72 + len, 0.313, 0, 0.075, 0.21, 0.075, black, PLATE, angle);
  can(-0.19, 0.587, -0.18, 0.139, 0.037, b, PLATE);
  box(-0.165, 0.62, -0.189, 0.094, 0.034, 0.034, iron);
  for (let j of signs) {
    box(-0.278, 0.427, j * d * 0.51, 0.48, 0.053, 0.157, iron, DECK);
    box(-0.335, 0.31, j * (d * 0.5 + 0.084), 0.135, 0.17, 0.033, alum, STENCIL);
    box(0.29, 0.31, j * d * 0.453, 0.26, 0.252, 0.091, b, PLATE, 0, j * 0.43);
  }
  if (f === 1 || f === 5) {
    for (let j of signs)
      box(0.07, 0.55, j * 0.39, 0.161, 0.161, 0.12, l, PLATE);
  }
  if (f === 3 || f === 7) {
    box(-0.41, 0.628, 0.258, 0.57, 0.24, 0.29, b, CAMO);
  }
  if (f === 4 || f === 6) {
    can(-0.37, 0.688, 0.257, 0.138, 0.323, a, SIDING);
  }
}
function airframe({ box: B, slope: P, can: C }, f, k, team, g, material) {
  let [a, b, r, l] = colors[f];
  let drone = k === 1,
    y = drone ? 1.74 : 2.14;
  P(
    0,
    y,
    0,
    drone ? 1.47 : 2.48,
    0.29,
    0.48,
    drone ? 0.93 : 1.62,
    0.22,
    a,
    PLATE,
    -0.14,
  );
  B(0.36, y + 0.145, 0, 0.45, 0.094, 0.234, white, GLASS);
  let sweep = [0.36, 0.72, 0.97, 0.24, 0.14, 0.88, 0.48, 0.55][f];
  for (let j of signs) {
    if (drone) {
      for (let i of signs) {
        let x = i * (0.55 + sweep * 0.22),
          z = j * (0.69 + sweep * 0.24);
        B(x * 0.52, y, z * 0.5, 0.15, 0.108, 1.07, a, PLATE, 0, j * i * 0.69);
        C(x, y, z, 0.146, 0.22, team);

        const blades = batch(material);
        blades.box(0, 0, 0, 0.96, 0.018, 0.066, black);
        if (f === 3 || f === 6) blades.box(0, 0, 0, 0.066, 0.018, 0.96, l);
        let hub = blades.mesh();
        hub.position.set(x, y + 0.14, z);
        hub.name = "rotor";
        hub.rotation.y = f + j * i * 0.86;
        g.add(hub);
        if ([1, 5].includes(f))
          for (let m = 0; m < 12; m++) {
            let angle = (m * Math.PI) / 6;
            B(
              x + 0.52 * Math.cos(angle),
              y + 0.112,
              z + 0.52 * Math.sin(angle),
              0.046,
              0.108,
              0.289,
              b,
              0,
              0,
              -angle,
            );
          }

        if (f === 0 || f === 4)
          B(x * 0.84, y - 0.1, z * 0.87, 0.3, 0.15, 0.145, a, PLATE);
      }
    } else {
      B(-0.16, y, 0.84 * j, 0.61, 0.112, 1.85, l, PLATE, 0, -j * sweep);
      B(
        -0.16 - 0.675 * sweep,
        y,
        j * 1.47,
        0.63,
        0.13,
        0.24,
        team,
        0,
        0,
        -j * sweep,
      );
      B(
        -0.97,
        y + 0.18,
        j * 0.27,
        0.55,
        0.47,
        0.07,
        b,
        PLATE,
        -0.44,
        0,
        j * 0.32,
      );
      B(-0.96, y, j * 0.43, 0.48, 0.18, 0.98, a, PLATE, 0, -0.39 * j);
      if (f === 0 || f === 1)
        P(-0.45, y, j * 0.33, 1.54, 0.31, 0.33, 1.21, 0.19, b, PLATE);
      if (f === 2 || f === 5)
        B(0.74, y, j * 0.41, 0.32, 0.071, 0.716, l, PLATE, 0, -0.37 * j);
      if (f === 3 || f === 4) B(-0.34, y, j * 0.58, 1.96, 0.14, 0.095, b);
      if (f === 6 || f === 7)
        B(-0.29, y - 0.03, 0.69 * j, 0.84, 0.11, 1.16, b, CAMO, 0, -j * 0.64);
    }
  }
}

// The function of each facility is constant across teams. The local building
// kit changes the envelope, roof truss, service annex and skyline.
function facility({ box: B, slope: P, add, can: C }, f, k, team) {
  const [paint, trim, roof, light] = colors[f],
    hq = k === 3;
  const stripe = new T.Color(team).lerp(new T.Color(0x564d3e), 0.37);
  const galvanized = 0x868982,
    rust = 0x785543;
  const D = hq ? 6.35 : 4.19,
    H = [1.08, 1, 1.14, 0.8, 0.88, 1.1, 1.06, 0.96][f];
  let edge = D / 2;
  B(0, 0.084, 0, D, 0.16, D, concrete, PAVING);
  for (let j of signs) {
    B(-0.04, 0.185, j * (edge - 0.16), D * 0.74, 0.084, 0.12, alum, CONCRETE);
    B(j * (edge - 0.32), 0.38, -edge + 0.36, 0.17, 0.52, 0.17, iron);
    B(j * (edge - 0.32), 0.68, -edge + 0.36, 0.16, 0.12, 0.16, amber);
    for (let n = 0; n < 3; n++)
      B(
        edge - 0.26,
        0.187,
        j * (edge - 0.28 - n * 0.23),
        0.35,
        0.034,
        0.096,
        amber,
        0,
        0,
        j * 0.42,
      );
  }
  // Expansion joints, inset trench drains, curb blocks and service covers.
  for (const side of signs) {
    B(side * (edge - 0.14), 0.168, 0, 0.14, 0.012, D - 0.98, iron, VENT);
    for (let i = 0; i < 9; i++) {
      const t = ((i - 4) * (D - 0.85)) / 9;
      B(side * (edge - 0.14), 0.182, t, 0.149, 0.025, 0.028, galvanized);
      B(t, 0.169, side * (edge - 0.05), 0.016, 0.013, 0.118, iron);
    }
    for (let i = 0; i < 3; i++) {
      B(
        side * (edge - 0.26),
        0.24,
        edge - 0.76 - i * 0.48,
        0.21,
        0.127,
        0.426,
        i === 1 ? rust : concrete,
        CONCRETE,
      );
    }
    C(side * (edge - 0.55), 0.169, edge - 0.48, 0.184, 0.025, iron, VENT);
  }
  function fan(x, y, z, size) {
    B(x, y, z, size, 0.13, size, iron, PLATE);
    B(x, y + 0.091, z, size * 0.9, 0.05, size * 0.9, alum, FAN);
    for (const j of signs) {
      B(x + j * size * 0.46, y + 0.082, z, 0.04, 0.084, size, galvanized);
      B(x, y, z + j * size * 0.5, size * 0.92, 0.08, 0.028, alum, VENT);
    }
    for (let i = -2; i <= 2; i++)
      B(x + size * i * 0.14, y + 0.132, z, 0.012, 0.016, size * 0.68, iron);
  }
  function mast(x, y, z, h) {
    B(x, y + h * 0.5, z, 0.057, h, 0.057, iron);
    for (let i of [-1, 1]) {
      B(
        x + i * 0.12,
        y + 0.38 * h,
        z,
        0.043,
        h * 0.78,
        0.04,
        alum,
        0,
        i * 0.14,
      );
      B(x, y + h * (0.8 + i * 0.09), z, 0.45, 0.047, 0.048, alum);
    }
    B(x, y + h, z, 0.084, 0.073, 0.08, 0xff7d42);
  }
  function tank(x, z, r, h, tint) {
    C(x, 0.24 + h * 0.5, z, r, h, tint, SIDING);
    C(x, h + 0.26, z, r * 1.03, 0.12, iron);
    C(x, h + 0.35, z, r * 0.9, 0.073, light, PLATE);
    C(x, h + 0.43, z, r * 0.25, 0.13, iron);
    // Curved catwalk, vertical stays, access hatch and return pipe.
    const rim = r * 0.928;
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      const dx = Math.sin(a) * rim,
        dz = Math.cos(a) * rim;
      B(x + dx, h + 0.512, z + dz, 0.024, 0.355, 0.024, iron);
      for (let height of [0.513, 0.677]) {
        const mid = a + Math.PI / 14;
        B(
          x + Math.sin(mid) * rim * 0.976,
          h + height,
          z + Math.cos(mid) * rim * 0.976,
          rim * 0.456,
          0.022,
          0.021,
          height > 0.6 ? galvanized : iron,
          0,
          0,
          mid,
        );
      }
    }
    C(x + r * 0.5, h + 0.45, z, r * 0.14, 0.16, galvanized);
    C(x + r * 0.5, h + 0.545, z, r * 0.16, 0.035, rust);
    C(x + r + 0.105, h * 0.49 + 0.23, z, 0.057, h * 0.97, galvanized);
    for (let i = 0; i < 5; i++) {
      C(x + r + 0.105, 0.36 + h * 0.2 * i, z, 0.075, 0.044, rust);
      B(x + r, 0.36 + h * 0.2 * i, z, 0.244, 0.023, 0.071, iron);
    }
    add(
      cylGeo,
      x + r * 0.79,
      h + 0.183,
      z,
      0.055,
      r * 0.86,
      0.055,
      galvanized,
      0,
      Math.PI / 2,
    );
    for (let i of [0.12, 0.72])
      C(x, h * i + 0.24, z, r * 1.015, 0.086, i < 0.2 ? iron : stripe);
    for (let j of signs)
      B(x + j * 0.087, 0.24 + h * 0.5, z + r, 0.03, h, 0.032, iron);
    for (let i = 0; i < 8; i++)
      B(x, 0.27 + (h * i) / 8, z + r, 0.22, 0.031, 0.034, iron);
  }
  function shed(x, y, z, w, h, d, main = false) {
    let top = y + h;
    if (f !== 3) {
      const inset = w * 0.435,
        steps = Math.max(3, Math.ceil(w / 0.4));
      for (const side of signs) {
        const front = z + side * (d * 0.5 + 0.044);
        // Cills, mullions, roof flashing, drains and clamped downspouts.
        for (const dy of [0.238, 0.522])
          B(
            x,
            top - dy,
            front,
            0.855 * w,
            0.037,
            0.095,
            dy > 0.4 ? galvanized : iron,
          );
        for (let i = 0; i <= steps; i++) {
          const a = x + w * 0.824 * (i / steps - 0.5);
          B(a, top - 0.38, front, 0.032, 0.267, 0.046, trim);
          if (h > 1.18 && i % 2 === 0)
            B(a, y + (h - 0.36) * 0.5, front, 0.036, h - 0.53, 0.044, iron);
        }
        const end = x + side * (w * 0.5 + 0.038);
        for (let i = 0; i <= 5; i++)
          B(
            end,
            top - 0.38,
            z + d * 0.77 * (i / 5 - 0.5),
            0.055,
            0.265,
            0.025,
            trim,
          );
        B(end, top - 0.54, z, 0.107, 0.039, d * 0.8, galvanized);
        B(end, top - 0.034, z, 0.115, 0.075, d + 0.275, iron);
        B(x, top - 0.034, front, w + 0.167, 0.086, 0.111, galvanized);
        for (const j of signs) {
          const px = x + j * inset;
          C(px, y + h * 0.5, front + side * 0.044, 0.036, h, galvanized);
          for (const a of [0.17, 0.71, 0.91])
            C(px, y + h * a, front + side * 0.044, 0.049, 0.035, rust);
          B(px, y + 0.115, front + side * 0.094, 0.09, 0.105, 0.189, iron);
        }
        if (h > 0.95 && d > 1.69) {
          B(end, y + 0.42, z - 0.21, 0.268, 0.397, 0.621, galvanized, PLATE);
          B(
            end + side * 0.14,
            y + 0.431,
            z - 0.21,
            0.029,
            0.31,
            0.529,
            iron,
            VENT,
          );
          for (const dy of [0.18, 0.24]) {
            B(
              end + side * 0.041,
              y + dy,
              z,
              0.042,
              0.035,
              d * 0.83,
              galvanized,
            );
            for (let i = -2; i <= 2; i++)
              B(
                end + side * 0.041,
                y + dy,
                z + d * i * 0.175,
                0.065,
                0.07,
                0.027,
                iron,
              );
          }
        }
      }
    }
    P(
      x,
      y + h / 2,
      z,
      w,
      h,
      d,
      w * (f === 3 ? 0.79 : 0.994),
      d * (f === 3 ? 0.74 : 0.994),
      f === 2 || f === 3 ? concrete : paint,
      f === 1 || f === 4 || f === 7 ? SIDING : CONCRETE,
    );
    B(x, y + 0.1, z, w + 0.09, 0.2, d + 0.1, iron, CONCRETE);
    B(x, top - 0.16, z, w + 0.09, 0.22, d + 0.09, trim);
    B(x, top - 0.12, z, w + 0.11, 0.049, d + 0.11, stripe);
    for (let j of signs) {
      if (f !== 3) {
        B(x, top - 0.38, z + j * d * 0.5, w * 0.83, 0.255, 0.044, white, GLASS);
        B(x + j * 0.5 * w, top - 0.38, z, 0.044, 0.255, d * 0.78, white, GLASS);
      }
      for (let m of signs)
        B(
          x + j * w * 0.47,
          y + h / 2,
          z + m * d * 0.48,
          0.134,
          h,
          0.14,
          trim,
          SIDING,
        );
    }
    switch (f) {
      case 0: // broad chamfered eaves
        B(x, top + 0.04, z, w + 0.5, 0.132, d + 0.51, trim);
        P(
          x,
          top + 0.265,
          z,
          w + 0.47,
          0.351,
          d + 0.48,
          w * 0.79,
          d * 0.7,
          roof,
          ROOF,
        );
        B(x, top + 0.445, z, w * 0.8, 0.085, d * 0.72, alum, PLATE);
        for (let j of signs)
          B(
            x,
            top + 0.135,
            z + (j * (d + 0.42)) / 2,
            w + 0.48,
            0.05,
            0.118,
            stripe,
          );
        return top + 0.49;
      case 1: // segmented arched hangar
        for (let j = -3; j <= 3; j++) {
          let a = j * 0.36,
            r = d * 0.56;
          B(
            x,
            top - 0.12 + r * 0.66 * Math.cos(a),
            z + r * Math.sin(a),
            w + 0.2,
            0.103,
            r * 0.39,
            roof,
            SIDING,
            0,
            0,
            0.74 * a,
          );
        }
        for (let j of signs)
          B(
            x + j * w * 0.42,
            top + 0.147,
            z,
            0.21,
            0.52,
            d * 1.03,
            trim,
            PLATE,
          );
        B(x, top + 0.06, z, w, 0.46, d * 0.91, paint, SIDING);
        return top + d * 0.365;
      case 2: // stepped slab
        B(x, top + 0.07, z, w + 0.24, 0.18, d + 0.18, iron, CONCRETE);
        B(x, top + 0.2, z, w * 0.88, 0.11, d * 0.94, roof, PLATE);
        for (let j = 0; j < 4; j++)
          B(
            x + w * (j * 0.235 - 0.355),
            top + 0.29,
            z,
            0.13,
            0.15,
            d * 1.09,
            alum,
          );
        return top + 0.36;
      case 3: // earth berm and recessed top
        P(
          x,
          top + 0.105,
          z,
          w + 0.24,
          0.36,
          d + 0.21,
          w * 0.83,
          d * 0.81,
          trim,
          CONCRETE,
        );
        B(x, top + 0.319, z, w * 0.87, 0.093, d * 0.85, roof, CAMO);
        for (let j of signs)
          B(x + j * w * 0.39, top + 0.4, z, 0.21, 0.22, d * 0.83, iron);
        return top + 0.4;
      case 4: // canvas fly and gantry
        for (let j of signs) {
          B(
            x,
            top + 0.24,
            z + j * d * 0.295,
            w + 0.52,
            0.093,
            d * 0.67,
            roof,
            ROLL,
            0,
            0,
            j * 0.39,
          );
          for (let m of signs)
            B(
              x + j * (w * 0.5 + 0.16),
              y + h * 0.5,
              z + m * d * 0.55,
              0.061,
              h + 0.22,
              0.06,
              iron,
            );
        }
        B(x, top + 0.43, z, w + 0.64, 0.08, 0.072, iron);
        return top + 0.52;
      case 5: // cantilevered photovoltaic canopy
        B(x, top + 0.11, z, w + 0.29, 0.19, d + 0.19, light);
        for (let j of signs)
          B(
            x + j * w * 0.24,
            top + 0.36,
            z,
            w * 0.456,
            0.117,
            d * 0.94,
            white,
            SOLAR,
            0.21,
          );
        return top + 0.54;
      case 6: // sandstone parapets with rooftop machinery
        B(x, top + 0.04, z, w + 0.21, 0.16, d + 0.21, roof, SIDING);
        for (let j of signs) {
          B(
            x + j * w * 0.5,
            top + 0.23,
            z,
            0.135,
            0.29,
            d + 0.22,
            light,
            CONCRETE,
          );
          for (let m of signs)
            C(
              x + j * w * 0.47,
              top + 0.23,
              z + m * d * 0.48,
              0.15,
              0.55,
              roof,
              PLATE,
            );
        }
        return top + 0.22;
      default: // steep green twin pitched roof
        for (let j of signs) {
          B(
            x + j * w * 0.27,
            top + 0.28,
            z,
            w * 0.65,
            0.127,
            d + 0.58,
            roof,
            SIDING,
            -j * 0.48,
          );
          B(x + j * w * 0.56, top + 0.014, z, 0.08, 0.095, d + 0.64, iron);
        }
        B(x, top + 0.58, z, 0.13, 0.135, d + 0.62, light);
        return top + 0.56;
    }
  }
  function annex(x, z, y) {
    switch (f) {
      case 0:
        mast(x, y, z, 1.62);
        break;
      case 1:
        C(x, y + 0.12, z, 0.54, 0.24, iron);
        add(sphere, x, y + 0.27, z, 0.61, 0.61, 0.61, 0xe3e2d6, PLATE);
        break;
      case 2:
        for (let j of signs) {
          C(x + j * 0.24, y + 0.57, z, 0.16, 1.22, iron, ROLL);
          C(x + j * 0.24, y + 1.07, z, 0.18, 0.13, roof);
        }
        break;
      case 3:
        B(x, y + 0.27, z, 0.91, 0.54, 0.8, trim, CAMO);
        B(x, y + 0.61, z, 1.06, 0.15, 0.92, iron);
        break;
      case 4:
        C(x, y + 0.42, z, 0.38, 0.8, trim);
        C(x, y + 0.91, z, 0.57, 0.43, light, SIDING);
        C(x, y + 1.18, z, 0.61, 0.12, roof);
        break;
      case 5:
        B(x, y + 0.31, z, 1.1, 0.6, 0.89, white, GLASS);
        B(x, y + 0.69, z, 1.4, 0.13, 1.1, light);
        break;
      case 6:
        C(x, y + 0.18, z, 0.51, 0.37, roof);
        add(sphere, x, y + 0.35, z, 0.52, 0.46, 0.52, light);
        B(x, y + 0.89, z, 0.055, 0.35, 0.055, iron);
        break;
      case 7:
        B(x, y + 0.39, z, 0.79, 0.76, 0.81, paint, SIDING);
        P(x, y + 0.93, z, 1.16, 0.37, 1.17, 0.27, 0.21, roof, ROOF);
        break;
    }
  }
  if (hq) {
    let h = shed(-0.48, 0.16, -0.29, 4.34, 1.29 * H, 3.41, true);
    let offset = [0, 0.35, -0.48, -0.13, 0.61, -0.52, 0.13, 0.68][f];
    let top = shed(
      -0.48 + offset,
      h,
      -0.58,
      f === 2 ? 2.95 : 2.32,
      1.07 * H,
      1.71,
      true,
    );
    annex(-0.48 + offset, -0.55, top);
    // Roof service deck. The upper floor is set back behind the railing.
    B(-0.46, h + 0.054, 0.889, 3.58, 0.122, 0.859, galvanized, DECK);
    for (let i = 0; i < 8; i++) {
      const a = -1.92 + i * 0.417;
      B(a, h + 0.115, 0.89, 0.032, 0.04, 0.83, iron);
      B(a, h - 0.065, 1.215, 0.056, 0.354, 0.28, trim, 0, 0, 0, -0.62);
    }
    for (let j of signs) {
      const end = -0.46 + j * 1.7;
      for (let a = 0; a < 4; a++)
        B(end, h + 0.238, 0.484 + a * 0.268, 0.024, 0.355, 0.022, iron);
      B(end, h + 0.402, 0.892, 0.031, 0.034, 0.874, galvanized);
      B(
        0.26 + j * 0.776,
        0.712,
        2.43,
        0.031,
        0.033,
        0.78,
        galvanized,
        0,
        0,
        0,
        0.34,
      );
      for (let i = 0; i < 3; i++)
        B(
          0.26 + j * 0.776,
          0.45 + 0.074 * i,
          2.68 - i * 0.226,
          0.036,
          0.422,
          0.037,
          iron,
        );
      B(0.27 + j * 0.49, 1.238, 2.388, 0.201, 0.053, 0.072, 0xffde93);
      B(0.27 + j * 0.49, 1.282, 2.389, 0.243, 0.048, 0.103, iron);
    }
    for (let i = 0; i < 3; i++) {
      const a = -0.8 + i * 0.49 + offset;
      B(a, h + 0.282, 0.37, 0.428, 0.377, 0.184, galvanized, PLATE);
      B(a, h + 0.299, 0.477, 0.306, 0.215, 0.051, iron, VENT);
    }
    B(-0.47 + offset, top + 0.035, -1.033, 1.627, 0.117, 0.196, iron, PLATE);
    for (let j of signs) {
      B(
        -0.47 + offset + j * 0.7,
        top + 0.148,
        -1.017,
        0.252,
        0.217,
        0.428,
        galvanized,
        VENT,
      );
      C(-0.47 + offset + j * 0.7, top + 0.286, -1, 0.098, 0.059, iron);
    }
    let wing = shed(-1.52, 0.16, 1.82, 2.31, 0.97 * H, 1.39);
    fan(-1.64, wing + 0.083, 1.84, 0.72);
    B(0.26, 0.714, 1.68, 1.26, 1.08, 0.62, iron, ROLL);
    B(0.26, 1.36, 1.91, 1.56, 0.147, 0.96, stripe, PLATE);
    for (let i = 0; i < 4; i++)
      B(
        0.26,
        0.192 + 0.061 * i,
        2.69 - i * 0.167,
        1.57,
        0.11,
        0.18,
        alum,
        CONCRETE,
      );
    let tx = 2.11,
      tz = -1.42;
    let tower = shed(tx, 0.16, tz, 1.07, 1.86 * H, 1.12);
    mast(tx, tower, tz, 2.22);
    B(tx + 0.42, tower + 1.74, tz, 0.89, 0.54, 0.034, team);
    for (let j of signs)
      B(0.28 + j * 0.602, 0.76, 2.09, 0.096, 1.16, 0.095, iron);
    for (let j of signs) {
      B(tx + j * 0.172, 1.3, tz + 0.644, 0.046, 2.13, 0.046, iron);
      B(tx + j * 0.38, 1.234, tz + 0.65, 0.051, 2.04, 0.052, trim);
    }
    for (let i = 0; i < 11; i++)
      B(tx, 0.319 + 0.181 * i, tz + 0.66, 0.371, 0.037, 0.047, alum);
    for (let i = 0; i < 8; i++)
      B(-1.83 + 0.39 * i, h + 0.168, 1.32, 0.037, 0.34, 0.033, iron);
    for (let y of [0.18, 0.33]) B(-0.49, h + y, 1.32, 2.81, 0.029, 0.034, iron);
    B(0.23, 1.09, 2, 0.87, 0.168, 0.075, alum, STENCIL);
    B(-0.5 + offset, h + 0.44, 0.287, 0.67, 0.27, 0.041, trim, STENCIL);

    for (let j of signs)
      B(tx + 0.18, tower + 1.76, tz + j * 0.022, 0.13, 0.15, 0.016, 0xf9d596);
    for (let i = 0; i < 2; i++) {
      B(1.91, 0.56, 0.15 + i * 0.86, 1.34, 0.8, 0.74, paint, SIDING);
      fan(1.91, 1.02, 0.15 + i * 0.86, 0.64);
    }
    B(1.96, 0.22, 2.42, 1.69, 0.09, 0.27, white, HAZARD);
  } else if (k === 13) {
    let y = shed(-0.21, 0.18, -0.37, 3.02, 1.62 * H, 2.46);
    B(-0.18, 0.83, 0.89, 2.4, 1.28, 0.17, iron);
    for (let j of signs) {
      B(-0.18 + j * 0.568, 0.8, 1.015, 1.02, 1.2, 0.11, light, ROLL);
      B(-0.18 + j * 0.568, 0.28, 1.07, 1.02, 0.15, 0.07, white, HAZARD);
      B(-0.18 + j * 0.568, 1.49, 1.1, 0.9, 0.085, 0.14, amber);
    }
    B(-0.21, y + 0.07, -0.36, 1.52, 0.09, 1.51, alum);
    for (let j = 0; j < 2; j++)
      B(-0.21, y + 0.133, -0.36, j ? 0.27 : 1.14, 0.065, j ? 1.14 : 0.27, team);
  } else if (k === 11) {
    P(0, 1.07, 0, 2.18, 1.8, 2.18, 1.04, 1.04, paint, CONCRETE);
    let y = shed(0, 1.97, 0, 1.84, 0.89, 1.82);
    mast(-0.5, y, -0.34, 1.16);
    for (let j of signs)
      for (let m of signs)
        B(
          j * 1.38,
          0.48,
          m * 1.37,
          0.95,
          0.64,
          0.46,
          trim,
          CAMO,
          0,
          j * m * 0.76,
        );
  } else {
    let y = shed(-0.64, 0.16, 0, 2.13, 1.25 * H, 2.78);
    for (let j of signs) {
      B(0.72, 0.64, 1.15 + j * 0.14, 1.64, 0.09, 0.113, alum);
      C(1.47, 0.45, 1.15 + j * 0.14, 0.066, 0.47, alum);
    }
    for (let i of signs) {
      fan(-0.67, y + 0.07, i * 0.62, 0.98);
      let height = (i === 1 ? 2.27 : 2.89) * H;
      C(1.08, height * 0.5 + 0.2, 0.74 * i, 0.455, height, trim, SIDING);
      C(1.08, height + 0.193, 0.74 * i, 0.518, 0.18, iron);
      C(1.08, height + 0.3, 0.74 * i, 0.418, 0.05, black);
      for (let j of [0, 1])
        C(1.08, height - j * 0.27, 0.74 * i, 0.463, 0.117, j ? alum : team);
    }
  }
  // Shared identity marker on the front apron, sized for the tactical camera.
  for (let j of signs)
    B(j * (edge - 0.55), 0.241, edge - 0.18, 0.73, 0.19, 0.16, team);
}

function vessel(
  { box: B, can: C, slope: P, add },
  f,
  k,
  team,
  g,
  material,
  fit,
) {
  const [a, b, roof, l] = colors[f],
    large = k === 24 || k === 51,
    L =
      (k === 51
        ? fit.shape === "compact"
          ? 6.6
          : fit.shape === "rack"
            ? 8.7
            : 8.5
        : large
          ? 5.48 * (fit?.id === "m" ? 0.94 : 1)
          : 3.83 * (fit?.id === "a" ? 1.06 : 1)) *
      [1, 0.98, 1.05, 0.91, 0.97, 1.07, 1, 0.94][f],
    d =
      k === 51
        ? fit.shape === "compact"
          ? 1.51
          : 1.83
        : (large ? 1.49 : 1.18) * (fit?.id === "a" ? 1.12 : 1);
  // Continuous hull with a tapered bow and a narrow painted waterline.
  const contours = [
    [-0.49, 0.32],
    [-0.465, 0.43],
    [-0.33, 0.49],
    [0.15, 0.5],
    [0.31, 0.437],
    [0.416, 0.286],
    [0.509, 0.038],
  ];
  const hullColor = [
    0x4f6669, 0x526775, 0x555f5d, 0x4f5a56, 0x575f64, 0x536571, 0x53656b,
    0x566363,
  ][f];
  for (let i = 0; i < contours.length - 1; i++) {
    const [x0, w0] = contours[i],
      [x1, w1] = contours[i + 1];
    for (let [y0, y1, bot, top, c, tex] of [
      [-0.055, 0.124, 0.74, 0.91, 0x804534, PLATE],
      [0.124, 0.528, 0.91, 1, hullColor, PLATE],
      [0.528, 0.567, 1, 1, b, PLATE],
      [0.567, 0.61, 1, 1, iron, DECK],
    ]) {
      const g = boxGeo.clone(),
        p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const left = p.getX(j) < 0,
          low = p.getY(j) < 0;
        p.setXYZ(
          j,
          (left ? x0 : x1) * L,
          low ? y0 : y1,
          Math.sign(p.getZ(j)) * (left ? w0 : w1) * d * (low ? bot : top),
        );
      }
      g.computeVertexNormals();
      add(g, 0, 0, 0, 1, 1, 1, c, tex);
    }
    const len = Math.hypot(L * (x1 - x0), d * (w1 - w0));
    for (const side of signs) {
      const rot = -side * Math.atan2(d * (w1 - w0), L * (x1 - x0));
      for (let y of [0.703, 0.832])
        B(
          (x0 + x1) * L * 0.5,
          y,
          side * d * (w0 + w1) * 0.49,
          len,
          0.016,
          0.018,
          alum,
          0,
          0,
          rot,
        );
      let steps = Math.ceil(len / 0.34);
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        B(
          L * (x0 + (x1 - x0) * t),
          0.72,
          side * d * (w0 + (w1 - w0) * t) * 0.98,
          0.019,
          0.231,
          0.019,
          alum,
        );
      }
    }
  }
  const kit = fit?.systems;
  if (kit) {
    // Add actual deck fittings to the hull, at the same sockets used in flight.
    if (kit.mount === "D" || kit.mount === "M" || kit.mount === "P") {
      if (k !== 51 || kit.vertical)
        for (const sign of signs) {
          const x = k === 51 ? -0.84 : -1.06,
            y = k === 51 ? 1.34 : 1.06;
          for (let j = 0; j < 2; j++) {
            const z = sign * (k === 51 ? 0.56 : 0.39);
            B(x, y + j * 0.145, z, 0.63, 0.129, 0.184, iron, PLATE, 0.27);
            B(
              x + 0.321,
              y + 0.082 + j * 0.145,
              z,
              0.04,
              0.12,
              0.175,
              black,
              VENT,
              0.27,
            );
          }
        }
    }
    if (k === 24 && kit.vertical) {
      B(0.861, 0.795, 0, 0.49, 0.092, 0.94, iron, DECK);
      for (let i = 0; i < 3; i++)
        for (let j = -2; j <= 2; j++)
          B(0.71 + i * 0.15, 0.851, j * 0.17, 0.129, 0.036, 0.139, alum, PLATE);
    }
    if (kit.sub === "B") {
      for (const sign of signs) {
        C(1.1, 0.844, sign * 0.51, 0.151, 0.33, iron);
        for (let j = -1; j <= 1; j++)
          for (let i = 0; i < 2; i++)
            B(
              1.1,
              1 + i * 0.09,
              sign * 0.51 + j * 0.079,
              0.37,
              0.072,
              0.072,
              black,
              PLATE,
              0.63,
            );
      }
    }
    if (kit.mount === "P") {
      C(-1.89, 0.79, 0, 0.164, 0.29, iron);
      B(-1.89, 1.02, 0, 0.34, 0.24, 0.42, alum, PLATE, -0.24);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          B(-2.06, 1.04 + i * 0.07, j * 0.108, 0.02, 0.055, 0.068, black);
    }
    if (kit.rail) {
      const railX = kit.mount === "R" ? 1.69 : -1.89;
      C(railX, 0.84, 0, 0.162, 0.44, iron);
      B(railX, 1.14, 0, 0.54, 0.07, 0.071, alum, PLATE, 0.35);
      B(railX, 1.21, 0, 0.78, 0.081, 0.078, white, PLATE, 0.35);
    }
  }
  if (k === 51) {
    destroyer(B, P, C, L, team, f, g, material, fit);
    return;
  }
  for (let s of signs) {
    for (let i = 0; i < 5; i++) {
      B((i - 2) * L * 0.061, 1.31, s * d * 0.379, 0.021, 0.306, 0.021, l);
    }
    for (let i = 0; i < 6; i++) {
      B(
        (i - 2.5) * L * 0.051 - 0.16,
        0.928,
        s * d * 0.385,
        0.086,
        0.079,
        0.047,
        black,
      );
    }
    for (let i = 0; i < 4; i++)
      B(-0.92 + i * 0.146, 0.619, s * d * 0.363, 0.114, 0.023, 0.037, white);
    for (let i = 0; i < 4; i++)
      B(-0.398 + i * 0.182, 1.522, d * s * 0.42, 0.119, 0.06, 0.034, alum);
    for (let x of [-0.29, 0.31])
      C(x * L, 0.683, s * d * 0.326, 0.045, 0.14, iron);
    B(-0.067, 1.588, s * d * 0.231, 0.119, 0.062, 0.122, alum);
    B(-L * 0.19, 0.71, s * d * 0.312, 0.45, 0.28, 0.18, amber, PLATE);
  }
  P(-0.17, 0.96, 0, L * 0.38, 0.76, d * 0.79, L * 0.26, d * 0.66, a, PLATE);
  B(-0.1, 1.31, 0, L * 0.289, 0.3, d * 0.755, white, GLASS);
  B(-0.1, 1.512, 0, L * 0.31, 0.109, d * 0.825, l, PLATE);
  B(-0.1, 1.587, 0, 0.46, 0.044, d * 0.796, team);
  C(-0.38, 1.99, 0, 0.05, 0.96, iron);
  B(-0.38, 2.35, 0, 0.09, 0.069, 0.87, alum);
  // Aft braces and a rotating surface-search array, bridge glazing and windscreen dividers.
  for (const s of signs) {
    B(-0.38, 1.93, 0.168 * s, 0.038, 0.81, 0.046, iron, 0, 0, 0, -s * 0.374);
    B(-0.35, 1.88, 0.347 * s, 0.069, 0.53, 0.041, alum);
    B(-0.35, 2.138, 0.347 * s, 0.066, 0.13, 0.061, s > 0 ? 0xbe392c : 0x208a55);
    B(0.14, 1.605, 0.33 * s, 0.14, 0.086, 0.094, black, PLATE);
    C(-0.6, 1.806, 0.22 * s, 0.059, 0.46, alum);
    for (let j = 0; j < 6; j++)
      B(
        (j - 2.5) * L * 0.045 - 0.1,
        1.318,
        s * d * 0.38,
        0.037,
        0.295,
        0.035,
        iron,
      );
    for (let j = 0; j < 5; j++)
      B(
        -L * 0.32 + j * 0.123,
        0.9,
        0.3 * s,
        0.087,
        0.103,
        0.24,
        iron,
        VENT,
        0.27,
      );
  }
  const antenna = batch(material);
  antenna.box(0, 0, 0, 0.45, 0.12, 0.066, iron, 1);
  antenna.box(0.06, 0.081, 0, 0.091, 0.153, 0.73, l, 2);
  antenna.box(0.089, 0.176, 0, 0.086, 0.044, 0.777, alum);
  const sweep = antenna.mesh();
  sweep.name = "scanner";
  sweep.position.set(-0.38, 2.483, 0);
  g.add(sweep);
  const gun = batch(material);
  gun.slope(0, 0.11, 0, 0.53, 0.287, 0.429, 0.351, 0.295, a, 1, -0.086);
  gun.box(0.408, 0.118, 0, 0.774, 0.058, 0.058, iron, 1, 0.145);
  gun.box(0.364, 0.115, 0, 0.222, 0.077, 0.078, alum, 1, 0.145);
  gun.box(0.78, 0.17, 0, 0.104, 0.075, 0.075, black);
  const mount = gun.mesh();
  mount.name = "bowGun";
  const perry = kit?.mount === "R",
    gunX = large ? (perry ? -1.79 : 1.72) : 1.012;
  mount.position.set(gunX, large ? 0.947 : 0.712, 0);
  mount.scale.setScalar(
    kit?.mm && kit.mm <= 30 ? 0.52 : large ? (kit?.mm >= 100 ? 1 : 0.84) : 0.78,
  );
  g.add(mount);
  if (large) {
    P(-1.27, 1, 0, 0.54, 0.9, 0.71, 0.39, 0.56, b, SIDING, -0.18);
    B(-1.44, 1.501, 0, 0.423, 0.164, 0.59, black, VENT);
    C(gunX, 0.779, 0, 0.34, 0.36, a, PLATE);
    if (!perry) {
      // Keep the stern clear for the flight deck on VLS frigates.
      B(-1.978, 0.72, 0, 0.82, 0.045, 0.94, iron, DECK);
      for (const sign of signs)
        B(-1.978, 0.75, sign * 0.29, 0.69, 0.018, 0.027, alum);
    }
  } else {
    B(-1.09, 0.771, 0, 0.63, 0.34, 0.742, trimColor(f), DECK);
    C(1.012, 0.662, 0, 0.221, 0.124, a, PLATE);
  }
}
function trimColor(f) {
  return colors[f][1];
}
function outpost({ box: B, can: C, slope: P, add }, f, k, team, g, material) {
  const [a, b, roof, l] = colors[f];
  if (k === 20) {
    P(0, 0.584, 0, 2.12, 1.17, 0.88, 1.989, 0.61, concrete, CONCRETE);
    B(0, 1.214, 0, 2.07, 0.121, 0.77, iron);
    for (let j of signs) B(j * 0.897, 0.67, 0, 0.195, 1.34, 0.89, b, PLATE);
    B(0, 0.93, 0.373, 0.67, 0.16, 0.064, team);
    return;
  }
  if (k === 18) {
    B(0, 0.39, -1.36, 5, 0.78, 2.13, concrete, PAVING);
    for (let s of signs) {
      B(s * 2, 0.41, 1.06, 0.84, 0.82, 3.44, iron, DECK);
      for (let i = 0; i < 5; i++)
        C(s * 2.28, 0.43, i * 0.656 - 0.119, 0.138, 1.15, black);
      B(s * 2, 0.891, 1.222, 0.47, 0.065, 2.71, white, HAZARD);
      B(s * 2, 2.04, 0.34, 0.271, 2.67, 0.38, amber, PLATE);
      B(s * 2, 3.46, 0.34, 0.39, 0.33, 0.438, team);
    }
    for (let i = 0; i < 12; i++) {
      const x = -2.07 + i * 0.374;
      B(x, 3.461, 0.515, 0.042, 0.376, 0.044, iron);
      if (i < 11)
        B(
          x + 0.186,
          3.427,
          0.518,
          0.041,
          0.506,
          0.042,
          alum,
          0,
          (i % 2 ? 1 : -1) * 0.812,
        );
    }
    B(0, 3.638, 0.514, 4.253, 0.039, 0.045, iron);
    for (const s of signs) {
      for (let i = 0; i < 5; i++) {
        C(s * 1.716, 0.96, 0.16 + i * 0.539, 0.074, 0.23, black);
        C(s * 1.716, 1.09, 0.16 + i * 0.539, 0.107, 0.05, alum);
      }
      for (let i = 0; i < 14; i++)
        B(s * 2.009, 0.99 + i * 0.151, 0.556, 0.32, 0.028, 0.061, iron);
    }
    B(0, 3.28, 0.34, 4.52, 0.339, 0.325, amber, SIDING);
    B(0.52, 3, 0.34, 0.66, 0.334, 0.446, iron);
    C(0.52, 2.48, 0.34, 0.032, 0.94, black);
    B(-0.71, 1.37, -1.47, 2.26, 1.198, 1.46, a, SIDING);
    B(-0.71, 1.71, -0.72, 2.06, 0.26, 0.084, white, GLASS);
    B(-0.71, 2, -1.47, 2.47, 0.138, 1.67, roof, PLATE);
    return;
  }
  B(0, 0.09, 0, 4.08, 0.18, 4.08, concrete, PAVING);
  if (k === 19) {
    B(0, 0.68, 0, 2.99, 1.02, 2.81, a, CONCRETE);
    B(0, 1.211, 0, 3.1, 0.174, 2.92, b);
    C(0, 1.69, 0, 0.41, 0.84, iron, ROLL);
    C(0, 2.12, 0, 0.619, 0.152, team);
    let array = batch(material);
    array.box(0, 0.71, 0, 0.252, 1.52, 2.79, alum, SOLAR, 0, 0, 0);
    for (let s of signs)
      array.box(0.16, 0.72, s * 1.379, 0.111, 1.54, 0.089, alum);
    let top = array.mesh();
    top.name = "array";
    top.position.y = 2.19;
    g.add(top);
  } else if (k === 21) {
    P(0, 0.685, 0, 3.61, 1.07, 3.16, 2.81, 2.54, concrete, CONCRETE);
    B(0, 1.29, 0, 2.71, 0.28, 2.45, black);
    P(0, 1.587, 0, 3.21, 0.34, 2.98, 2.76, 2.55, a, CAMO);
    for (let s of signs)
      for (let m of signs)
        B(s * 1.286, 1.32, m * 1.117, 0.36, 0.45, 0.324, iron);
    B(0, 1.772, 0, 0.42, 0.036, 2.18, team);
  } else {
    C(0, 0.382, 0, 1.63, 0.44, iron, PLATE);
    C(0, 0.831, 0, 1.04, 0.492, a, ROLL);
    for (let s of signs) {
      B(0, 1.49, s * 0.76, 1.86, 0.614, 0.59, b, PLATE, 0.52);
      B(0.48, 1.797, s * 0.76, 0.24, 0.646, 0.62, team, 0, 0.52);
    }
    C(0, 1.43, 0, 0.274, 0.941, iron);
    add(sphere, 0, 1.99, 0, 0.46, 0.35, 0.46, alum);
  }
}

function constructionRig({ box: B, can: C, slope: P, wheel }, f, team) {
  const [paint, trim, roof, light] = colors[f];
  B(-0.1, 0.59, 0, 4.5, 0.28, 1.79, iron, PLATE);
  B(-0.69, 1.22, 0, 3.03, 1.07, 1.71, paint, SIDING);
  B(-0.69, 1.8, 0, 3.09, 0.13, 1.78, trim, PLATE);
  B(1.59, 1.16, 0, 1.35, 1.11, 1.75, paint, PLATE);
  P(1.52, 1.73, 0, 1.39, 0.65, 1.78, 1.03, 1.65, white, GLASS, -0.14);
  B(1.39, 2.087, 0, 1.19, 0.127, 1.819, roof, PLATE);
  B(2.285, 1.04, 0, 0.082, 0.432, 1.46, iron, VENT);
  B(2.34, 0.694, 0, 0.15, 0.175, 1.92, alum, HAZARD);
  B(-0.87, 1.95, 0, 2.69, 0.227, 1.24, paint, DECK);
  for (let j of signs) {
    for (let x of [-1.81, -0.99, 0.55, 1.74]) {
      const finish = wheel(x, 0.416, 0.412);
      C(x, 0.416, j * 0.887, 0.412, 0.311, black, RUBBER, Math.PI / 2);
      C(x, 0.416, j * 1.051, 0.236, 0.048, iron, PLATE, Math.PI / 2);
      C(x, 0.416, j * 1.083, 0.097, 0.074, alum, PLATE, Math.PI / 2);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        B(
          x + 0.4 * Math.cos(a),
          0.416 + 0.4 * Math.sin(a),
          j * 0.887,
          0.036,
          0.089,
          0.32,
          black,
          RUBBER,
          a,
        );
      }
      finish();
    }
    B(-0.68, 1.432, j * 0.87, 3, 0.143, 0.067, team);
    B(-0.764, 1.007, j * 0.89, 1.46, 0.37, 0.088, trim, VENT);
    for (let x of [-2.13, -1.51, -0.113, 0.739])
      B(x, 1.273, j * 0.906, 0.084, 1.055, 0.063, alum);
    B(1.19, 2.22, j * 0.603, 0.298, 0.146, 0.18, amber);
    B(2.334, 0.914, j * 0.694, 0.08, 0.146, 0.217, 0xffedbb);
    B(-0.99, 2.17, j * 0.387, 2.44, 0.206, 0.231, amber, PLATE);
    B(-1.241, 2.309, j * 0.387, 1.883, 0.088, 0.118, alum);
    C(0.93, 1.6, j * 0.987, 0.078, 1.42, iron);
    C(-2.12, 0.774, j * 0.704, 0.124, 0.91, alum);
    B(-2.12, 0.324, j * 0.722, 0.339, 0.116, 0.32, iron, HAZARD);
  }
  B(-0.92, 2.26, 0, 0.513, 0.142, 0.912, team, PLATE);
  B(-0.92, 2.34, 0, 0.414, 0.026, 0.73, white, STENCIL);
}

// The three deck groups follow the tapered hull. Local +X points forward.
function destroyer(B, P, C, L, team, f, g, material, fit) {
  const steel = [
    0x899eaa, 0x8999a4, 0x829594, 0x88918f, 0x8a949b, 0x8b9ba5, 0x8a989b,
    0x89959d,
  ][f];
  const shape = fit.shape;
  const korean = fit.nation === 18,
    chinese = fit.nation === 0;
  const british = fit.nation === 8,
    french = fit.nation === 9 || fit.nation === 5;
  const aegis = shape === "array";
  const tower =
    shape === "dome"
      ? 0.94
      : shape === "tower"
        ? 0.74
        : shape === "rack"
          ? 0.39
          : 0.53;
  const compact = shape === "compact";
  const bridgeW = compact ? 1.1 : aegis ? 1.63 : 1.47;
  const bridgeY = compact ? 1.42 : aegis ? 1.69 : 1.58;
  const glass = 0x274452,
    trim = 0x536572;
  // Foredeck and aft vertical launch cells.
  function cells(x, y, n) {
    B(x, y, 0, n * 0.19 + 0.06, 0.056, 1.16, black, DECK);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 6; j++)
        B(
          x + (i - (n - 1) / 2) * 0.19,
          y + 0.04,
          (j - 2.5) * 0.187,
          0.158,
          0.03,
          0.151,
          (i + j) % 3 ? steel : trim,
          PLATE,
        );
  }
  if (fit.systems ? !fit.systems.vertical : shape === "rack") {
    for (const sign of signs)
      for (let i = 0; i < 2; i++) {
        B(
          1.65,
          0.85 + i * 0.17,
          sign * (0.41 + i * 0.105),
          0.94,
          0.18,
          0.18,
          trim,
          PLATE,
          0.32,
        );
        B(
          2.1,
          1 + i * 0.17,
          sign * (0.41 + i * 0.105),
          0.1,
          0.16,
          0.17,
          black,
          VENT,
          0.32,
        );
      }
  } else cells(L * 0.219, 0.647, fit.count >= 6 ? 5 : 3);

  P(-0.4, 0.841, 0, 3.69, 0.48, 1.59, 3.45, 1.36, steel, PLATE);
  P(0.55, 1.285, 0, 1.71, 0.466, 1.445, 1.3, 1.19, steel, PLATE, -0.08);
  P(
    0.49,
    bridgeY,
    0,
    1.31,
    0.169,
    bridgeW * 0.88,
    1.45,
    bridgeW * 0.95,
    glass,
    GLASS,
    0.054,
  );
  B(0.53, bridgeY + 0.113, 0, 1.51, 0.062, bridgeW, alum, DECK);
  for (const s of signs) {
    B(0.53, bridgeY + 0.15, s * bridgeW * 0.47, 1.5, 0.045, 0.092, team);
    for (let i = 0; i < 5; i++)
      B(
        0.05 + i * 0.245,
        bridgeY,
        s * bridgeW * 0.46,
        0.027,
        0.174,
        0.052,
        steel,
      );
    B(0.64, 1.29, s * 0.684, 0.43, 0.306, 0.058, trim, PLATE, 0, 0, -s * 0.235);
    B(-0.32, 0.849, s * 0.748, 0.84, 0.19, 0.078, trim, VENT);
    B(-1.194, 0.851, s * 0.749, 0.74, 0.14, 0.091, team);
    B(-0.31, 1.16, s * 0.587, 0.65, 0.162, 0.191, 0xc57a3b, PLATE);
    for (const x of [-0.59, -0.085])
      B(x, 1.193, s * 0.589, 0.032, 0.139, 0.21, iron);
    C(-0.09, 1.84, 0.495 * s, 0.102, 0.221, white);
    B(0.92, 1.793, 0.561 * s, 0.069, 0.123, 0.075, s > 0 ? 0xd93224 : 0x1da06a);
    B(-0.7, 0.405, s * 0.894, 1.83, 0.107, 0.04, team);
    B(L * 0.327, 0.664, s * 0.47, 0.215, 0.076, 0.093, alum);
    C(L * 0.42, 0.66, s * 0.199, 0.052, 0.094, iron);
  }
  for (let i = -2; i <= 2; i++)
    B(1.213, bridgeY, i * 0.227, 0.062, 0.187, 0.028, steel, 0, -0.49);
  P(
    0.36,
    1.78 + tower * 0.5,
    0,
    0.69,
    tower,
    0.745,
    0.408,
    0.405,
    steel,
    PLATE,
    -0.061,
  );
  const top = 1.8 + tower + (british ? 0.46 : 0);
  if (aegis) {
    P(0.63, 1.44, 0, 1.51, 0.59, 1.62, 1.32, 1.36, steel, PLATE);
    for (const sign of signs) {
      B(
        0.68,
        1.46,
        sign * 0.809,
        0.53,
        0.44,
        0.05,
        0x566e7c,
        PLATE,
        0,
        0,
        -sign * 0.13,
      );
      B(
        -0.16,
        1.12,
        sign * 0.772,
        0.53,
        0.37,
        0.05,
        0x566e7c,
        PLATE,
        0,
        0,
        sign * 0.12,
      );
    }
    if (korean) P(-1.52, 1.24, 0, 1.57, 0.47, 1.61, 1.39, 1.37, steel, PLATE);
  }
  if (british)
    P(0.3, top - 0.47, 0, 0.65, 0.95, 0.65, 0.3, 0.3, steel, PLATE, -0.12);
  if (french) {
    P(-1.31, 1.83, 0, 0.57, 0.92, 0.68, 0.31, 0.31, steel, PLATE, -0.12);
    B(-1.43, 2.31, 0, 0.12, 0.27, 0.79, trim, VENT, 0, 0.2);
    C(-1.43, 2.54, 0, 0.026, 0.28, iron);
  }
  if (chinese)
    P(-0.32, 1.21, 0, 0.47, 0.61, 1.05, 0.42, 0.84, steel, PLATE, -0.12);

  if (shape === "array" || shape === "tower") {
    for (const sign of signs) {
      B(
        0.43,
        1.38,
        sign * 0.637,
        0.52,
        0.38,
        0.055,
        0x727f85,
        PLATE,
        0,
        0,
        -0.11 * sign,
      );
      B(
        0.85,
        1.89,
        sign * 0.227,
        0.058,
        0.3,
        0.37,
        0x697a83,
        PLATE,
        0,
        sign * 0.4,
      );
    }
  }
  if (shape === "dome" && !british) {
    C(0.29, top + 0.14, 0, 0.32, 0.28, 0xd6dfdf);
    P(0.29, top + 0.33, 0, 0.57, 0.19, 0.57, 0.16, 0.16, 0xd6dfdf, PLATE);
  }
  B(0.29, top, 0, 0.47, 0.067, 1.013, trim);
  for (let s of signs) {
    B(
      0.348,
      1.99,
      0.299 * s,
      0.342,
      0.247,
      0.042,
      trim,
      PLATE,
      0,
      0,
      -s * 0.295,
    );
    C(0.31, top + 0.16, 0.455 * s, 0.013, 0.33, iron);
  }
  C(0.297, top + 0.14, 0, 0.065, 0.441, iron);
  const scan = batch(material);
  if (british) {
    const radome = new T.SphereGeometry(1, 16, 12);
    scan.add(radome, 0, 0.02, 0, 0.33, 0.29, 0.33, 0xd4dce0, PLATE);
    scan.box(0, 0.03, 0, 0.34, 0.19, 0.05, trim, VENT);
  } else {
    scan.box(0, 0, 0, 0.086, 0.205, f === 2 ? 1.1 : 0.874, trim, VENT);
  }
  if (!british) scan.box(0, 0.113, 0, 0.098, 0.036, 0.9, alum);
  scan.can(0, 0.252, 0, 0.017, 0.28, black);
  const radar = scan.mesh();
  radar.name = "scanner";
  radar.position.set(0.297, top + 0.37 + (shape === "dome" ? 0.2 : 0), 0);
  g.add(radar);
  for (const x of compact || chinese
    ? [-0.76]
    : french
      ? [-0.58, -1.04]
      : [-0.441 - fit.rake, -0.995 - fit.rake]) {
    P(
      x,
      1.417,
      0,
      chinese ? 0.68 : 0.436,
      0.709,
      0.889,
      0.34,
      0.704,
      steel,
      SIDING,
      -0.148 - fit.rake,
    );
    B(x - 0.155, 1.813, 0, chinese ? 0.57 : 0.381, 0.141, 0.725, black, VENT);
    for (let s of signs) C(x - 0.167, 1.9, s * 0.176, 0.136, 0.089, iron, VENT);
  }
  P(-1.945, 1.219, 0, 1.024, 0.522, 1.38, 0.83, 1.183, steel, PLATE);
  B(-2.433, 0.967, 0, 0.044, 0.584, 0.904, trim, ROLL, 0, -0.0);
  B(-2.442, 1.332, 0, 0.062, 0.067, 0.93, team);
  if (fit.systems?.rail && fit.systems?.sub === "B") {
    // Aft gun mount gives gun/missile destroyers a second turret silhouette.
    C(-1.917, 1.57, 0, 0.27, 0.14, trim, PLATE);
    P(-1.917, 1.77, 0, 0.55, 0.31, 0.42, 0.32, 0.29, steel, PLATE);
    for (const side of signs)
      B(-2.37, 1.8, side * 0.075, 0.65, 0.085, 0.085, iron, PLATE, -0.12);
  } else if (!compact && fit.systems?.vertical !== false)
    cells(-1.917, korean ? 1.56 : 1.505, korean ? 6 : fit.count >= 6 ? 4 : 2);
  // Flight deck markings.
  const aft = -L * 0.389;
  B(aft, 0.622, 0, 1.35, 0.023, 1.405, trim, DECK);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    B(
      aft + 0.518 * Math.sin(a),
      0.64,
      0.518 * Math.cos(a),
      0.202,
      0.012,
      0.029,
      white,
      0,
      0,
      a,
    );
  }
  for (let s of signs) B(aft + s * 0.133, 0.642, 0, 0.059, 0.015, 0.502, white);
  B(aft, 0.643, 0, 0.281, 0.015, 0.06, white);
  C(L * 0.327, 0.719, 0, 0.35, 0.196, trim, PLATE);
  const gun = batch(material);
  gun.slope(
    0,
    0.15,
    0,
    0.685,
    0.322,
    0.537,
    0.458,
    0.388,
    steel,
    PLATE,
    -0.087,
  );
  for (const z of fit.systems?.rail && fit.systems?.sub === "B"
    ? [-0.071, 0.071]
    : [0]) {
    gun.box(0.565, 0.211, z, 0.84, 0.064, 0.064, iron, 0, 0.137);
    gun.box(0.371, 0.187, z, 0.295, 0.103, 0.102, trim, PLATE, 0.137);
    gun.box(0.989, 0.271, z, 0.12, 0.079, 0.077, black, 0, 0.137);
  }
  const mount = gun.mesh();
  mount.name = "bowGun";
  mount.position.set(L * 0.327, 0.806, 0);
  g.add(mount);
}
