import * as T from "three";
import { air, naval, human, building } from "./rules.js";
import { fixedWing } from "./maneuvers.js";
import { trails } from "./trails.js";

const tau = Math.PI * 2;
const damp = T.MathUtils.damp;
const clamp = T.MathUtils.clamp;

function rig(u) {
  const shell = u.shell;
  const find = (name) => shell.getObjectByName(name);
  const m = {
    yaw: u.g.rotation.y,
    seed: (u.pos.x * 1.83 + u.pos.z * 4.47) % tau,
    speed: 0,
    turn: 0,
    roll: 0,
    pitch: 0,
    distance: 0,
    stamp: 0,
    dust: 0,
  };
  if (human(u.k)) {
    m.limbs = [-1, 1].map((s) => ({
      s,
      hip: find("thigh" + s),
      knee: find("shin" + s),
      arm: find("arm" + s),
    }));
    m.body = find("body");
    m.phase = Math.abs(m.seed) / tau;
  } else if (air(u.k)) {
    m.rotors = shell.children.filter((c) => c.name === "rotor");
    m.tail = find("tail");
    if (u.k === 53) {
      m.cable = find("sonarCable");
      m.pod = find("transducer");
    }
    m.jets = shell.children.filter((c) => c.name === "boost");
    m.props = shell.children.filter(
      (c) => c.name.startsWith("prop") || c.name === "noseProp",
    );
  } else {
    m.wheels = shell.children.find((c) => c.geometry?.userData.wheelRadius);
    m.load = find("load");
    if ([23, 24, 39, 51, 54, 55, 56].includes(u.k)) m.scanner = find("scanner");
  }
  return m;
}

// Local +X is forward. Leave world positions, picking rings and pathfinding alone.
function at(u, forward, right, y) {
  const a = u.g.rotation.y,
    c = Math.cos(a),
    s = Math.sin(a);
  return new T.Vector3(
    u.pos.x + forward * c + right * s,
    y,
    u.pos.z - forward * s + right * c,
  );
}

export function motion(scene, elev, fx, zone) {
  const trail = trails(scene, elev);
  const soil = [0xcbbb9c, 0xe0edfa, 0xe8bd85][zone] || 0xcbbb9c;
  function walk(u, m, t, distance, detail) {
    const { shell, size } = u;
    const gait = Math.min(1, m.speed);
    const phase = (m.phase + distance / (size * 2.86)) % 1;
    const breath = Math.sin(t * 2.95 + m.seed);
    const cue = Math.max(u.pulse ?? -1, u.salute ?? -1);
    const gesture = Math.sin(Math.PI * clamp((t - cue) / 0.82, 0, 1));
    const working = u.contact && u.a[6] < 0 && !distance;
    const lean = 0.135 * gait + (working ? 0.16 : 0.02 * breath);
    const dip = (0.088 + 0.044 * Math.cos(phase * 2 * tau)) * gait;
    shell.rotation.z = -lean;
    if (u.k === 38 || u.k === 41 || u.k === 42)
      shell.rotation.z += 0.087 * (u.kick || 0);
    shell.rotation.y =
      0.078 * Math.sin(phase * tau) * gait +
      (1 - gait) * 0.12 * Math.sin(t * 1.33 + m.seed);
    shell.rotation.x = 0.046 * gait * Math.sin(phase * tau) + m.turn * 0.09;
    shell.position.y = -dip;
    m.body.scale.y = 1 + 0.009 * (1 - gait) * breath;
    for (const { s, hip, knee, arm } of m.limbs) {
      const offset = s > 0 ? 0 : 0.5;
      const p = (phase + offset) % 1;
      // Stance moves the foot back under the hips. On the return stroke the
      // knee lifts and folds, solving the two segments in the sagittal plane.
      const swing = Math.max(0, (p - 0.43) / 0.57);
      const foot = swing ? -Math.cos(Math.PI * swing) : 1 - (2 * p) / 0.43;
      const x = 0.41 * foot;
      const y = 0.765 - dip - 0.32 * Math.sin(Math.PI * swing) ** 2;
      const flex = Math.acos(Math.min(1, Math.hypot(x, y) / 0.77));
      hip.rotation.z = (Math.atan2(x, y) + flex + lean) * gait;
      knee.rotation.z = -2 * flex * gait;
      const carry = s === 1 && (u.k === 16 || u.k === 29);
      arm.rotation.z =
        -(carry ? 0.26 : 0.58) * foot * gait +
        0.06 * Math.sin(t * 2.4 + m.seed + s) * (1 - gait) +
        (working ? 0.86 + 0.22 * s * Math.sin(t * 12) : 0) +
        (s === -1 ? 1.68 * gesture : 0.27 * gesture);
      if (u.k === 42 && s === -1 && u.contact)
        arm.rotation.z += 0.77 + 0.14 * (u.kick || 0);
      if (detail && distance && p < (m.phase + offset) % 1) {
        const a = u.g.rotation.y;
        const pos = at(u, size * 0.32, -s * size * 0.16, 0);
        pos.y = elev(pos.x, pos.z) + 0.08;
        trail.stamp(0, t, pos.x, pos.z, a, size * 0.54, size * 0.32);
        fx.dust(
          pos,
          new T.Vector3(-Math.cos(a) * 0.32, 0.24, Math.sin(a) * 0.32),
          size * 0.96,
          soil,
        );
      }
    }
    m.phase = phase;
  }

  function drive(u, m, t, dt, distance, accel, detail) {
    const { k, shell, size } = u;
    const boat = naval(k);
    const work = k === 28 && u.state.startsWith("装载");
    const yaw = u.g.rotation.y;
    const wide = k === 32 || k === 28 || k === 5 || k === 33;
    const half =
      size *
      (boat
        ? k >= 36
          ? 1.17
          : k === 24
            ? 0.79
            : 0.59
        : wide
          ? 0.85
          : k === 7
            ? 0.5
            : k === 2
              ? 0.55
              : 0.7);
    if (m.wheels) {
      m.spin =
        (m.spin || 0) +
        ((u.phase === "reverse" ? -1 : 1) * distance) /
          (size * m.wheels.geometry.userData.wheelRadius);
      const a = m.spin;
      m.wheels.morphTargetInfluences[0] = Math.cos(a) - 1;
      m.wheels.morphTargetInfluences[1] = -Math.sin(a);
    }
    if (m.load) {
      m.load.visible = u.cargo > 0;
      m.load.position.y = -0.41 * (1 - u.cargo / 100) - 0.442 * (u.dump || 0);
      m.load.position.x = -(u.dump || 0) * 0.524;
      m.load.rotation.z = (u.dump || 0) * 0.17;
    }
    if (boat) {
      shell.rotation.x = 0.048 * Math.sin(t * 2 + m.seed) + m.turn * 0.14;
      shell.rotation.z = 0.023 * Math.cos(t * 1.7 + m.seed) + 0.032 * m.speed;
      shell.position.y = 0.064 * Math.sin(t * 2.2 + m.seed);
      if (k === 52) {
        m.depth = damp(m.depth || 0, u.dived ? 1 : 0, 4.2, dt);
        shell.position.y -= 1.52 * m.depth;
        if (u.dived) return;
      }
    } else {
      // Spring back to level after acceleration, braking or a sharp turn.
      const bump = Math.sin(m.distance * 7.2 + m.seed);
      m.pitch = damp(m.pitch, clamp(accel * 0.009, -0.085, 0.085), 13, dt);
      m.roll = damp(m.roll, m.turn * (wide ? 0.061 : 0.102), 9, dt);
      shell.rotation.x = m.roll + 0.013 * bump * m.speed;
      shell.rotation.z =
        m.pitch + 0.014 * Math.sin(m.distance * 4.81) * m.speed;
      shell.position.y =
        0.028 * Math.abs(bump) * m.speed +
        (work ? 0.021 * Math.sin(t * 35) : 0);
    }
    if (!distance || !detail) return;
    const rear =
      size *
      (boat
        ? k >= 36
          ? 3.58
          : k === 24
            ? 2.27
            : 1.56
        : k === 32
          ? 1.81
          : k === 28
            ? 1.05
            : k === 7
              ? 0.65
              : 0.97);
    if (m.distance >= m.stamp) {
      const span = boat ? 0.44 : 0.36;
      const p = at(u, -rear, 0, 0);
      trail.stamp(
        boat ? 2 : 1,
        t,
        p.x,
        p.z,
        yaw,
        span * (boat ? 2.24 : 1.55),
        half * (boat ? 3.6 : 2.78),
      );
      m.stamp = m.distance + span;
    }
    if (t >= m.dust) {
      m.dust = t + (boat ? 0.14 : 0.17);
      for (const side of [-1, 1]) {
        const p = at(u, boat ? rear * 0.45 : -rear, half * side, 0);
        p.y = boat ? 0.12 : elev(p.x, p.z) + 0.14;
        const drift = new T.Vector3(
          -0.58,
          boat ? 0.35 : 0.45,
          side * (boat ? 1 : 0.26),
        ).applyQuaternion(u.g.quaternion);
        fx.dust(
          p,
          drift,
          size * (wide || boat ? 1.33 : 0.95),
          boat ? 0xe2faff : soil,
          boat,
        );
      }
    }
  }

  function animate(u, t, dt, detail, travelled) {
    if (!(dt > 0)) return;
    const { k, shell } = u;
    if (building(k)) {
      if (k === 9 || k === 10) {
        const device = (u.device ??= shell.getObjectByName("equipment"));
        device.visible = !u.assembly;
        if (k === 10) device.rotation.y = t * 1.94;
        else {
          device.position.z = Math.sin(t * 0.79) * 0.97;
          if (
            detail &&
            device.visible &&
            !(u.damageStage >= 2) &&
            t >= (u.ventAt || 0)
          ) {
            u.chimney = -(u.chimney || 1);
            fx.puff(
              at(
                u,
                -1.41,
                u.chimney * 1.57,
                u.mount.position.y + (u.chimney > 0 ? 3.98 : 4.48),
              ),
              0.55,
              0x858689,
            );
            u.ventAt = t + 0.49;
          }
        }
      }
      if (k === 19) shell.getObjectByName("array").rotation.y += dt * 0.76;
      if (k === 8) {
        const { mill, shutter, busy, idle } = (u.machinery ??=
          Object.fromEntries(
            ["mill", "shutter", "busy", "idle"].map((key) => [
              key,
              shell.getObjectByName(key),
            ]),
          ));
        const truck = u.berthTruck,
          active = truck?.phase === "unload";
        const open =
          (!!truck && truck.phase !== "exit") ||
          truck?.pos.distanceTo(u.pos) < 4.32;
        shutter.visible = mill.visible = !u.assembly;
        shutter.scale.y = damp(shutter.scale.y, open ? 0.058 : 1, 6.6, dt);
        shutter.position.y = 0.237 + (1 - shutter.scale.y) * 1.75;
        mill.rotation.y += dt * (active ? 12 : 1.83);
        idle.visible = !u.assembly && !truck;
        busy.visible = !u.assembly && !!truck && Math.sin(t * 14) > 0.005;
        if (active && detail && t >= (u.ventAt || 0)) {
          const p = at(u, 0.22, 0.359, u.mount.position.y + 1.11);
          fx.puff(p, 0.61, 0xcca168);
          u.ventAt = t + 0.158;
        }
      }
      return;
    }
    const m = (u.motion ??= rig(u));
    if (m.scanner) m.scanner.rotation.y = (t * 2.81 + m.seed) % tau;
    if (u.kick) u.kick = Math.max(0, u.kick - dt * 6);
    const distance = travelled ?? (u.lastMoved === t ? u.stepLength : 0);
    const delta = u.g.rotation.y - m.yaw;
    m.yaw = u.g.rotation.y;
    m.turn = damp(
      m.turn,
      clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) / (dt * 3.8), -1, 1),
      10,
      dt,
    );
    m.distance += distance;
    const before = m.speed;
    m.speed = damp(before, distance / (u.a[4] * dt), 14, dt);
    if (human(k)) {
      walk(u, m, t, distance, detail);
      if (k === 14 && u.actionUntil > t) {
        shell.rotation.z = -1.33;
        shell.position.y = 0.21;
      }
    } else if (air(k)) {
      if (m.cable) {
        const dipping =
          u.actionUntil > t && !u.parked && !u.rtb && u.mount.position.y < 0.14;
        m.drop = damp(m.drop || 0, dipping ? 1 : 0, 4.6, dt);
        const len = m.drop * (m.cable.position.y + shell.position.y - 0.055);
        m.cable.visible = m.pod.visible = len > 0.045 && !u.parked;
        m.cable.scale.y = Math.max(len, 0.001);
        m.pod.position.y = m.cable.position.y - len;
      }
      if (u.parked) {
        shell.position.y = 0;
        shell.rotation.set(0, 0, 0);
        for (const plume of m.jets) plume.scale.y = 0.001;
        return;
      }
      const wing = fixedWing(k);
      for (const plume of m.jets)
        plume.scale.y =
          (u.fastUntil > t ? 1.95 : 0.8) + 0.22 * Math.sin(t * 39);
      shell.position.y =
        (k === 40 ? 2.35 : 0) + 0.107 * Math.sin(t * 3 + m.seed);
      shell.rotation.x = damp(
        shell.rotation.x,
        -m.turn * (wing ? 1.02 : 0.37) * (1 - (u.landed || 0)),
        6,
        dt,
      );
      shell.rotation.z = wing
        ? (u.rtb ? -0.13 : 0.16) * (u.landed || 0) +
          0.013 * Math.sin(t * 2.1 + m.seed)
        : -0.091 * m.speed + 0.021 * Math.sin(t * 2.1 + m.seed);
      for (const rotor of m.rotors)
        rotor.rotation.y +=
          dt *
          (k === 43 || k === 53
            ? 26 * rotor.userData.direction
            : k === 25
              ? 23
              : rotor.position.z > 0
                ? 36
                : -36);
      if (m.tail) m.tail.rotation.z += dt * 41;
      for (const prop of m.props) prop.rotation.x += dt * 35;
    } else drive(u, m, t, dt, distance, (m.speed - before) / dt, detail);
  }
  return { animate, draw: trail.draw };
}
