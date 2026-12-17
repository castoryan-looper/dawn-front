import * as T from "three";
import { awareness } from "./perception.js";
export function water(scene, X, Z, coast) {
  const surface = new T.PlaneGeometry(2 * X, 1, 2 * X, 1);
  const pos = surface.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const h = coast(pos.getX(i)),
      z = pos.getY(i) > 0 ? h - 1 : Z + 1;
    pos.setY(i, -z);
    surface.attributes.uv.setY(i, z - h);
  }
  const sea = new T.Mesh(
    surface,
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 v;varying float depth;void main(){vec4 w=modelMatrix*vec4(position,1.);depth=uv.y;v=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec2 v;varying float depth;uniform float time;
 float hash(vec2 p){return fract(45371.223*sin(dot(p,vec2(71.3,319.7))));}
 float noise(vec2 p){vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);}
 void main(){
 float swell=noise(v*.54+vec2(.07,.21)*time);
 float d=depth+.39*sin(v.x*.72)+.43*swell;
 if(d<0.)discard;
 float a=noise(v*vec2(1.9,6.2)+time*.43+swell*2.);
 float b=noise(v*vec2(3.4,10.4)-time*.72);
 vec3 c=mix(vec3(.13,.43,.45),vec3(.044,.197,.265),smoothstep(0.,10.,d));
 c+=(swell-.55)*.078+(a+b-1.)*.073;
 c+=pow(max(.0,(a+b)*.51),10.)*.69;
 c+=vec3(.55,.59,.53)*(1.-smoothstep(.0,.54,d+.18*sin(time*2.+v.x*3.)))*(.47+a*.77);
 gl_FragColor=vec4(c,1.);}`,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, 0.025, 0);
  scene.add(sea);
  return (t) => (sea.material.uniforms.time.value = t);
}
// Two masks: the persistent exploration record and the live sight cones.
export function sight(X, Z, allied, explored = false) {
  const size = X > 300 ? 2048 : X > 80 ? 1280 : 640,
    center = size / 2,
    scale = X > 300 ? 0.44 : X > 80 ? 2 : 4,
    span = size / scale;
  const layer = () => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c.getContext("2d");
  };
  const memory = layer(),
    mask = layer();
  memory.fillStyle = "#050b11";
  if (!explored) memory.fillRect(0, 0, size, size);
  const scans = [];
  let eyes = [],
    last = -1;
  function radius(k) {
    const sight = k === 3 ? 15 : k === 11 ? 14 : k === 22 ? 16 : awareness[k];
    return sight * (X > 300 ? 2.35 : X > 80 ? 1.48 : 1);
  }
  function hole(ctx, x, y, r) {
    const g = ctx.createRadialGradient(
      x,
      y,
      Math.max(0, r - scale * 1.75),
      x,
      y,
      r + (X > 300 ? 1.6 : 4),
    );
    g.addColorStop(0, "#000");
    g.addColorStop(1, "#0000");
    ctx.fillStyle = g;
    ctx.fillRect(x - r - 4, y - r - 4, 2 * r + 8, 2 * r + 8);
  }
  function visible(p, extra = 0) {
    return eyes.some(
      (u) =>
        u.pos.distanceToSquared(p) <= ((u.vision ?? radius(u.k)) + extra) ** 2,
    );
  }
  function update(units, t) {
    eyes = units.filter((u) => u.h > 0 && allied(0, u.s));
    for (let i = scans.length - 1; i >= 0; i--) {
      if (t >= scans[i].until) scans.splice(i, 1);
      else eyes.push(scans[i]);
    }
    for (let u of units)
      u.g.visible = !u.inside && (allied(0, u.s) || visible(u.pos));
    if (t >= last && t - last < 0.066) return;
    last = t;
    memory.globalCompositeOperation = "destination-out";
    for (let u of eyes)
      hole(
        memory,
        center + scale * u.pos.x,
        center + scale * u.pos.z,
        (u.vision ?? radius(u.k)) * scale,
      );
    mask.globalCompositeOperation = "source-over";
    mask.clearRect(0, 0, size, size);
    mask.fillStyle = "rgba(6,14,23,.58)";
    mask.fillRect(0, 0, size, size);
    mask.drawImage(memory.canvas, 0, 0);
    mask.globalCompositeOperation = "destination-out";
    for (let u of eyes)
      hole(
        mask,
        center + scale * u.pos.x,
        center + scale * u.pos.z,
        (u.vision ?? radius(u.k)) * scale,
      );
  }
  function draw(ctx, mc, project) {
    const [x, y] = project(new T.Vector3()),
      [a, b] = project(new T.Vector3(1, 0, 0)),
      [c, d] = project(new T.Vector3(0, 0, 1));
    ctx.save();
    ctx.setTransform(a - x, b - y, c - x, d - y, x, y);
    if (X > 300 && Math.hypot(a - x, b - y) < 2) ctx.globalAlpha = 0.55;
    ctx.drawImage(mask.canvas, -span / 2, -span / 2, span, span);
    ctx.fillStyle = "#050b11";
    ctx.beginPath();
    ctx.rect(-5000, -5000, 10000, 10000);
    ctx.rect(-X, -Z, X * 2, Z * 2);
    ctx.fill("evenodd");
    ctx.restore();
    mc.save();
    mc.globalAlpha = X > 300 ? 0.45 : 0.72;
    mc.drawImage(
      mask.canvas,
      center - X * scale,
      center - Z * scale,
      2 * X * scale,
      2 * Z * scale,
      0,
      0,
      206,
      126,
    );
    mc.restore();
  }
  return {
    visible,
    update,
    draw,
    scans,
    scan(pos, until) {
      scans.push({
        pos: pos.clone(),
        vision: X > 300 ? 90 : X > 80 ? 46 : 19,
        until,
      });
      last = -1;
    },
  };
}
