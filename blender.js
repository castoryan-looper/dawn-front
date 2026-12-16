import * as T from "three";
import art from "./art/meshes.json";
const source = {
  14: "person14",
  15: "person15",
  16: "person16",
  25: "h125",
  26: "otter",
  27: "tug",
};
const trucks = [
  "aumark",
  "unimog",
  "kamaz",
  "boxvan",
  "elf",
  "unimog",
  "tata",
  "elf",
];
const material = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.66,
  metalness: 0.13,
});
const pivots = {
  rotor: [-0.093, 3.48, 0],
  tail: [-2.27, 2.916, 0.108],
};
for (let s of [-1, 1]) {
  pivots["prop" + s] = [1.17, 3.636, -1.102 * s];
  pivots["arm" + s] = [0.016, 1.336, -0.269 * s];
  pivots["thigh" + s] = [0, 0.87, -0.124 * s];
  pivots["shin" + s] = [0.028, 0.48, -0.124 * s];
}
// Procedural material detail stays in local coordinates, including on animated limbs.
material.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "attribute float surfaceID;varying float sid;varying vec3 rest;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nsid=surfaceID;rest=position;",
    );
  shader.fragmentShader =
    `varying float sid;varying vec3 rest;
 float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 ` +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 float grain=hash(floor(rest*157.));
 float fade=1.-smoothstep(.004,.028,length(fwidth(rest)));
 diffuseColor.rgb*=1.+(grain-.5)*.24*fade;
 if(sid<1.5){
 float value=hash(floor(rest*9.)+floor(rest*17.)*.014);
 float d=hash(floor(rest*38.));
 diffuseColor.rgb*=mix(.87,value<.24?.39:(d<.34?1.25:.82),fade);
 }
 if(abs(sid-9.)<.4){
 diffuseColor.rgb+=vec3(.12,.18,.2)*smoothstep(.2,.6,normalize(vNormal).y);
 }
 if(abs(sid-13.)<.4){
 float n=hash(floor(rest*12.))*.21+hash(floor(rest*52.))*.29;
 diffuseColor.rgb*=.72+n;
 }
 if(abs(sid-10.)<.4||abs(sid-12.)<.4){
 vec3 a=abs(fract(rest*vec3(2.4,2.7,2.2))-.5);
 float seam=smoothstep(.48,.499,max(a.x,max(a.y,a.z)));
 diffuseColor.rgb*=.87-.18*seam*fade;
 }
 `,
    );
};
export function imported(name, tint, team, trim = 0x434c3d) {
  const group = new T.Group();
  const palette = Object.entries(art.colors).map(
    ([key, val]) =>
      new T.Color(
        { uniform: tint, trim, badge: team, rock: tint }[key] ?? "#" + val,
      ),
  );
  for (let [key, [data, index]] of Object.entries(art.models[name])) {
    const pos = [],
      norm = [],
      rgb = [],
      ids = [],
      pivot = pivots[key] || [0, 0, 0];
    for (let i = 0; i < data.length; i += 7) {
      const x = data[i] / 1000,
        y = data[i + 1] / 1000,
        z = data[i + 2] / 1000;
      ids.push(data[i + 6]);
      pos.push(x - pivot[0], y - pivot[1], z - pivot[2]);
      norm.push(data[i + 3] / 1000, data[i + 4] / 1000, data[i + 5] / 1000);
      let col = palette[data[i + 6]],
        ao = 0.74 + 0.26 * Math.max(0, Math.min(1, y * 1.4));
      if (name.startsWith("crag"))
        ao *= 0.84 + 0.17 * Math.sin(y * 30 + x * 7 + z * 10);
      rgb.push(col.r * ao, col.g * ao, col.b * ao);
    }
    const geo = new T.BufferGeometry();
    for (let [attr, array] of [
      ["position", pos],
      ["normal", norm],
      ["color", rgb],
    ])
      geo.setAttribute(attr, new T.Float32BufferAttribute(array, 3));
    geo.setAttribute("surfaceID", new T.Float32BufferAttribute(ids, 1));
    geo.setIndex(index);
    const mesh = new T.Mesh(geo, material);
    mesh.name = key;
    mesh.position.set(...pivot);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (name.startsWith("person"))
    for (let s of [-1, 1])
      group
        .getObjectByName("thigh" + s)
        .attach(group.getObjectByName("shin" + s));
  return group;
}
export function loadAsset(f, k, paint, team, trim) {
  let name = k === 2 ? trucks[f] : source[k];
  return name ? imported(name, paint, team, trim) : null;
}
export function animate(u, time, dt) {
  let { k, shell } = u;
  let gait = time * 10 + u.pos.x * 0.08;
  if (k >= 14 && k <= 16) {
    let stride = time - u.lastMoved < 0.105 ? 1 : 0;
    for (let s of [-1, 1]) {
      let cycle = Math.sin(gait) * s;
      shell.getObjectByName("thigh" + s).rotation.z = 0.55 * cycle * stride;
      shell.getObjectByName("shin" + s).rotation.z =
        -0.55 * stride * Math.max(0, Math.cos(gait) * s);
      shell.getObjectByName("arm" + s).rotation.z = -0.42 * stride * cycle;
    }
    shell.position.y = 0.033 * Math.abs(Math.cos(gait)) * stride;
  }
  if (k === 25) {
    shell.getObjectByName("tail").rotation.z += dt * 41;
    shell.getObjectByName("rotor").rotation.y += dt * 23;
  }
  if (k === 26)
    for (let s of [-1, 1])
      shell.getObjectByName("prop" + s).rotation.x += dt * 35;
  if (k === 19) shell.getObjectByName("array").rotation.y += dt * 0.76;
  if (k === 23 || k === 24 || k === 27) {
    shell.rotation.x = 0.042 * Math.sin(time * 2 + u.pos.x);
    shell.position.y = 0.053 * Math.sin(time * 2.2 + u.pos.z);
  }
}
