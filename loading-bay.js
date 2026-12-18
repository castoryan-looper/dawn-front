import { translate } from "./language.js";
import { building, radius } from "./rules.js";

// Local +Z is the visible portal. The three waypoints and the model share this axis.
export const bayStop = 2.37,
  approach = 5.65;
export function lane(site, distance, lateral = 0) {
  const a = site.g.rotation.y,
    c = Math.cos(a),
    s = Math.sin(a);
  const p = site.pos.clone();
  p.x += s * distance + c * lateral;
  p.z += c * distance - s * lateral;
  return p;
}
export function coversLane(site, p, r) {
  const a = site.g.rotation.y,
    dx = p.x - site.pos.x,
    dz = p.z - site.pos.z;
  const along = dx * Math.sin(a) + dz * Math.cos(a),
    side = dx * Math.cos(a) - dz * Math.sin(a);
  return (
    Math.hypot(side, along - Math.max(1.85, Math.min(approach + 0.9, along))) <
    r + 1.1
  );
}
export function chooseDoor(
  p,
  s,
  free,
  obstacles,
  units,
  nodes,
  preferred = null,
) {
  const directions = [0, Math.PI / 2, -Math.PI / 2, Math.PI];
  let best = null,
    score = Infinity;
  for (const a of directions) {
    const site = { pos: p, g: { rotation: { y: a } } };
    if (
      obstacles.some((o) => coversLane(site, o.pos, o.radius)) ||
      units.some(
        (u) => building(u.k) && u.h > 0 && coversLane(site, u.pos, radius(u.k)),
      )
    )
      continue;
    const start = lane(site, approach);
    if (
      ![2.6, 4.1, 5.65, 6.68].every((d) =>
        [-0.83, 0.83].every((x) => free(lane(site, d, x), 28)),
      )
    )
      continue;
    // Prefer an unobstructed lane facing the closest mine, without turning a
    // building just because a truck temporarily passes in front of its door.
    let cost = nodes.length
      ? Math.min(...nodes.map((n) => n.pos.distanceTo(start)))
      : 0;
    if (nodes.some((n) => n.distance(start) < 1.3)) cost += 6;
    if (preferred === a) return a;
    if (!s) cost -= a === 0 ? 7 : a === Math.PI / 2 ? 3.5 : 0;
    if (cost < score) {
      best = a;
      score = cost;
    }
  }
  return best;
}
export function drawLane(ctx, site, project, placing = false, valid = true) {
  const current = site.berthTruck;
  const active = current?.phase === "unload";
  const tint = valid ? (active ? "#a8eb91" : "#ffcf74") : "#ff9279";
  const at = (d, x = 0) => project(lane(site, d, x), 0.15);
  const [x, y] = at(approach + 1.47);
  const waiting = (site.trucks?.length || 0) - (current ? 1 : 0);
  const label = translate(
    placing
      ? "卸货口   R 转向"
      : active
        ? "卸货  " + Math.floor(current.dump * 100) + "%"
        : waiting > 0
          ? "排队  " + waiting + " 辆"
          : current
            ? current.state
            : "卸货口",
  );
  ctx.save();
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1.75;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  for (const [d, l] of [
    [3.39, -1.07],
    [approach + 0.94, -1.07],
    [approach + 0.94, 1.07],
    [3.39, 1.07],
  ])
    ctx.lineTo(...at(d, l));
  ctx.stroke();
  ctx.setLineDash([]);
  if (!current) {
    for (const d of [4.38, 5.03]) {
      ctx.beginPath();
      ctx.moveTo(...at(d, -0.59));
      ctx.lineTo(...at(d - 0.38));
      ctx.lineTo(...at(d, 0.59));
      ctx.stroke();
    }
  }
  ctx.textAlign = "center";
  ctx.font = "bold 12px Microsoft YaHei";
  const w = ctx.measureText(label).width + 20;
  ctx.fillStyle = "#141710ed";
  ctx.fillRect(x - w / 2, y - 11, w, 22);
  ctx.fillStyle = tint;
  ctx.fillText(label, x, y + 4);
  if (active) ctx.fillRect(x - w / 2, y + 9, w * current.dump, 2);
  ctx.restore();
}
export function undock(u) {
  const site = u.bay;
  if (site?.trucks) site.trucks = site.trucks.filter((v) => v !== u);
  if (site?.berthTruck === u) site.berthTruck = null;
  u.bay = null;
  u.phase = null;
  u.dump = 0;
  u.lockedToBay = false;
  u.path = null;
  u.retry = 0;
}
function align(u, theta, dt) {
  const diff = theta - u.g.rotation.y;
  const delta = Math.atan2(Math.sin(diff), Math.cos(diff));
  const step = Math.min(Math.abs(delta), dt * 3.92);
  u.g.rotation.y += Math.sign(delta) * step;
  return Math.abs(delta) < 0.022;
}
function roll(u, target, dt, speed) {
  const delta = target.clone().sub(u.pos);
  const dist = delta.length();
  u.stepLength = Math.min(dist, dt * speed);
  if (dist > 0) u.pos.addScaledVector(delta, u.stepLength / dist);
  return dist <= dt * speed + 0.000001;
}
export function returnOre(u, site, now, dt, move, pay, free) {
  if (u.bay !== site) {
    undock(u);
    u.bay = site;
    u.phase = "approach";
  }
  const gate = lane(site, approach),
    onPad = lane(site, bayStop);
  const facing = site.g.rotation.y - Math.PI / 2;
  const line = (site.trucks ??= []);
  if (!u.lockedToBay) {
    // Reserve only on arrival. A distant truck cannot block the dock.
    const d = u.pos.distanceTo(gate);
    if (d < 4.1 && !line.includes(u)) line.push(u);
    const place = line.indexOf(u);
    if (place > 0 || (site.berthTruck && site.berthTruck !== u)) {
      u.state = "排队等候";
      if (d < 6.5) {
        const j = Math.max(0, place - 1);
        let point = lane(
          site,
          approach + Math.floor(j / 2) * 2.4 + 1.1,
          (j % 2 ? 1 : -1) * 2.75,
        );
        if (!free(point, 28)) point = lane(site, approach + 2.47 + j * 1.87);
        if (free(point, 28) && u.pos.distanceTo(point) > 1.02)
          move(u, point, dt);
      } else move(u, gate, dt);
      return;
    }
    if (d > 0.92) {
      u.state = "返厂";
      move(u, gate, dt);
      if (!u.path && u.retry > now) {
        undock(u);
        u.destination = null;
        u.avoidBay = site;
        u.avoidUntil = now + 5;
      }
      return;
    }
    site.berthTruck = u;
    u.lockedToBay = true;
    u.path = null;
    u.phase = "lineup";
  }
  if (u.phase === "lineup") {
    u.state = "对准入口";
    if (!roll(u, gate, dt, 2.45)) {
      u.lastMoved = now;
      return;
    }
    if (align(u, facing, dt)) u.phase = "reverse";
  } else if (u.phase === "reverse") {
    u.state = "倒车入位";
    u.lastMoved = now;
    if (roll(u, onPad, dt, 2.47)) {
      u.phase = "unload";
      u.state = "卸货";
      u.dump = 0;
    }
  } else if (u.phase === "unload") {
    u.state = "卸货";
    if (u.pos.distanceToSquared(onPad) > 0.0004 || !align(u, facing, dt)) {
      u.phase = "reverse";
      return;
    }
    u.dump = Math.min(1, u.dump + dt / 1.55);
    if (u.dump >= 1) {
      if (u.cargo > 0) pay(u.s, Math.round(u.value));
      u.cargo = u.value = 0;
      u.phase = "exit";
      u.state = "驶离精炼厂";
    }
  } else if (u.phase === "exit") {
    u.state = "驶离精炼厂";
    u.lastMoved = now;
    if (roll(u, gate, dt, 3.21)) {
      undock(u);
      u.returning = false;
      u.destination = null;
      u.avoidBay = null;
    }
  }
}
