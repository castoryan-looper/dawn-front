import { visionGrid } from "./vision-grid.js";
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
  // Remember explored ground for terrain inspection without synchronous
  // canvas readbacks. The conservative mask grants no live unit visibility.
  const stride = Math.ceil(X / 2) + 1;
  const visited = !explored
    ? new Uint8Array(stride * (Math.ceil(Z / 2) + 1))
    : null;
  function known(p) {
    if (Math.abs(p.x) > X || Math.abs(p.z) > Z) return false;
    return (
      explored ||
      !!visited?.[
        Math.round((p.z + Z) / 4) * stride + Math.round((p.x + X) / 4)
      ] ||
      visible(p)
    );
  }
  function remember(px, py, r) {
    const x = ((px - center) / scale + X) / 4,
      y = ((py - center) / scale + Z) / 4;
    const radius = Math.max(0, (r / scale - 3) / 4);
    const end = Math.min(Math.floor(y + radius), Math.floor(Z / 2));
    for (let j = Math.max(0, Math.ceil(y - radius)); j <= end; j++) {
      const a = Math.sqrt(Math.max(0, radius * radius - (j - y) ** 2));
      const low = Math.max(0, Math.ceil(x - a));
      const high = Math.min(stride, Math.floor(x + a) + 1);
      if (high > low) visited.fill(1, j * stride + low, j * stride + high);
    }
  }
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
    if (ctx === memory && visited) remember(x, y, r);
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
  const { visible, coverage } = visionGrid(radius);
  let lastArmy, lastTime;
  const patches = new Map();
  function update(units, t, displayOnly = false) {
    if (displayOnly && lastArmy === units && lastTime === t) return;
    lastArmy = units;
    lastTime = t;
    for (const u of units)
      if (u.k === 49) u.vision = warningRange(X, u, t);
      else if (u.k === 53) u.vision = u.parked || u.rtb ? 7 : radius(u.k);
    eyes = units.filter((u) => u.h > 0 && allied(0, u.s));
    for (let i = scans.length - 1; i >= 0; i--) {
      if (t >= scans[i].until) scans.splice(i, 1);
      else eyes.push(scans[i]);
    }
    coverage(eyes, t);
    for (let u of units)
      u.g.visible = !u.inside && (allied(0, u.s) || visible(u.pos, 0, u, t));
    if (t >= last && t - last < 0.066) return;
    last = t;
    memory.globalCompositeOperation = "destination-out";
    patches.clear();
    const crowded = eyes.length >= 128;
    for (const u of eyes) {
      const x = center + scale * u.pos.x,
        y = center + scale * u.pos.z;
      const r = (u.vision ?? radius(u.k)) * scale;
      if (
        !explored &&
        (!crowded ||
          u.inkRadius !== r ||
          Math.abs(u.inkX - x) + Math.abs(u.inkY - y) > 0.45)
      ) {
        hole(memory, x, y, r);
        u.inkX = x;
        u.inkY = y;
        u.inkRadius = r;
      }
      if (crowded) {
        // One visual gradient per two-pixel patch. Detection above is exact.
        const key = Math.floor(x / 2) + 2048 * Math.floor(y / 2),
          prev = patches.get(key);
        if (!prev || r > (prev.vision ?? radius(prev.k)) * scale)
          patches.set(key, u);
      }
    }
    mask.globalCompositeOperation = "source-over";
    mask.clearRect(0, 0, size, size);
    mask.fillStyle = "rgba(6,14,23,.58)";
    mask.fillRect(0, 0, size, size);
    mask.drawImage(memory.canvas, 0, 0);
    mask.globalCompositeOperation = "destination-out";
    for (const u of crowded ? patches.values() : eyes)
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
    const far =
      (X > 300 || (explored && X > 80)) && Math.hypot(a - x, b - y) < 3;
    // At strategic scale keep the existing dark geographic overview.
    // Neither the tactical cursor nor unit visibility uses this blend.
    if (far) ctx.globalAlpha = explored ? 0.47 : 0.55;
    ctx.drawImage(mask.canvas, -span / 2, -span / 2, span, span);
    ctx.globalAlpha = 1;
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
    known,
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
