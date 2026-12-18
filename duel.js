import { airState, readAir, recall } from "./sorties.js";
import { replayShot } from "./naval-wing.js";
import { setExperience, specializeVeteran } from "./veterancy.js";
import { building, compatible } from "./rules.js";
import { awareness } from "./perception.js";
// Short head-to-head rounds on the same field. The host advances a single
// simulation. The other seat sends orders and gets visible state at 20 Hz.
export const detachment = [
  33, 33, 5, 0, 39, 38, 14, 14, 41, 41, 42, 40, 43, 34, 35, 15,
];
export function detachmentControls(el, army, select, clear, thumbs) {
  const rail = el("detachment");
  rail.hidden = false;
  const groups = [
    ["重装突击", [33, 5, 0]],
    ["防空掩护", [38, 39]],
    ["步兵分队", [14, 15, 41, 42]],
    ["空中支援", [40, 43, 34, 35]],
  ];
  const refresh = groups.map(([name, kinds]) => {
    const button = document.createElement("button");
    const group = () => army().filter((u) => kinds.includes(u.k) && u.h > 0);
    button.innerHTML =
      '<img alt="" src="' +
      thumbs[kinds[0]] +
      '"><span>' +
      name +
      "</span><b></b>";
    button.onclick = () => {
      clear();
      select(group());
    };
    rail.appendChild(button);
    return () => {
      const list = group();
      const value = String(list.length);
      if (button.lastChild.textContent !== value)
        button.lastChild.textContent = value;
      button.disabled = !list.length;
      button.classList.toggle(
        "active",
        list.length > 0 && list.every((u) => u.ring.visible),
      );
    };
  });
  return () => refresh.forEach((update) => update());
}
export function synchronize({
  duel,
  units,
  bases,
  fx,
  V,
  cast,
  release,
  draw,
  finish,
  tip,
}) {
  const { channel, peer, host } = duel;
  const roster = units.slice().sort((a, b) => (host ? a.s - b.s : b.s - a.s));
  const local = roster.filter((u) => u.s === 0),
    remote = roster.filter((u) => u.s === 1);
  for (const [i, u] of roster.entries()) {
    u.number = i;
    u.holdUntil = Infinity;
  }
  let ready = false,
    done = false,
    last = -1,
    now = 0,
    expires = performance.now() + 45000;
  const shots = [];
  const send = (payload) => {
    if (channel.readyState === "open") channel.send(JSON.stringify(payload));
  };
  // A peer may close its window before WebRTC delivers a channel close event.
  // Keep the liveness check independent of the match clock and the pause panel.
  const heartbeat = setInterval(() => {
    if (done) {
      clearInterval(heartbeat);
      return;
    }
    if (performance.now() > expires) return disconnect();
    send(ready ? { pulse: 1 } : { hello: 1 });
  }, 1600);
  window.addEventListener(
    "pagehide",
    () => {
      if (!done) send({ leaving: 1 });
      clearInterval(heartbeat);
      peer.close();
    },
    { once: true },
  );
  const visible = (u) =>
    u.s === 1 ||
    remote.some(
      (a) =>
        a.h > 0 &&
        a.pos.distanceToSquared(u.pos) <=
          (a.k === 3 ? 15 : awareness[a.k]) ** 2,
    );
  if (host) for (const u of remote) u.peerVision = visible;
  const opponent = (id) => (Number.isInteger(id) ? roster[id] : null);
  function order(group, action) {
    if (!host && ready)
      send({
        action,
        commands: group
          .filter((u) => u.h > 0 && !u.s)
          .map((u) => [
            u.number,
            u.goal?.x,
            u.goal?.z,
            u.target?.number,
            !!u.advance,
          ]),
      });
  }
  function execute({ action, commands }) {
    if (!Array.isArray(commands) || commands.length > roster.length) return;
    for (const cmd of commands) {
      if (!Array.isArray(cmd)) continue;
      const [id, x, z, target, rush] = cmd,
        u = opponent(id);
      if (!u || u.s !== 1 || u.h <= 0 || building(u.k)) continue;
      if (action === "firepower" || action === "protection") {
        specializeVeteran(u, action === "firepower" ? 1 : 2);
        continue;
      }
      if (action === "recall") {
        recall(u);
        continue;
      }
      if (action === "skill") {
        cast(u);
        continue;
      }
      if (action !== "move" && action !== "stop") continue;
      const other = opponent(target);
      const lock =
        other &&
        other.s === 0 &&
        other.h > 0 &&
        visible(other) &&
        compatible(u.k, other.k) &&
        u.a[6] > 0;
      if (
        action === "move" &&
        !lock &&
        (!Number.isFinite(x) ||
          !Number.isFinite(z) ||
          Math.abs(x) > 54 ||
          Math.abs(z) > 33)
      )
        continue;
      u.stationary = action === "stop";
      u.target = !u.stationary && lock ? other : null;
      u.goal = u.target || u.stationary ? null : V(x, z);
      u.path = u.anchor = null;
      u.retry = 0;
      u.advance = rush === true;
    }
  }
  function apply(msg) {
    if (
      !Array.isArray(msg.rows) ||
      msg.rows.length !== roster.length ||
      !Number.isFinite(msg.time) ||
      msg.time < now
    )
      return;
    now = msg.time;
    msg.rows.forEach((row, i) => {
      const u = roster[i];
      if (u.h <= 0) return;
      if (row === null) {
        u.g.visible = false;
        u.absent = true;
        return;
      }
      if (
        !Array.isArray(row) ||
        row.length !== 15 ||
        !row.every(Number.isFinite)
      )
        return;
      const [x, z, yaw, h, turret, ready, boost, target, xp] = row;
      if (h <= 0) {
        u.h = 0;
        release(u);
        return;
      }
      if (u.absent) u.pos.set(x, 0, z);
      u.absent = false;
      u.to = V(x, z);
      u.g.rotation.y = yaw;
      u.h = h;
      setExperience(u, Math.max(0, xp));
      readAir(u, row.slice(9, 14));
      u.training = row[14];
      u.ready = ready;
      u.fastUntil = boost;
      u.contact = opponent(target);
      if (u.upper) u.upper.rotation.y = turret;
    });
    if (Array.isArray(msg.shots))
      for (const pair of msg.shots.slice(0, 90)) {
        if (!Array.isArray(pair)) continue;
        const [a, b] = pair.map(opponent);
        if (a && b) replayShot(a, b, msg.time, fx);
      }
    if (msg.result === 1 || msg.result === -1) {
      done = true;
      finish(msg.result === 1 ? "基地失守" : "行动胜利");
    }
  }
  function disconnect() {
    if (done) return;
    done = true;
    finish("连接中断");
  }
  channel.onmessage = (e) => {
    if (done || typeof e.data !== "string" || e.data.length > 64000) return;
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (m.leaving) return disconnect();
    expires = performance.now() + 10500;
    if (m.pulse) return;
    if (m.hello) {
      if (!ready) {
        ready = true;
        tip("双方已就绪　·　摧毁敌方全部建筑");
      }
      if (!m.ack) send({ hello: 1, ack: 1 });
      return;
    }
    if (ready) {
      if (host) execute(m);
      else apply(m);
    }
  };
  channel.onclose = disconnect;
  peer.onconnectionstatechange = () => {
    if (["closed", "failed"].includes(peer.connectionState)) disconnect();
  };
  send({ hello: 1 });
  tip("正在等待另一位指挥官…");
  return {
    order,
    shot(a, b) {
      if (host && visible(a) && visible(b)) shots.push([a.number, b.number]);
    },
    run(dt, t, step) {
      if (done) return;
      if (!ready) return;
      if (!host) {
        draw(now, dt);
        return;
      }
      step(dt);
      const alive = (list) => list.some((u) => building(u.k) && u.h > 0);
      const result = !alive(local) ? -1 : !alive(remote) ? 1 : 0;
      if (!result && (t - last < 0.049 || channel.bufferedAmount > 64000))
        return;
      last = t;
      const rows = roster.map((u) =>
        u.h > 0 && !visible(u)
          ? null
          : [
              u.pos.x,
              u.pos.z,
              u.g.rotation.y,
              u.h,
              u.upper?.rotation.y || 0,
              u.ready,
              u.fastUntil || 0,
              u.contact?.number ?? -1,
              u.xp || 0,
              ...(airState(u)?.map((v) => v ?? 0) ?? [0, 0, 0, 0, 0]),
              u.training || 0,
            ],
      );
      send({ rows, time: t + dt, shots: shots.splice(0), result });
      if (result) {
        done = true;
        finish(result > 0 ? "行动胜利" : "基地失守");
      }
    },
  };
}
