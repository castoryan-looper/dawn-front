import { missileMount, deckDefense } from "./ship-systems.js";
import { turnHull } from "./maneuvers.js";
import { torpedoShot, isDestroyer } from "./maritime.js";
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
      rotor: mesh.getObjectByName("mainRotor"),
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
      if (p.rotor) p.rotor.rotation.y = 0;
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
    if (p.rotor) {
      // Lift clear of the island, turn outboard and fire, then descend to the original spot.
      p.rotor.rotation.y = age * 41;
      mesh.position.y += 3.27 * Math.min(1, Math.sin(t * Math.PI) * 2.4);
    } else {
      mesh.position.x += Math.sin(phase) * 2.7;
      mesh.position.y += 4.85 * Math.sin(t * Math.PI);
    }
    const v = mesh.position.clone().sub(old);
    mesh.rotation.set(
      side * 0.38 * Math.sin(Math.PI * t),
      Math.atan2(-v.z, v.x),
      Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.38,
      "YXZ",
    );
    if (!p.rotor && ship.g.visible && t < 0.91 && now >= (p.nextWake || 0)) {
      const engine = mesh.localToWorld(new Vector3(-0.63, 0.05, 0));
      fx.flyby(engine, !p.nextWake);
      p.nextWake = now + 0.048;
    }
    if (!p.dropped && t >= 0.35) {
      p.dropped = true;
      if (target.h > 0) {
        if (p.rotor) {
          for (let n = 0; n < 2; n++)
            fx.launch(
              ship,
              target,
              p.damage / 2,
              mesh.localToWorld(new Vector3(0.22, 0.08, n ? 0.26 : -0.26)),
              n * 0.12,
            );
        } else
          fx.launch(
            ship,
            target,
            p.damage,
            mesh.getWorldPosition(new Vector3()),
          );
      }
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
    turnHull(ship, delta, dt);
    clear = Math.abs(delta) < 0.52;
  }
  ship.batteries ??= Array.from(
    { length: ship.fit?.battery?.count ?? 3 },
    (_, i) => ship.shell.getObjectByName("battery" + i),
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
      damage / ship.batteries.length,
      gun.localToWorld(new Vector3(1.48, 0.35, 0)),
      i * 0.118,
    );
  });
}

// A client replays fire control locally. Damage only comes from host snapshots.
export function missileVolley(u, target, damage, t, fx) {
  const n = missiles(u, t);
  for (let i = 0; i < n; i++) {
    const rail = missileMount(u, target) === "R";
    const rack =
      missileMount(u, target) === "D" ||
      (!u.fit.systems && u.fit.shape === "rack");
    const forward =
      u.k === 54
        ? i < 4
          ? 2.55
          : -1.52
        : u.fit.shape === "compact"
          ? 1.45
          : 1.85;
    const x = rail
      ? -1.89
      : rack
        ? u.fit.systems?.vertical
          ? -0.84
          : 2.1
        : forward + (i % 4 < 2 ? -0.18 : 0.15);
    const z =
      (i % 2 ? 1 : -1) * (rack ? 0.42 : 0.16 + Math.floor(i / 4) * 0.143);
    fx.launch(
      u,
      target,
      damage / u.fit.count,
      u.shell.localToWorld(
        new Vector3(
          x,
          u.k === 54 ? (i < 4 ? 0.78 : 1.07) : rail ? 1.21 : rack ? 1.34 : 0.77,
          rail ? 0 : z,
        ),
      ),
      i * (u.k === 54 ? 0.205 : u.k === 55 ? 0.132 : 0.167),
    );
  }
}
export function launchTorpedoes(u, target, damage, fx) {
  const mode = u.fit?.systems?.sub;
  if (mode === "B") {
    for (let i = 0; i < 3; i++)
      fx.launch(
        u,
        target,
        damage / 3,
        u.shell.localToWorld(new Vector3(1.1, 1.08, i % 2 ? -0.5 : 0.5)),
        0.122 * i,
      );
    return;
  }
  if (mode === "A") {
    fx.launch(
      u,
      target,
      damage,
      u.shell.localToWorld(
        new Vector3(u.k === 54 ? 2.55 : u.k === 24 ? 0.84 : 1.49, 0.79, 0.17),
      ),
    );
    return;
  }
  const n = u.k === 52 ? 2 : 1;
  const d = target.pos.clone().sub(u.pos).normalize();
  for (let i = 0; i < n; i++) {
    const start = u.pos
      .clone()
      .addScaledVector(
        d,
        Math.min(
          u.k === 52 ? 2 * u.size : 0.1,
          u.pos.distanceTo(target.pos) * 0.45,
        ),
      );
    const side = n === 2 ? (i === 0 ? -0.21 : 0.21) : 0;
    start.x += d.z * side;
    start.z -= d.x * side;
    start.y = u.k === 53 ? u.mount.position.y + 1.98 * u.size : 0.11;
    fx.launch(u, target, damage / n, start, 0.19 * i);
  }
}
export function secondaryGun(u, target, damage, fx) {
  const gun = u.shell.getObjectByName("bowGun");
  const muzzle = gun?.localToWorld(new Vector3(0.73, 0.17, 0));
  fx.launch(u, target, damage, muzzle, 0, null, true);
}
export function replayShot(a, b, now, fx, gun = false) {
  if (deckDefense(a, b)) return fx.launch(a, b, 0);
  if (gun) return secondaryGun(a, b, 0, fx);
  if (torpedoShot(a, b)) return launchTorpedoes(a, b, 0, fx);
  if (isDestroyer(a.k)) return missileVolley(a, b, 0, now, fx);
  if (a.k === 50) bombRun(a, b, fx);
  else if (a.k === 37 || a.fit?.heloDeck) scramble(a, b, 0, now);
  else if (a.k === 36) {
    aimBatteries(a, b, 0.2, true);
    salvo(a, b, 0, fx);
  } else fx.launch(a, b, 0);
}
