import * as T from "three";
import { roadShader } from "./streets.js";
import { surfaceMaps } from "./surfaces.js";
import { landSampler } from "./ground.js";

// Both zoom levels use the same parcel boundaries and crown spacing.
export const landDetails = `
     vec3 scatter(vec2 seed){
       vec3 p=fract(seed.xyx*vec3(.1031,.1030,.0973));
       p+=dot(p,p.yzx+33.33);
       return fract((p.xxy+p.yzz)*p.zyx);
     }
     // The two irregular canopy layers have different spacing and rotation.
     // Fade the crowns before their silhouettes become sub-pixel noise.
     float crown(vec2 p,float pixel){
       vec3 seed=scatter(floor(p));
       vec2 at=fract(p)-.5+(seed.xy-.5)*.31;
       float r=.21+.14*seed.z;
       float w=clamp(.38*pixel,.025,.2);
       float tree=1.-smoothstep(r-w,r+w,length(at));
       float shade=1.-smoothstep(r-w,r+.1+w,length(at-vec2(.09,.05)));
       return (tree*(.39+seed.y*.24-dot(at,vec2(.86,.52)))-shade*.34)
             *(1.-smoothstep(.22,.83,pixel));
     }
     vec3 cropland(vec2 groundPoint,float pix){
       // Oriented field boundaries, alternating planting rows, dark hedges.
       vec2 axes=mat2(.87,.49,-.49,.87)*groundPoint;
       // Stagger field boundaries between neighbouring strips. Smooth bends
       // follow the landscape without sliding when the camera moves.
       axes+=vec2(7.*sin(axes.y*.013)+12.*sin(axes.y*.005),
                  5.*sin(axes.x*.022)+14.*sin(axes.x*.008));
       float strip=axes.y/40.+.212*sin(axes.y*.024);
       vec3 fieldRow=scatter(vec2(floor(strip),44.1));
       float cut=axes.x/(39.+fieldRow.x*66.)+fieldRow.y;
       // Slightly skewed boundaries and a few subdivisions for short strips.
       cut+=.15*(fieldRow.z-.5)*fract(strip)+.124*sin(cut*1.89);
       vec2 plots=vec2(cut,strip);
       if(scatter(floor(plots)).z>.74) plots.y=2.*strip+1000.;
       vec3 parcel=scatter(floor(plots));
       vec2 edge=min(fract(plots),1.-fract(plots));
       vec2 hedge=smoothstep(vec2(.0),vec2(.021+pix*.023,.025+pix*.031),edge);
       float furrow=cos(mix(axes.x,axes.y,step(.52,parcel.x))*1.93);
       float rows=1.+furrow*.088*(1.-smoothstep(.63,2.,pix));
       vec3 harvest=mix(vec3(.41,.535,.235),vec3(.88,.707,.395),parcel.y)*(.72+.28*min(hedge.x,hedge.y))*rows;
       return harvest;
     }
`;

// Keep the small survey canvas for the minimap. The field uses the signed
// distance and altitude samples themselves, never a scaled map thumbnail.
function surveyTexture(field) {
  const { waterways: w, map } = field;
  const step = map.theater ? 16 : 8;
  const width = 4608 / step + 1,
    height = 2816 / step + 1;
  const values = new Uint8Array(width * height * 4);
  const sample = landSampler(map);
  const kind = {
    woods: 12,
    brush: 28,
    plain: 48,
    crop: 70,
    town: 107,
    rock: 140,
    sand: 166,
    snow: 186,
    wet: 219,
  };
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const x = i * step - 2304,
        z = j * step - 1408;
      const d = w.depth(x, z),
        o = (i + j * width) * 4;
      const h = w.altitude ? w.altitude(x, z) : w.relief(x, z, d) * 10;
      values[o] = Math.min(255, Math.max(0, 128 + Math.round(d)));
      values[o + 1] = Math.max(0, Math.min(255, Math.round(h)));
      values[o + 2] = kind[sample.natural(x, z)] || 48;
      values[o + 3] = Math.min(
        255,
        Math.max(0, Math.round(w.relief(x, z, d) * 10)),
      );
    }
  const tex = new T.DataTexture(values, width, height);
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function strategicView(scene, field) {
  const { map, waterways: w } = field;
  const terrain = surveyTexture(field);
  const material = {
    uniforms: {
      geography: { value: terrain },
      baseHue: { value: new T.Color(...w.colors.map((v) => v / 255)) },
      winter: { value: Number(map.theme === 1) },
      arid: { value: Number(map.theme === 2) },
      city: { value: Number(!!map.city) },
      clock: { value: 0 },
    },
    fragmentShader: "",
  };
  surfaceMaps(
    material,
    {
      meadowFar: "aerial_grass_rock-Diffuse",
      stoneFar: "rocky_terrain_02-Diffuse",
      earthFar: "dirt_aerial_03-Diffuse",
    },
    true,
  );
  const roads = roadShader(material, field);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(4608, 2816),
    new T.ShaderMaterial({
      uniforms: material.uniforms,
      vertexShader: `varying vec2 world;
     void main(){world=vec2(position.x,-position.y);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
      fragmentShader:
        material.fragmentShader +
        `
     uniform sampler2D geography;
     uniform vec3 baseHue;
     uniform float winter,arid,city,clock;
     varying vec2 world;
     ` +
        roads +
        `
     float hill(vec2 uv){return texture2D(geography,uv).a;}
     // Interpolate coverage, never the categorical land IDs. A forest and
     // a built-up area cannot generate a third biome between them.
     float category(vec4 labels,vec4 weights,float id){
       return dot(weights,1.-step(vec4(.5),abs(labels-id)));
     }
     float coverAt(ivec2 ij){
       return texelFetch(geography,clamp(ij,ivec2(0),textureSize(geography,0)-1),0).b*255.;
     }
     ` +
        landDetails +
        `
     void main(){
       vec2 dims=vec2(textureSize(geography,0)),grid=1./dims;
       vec2 uv=(world/vec2(4608.,2816.)+.5)*(1.-grid)+.5*grid;
       vec4 survey=texture2D(geography,uv)*255.;
       float d=survey.r-128.;
       vec2 tex=world*.0041;
       vec3 earth=texture2D(earthFar,tex*.65).rgb;
       vec3 noise=texture2D(meadowFar,tex*3.2).rgb;
       vec3 rock=texture2D(stoneFar,tex*1.63).rgb;
       vec3 broad=texture2D(meadowFar,tex*.32).rgb;
       vec2 indexPos=uv*dims-.5+(.55*earth.xy+.35*noise.yz-.38)*.62;
       ivec2 ij=ivec2(floor(indexPos));
       vec2 f=smoothstep(vec2(.16),vec2(.84),fract(indexPos));
       vec4 weights=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
       vec4 types=vec4(coverAt(ij),coverAt(ij+ivec2(1,0)),coverAt(ij+ivec2(0,1)),coverAt(ij+ivec2(1,1)));
       float town=category(types,weights,107.);
       float forest=category(types,weights,12.);
       float shrub=category(types,weights,28.);
       float crop=category(types,weights,70.);
       float marsh=category(types,weights,219.);
       float stone=max(smoothstep(194.,204.,survey.g),category(types,weights,140.));
       float desert=category(types,weights,166.);
       float snow=category(types,weights,186.);
       float pix=max(.1,length(fwidth(world))*.56);
       float grain=clamp(.86+(noise.g-.34)*.82+(earth.r-.31)*.88+(.5-rock.r)*.31,.48,1.45);
       float m=clamp(.93+(.38-broad.g)*.64,.73,1.25);
       vec3 soil=mix(baseHue*vec3(1.06,1.1,.84),vec3(.59,.671,.398),.44*(1.-arid)*(1.-winter));
       vec3 harvest=cropland(world,pix);
       soil=mix(soil,harvest,crop);
       vec2 canopy=world+4.*sin(world.yx*.092)+noise.rg*1.8;
       float trees=crown(canopy/5.4,pix/5.4)+crown(mat2(.6,-.8,.8,.6)*canopy/8.2,pix/8.2);
       vec3 woods=mix(vec3(.10,.258,.159),vec3(.316,.473,.225),smoothstep(.28,.6,broad.g+noise.g*.32));
       woods=mix(woods,vec3(.25,.366,.336),winter*.72);
       soil=mix(soil,vec3(.467,.51,.287)*(.9+trees*.38),shrub);
       soil=mix(soil,woods*(.944+trees*.62),smoothstep(.17,.77,forest+.145*trees));
       float pools=smoothstep(.43,.55,earth.r+noise.g*.29);
       soil=mix(soil,mix(vec3(.32,.493,.308),vec3(.132,.432,.46),pools)*(.91+.41*trees),marsh);
       float dune=sin(dot(world,vec2(.148,-.083))+4.*broad.g+rock.r);
       soil=mix(soil,vec3(.855,.703,.461)*(1.+.053*dune),desert);
       soil=mix(soil,vec3(.823,.877,.906),snow);
       soil=mix(soil,mix(vec3(.448,.463,.438),vec3(.626,.534,.433),arid),town*.93);
       soil=mix(soil,mix(vec3(.517,.48,.422),vec3(.689,.73,.762),winter)*(.32+rock.r*1.36),stone);
       // Sunlit and leeward slopes, with contour intervals in elevation
       // samples. Use the same threshold as the movement mask for cliffs.
       vec2 slope=vec2(hill(uv+vec2(.52*grid.x,0.))-hill(uv-vec2(.52*grid.x,0.)),
         hill(uv+vec2(0.,.52*grid.y))-hill(uv-vec2(0.,.52*grid.y)));
       float high=smoothstep(68.,192.,survey.g);
       float light=clamp(1.+dot(slope,vec2(2.97,1.46)),.54,1.48);
       soil*=light*mix(m*grain,1.,town*.51);
       soil=mix(soil,soil*vec3(1.4,1.13,.87),high*.67);
       float contour=survey.g/15.;
       float spread=max(.008,fwidth(contour));
       float isoline=1.-smoothstep(.15*spread,1.1*spread,abs(fract(contour+.5)-.5));
       float indexLine=1.-step(.5,mod(floor(contour+.5),4.));
       float strength=smoothstep(38.,99.,survey.g)*(1.-smoothstep(.23,.63,spread))*(1.-town);
       float crags=texture2D(stoneFar,world*.023+rock.rg*.17).r;
       vec2 spur=mat2(.94,-.342,.342,.94)*world*vec2(.037,.014);
       float strata=texture2D(stoneFar,spur+earth.xy*.31).g;
       float ledges=abs(fract(strata*3.1+rock.r*1.03+survey.g*.027)-.5);
       float rough=clamp((crags-.43)*1.78+(strata-.4)*1.23,-.51,.68);
       vec3 exposed=vec3(.555,.554,.528)*(1.+rough)*light;
       exposed+=vec3(.174,.168,.138)*(1.-smoothstep(.015,.11,ledges))*(1.-smoothstep(.69,3.,pix));
       soil=mix(soil,exposed,stone*mix(.67,.91,high));
       soil*=1.-isoline*(.159+.127*indexLine)*strength;
       float cliffEdge=1.-smoothstep(.36,1.15,abs(survey.g-200.)/(spread*15.));
       soil=mix(soil,vec3(.866,.746,.521),cliffEdge*.58);
       float coastWidth=max(.4,.55*fwidth(d));
       float beach=1.-smoothstep(.4,6.+rock.r*3.,d);
       vec3 sand=mix(vec3(.808,.739,.56),vec3(.582,.576,.524),city*town)*(.69+noise.g*.76);
       soil=mix(soil,sand,beach);
       vec3 deep=mix(vec3(.048,.202,.284),vec3(.116,.236,.301),winter);
       float waterDepth=1.-exp(min(0.,d)*.021);
       vec3 blue=mix(vec3(.132,.507,.512),deep,pow(waterDepth,.67));
       float shelf=smoothstep(-8.-coastWidth,-8.+coastWidth,d);
       blue=mix(blue,vec3(.208,.642,.615),.68*shelf);
       vec2 wave=world*vec2(.0019,.0057);
       float sw=texture2D(earthFar,wave+clock*.0011).g+texture2D(meadowFar,vec2(-wave.y,wave.x)*3.6-clock*.0018).g;
       blue*=.825+sw*.22+(earth.r-.38)*.094;
       float foam=1.-smoothstep(.0,2.+noise.r*1.3+coastWidth*.65,abs(d+.43));
       blue=mix(blue,vec3(.683,.872,.794),foam*(.48+sw*.21));
       vec3 result=mix(blue,soil,smoothstep(-coastWidth,coastWidth,d));
       vec3 linear=pow(max(result,vec3(.0)),vec3(2.2));
       gl_FragColor=vec4(pavement(linear,world,d,1.),1.);
       #include <colorspace_fragment>
     }`,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.04;
  mesh.name = "Strategic terrain";
  scene.add(mesh);
  return mesh;
}

import { kitFor } from "./city-kits.js";

// A box and a projected footprint for every real lot. Static, frustum
// culled chunks. No instance matrix churn when scrolling across the city.
export function aerialBlocks(parent, map, plan) {
  const root = new T.Group(),
    chunks = new Map();
  const blocks = new T.Group(),
    silhouettes = new T.Group();
  root.add(blocks, silhouettes);
  root.name = "District silhouettes";
  parent.add(root);
  for (const list of plan.bins.values())
    for (const a of list) {
      const idx = Math.floor(a.x / 512) + 16 * Math.floor(a.z / 512);
      if (!chunks.has(idx)) chunks.set(idx, []);
      chunks.get(idx).push(a);
    }
  const block = new T.BoxGeometry(1, 1, 1);
  const shadow = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const paint = new T.ShaderMaterial({
    vertexShader: `attribute vec4 lot;
   attribute vec4 form;
   attribute vec3 roof;
   attribute vec3 siding;
   varying vec3 tone;
   varying vec3 local;
   varying vec3 face;
   varying vec3 size;
   void main(){
     vec2 rel=position.xz*lot.zw;
     vec2 location=lot.xy+mat2(form.y,-form.z,form.z,form.y)*rel;
     local=position;face=normal;
     size=vec3(lot.z,form.x,lot.w);
     vec2 sun=mat2(form.y,form.z,-form.z,form.y)*vec2(-.89,-.45);
     tone=normal.y>.5?roof*(1.08+.27*form.w):siding*(.63+.31*dot(sun,normal.xz));
     gl_Position=projectionMatrix*viewMatrix*vec4(location.x,(position.y+.5)*form.x,location.y,1.);
   }`,
    fragmentShader: `varying vec3 tone;varying vec3 local;varying vec3 face;varying vec3 size;
   void main(){
     vec3 c=tone;
     vec3 pos=local+.5;
     if(face.y>.5){
       vec2 pixels=fwidth(pos.xz);
       float detailed=1.-smoothstep(.14,.49,max(pixels.x,pixels.y));
       vec2 edge=abs(local.xz);
       float core=step(max(edge.x,edge.y),.415);
       vec2 unit=abs(pos.xz-vec2(.59,.39));
       c*=1.+(.24-.32*core)*detailed;
       c=mix(c,vec3(.34,.33,.296),step(unit.x,.137)*step(unit.y,.176)*detailed);
     }else{
       vec2 wall=vec2(abs(face.x)>.5?pos.z*size.z:pos.x*size.x,pos.y*size.y);
       vec2 pixel=fwidth(wall);
       float fade=1.-smoothstep(.36,1.14,max(pixel.x,pixel.y));
       c*=.76+.3*pos.y;
       float pane=smoothstep(.08,.36,fract(wall.x))*smoothstep(.34,.55,fract(wall.y));
       float floors=.7+.24*cos(wall.y*3.142)*(1.-smoothstep(.77,1.71,pixel.y));
       c*=mix(floors,1.-.71*pane,fade);
       c*=1.+.28*smoothstep(.81,.98,pos.y);
     }
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
   }`,
  });
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec4 lot;attribute vec4 form;
  void main(){
   vec2 rel=position.xz*lot.zw*1.21;
   vec2 p=lot.xy+mat2(form.y,-form.z,form.z,form.y)*rel;
   p+=vec2(.28,.125)*form.x;
   gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.0,p.y,1.);
  }`,
    fragmentShader: `void main(){gl_FragColor=vec4(.006,.009,.012,.48);
  #include <colorspace_fragment>
  }`,
  });
  // Beyond city scale a roof covers only a couple of pixels. Draw one
  // footprint per lot and damp contrast so adjacent walls do not shimmer.
  const districtPaint = new T.ShaderMaterial({
    vertexShader: `attribute vec4 lot; attribute vec4 form;
     attribute vec3 roof;attribute vec3 siding;
     varying vec3 tone;
     void main(){
       vec2 rel=position.xz*lot.zw*1.33;
       vec2 p=lot.xy+mat2(form.y,-form.z,form.z,form.y)*rel;
       tone=mix(roof,siding,.34)*(.56+.24*form.w);
       gl_Position=projectionMatrix*viewMatrix*vec4(p.x,0.,p.y,1.);
     }`,
    fragmentShader: `varying vec3 tone;
     void main(){
       gl_FragColor=vec4(mix(tone,vec3(.152,.152,.143),.38),1.);
       #include <colorspace_fragment>
     }`,
  });
  for (const lots of chunks.values()) {
    const geometry = new T.InstancedBufferGeometry().copy(block);
    const slab = new T.InstancedBufferGeometry().copy(shadow);
    const colors = new T.Color(),
      center = new T.Vector3(),
      count = lots.length;
    const lot = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4),
      form = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4),
      roof = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3),
      siding = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    lots.forEach((a, i) => {
      const [, wall, top] = kitFor(a, map.city.style);
      const t = (a.variant * 35) % 1;
      lot.setXYZW(i, a.x, a.z, a.width, a.depth);
      form.setXYZW(
        i,
        a.h + (plan.pitch ? 0.7 : 0.16),
        Math.cos(a.angle),
        Math.sin(a.angle),
        t,
      );
      colors.setHex(top).multiplyScalar(0.78 + t * 0.52);
      roof.setXYZ(i, colors.r, colors.g, colors.b);
      colors.setHex(wall);
      siding.setXYZ(i, colors.r, colors.g, colors.b);
    });
    const { x, z } = lots[0];
    center.set(
      Math.floor(x / 512) * 512 + 256,
      0,
      Math.floor(z / 512) * 512 + 256,
    );
    geometry.setAttribute("roof", roof);
    geometry.setAttribute("siding", siding);
    const imprint = new T.InstancedBufferGeometry().copy(shadow);
    imprint.setAttribute("roof", roof);
    imprint.setAttribute("siding", siding);
    for (const g of [geometry, slab, imprint]) {
      g.instanceCount = count;
      g.setAttribute("lot", lot);
      g.setAttribute("form", form);
      g.boundingSphere = new T.Sphere(center, 399);
      const mesh = new T.Mesh(
        g,
        g === slab ? shade : g === imprint ? districtPaint : paint,
      );
      (g === imprint ? silhouettes : blocks).add(mesh);
    }
  }
  return (span) => {
    root.visible = span >= 390;
    blocks.visible = span < 2840;
    silhouettes.visible = !blocks.visible;
  };
}
