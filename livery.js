import { metalFinish } from "./surfaces.js";
import { weatherFinish } from "./surface-detail.js";
import * as T from "three";
import { flag } from "./faction-menu.js";
import { nations } from "./nations.js";
import { human, air, naval, building } from "./rules.js";

// Artistic field paint schemes, not official paint specifications.
// Fixed to the nation; never indexed by player seat or team.
const finishes = [
  ["林地数码", 0x657858, 0x304d45, 0xb3b28a],
  ["荒漠沙褐", 0xc1aa7d, 0x77644c, 0xeee1bc],
  ["松林橄榄", 0x60673e, 0x373d2c, 0x999067],
  ["山地土褐", 0x867048, 0x433f2d, 0xb9a979],
  ["旱草原", 0xb7824f, 0x644634, 0xe2bc7d],
  ["温带石绿", 0x70857d, 0x314a4a, 0x97aca2],
  ["暖地卡其", 0xa88e5c, 0x615734, 0xc2ae74],
  ["雨林青绿", 0x3f705a, 0x203e39, 0x849361],
  ["深林青灰", 0x535f50, 0x2c3533, 0xa3a589],
  ["三色林地", 0x777c51, 0x4a3c2b, 0xab8e60],
  ["中欧林地", 0x485f43, 0x292e29, 0x84614b],
  ["沙灰", 0x999078, 0x625f4d, 0xc7bfa4],
  ["砾漠迷彩", 0xaa834e, 0x594b3a, 0xd4b478],
  ["浅沙", 0xd2b788, 0x948264, 0xf6e0b3],
  ["沙岩", 0xc99667, 0x855c43, 0xf1cc95],
  ["丛林斑纹", 0x4a6e37, 0x2e4232, 0x91914a],
  ["草甸灰绿", 0x798360, 0x4b513c, 0xb7a67a],
  ["深色双色", 0x576451, 0x353f34, 0x926e51],
  ["山林数码", 0x646f52, 0x384239, 0x9e997b],
  ["安纳托利亚褐", 0x98835b, 0x454838, 0xbb9568],
  ["干地橄榄", 0x928952, 0x4e5034, 0xcac57e],
  ["桉林三色", 0x8b875e, 0x3a4236, 0xbb945b],
  ["浅黄沙", 0xceae6d, 0x8f7041, 0xf2d9a6],
  ["稀树草原", 0x9e6844, 0x523e32, 0xc79f6a],
];
export const paintName = (f) => finishes[f][0];
const images = JSON.parse(
  document.getElementById("nationalFlags")?.textContent || "{}",
);
const cloth = nations.map((nation, f) => {
  const image = new Image();
  const url = nation.code
    ? images[nation.code]
    : "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(flag(f).innerHTML);
  // Resolve the SVG once. A common 3:2 field fits both the mast and side patches.
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#" + nation.paint.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 192, 128);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  image.onload = () => {
    ctx.drawImage(image, 0, 0, 192, 128);
    tex.needsUpdate = true;
  };
  if (url) image.src = url;
  return new T.MeshLambertMaterial({
    color: 0xe2dfdb,
    map: tex,
    side: T.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
});
export const banner = (f) => cloth[f];
const staff = new T.MeshStandardMaterial({
  color: 0x656858,
  metalness: 0.38,
  roughness: 0.5,
});
const pole = new T.CylinderGeometry(0.031, 0.047, 1, 8);
const fabric = new T.PlaneGeometry(1, 0.667, 12, 2);
const pos = fabric.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const t = pos.getX(i) + 0.5;
  pos.setY(i, pos.getY(i) - 0.065 * t);
  pos.setZ(i, 0.065 * Math.sin(8 * t) * t);
}
fabric.computeVertexNormals();
const badge = new T.PlaneGeometry(1, 0.667);
function hoist(g, k, f) {
  if (k === 20) return;
  const root = g.getObjectByName("structure") || g;
  const span = k === 3 ? 1.72 : k === 11 || (k >= 44 && k <= 46) ? 0.94 : 1.24;
  const radius = k === 3 ? 2.51 : k === 11 ? 1.09 : 1.75;
  const h = k === 3 ? 5.36 : k === 9 ? 4.18 : k === 11 ? 3.38 : 3.76;
  const post = new T.Mesh(pole, staff);
  post.name = "mast";
  post.scale.y = h;
  const poleX = k === 9 ? -0.67 : -radius;
  post.position.set(poleX, h / 2, k === 9 ? 1.97 : radius);
  const ensign = new T.Mesh(fabric, cloth[f]);
  ensign.name = "nationalFlag";
  ensign.position.set(poleX + span * 0.5, h - 0.355 * span, post.position.z);
  ensign.scale.setScalar(span);
  root.add(post, ensign);
}
function insignia(g, k, f) {
  g.updateMatrixWorld(true);
  const hullPatch=(k===36&&f===0)||k===55||k===56;
  const top = (air(k) || naval(k)) && k !== 53 && k !== 54 && !hullPatch;
  const foot = human(k);
  const bounds = new T.Box3().setFromObject(g);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const ray = new T.Raycaster();
  const width =
    k === 53
      ? 0.196
      : k === 54
        ? 0.31
        : k === 52
          ? 0.305
          : foot
            ? 0.13
            : top
              ? Math.min(0.55, size.x * 0.13)
              : Math.min(0.46, size.z * 0.23);
  const direction = top ? new T.Vector3(0, -1, 0) : new T.Vector3(0, 0, -1);
  const meshes = [];
  g.traverse((obj) => {
    if (obj.isMesh && obj.geometry.attributes.normal && obj.name !== "rotor")
      meshes.push(obj);
  });
  // Cast against the finished hull, including imported components. Parent the
  // patch to the part it touches so moving turrets and limbs keep their marks.
  for (const sign of [-1, 1]) {
    const start = center.clone();
    start.x = foot ? 0 : center.x - size.x * (top ? 0.04 : 0.16);
    if (top) {
      start.y = bounds.max.y + 1;
      start.z += sign * size.z * (naval(k) ? 0.13 : 0.22);
    } else {
      start.z += sign * (size.z + 1);
      if (k === 53) start.x = -0.24;
      if (k === 54) start.x = -2.39;
      start.y = bounds.min.y + size.y * (foot ? 0.73 : k === 33 ? 0.43 : 0.57);
      if (k === 53) start.y = 2.165;
      if (k === 54) start.y = 1.176;
      if(hullPatch){start.y=k===36?.53:.35;start.x=k===36?2.08:1.04;}
      direction.z = -sign;
    }
    ray.set(start, direction);
    let hit = ray.intersectObjects(meshes, false)[0];
    // Narrow wings and asymmetric rifle poses can shift the silhouette
    // well away from its bounding-box center. Try adjacent panels.
    if (!hit) {
      search: for (const band of top
        ? [0.18, 0.27, 0.11, 0.06, 0.03]
        : [0.74, 0.69, 0.59, 0.48]) {
        if (top) start.z = center.z + sign * size.z * band;
        else start.y = bounds.min.y + size.y * band;
        for (const fraction of [
          0, -0.09, 0.09, -0.18, 0.18, -0.25, 0.25, -0.33, 0.33,
        ]) {
          start.x = center.x + size.x * fraction;
          ray.set(start, direction);
          hit = ray.intersectObjects(meshes, false)[0];
          if (hit) break search;
        }
      }
    }
    if (!hit) continue;
    const n = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld);
    if (n.dot(direction) > 0) n.negate();
    const mark = new T.Mesh(badge, cloth[f]);
    mark.position.copy(hit.point).addScaledVector(n, 0.009);
    mark.name = "nationalPatch";
    mark.scale.setScalar(hullPatch&&k!==36?.302:width);
    mark.up.set(0, top ? 0 : 1, top ? -1 : 0);
    mark.lookAt(mark.position.clone().add(n));
    hit.object.attach(mark);
  }
}
const finishesBySource = new WeakMap();
function painted(mat, f, category) {
  let cache = finishesBySource.get(mat);
  if (!cache) finishesBySource.set(mat, (cache = new Map()));
  const key = f * 4 + category;
  if (cache.has(key)) return cache.get(key);
  const m = mat.clone();
  const [, base, shade, light] = finishes[f];
  const tone = new T.Color(base);
  if (category === 2) tone.lerp(new T.Color(0x73838c), 0.43);
  m.customProgramCacheKey = () => "livery-" + mat.id;
  m.onBeforeCompile = (s, r) => {
    mat.onBeforeCompile(s, r);
    s.uniforms.fieldTone = { value: tone };
    s.uniforms.shadowTone = { value: new T.Color(shade) };
    s.uniforms.dustTone = { value: new T.Color(light) };
    s.uniforms.scheme = {
      value: new T.Vector3(category, [0, 18, 17].includes(f) ? 1 : 0, f * 0.71),
    };
    s.vertexShader =
      "varying vec3 panel;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npanel=position;",
      );
    s.fragmentShader =
      "varying vec3 panel;uniform vec3 fieldTone,shadowTone,dustTone,scheme;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
    float lum=dot(vColor.rgb,vec3(.3,.56,.14));
    float neutral=1.-smoothstep(.15,.32,max(vColor.r,max(vColor.g,vColor.b))-min(vColor.r,min(vColor.g,vColor.b)));
    float coverage=smoothstep(.026,.076,lum)*(1.-smoothstep(.38,.68,lum))*neutral;
    vec3 q=panel*(scheme.x>2.5?2.6:1.);
    q+=.071*sin(q.zxy*9.7+scheme.z)+.04*sin(q.yzx*17.+1.7);
    if(scheme.y>.5)q+=.016*cos(24.*q.zxy);
    float wave=sin(5.*q.x+3.*q.z+scheme.z+sin(q.y*9.))+cos(7.*q.z-4.*q.y+q.x*2.)+.33*sin(dot(q,vec3(15.,14.,8.)));
    float amount=scheme.x<.5?.24:scheme.x>1.5&&scheme.x<2.5?.18:.84;
    vec3 dye=mix(fieldTone,shadowTone,amount*smoothstep(.025,.82,wave));
    dye=mix(dye,dustTone,amount*.52*(1.-smoothstep(-1.36,-.58,wave)));
    float strength=scheme.x<.5?.56:scheme.x>2.5?.48:.75;
    diffuseColor.rgb=mix(diffuseColor.rgb,dye*clamp(.4+lum*2.65,.48,1.31),coverage*strength);
    // Protect highlights, deepen recesses and restore colour under the cool sky.
    float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    float marker=smoothstep(.16,.5,max(vColor.r,max(vColor.g,vColor.b))-min(vColor.r,min(vColor.g,vColor.b)));
    vec3 vivid=mix(vec3(luma),diffuseColor.rgb,mix(1.1,scheme.x<.5?.62:.74,marker));
    vivid*=1.-marker*(scheme.x<.5?.28:.14);
    diffuseColor.rgb=clamp(vivid*(.91+.33*smoothstep(.02,.35,luma)),.006,1.);
    if(scheme.x>.5){
      float accent=smoothstep(.28,.7,max(vColor.r,max(vColor.g,vColor.b)))*(1.-neutral);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.63+vec3(.044,.031,.018),.7*accent);
    }
  `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float yLit=dot(outgoingLight,vec3(.2126,.7152,.0722));
        outgoingLight=max(vec3(0.),mix(vec3(yLit),outgoingLight,1.025));
        #include <opaque_fragment>
      `,
        );
    weatherFinish(s);
    metalFinish(s);
  };
  cache.set(key, m);
  return m;
}
export function dress(g, f, k) {
  const category = building(k) ? 0 : air(k) || naval(k) ? 2 : human(k) ? 3 : 1;
  g.traverse((o) => {
    if (o.isMesh && o.material?.vertexColors && o.geometry.attributes.color)
      o.material = painted(o.material, f, category);
  });
  if (building(k)) hoist(g, k, f);
  else insignia(g, k, f);
  g.userData.nation = f;
  return g;
}
