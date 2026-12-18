import * as T from "three";

// A periodic directional wave spectrum. Bake signed slopes and crest height
// once; the GPU combines travelling bands at different speeds and angles.
let waves;
function spectrum() {
  if (waves) return waves;
  const n = 384,
    field = new Float32Array(n * n),
    bytes = new Uint8Array(n * n * 4);
  let seed = 4510362;
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const circle = Float32Array.from({ length: n }, (_, i) =>
    Math.sin((i * 2 * Math.PI) / n),
  );
  for (let i = 0; i < 87; i++) {
    const k = 3 + 52 * (i / 86) ** 1.62;
    const angle = (random() - 0.5) * 1.8 + 0.16;
    const dx = Math.round(k * Math.sin(angle)),
      dy = Math.round(k * Math.cos(angle));
    const amp = (0.55 + 0.45 * random()) / Math.pow(k, 0.94);
    const phase = Math.floor(random() * n) + n * n;
    for (let y = 0; y < n; y++) {
      let j = phase + y * dy;
      for (let x = 0; x < n; x++, j += dx)
        field[y * n + x] += circle[j % n] * amp;
    }
  }
  const channel = (x) => Math.round(127.5 + 127.5 * Math.tanh(x));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x;
      bytes[4 * k] = channel(
        (field[y * n + ((x + 1) % n)] - field[y * n + ((x + n - 1) % n)]) * 4.6,
      );
      bytes[4 * k + 1] = channel(
        (field[((y + 1) % n) * n + x] - field[((y + n - 1) % n) * n + x]) * 3.3,
      );
      bytes[4 * k + 2] = channel(field[k] * 1.47);
      bytes[4 * k + 3] = Math.floor(random() * 256);
    }
  waves = new T.DataTexture(bytes, n, n);
  waves.wrapS = waves.wrapT = T.RepeatWrapping;
  waves.generateMipmaps = true;
  waves.magFilter = T.LinearFilter;
  waves.minFilter = T.LinearMipmapLinearFilter;
  waves.anisotropy = 4;
  waves.needsUpdate = true;
  return waves;
}

export function oceanMaterial(clock, islands = false) {
  return new T.ShaderMaterial({
    uniforms: { clock, spectrum: { value: spectrum() } },
    vertexShader: `
   varying vec2 seaPoint; varying float depthInCells;
   ${islands ? "attribute float shore;" : ""}
   void main(){
     vec3 p=${islands ? "vec3(position.x,.024,position.z)" : "position"};
     vec4 world=modelMatrix*vec4(p,1.);
     seaPoint=world.xz;
     depthInCells=${islands ? "-shore" : "uv.y"};
     gl_Position=projectionMatrix*viewMatrix*world;
   }`,
    fragmentShader: `
   varying vec2 seaPoint; varying float depthInCells;
   uniform sampler2D spectrum;
   uniform float clock;
   void main(){
     vec2 p=seaPoint;float t=clock;
     mat2 turn=mat2(.8,.6,-.6,.8);
     vec4 swell=texture2D(spectrum,p*.037+vec2(.014,-.034)*t);
     vec2 bend=(swell.xy-.5)*.09;
     vec4 crossSea=texture2D(spectrum,turn*p*.084+vec2(-.034,.051)*t+bend*.37);
     vec4 chop=texture2D(spectrum,p*.216+vec2(.073,.061)*t+bend);
     vec4 wind=texture2D(spectrum,turn*p*.433-vec2(.072,.117)*t+.09*crossSea.xy);
     float depth=depthInCells+.2+.13*sin(1.8*t+p.x*.72)+.39*(swell.z-.5);
     if(depth<0.)discard;
     vec2 slope=(swell.xy-.5)*.34+(crossSea.xy-.5)*turn*.31+
                (chop.xy-.5)*.296+(wind.xy-.5)*turn*.23;
     vec3 n=normalize(vec3(slope.x,1.,slope.y));
     float sun=clamp(dot(n,normalize(vec3(-.104,1.,.152))),0.,1.);
     float glint=pow(sun,186.)*.25+pow(sun,740.)*.82;
     float height=.46*swell.z+.28*crossSea.z+.2*chop.z+.06*wind.z;
     float view=clamp(dot(n,vec3(.33,.646,.684)),.0,1.);
     float fresnel=.045+.81*pow(1.-view,3.);
     vec3 shoal=mix(vec3(.23,.6,.539),vec3(.048,.368,.401),smoothstep(.03,3.7,depth));
     vec3 c=mix(shoal,vec3(.014,.128,.206),smoothstep(2.,18.,depth+height*2.4));
     c*=.69+height*.6;
     c+=vec3(.37,.65,.79)*fresnel;
     c+=vec3(.88,.95,1.)*glint*(.36+.63*chop.z);
     float curl=sin(depth*4.7+t*2.26+1.6*swell.z+1.28*crossSea.z);
     float breaking=(1.-smoothstep(.05,2.88,depth))*
            smoothstep(.7,1.56,curl*.64+.68*crossSea.z+.53*chop.z+.34*wind.z);
     float edge=1.-smoothstep(.08,.61,depth+(.5-chop.z)*.24);
     float whitecap=smoothstep(.758,.88,height)*smoothstep(.45,.8,wind.z);
     float foam=clamp(.94*edge+.77*breaking+.74*whitecap,0.,1.);
     c=mix(c,vec3(.82,.944,.925),foam*(.71+.28*wind.w));
     gl_FragColor=vec4(c,1.);
   }`,
  });
}
