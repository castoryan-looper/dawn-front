import * as T from "three";

// Source maps are sampled as data. The base colour already comes from the
// world's biome, elevation and survey, so lighting and seasons remain local.
const files = typeof __SURFACES__ === "undefined" ? {} : __SURFACES__;
const textures = new Map(),
  pending = [];
function sample(name) {
  if (!files[name]) return null;
  if (!textures.has(name)) {
    let map;
    pending.push(
      new Promise((resolve, reject) => {
        map = new T.TextureLoader().load(
          files[name],
          resolve,
          undefined,
          reject,
        );
      }),
    );
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    textures.set(name, map);
  }
  return textures.get(name);
}
// Headless and reduced bundles can omit the optional image collection.
// Analytical road markings and tactical colours still need valid samplers.
let neutral;
function neutralTone() {
  if (!neutral) {
    neutral = new T.DataTexture(new Uint8Array([112, 112, 112, 255]), 1, 1);
    neutral.needsUpdate = true;
  }
  return neutral;
}
export function surfaceMaps(s, names, allowNeutral = false) {
  for (const [slot, name] of Object.entries(names)) {
    const value = sample(name) ?? (allowNeutral ? neutralTone() : null);
    if (!value) return false;
    s.uniforms[slot] = { value };
    s.fragmentShader = "uniform sampler2D " + slot + ";\n" + s.fragmentShader;
  }
  return true;
}
export function preloadSurfaces() {
  Object.keys(files).forEach(sample);
  return Promise.all(pending);
}

// Meter-scale details are projected in world space, including after the
// island grid recentres. All layers filter normally towards overview zoom.
export function groundFinish(material) {
  const prior = material.onBeforeCompile;
  material.customProgramCacheKey = () => "field-relief-1";
  material.onBeforeCompile = (s, r) => {
    prior.call(material, s, r);
    if (
      !surfaceMaps(s, {
        meadowTex: "aerial_grass_rock-Diffuse",
        soilTex: "dirt_aerial_03-Diffuse",
        reliefTex: "aerial_grass_rock-nor_gl",
        stoneTex: "rocky_terrain_02-Diffuse",
      })
    )
      return;
    s.vertexShader =
      "varying vec2 groundMeters;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngroundMeters=(modelMatrix*vec4(position,1.)).xz;",
      );
    s.fragmentShader =
      "varying vec2 groundMeters;\n" +
      s.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `
      #include <roughnessmap_fragment>
      vec2 plot=mat2(.9428,.3333,-.3333,.9428)*groundMeters;
      vec2 trace=plot*.027;
      vec2 sod=groundMeters*.072+texture2D(soilTex,trace*.46).rg*.19;
      vec3 grass=texture2D(meadowTex,sod).rgb;
      vec3 grit=texture2D(stoneTex,plot*.132).rgb;
      vec3 tracks=texture2D(soilTex,trace).rgb;
      vec3 pasture=texture2D(meadowTex,plot*.014).rgb;
      float earth=smoothstep(.217,.36,grass.b*.54+pasture.b*.46+tracks.r*.28);
      float green=smoothstep(-.012,.049,diffuseColor.g-diffuseColor.b);
      float snow=smoothstep(.20,.56,diffuseColor.b);
      float dust=smoothstep(.015,.107,diffuseColor.r-diffuseColor.g);
      float bare=max(snow,max(dust,1.-green));
      float stone=mix(earth,.63,bare);
      vec3 soil=vec3(.143,.108,.07)*(.56+tracks.r);
      vec3 substrate=diffuseColor.rgb;
      substrate=mix(substrate,vec3(dot(substrate,vec3(.26,.59,.15))),.185);
      substrate*=vec3(1.02,.944,1.025);
      vec3 natural=mix(substrate,soil,earth*.67*(1.-bare));
      float pebble=dot(grit,vec3(.33,.47,.2));
      float clumps=(grass.r*.48+grass.g*.52-.373);
      float variation=clumps*1.72+(tracks.r-.43)*2.95+(pasture.r-.38)*.93;
      variation+=(pebble-.45)*mix(.96,1.65,stone);
      natural*=clamp(1.+variation*mix(1.,.53,snow),.44,1.94);
      natural=mix(natural,vec3(.16,.143,.112)*(.37+grit.r),stone*.18*(1.-snow));
      diffuseColor.rgb=natural;
      roughnessFactor=clamp(.97-.24*earth+variation*.15,.64,1.);
    `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
      #include <normal_fragment_maps>
      vec2 blades=texture2D(reliefTex,sod).xy*2.-1.;
      float fade=1.-smoothstep(.055,.24,length(fwidth(groundMeters)));
      normal=normalize(normal+mat3(viewMatrix)*vec3(blades.x,0.,-blades.y)*fade*.58);
    `,
        );
  };
}

// Cut back saturated plastic-like paint in broad panels. Fine masks and
// fasteners retain paint and specular edge highlights at close zoom.
export function metalFinish(s) {
  if (
    !surfaceMaps(s, {
      oxideTex: "rusty_iron-Diffuse",
      etchTex: "rusty_iron-nor_gl",
      castTex: "brushed_concrete-Diffuse",
    })
  )
    return;
  s.fragmentShader = s.fragmentShader
    .replace(
      "#include <metalnessmap_fragment>",
      `
    #include <metalnessmap_fragment>
    vec2 metalUv=face*(scheme.x<.5?.29:.51);
    vec3 castMark=texture2D(castTex,face*.21).rgb;
    vec3 oxide=texture2D(oxideTex,metalUv).rgb;
    float alloy=1.-fabric;
    float exposed=1.-smoothstep(.07,.76,panel.y);
    float brushed=dot(castMark,vec3(.25,.5,.25))-.48;
    float tooth=(oxide.r+oxide.g)*.5-.34;
    float detailFade=1.-smoothstep(.035,.14,length(fwidth(panel)));
    float enamel=step(.22,lum)*(.5+.5*panelAxis.y);
    float erosion=clamp((-tooth-.035)*2.55,0.,.85)*plates;
    diffuseColor.rgb*=clamp(.99+alloy*(brushed*.64+tooth*(.73+.16*detailFade)),.56,1.25);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.135,.082,.049),erosion*(.11+.24*exposed));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.125,.101,.073),exposed*.16*alloy);
    metalnessFactor=clamp(metalnessFactor+alloy*(.07+.13*enamel)+wear*.27,0.,.45);
    roughnessFactor=clamp(roughnessFactor+.05*exposed-.13*enamel-tooth*.4,.29,.95);
  `,
    )
    .replace(
      "#include <normal_fragment_maps>",
      `
    #include <normal_fragment_maps>
    vec2 flake=texture2D(etchTex,metalUv).xy*2.-1.;
    vec3 bitX=dFdx(-vViewPosition), bitY=dFdy(-vViewPosition);
    vec3 bitS=cross(bitY,normal),bitT=cross(normal,bitX);
    vec2 texX=dFdx(metalUv),texY=dFdy(metalUv);
    vec3 gr=bitS*dot(texX,flake)+bitT*dot(texY,flake);
    normal=normalize(normal+gr*alloy*detailFade*.56*sign(dot(bitS,bitX))/max(1e-6,abs(dot(bitS,bitX))));
  `,
    );
}
