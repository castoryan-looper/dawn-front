import { sonarRange } from "./maritime.js";
import { inSight } from "./equipment.js";
import { oceanMaterial } from "./ocean.js";
import * as T from "three";
import { warningRange, sightRange, scanRange } from "./recon.js";
export function water(scene, X, Z, coast) {
  const surface = new T.PlaneGeometry(2 * X, 1, 2 * X, 1);
  const pos = surface.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const h = coast(pos.getX(i)),
      z = pos.getY(i) > 0 ? h - 1 : Z + 1;
    pos.setY(i, -z);
    surface.attributes.uv.setY(i, z - h);
  }
  const clock = { value: 0 };
  const sea = new T.Mesh(surface, oceanMaterial(clock));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, 0.025, 0);
  scene.add(sea);
  return (t) => (clock.value = t);
}
// Two masks: the persistent exploration record and the live sight cones.
export function sight(X, Z, allied, explored = false, landmarks = []) {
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
  // Public monuments are marked on the paper map. This only cuts the
  // exploration mask. It grants no live vision or unit intelligence.
  if (!explored && landmarks.length) {
    memory.globalCompositeOperation = "destination-out";
    for (const [, , , x, z] of landmarks)
      hole(memory, center + x * scale, center + z * scale, 30 * scale);
  }
  const scans = [];
  let eyes = [],
    last = -1;
  function radius(k) {
    return sightRange(X, k);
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
  // In team games most observers are thousands of cells from a query.
  // Index coverage, including aircraft sweeps and passive sonar. Always
  // confirm the exact visibility and stealth rules for candidate observers.
  const buckets = new Map(),
    spare = [];
  const key = (x, z) => Math.floor(x / 128) + 1024 * Math.floor(z / 128);
  const none = [];
  let indexed = false;
  function visible(p, extra = 0, target, t) {
    const local =
      indexed && extra <= 16 ? buckets.get(key(p.x, p.z)) || none : eyes;
    for (const u of local)
      if (inSight(u, p, (u.vision ?? radius(u.k)) + extra, target, t))
        return true;
    return false;
  }
  function coverage(t) {
    for (const list of buckets.values()) {
      list.length = 0;
      spare.push(list);
    }
    buckets.clear();
    indexed = eyes.length >= 12 && X > 80;
    if (!indexed) return;
    for (const eye of eyes) {
      const { x, z } = eye.pos;
      const r = Math.max(eye.vision ?? radius(eye.k), sonarRange(eye, t)) + 20;
      for (
        let a = Math.floor((x - r) / 128);
        a <= Math.floor((x + r) / 128);
        a++
      )
        for (
          let b = Math.floor((z - r) / 128);
          b <= Math.floor((z + r) / 128);
          b++
        ) {
          const i = a + 1024 * b;
          let list = buckets.get(i);
          if (!list) buckets.set(i, (list = spare.pop() || []));
          list.push(eye);
        }
    }
  }
  function update(units, t) {
    for (const u of units)
      if (u.k === 49) u.vision = warningRange(X, u, t);
      else if (u.k === 53) u.vision = u.parked || u.rtb ? 7 : radius(u.k);
    eyes = units.filter((u) => u.h > 0 && allied(0, u.s));
    for (let i = scans.length - 1; i >= 0; i--) {
      if (t >= scans[i].until) scans.splice(i, 1);
      else eyes.push(scans[i]);
    }
    coverage(t);
    for (let u of units)
      u.g.visible = !u.inside && (allied(0, u.s) || visible(u.pos, 0, u, t));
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
    scan(pos, until, vision = scanRange(X)) {
      scans.push({
        pos: pos.clone(),
        vision,
        until,
      });
      last = -1;
    },
  };
}
