import * as T from "three";
import { surfaceMaps } from "./surfaces.js";

export const roadRadius = [2.6, 1.95, 1.35];
// Segments are static. Bin them in world space once and evaluate the closest
// pavement edge on the GPU. A road therefore has the same metre markings in
// the close terrain mesh and the strategic view, without a moving decal.
const cache = new WeakMap();
const cols = 144,
  rows = 88;
function lookup(array, width, height) {
  const tex = new T.DataTexture(
    array,
    width,
    height,
    T.RGBAFormat,
    T.FloatType,
  );
  tex.needsUpdate = true;
  return tex;
}
export function streetIndex(field) {
  if (cache.has(field)) return cache.get(field);
  const {
    map,
    waterways: { bridges },
  } = field;
  const bins = Array.from({ length: cols * rows }, () => []);
  function line(x, z, a, b, r, phase, kind, length) {
    const dx = a - x,
      dz = b - z,
      len = Math.hypot(dx, dz);
    if (len < 0.02) return;
    const p = [x, z, a, b, r, phase, kind, length ?? len];
    const margin = r + 9;
    for (
      let j = Math.max(0, Math.floor((Math.min(z, b) + 1408 - margin) / 32));
      j <=
      Math.min(rows - 1, Math.floor((Math.max(z, b) + 1408 + margin) / 32));
      j++
    )
      for (
        let i = Math.max(0, Math.floor((Math.min(x, a) + 2304 - margin) / 32));
        i <=
        Math.min(cols - 1, Math.floor((Math.max(x, a) + 2304 + margin) / 32));
        i++
      ) {
        const u = (i + 0.5) * 32 - 2304 - x,
          v = (j + 0.5) * 32 - 1408 - z;
        const t = Math.min(1, Math.max(0, (u * dx + v * dz) / (len * len)));
        if ((u - dx * t) ** 2 + (v - dz * t) ** 2 < (23 + margin) ** 2)
          bins[i + j * cols].push(p);
      }
  }
  if (map.city)
    map.roads.forEach((road, i) => {
      let phase = 0;
      for (let j = 1; j < road.length; j++) {
        const [x, z] = road[j - 1],
          [a, b] = road[j],
          k = map.city.ranks[i];
        line(x, z, a, b, roadRadius[k], phase, k);
        phase += Math.hypot(a - x, b - z);
      }
    });
  for (const b of bridges) {
    const u = b.vertical ? 0 : 1,
      v = b.vertical ? 1 : 0;
    line(
      b.x - u * b.half,
      b.z - v * b.half,
      b.x + u * b.half,
      b.z + v * b.half,
      b.width / 2,
      0,
      4,
    );
    for (const sign of [-1, 1]) {
      const dx = sign * u,
        dz = sign * v,
        x = b.x + dx * b.half,
        z = b.z + dz * b.half;
      let len = 65;
      for (let i = 3; i < len; i += 2)
        if (field.waterways.depth(x + dx * i, z + dz * i) < 1) {
          len = i;
          break;
        }
      line(x, z, x + dx * len, z + dz * len, b.width / 2, 0, 3);
    }
  }
  const grid = new Float32Array(cols * rows * 4),
    records = [];
  let longest = 0;
  bins.forEach((list, k) => {
    grid[k * 4] = records.length / 8;
    grid[k * 4 + 1] = list.length;
    longest = Math.max(longest, list.length);
    for (const item of list) records.push(...item);
  });
  const size = Math.max(1, Math.ceil(records.length / 4096));
  const data = new Float32Array(size * 4096);
  data.set(records);
  const result = {
    grid: lookup(grid, cols, rows),
    lines: lookup(data, 1024, size),
    longest,
  };
  cache.set(field, result);
  return result;
}

export function roadShader(s, field) {
  const index = streetIndex(field);
  s.uniforms.blockIndex = { value: index.grid };
  s.uniforms.streetData = { value: index.lines };
  s.uniforms.ruralRoad = {
    value: Number(
      ["farm", "prairie", "highland"].includes(field.map.city?.style),
    ),
  };
  surfaceMaps(
    s,
    {
      asphaltTex: "asphalt_02-Diffuse",
      curbTex: "brushed_concrete-Diffuse",
    },
    true,
  );
  return `
 uniform highp sampler2D blockIndex;
 uniform highp sampler2D streetData;
 uniform float ruralRoad;
 float ink(float dist,float thickness,float aa){
   return 1.-smoothstep(thickness-aa,thickness+aa,abs(dist));
 }
 vec3 pavement(vec3 soil,vec2 p,float coast,float farView){
   ivec2 cell=ivec2(floor((p+vec2(2304.,1408.))/32.));
   vec2 range=texelFetch(blockIndex,clamp(cell,ivec2(0),ivec2(143,87)),0).xy;
   vec2 px=dFdx(p),py=dFdy(p);
   float aa=max(.012,.48*max(length(px),length(py)));
   if(range.y<.5)return soil;
   float best=9999.,lane=0.,radius=0.,along=0.,kind=0.,apron=1.;
   float priority=10.,stripeAt=0.,stripeAlong=0.;
   vec2 direction=vec2(0.);
   float crossing=99.;
   for(int i=0;i<int(range.y);i++){
     int key=int(range.x)+i;
     ivec2 ij=ivec2((key%512)*2,key/512);
     vec4 ab=texelFetch(streetData,ij,0);
     vec4 data=texelFetch(streetData,ij+ivec2(1,0),0);
     vec2 axis=(ab.zw-ab.xy)/data.w;
     vec2 delta=p-ab.xy;
     float s=dot(delta,axis),t=clamp(s,0.,data.w);
     float d=length(delta-axis*t);
     if(data.z>3.5&&(farView<.5||abs(s-t)>.05))continue;
     float r=data.x;
     if(data.z==3.)r*=1.-.63*smoothstep(0.,17.,s);
     float rim=d-r;
     // Some survey paths retrace the same street in both directions.
     // Use the highest class, then the longest overlapping line for paint.
     // The pavement and its curbs still follow the union of both edges.
     float rank=data.z+.5/(data.w+1.);
     if(data.z<2. && rank<priority && rim<0. && abs(s-t)<.01){
       priority=rank;stripeAt=d;stripeAlong=t+data.y;
     }
     if(abs(dot(direction,axis))<.82 && best<8.) crossing=min(crossing,max(rim,best));
     if(rim<best){
       best=rim;lane=d;radius=r;along=t+data.y;kind=data.z;
       direction=axis;
       apron=data.z==3.?1.-smoothstep(data.w*.65,data.w,t):1.;
     }
   }
   bool bridge=kind>3.5;
   float apronWidth=bridge?.5:mix(.62,.25,ruralRoad);
   if(best>apronWidth+aa)return soil;
   float grain=textureGrad(asphaltTex,p*.24,px*.24,py*.24).g;
   float aggregate=textureGrad(asphaltTex,p*.056,px*.056,py*.056).r;
   float cement=textureGrad(curbTex,p*.23,px*.23,py*.23).g;
   float wear=clamp(grain*1.65+.23,.48,1.);
   vec3 road=mix(vec3(.057,.065,.073),vec3(.13,.122,.106),kind==2.?.58:.07);
   road*=clamp(.24+grain*1.47+aggregate*1.04,.53,1.64);
   road=mix(road,vec3(.265,.184,.118)*(.45+grain*1.6),ruralRoad*.88);
   float tracks=ink(abs(lane-radius*.51)-.245,.084,.06+aa);
   road*=1.-.15*tracks*(1.-smoothstep(.045,.25,aa));
   float kerb=ink(best-.065,.076,aa);
   float edge=ink(best+.14,.096,aa);
   float seams=ink(mod(along+.86,1.72)-.86,.021,aa)*(.96-smoothstep(.03,.22,aa));
   vec3 sidewalk=vec3(.365,.339,.295)*(.46+cement)*(.95-.34*seams);
   float concrete=1.-smoothstep(-aa,aa,-best);
   road=mix(road,sidewalk,concrete);
   road*=1.-.46*edge;
   road=mix(road,vec3(.64,.605,.54),kerb*.85);
   if(kind<2. && priority<2.){ lane=stripeAt;along=stripeAlong; }
   float speedway=1.-step(.5,kind);
   float marking=ink(lane,.059,aa)*step(mod(along,3.32),1.8);
   if(kind<.5)marking=ink(lane-.105,.039,aa);
   if(kind==2.)marking=0.;
   if(kind>=3.)marking=ink(lane,.088,aa)*step(mod(along,3.6),2.);
   float white=ink(best+.31,.042,aa)*step(1.4,radius);
   float crosswalk=ink(mod(crossing+.21,.42)-.21,.113,aa)*step(.54,crossing)*step(crossing,2.1)*step(best,-.39);
   float intact=smoothstep(.12,.55,crossing);
   vec3 paint=mix(vec3(.83,.807,.72),vec3(.96,.598,.137),float(speedway>.5||kind>=3.));
   float detail=(1.-smoothstep(.09,.34,aa))*(1.-ruralRoad);
   road=mix(road,paint,marking*wear*intact*detail);
   road=mix(road,vec3(.82,.79,.69),max(white*intact,crosswalk)*detail*wear*.84);
   if(bridge){
     road=mix(road,vec3(.58,.535,.428),ink(best+.22,.45,aa));
     road=mix(road,vec3(.8,.55,.23),ink(lane,.16,aa)*.7);
   }
   float opacity=apron*(1.-smoothstep(apronWidth-aa,apronWidth+aa,best));
   if(!bridge)opacity*=smoothstep(-.4,.7,coast);
   if(!bridge && kind==2.)opacity*=1.-.63*smoothstep(1.,3.,aa);
   return mix(soil,road,opacity);
 }
 `;
}

export function streets(mat, field) {
  if (!field.map.city && !field.waterways.bridges.length) return;
  const prior = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => "analytic-streets-1";
  mat.onBeforeCompile = (s, r) => {
    prior.call(mat, s, r);
    const roads = roadShader(s, field);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", roads + "\nvoid main() {")
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
     vec2 roadPosition=vMapUv*73.;
     float sizeOnMap=max(.008,length(fwidth(roadPosition))*.56);
     // Concrete plazas, cultivation rows and tree crowns underneath the
     // actual geometry. Coverage travels with the recentered terrain mesh.
     vec2 concreteUv=mat2(.87462,-.48481,.48481,.87462)*roadPosition;
     vec2 tile=fract(concreteUv/2.8);
     vec2 joint=min(tile,1.-tile);
     float seam=1.-smoothstep(.003,.009+.39*sizeOnMap,min(joint.x,joint.y));
     float fleck=texture2D(curbTex,concreteUv*.17).r;
     vec3 slab=vec3(.237,.223,.198)*(.4+1.11*fleck+.17*scatter(floor(concreteUv/2.8)).x);
     slab*=1.-.34*seam*(1.-smoothstep(.04,.27,sizeOnMap));
     diffuseColor.rgb=mix(diffuseColor.rgb,slab,blendLand.x*.71);
     if(blendLand.y>.01) diffuseColor.rgb=mix(diffuseColor.rgb,pow(cropland(roadPosition,sizeOnMap),vec3(2.2)),blendLand.y*.55);
     if(blendLand.z>.01){
       vec2 canopy=roadPosition+4.*sin(roadPosition.yx*.092);
       float crowns=crown(canopy/5.4,sizeOnMap/5.4)+crown(mat2(.6,-.8,.8,.6)*canopy/8.2,sizeOnMap/8.2);
       float distant=smoothstep(.06,.28,sizeOnMap);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.042,.135,.039)*(.8+crowns*.94),blendLand.z*(.25+.47*distant));
     }
     diffuseColor.rgb=pavement(diffuseColor.rgb,roadPosition,depthToBank,0.);`,
      );
  };
}
