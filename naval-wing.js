import { missiles } from "./equipment.js";
import { bombRun } from "./bomb-run.js";
import { Vector3 } from "three";

// Carrier flights reuse the two deck meshes, so their shadows, paint and
// visibility follow the parent ship. A sortie finishes before the next cycle.
export function scramble(ship, target, damage, now) {
  ship.sortie = [0, 1].map((i) => {
    const mesh = ship.shell.getObjectByName("deck" + i);
    return {
      mesh,
      home: mesh.position.clone(),
      target,
      damage: damage / 2,
      start: now + i * 0.208,
      side: i ? 1 : -1,
      dropped: false,
    };
  });
}
export function updateWing(ship, now, fx) {
  if (!ship.sortie) return;
  let active = false;
  for (const p of ship.sortie) {
    const { mesh, home, target, side } = p;
    const age = now - p.start;
    if (age < 0) {
      active = true;
      continue;
    }
    const t = Math.min(age / 2.98, 1);
    if (t === 1) {
      mesh.position.copy(home);
      mesh.rotation.set(0, 0, 0);
      continue;
    }
    active = true;
    const local = ship.shell.worldToLocal(target.pos.clone());
    const delta = local.sub(home).setY(0);
    const lateral = new Vector3(-delta.z, 0, delta.x).normalize();
    const phase = t * Math.PI * 2;
    const old = mesh.position.clone();
    mesh.position
      .copy(home)
      .addScaledVector(delta, (1 - Math.cos(phase)) * 0.5)
      .addScaledVector(lateral, Math.sin(phase) * side * 2.35);
    mesh.position.x += Math.sin(phase) * 2.7;
    mesh.position.y += 4.85 * Math.sin(t * Math.PI);
    const v = mesh.position.clone().sub(old);
    mesh.rotation.set(
      side * 0.38 * Math.sin(Math.PI * t),
      Math.atan2(-v.z, v.x),
      Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.38,
      "YXZ",
    );
    if (ship.g.visible && t < 0.91 && now >= (p.nextWake || 0)) {
      const engine = mesh.localToWorld(new Vector3(-0.63, 0.05, 0));
      fx.flyby(engine, !p.nextWake);
      p.nextWake = now + 0.048;
    }
    if (!p.dropped && t >= 0.35) {
      p.dropped = true;
      if (target.h > 0)
        fx.launch(ship, target, p.damage, mesh.getWorldPosition(new Vector3()));
    }
  }
  if (!active) ship.sortie = null;
}
export function aimBatteries(ship, target, dt, underway) {
  // Turn the nearer side toward the contact so the aft turret clears the bridge.
  // A movement order always keeps control of the ship's heading.
  let clear = true;
  if (target && !underway) {
    const relative =
      Math.atan2(ship.pos.z - target.pos.z, target.pos.x - ship.pos.x) -
      ship.g.rotation.y;
    const turn =
      relative - (Math.sin(relative) < 0 ? -Math.PI / 2 : Math.PI / 2);
    const delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    ship.g.rotation.y +=
      Math.sign(delta) * Math.min(Math.abs(delta), dt * 1.08);
    clear = Math.abs(delta) < 0.52;
  }
  ship.batteries ??= [0, 1, 2].map((i) =>
    ship.shell.getObjectByName("battery" + i),
  );
  const point = target && ship.shell.worldToLocal(target.pos.clone());
  ship.batteries.forEach((gun) => {
    const desired = point
      ? Math.atan2(gun.position.z - point.z, point.x - gun.position.x)
      : gun.position.x < 0
        ? Math.PI
        : 0;
    const delta = desired - gun.rotation.y;
    gun.rotation.y +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 10);
  });
  return clear;
}
export function salvo(ship, target, damage, fx) {
  ship.batteries.forEach((gun, i) => {
    fx.launch(
      ship,
      target,
      damage / 3,
      gun.localToWorld(new Vector3(1.48, 0.35, 0)),
      i * 0.118,
    );
  });
}

// A client replays fire control locally. Damage only comes from host snapshots.
export function missileVolley(u, target, damage, t, fx) {
  const n = missiles(u, t);
  for (let i = 0; i < n; i++) {
    const rack = u.fit.shape === "rack";
    const forward = u.fit.shape === "compact" ? 1.45 : 1.85;
    const x = rack ? 2.1 : forward + (i % 4 < 2 ? -0.18 : 0.15);
    const z =
      (i % 2 ? 1 : -1) * (rack ? 0.42 : 0.16 + Math.floor(i / 4) * 0.143);
    fx.launch(
      u,
      target,
      damage / u.fit.count,
      u.shell.localToWorld(new Vector3(x, rack ? 1.1 : 0.77, z)),
      i * 0.089,
    );
  }
}
export function replayShot(a, b, now, fx) {
  if (a.k === 51) return missileVolley(a, b, 0, now, fx);
  if (a.k === 50) bombRun(a, b, fx);
  else if (a.k === 37) scramble(a, b, 0, now);
  else if (a.k === 36) {
    aimBatteries(a, b, 0.2, true);
    salvo(a, b, 0, fx);
  } else fx.launch(a, b, 0);
}
