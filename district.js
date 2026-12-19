import * as T from "three";
import { monument } from "./monuments.js";

// Wall / trim / roof, average height, pitched roof, alignment when no street
// is nearby. Real streets and terrain constrain the synthesized city blocks.
const profiles = {
  hutong: [0xbcae97, 0x9e5c41, 0x4d5456, 3.1, 1, -2],
  manhattan: [0x968a7a, 0x637988, 0x636362, 9, 0, 29],
  paris: [0xd4be9e, 0xafa08e, 0x56606c, 4.6, 1, 24],
  berlin: [0xb09d86, 0x89796b, 0x805042, 4.4, 1, 8],
  london: [0x956a57, 0xc3b498, 0x504f4f, 3.7, 1, 13],
  highland: [0xb39877, 0xccbb99, 0x474742, 1.9, 1, 26],
  iraq: [0xcca97c, 0xb88b63, 0xb39a7b, 2.9, 0, 35],
  nile: [0xc19570, 0xb57c53, 0xc3a581, 4, 0, 12],
  oldtown: [0xbca17c, 0xd0b48d, 0xa99c81, 2.4, 0, -12],
  gulf: [0xe2d1ad, 0x78989b, 0x9d9980, 5.5, 0, 35],
  bund: [0x9c7561, 0xcbb89f, 0x674942, 3.9, 1, 10],
  walled: [0xcbbda9, 0x9b886e, 0x51504f, 2.6, 1, -7],
  tokyo: [0xc1bfb0, 0x8596a0, 0x747373, 5.9, 0, 11],
  korea: [0xbdad89, 0xa58f73, 0x525b63, 2.5, 1, 3],
  rome: [0xd3ae80, 0xc0845e, 0x9b533b, 3.7, 1, 25],
  strait: [0xcdaf88, 0xc6947f, 0x9d5843, 3.3, 1, 12],
  bay: [0xc8b193, 0x8d9e9d, 0x7b7370, 4.2, 0, 9],
  winter: [0xc5b392, 0xb88b78, 0xdeddd4, 3.5, 1, 21],
  farm: [0x9f7353, 0xbb9b78, 0x703e2d, 1.8, 1, 35],
  prairie: [0xc7b9a4, 0xa15e47, 0x605852, 1.7, 1, 15],
};
const { sin, cos, floor, ceil, round, abs } = Math;
function streetAngles(roads, fallback) {
  const bearing = new Float32Array(289 * 177).fill(fallback);
  const distance = new Float32Array(bearing.length).fill(25);
  for (const path of roads)
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        dx = path[i][0] - x,
        dz = path[i][1] - z;
      const angle = Math.atan2(-dz, dx),
        n = Math.ceil(Math.hypot(dx, dz) / 12);
      for (let a = 0; a <= n; a++) {
        const u = (x + (dx * a) / n) / 16 + 144,
          v = (z + (dz * a) / n) / 16 + 88;
        for (
          let j = Math.max(0, round(v) - 4);
          j <= Math.min(176, round(v) + 4);
          j++
        )
          for (
            let k = Math.max(0, round(u) - 4);
            k <= Math.min(288, round(u) + 4);
            k++
          ) {
            const d = (u - k) ** 2 + (v - j) ** 2,
              key = k + j * 289;
            if (d < distance[key]) {
              distance[key] = d;
              bearing[key] = angle;
            }
          }
      }
    }
  return { bearing, distance };
}

// A byte per terrain cell, with a separate value for reserved, open space.
// A* and all placement checks share the same deterministic footprint mask.
export function cityPlan(map, field, land, stride) {
  const { style, sights } = map.city;
  const [stone, accent, roof, height, pitch, alignment] = profiles[style];
  const { bearing, distance } = streetAngles(
    map.roads,
    (alignment * Math.PI) / 180,
  );
  const town = atob(map.landCover);
  const rural = ["farm", "prairie", "highland"].includes(style);
  const offset = 1410 * stride + 2306;
  const mask = new Uint8Array(stride * 2821);
  const key = (x, z) => offset + round(x) + stride * round(z);
  const bins = new Map();
  let state = map.seed,
    count = 0;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  function reserve(x, z, r, d = r, value = 1) {
    for (let j = -d; j <= d; j++) {
      if (abs(round(z) + j) > 1408) continue;
      const a = key(Math.max(-2304, x - r), z + j),
        b = key(Math.min(2304, x + r), z + j);
      mask.fill(value, a, b + 1);
    }
  }
  for (const [x, z] of map.spawns) reserve(x, z, 23);
  for (const [x, z] of map.mines) reserve(x, z, 10);
  for (const [, x, z] of map.facilities) reserve(x, z, 8);
  for (const [x, z] of map.groves) reserve(x, z, 6);
  for (const b of field.waterways.bridges) {
    const side = ceil(b.width / 2 + 6),
      len = ceil(b.half + 22);
    reserve(b.x, b.z, b.vertical ? side : len, b.vertical ? len : side);
  }
  for (const [, , , x, z] of sights) reserve(x, z, 11);
  for (const [, , , x, z] of sights) reserve(x, z, 6, 5, 2);
  const blocks = (id) => mask[id + offset] === 2;
  function overlaps(x, z, r) {
    const x0 = floor(x - r),
      x1 = ceil(x + r),
      z1 = ceil(z + r);
    for (let j = floor(z - r); j <= z1; j++)
      for (let i = key(x0, j), end = key(x1, j); i <= end; i++)
        if (mask[i] === 2) return true;
    return false;
  }
  function build(x, z, angle, width, depth, h, variant) {
    const w = width / 2,
      d = depth / 2,
      l = ceil(Math.hypot(w, d) + 0.45);
    if (
      abs(x) > 2297 ||
      abs(z) > 1401 ||
      mask[key(x, z)] ||
      field.waterways.depth(x, z) < l ||
      field.waterways.cliff(x, z)
    )
      return;
    const c = cos(angle),
      s = sin(angle);
    for (const u of [-w, 0, w])
      for (const v of [-d, 0, d]) {
        const a = x + c * u + s * v,
          b = z - s * u + c * v;
        if (mask[key(a, b)] || land.road(a, b) || field.waterways.cliff(a, b))
          return;
      }
    const cells = [];
    for (let j = round(z) - l; j <= round(z) + l; j++)
      for (let i = round(x) - l; i <= round(x) + l; i++) {
        if (
          abs((i - x) * c - (j - z) * s) > w + 0.25 ||
          abs((i - x) * s + (j - z) * c) > d + 0.25
        )
          continue;
        const m = key(i, j);
        if (mask[m]) return;
        cells.push(m);
      }
    for (const i of cells) mask[i] = 2;
    const k = floor(x / 64) + floor(z / 64) * 128;
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push({ x, z, angle, width, depth, h, variant });
    count++;
  }
  for (let j = 1; j < 176; j++)
    for (let i = 1; i < 288; i++) {
      const index = i + j * 289;
      const urban = town.charCodeAt(index) === 50;
      if (!urban && !(rural && distance[index] < 1.1 && random() < 0.17))
        continue;
      if (rural && random() > 0.5) continue;
      const a = bearing[index],
        c = cos(a),
        s = sin(a);
      const x = (i - 144) * 16 + random() * 3 - 1.5,
        z = (j - 88) * 16 + random() * 3 - 1.5;
      const pair = !rural && random() < 0.73;
      const h = height * (0.55 + random() * 0.78);
      for (let k = 0; k < (pair ? 2 : 1); k++) {
        const dz = pair ? (k ? 4 : -4) : 0;
        const high = height > 5 && random() < 0.18;
        build(
          x + s * dz,
          z + c * dz,
          a,
          5 + random() * 4,
          3.5 + random() * 1.75,
          h * (high ? 1.7 : 0.83 + random() * 0.31),
          random(),
        );
      }
    }
  return { blocks, overlaps, bins, stone, accent, roof, pitch, count, sights };
}

function facade() {
  const mat = new T.MeshStandardMaterial({ roughness: 0.79 });
  mat.customProgramCacheKey = () => "street-windows";
  mat.onBeforeCompile = (s) => {
    const v =
      "varying vec3 wallPoint;varying vec3 face;varying vec3 dimensions;\n";
    s.vertexShader =
      v +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   dimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   wallPoint=(position+.5)*dimensions;face=abs(normal);`,
      );
    s.fragmentShader =
      v +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
   if(face.y<.5){
     float u=face.x>.5?wallPoint.z:wallPoint.x;
     float width=face.x>.5?dimensions.z:dimensions.x;
     vec2 p=vec2(u/width*floor(width*1.44), (dimensions.y-wallPoint.y)*1.02);
     vec2 f=fract(p);
     float vis=1.-smoothstep(.24,.84,max(fwidth(p.x),fwidth(p.y)));
     float lit=step(.95,fract(sin(dot(floor(p),vec2(32.12,124.2))+width)*156.19));
     float frame=step(.24,f.x)*step(f.x,.76)*step(.21,f.y)*step(f.y,.79);
     float ledge=step(.78,f.y)*step(f.y,.86);
     diffuseColor.rgb*=vec3(1.-.21*ledge*vis-.27*step(wallPoint.y,1.23));
     vec3 pane=mix(vec3(.033,.057,.073)*(.8+.34*f.y),vec3(.68,.46,.23),lit);
     diffuseColor.rgb=mix(diffuseColor.rgb,pane,frame*vis*.87);
   }`,
      );
  };
  return mat;
}

export function districtView(scene, map, field, plan) {
  const root = new T.Group();
  scene.add(root);
  const scratch = new T.Object3D(),
    tint = new T.Color(),
    batches = [];
  const nearMat = new T.MeshStandardMaterial({ roughness: 0.93 });
  const block = new T.BoxGeometry();
  const hip = new T.CylinderGeometry(0.18, 0.707, 1, 4).rotateY(Math.PI / 4);
  function batch(geometry, material, limit) {
    const mesh = new T.InstancedMesh(geometry, material, limit);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    root.add(mesh);
    batches.push(mesh);
    return (a, y, w, h, d, color, shade = 1) => {
      if (mesh.count >= limit) return;
      scratch.position.set(a.x, y, a.z);
      scratch.rotation.y = a.angle;
      scratch.scale.set(w, h, d);
      scratch.updateMatrix();
      mesh.setMatrixAt(mesh.count, scratch.matrix);
      mesh.setColorAt(mesh.count++, tint.setHex(color).multiplyScalar(shade));
    };
  }
  const wall = batch(block, facade(), 5000),
    trim = batch(block, nearMat, 9000),
    tile = batch(hip, nearMat, 5000);
  const monuments = map.city.sights.map(([model, cn, en, x, z, yaw]) => {
    const obj = monument(model);
    obj.position.set(x, field.elevation(x, z), z);
    obj.rotation.y = (yaw * Math.PI) / 180;
    obj.visible = false;
    root.add(obj);
    return obj;
  });
  let ox = -Infinity,
    oz = -Infinity,
    lod = -1;
  return (x, z, span) => {
    root.visible = span < 390;
    if (!root.visible) return;
    const r = span < 100 ? 120 : span < 198 ? 220 : 380;
    if (lod === r && abs(ox - x) < 18 && abs(oz - z) < 18) return;
    lod = r;
    ox = x;
    oz = z;
    for (const obj of monuments)
      obj.visible = abs(obj.position.x - x) < r && abs(obj.position.z - z) < r;
    for (const m of batches) {
      m.count = 0;
      m.castShadow = r <= 220;
    }
    for (let j = floor((z - r) / 64); j <= floor((z + r) / 64); j++)
      for (let i = floor((x - r) / 64); i <= floor((x + r) / 64); i++) {
        const group = plan.bins.get(i + j * 128);
        if (!group) continue;
        for (const a of group) {
          if (abs(a.x - x) > r || abs(a.z - z) > r) continue;
          const y = (a.y ??= field.elevation(a.x, a.z));
          const { width: w, depth: d, h, variant: v } = a;
          const shade = 0.76 + v * 0.41;
          wall(
            a,
            y + h / 2 - 0.46,
            w,
            h + 0.92,
            d,
            v > 0.68 ? plan.accent : plan.stone,
            shade,
          );
          const top = y + h;
          if (plan.pitch)
            tile(a, top + 0.45, w + 0.56, 0.94, d + 0.48, plan.roof, shade);
          else {
            trim(a, top + 0.074, w + 0.2, 0.17, d + 0.2, plan.roof, shade);
            if (r < 300)
              trim(
                a,
                top + 0.39,
                w * 0.51,
                0.57,
                d * 0.56,
                v > 0.5 ? plan.accent : plan.stone,
                0.77,
              );
          }
          if (r === 120) {
            trim(a, y + 0.1, w + 0.53, 0.32, d + 0.53, 0x797367);
            trim(a, top - 0.13, w + 0.16, 0.13, d + 0.16, 0xd1c7ae, 0.84);
            if (!plan.pitch) trim(a, top + 0.81, 1.07, 0.37, 1, 0x5a6262);
          }
        }
      }
    for (const m of batches) {
      if (m.count)
        for (const attr of [m.instanceMatrix, m.instanceColor]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, m.count * attr.itemSize);
          attr.needsUpdate = true;
        }
    }
  };
}
