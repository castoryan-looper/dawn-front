import * as T from "three";

// One bounded batch of ground marks, aged by the simulation clock. 0 = boot,
// 1 = both wheel tracks, 2 = a pair of spreading foam crests.
export function trails(scene, elev) {
  const limit = 850;
  const geo = new T.PlaneGeometry();
  const life = new T.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
  geo.setAttribute("life", life);
  const time = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time },
    vertexShader: `attribute vec3 life;
      uniform float time;
      varying vec2 st, surface;
      varying float kind, age;
      void main(){
        age=(time-life.x)/life.y;
        kind=life.z;
        st=uv*2.-1.;
        vec3 p=position;
        if(kind>1.5) p.y*=1.+2.25*age;
        vec4 world=instanceMatrix*vec4(p,1.);
        surface=world.xz;
        gl_Position=age>=1. ? vec4(2.,2.,2.,1.) : projectionMatrix*modelViewMatrix*world;
      }`,
    fragmentShader: `varying vec2 st, surface;
      varying float kind, age;
      float hash(vec2 p) {
        vec3 f=fract(p.xyx*vec3(.1031,.11369,.13787));
        f+=dot(f,f.yzx+19.19);
        return fract((f.x+f.y)*f.z);
      }
      float noise(vec2 p) {
        vec2 uv=fract(p), i=floor(p);
        uv*=uv*(3.-2.*uv);
        return mix(mix(hash(i),hash(i+vec2(1,0)),uv.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1)),uv.x),uv.y);
      }
      void main(){
        vec3 tint=vec3(.105,.077,.049);
        float alpha;
        if(kind<.5){
          float boot=length(st*vec2(1.,1.17));
          alpha=.53*(1.-smoothstep(.7,1.,boot))*smoothstep(.04,.19,abs(st.x+.25));
        }else if(kind<1.5){
          float lane=abs(abs(st.y)-.72);
          float ridges=.79+.21*cos(st.x*16.+abs(st.y)*7.);
          alpha=.47*ridges*(1.-smoothstep(.105,.235,lane));
        }else{
          float surge=noise(surface*4.+age*2.);
          float foam=abs(abs(st.y)-.61+.044*st.x+.16*(surge-.5));
          float breakup=surge*.45+noise(surface*16.-age*3.)*.55;
          alpha=(.35+.64*smoothstep(.26,.77,breakup))*
             (.84*(1.-smoothstep(.06,.31,foam))+.28*(1.-abs(st.y)));
          tint=vec3(.8,.94,1.);
        }
        float edge=1.-smoothstep(kind>1.5 ? .24 : .75,1.,abs(st.x));
        gl_FragColor=vec4(tint,alpha*edge*(1.-age)*(1.-age*.38));
      }`,
  });
  const marks = new T.InstancedMesh(geo, mat, limit);
  marks.count = 0;
  marks.frustumCulled = false;
  marks.renderOrder = 1;
  marks.name = "ground-trails";
  scene.add(marks);
  const dummy = new T.Object3D();
  let cursor = 0,
    until = 0,
    dirty = false;
  function stamp(kind, now, x, z, yaw, length, width) {
    const water = kind === 2;
    const duration = water ? 2.3 : kind ? 5.4 : 3.1;
    const dx = 0.5 * length * Math.cos(yaw),
      dz = -0.5 * length * Math.sin(yaw);
    const slope = water
      ? 0
      : Math.atan2(elev(x + dx, z + dz) - elev(x - dx, z - dz), length);
    dummy.rotation.set(-Math.PI / 2, yaw, slope, "YZX");
    dummy.position.set(x, water ? 0.095 : elev(x, z) + 0.09, z);
    dummy.scale.set(length, width, 1);
    dummy.updateMatrix();
    marks.setMatrixAt(cursor, dummy.matrix);
    life.setXYZ(cursor, now, duration, kind);
    marks.count = Math.min(limit, marks.count + 1);
    cursor = (cursor + 1) % limit;
    until = Math.max(until, now + duration);
    dirty = true;
  }
  function draw(now) {
    time.value = now;
    marks.visible = now < until;
    if (!marks.visible) cursor = marks.count = 0;
    if (dirty) marks.instanceMatrix.needsUpdate = life.needsUpdate = true;
    dirty = false;
  }
  return { stamp, draw };
}
