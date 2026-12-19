import { serviceState, receiveService } from "./field-service.js";
import { destination } from "./field-orders.js";
import { airState, readAir } from "./sorties.js";
import { replayShot } from "./naval-wing.js";
import { building, lineFor, duration, availableTo } from "./rules.js";
import { trainTime, productionRate } from "./market.js";
import { stats } from "./stats.js";
import { setExperience } from "./veterancy.js";

// The same production clocks are used for the local and remote commanders.
export function commandPost(funds) {
  return {
    money: funds,
    jobs: { sites: null, defense: null },
    queues: { troops: [], vehicles: [], fleet: [], flight: [] },
    support: { 10: 0, 19: 0, survey: 0 },
  };
}
export function requestProduction(post, k, side, cancel, hero) {
  if (
    !Number.isInteger(k) ||
    !Object.hasOwn(lineFor, k) ||
    !availableTo(side, k)
  )
    return;
  const line = lineFor[k],
    job = post.jobs[line],
    queue = post.queues[line],
    price = stats[k][2];
  if (cancel) {
    if (queue) {
      const i = queue.map((q) => q.k).lastIndexOf(k);
      if (i < 0) return;
      queue.splice(i, 1);
    } else if (job?.k === k) post.jobs[line] = null;
    else return;
    post.money += price;
    return;
  }
  if (job) {
    if (job.k === k && job.left > 0) job.hold = !job.hold;
    return;
  }
  if (post.money < price || queue?.length >= 256) return;
  if (k === 42 && (hero || queue.some((q) => q.k === 42))) return;
  post.money -= price;
  if (queue) {
    const total = trainTime(k, side);
    queue.push({ k, total, remaining: total });
  } else
    post.jobs[line] = { k, left: duration[k], total: duration[k], hold: false };
}
export function advanceProduction(post, s, dt, power, missing, produce, ready) {
  for (const job of Object.values(post.jobs)) {
    if (!job || job.hold || job.left <= 0 || missing(job.k, s).length) continue;
    job.left = Math.max(0, job.left - dt * productionRate(power));
    if (!job.left) ready?.(job.k, true);
  }
  for (const queue of Object.values(post.queues)) {
    const q = queue[0];
    if (!q || missing(q.k, s).length) continue;
    q.remaining = Math.max(0, q.remaining - dt * productionRate(power));
    if (!q.remaining && produce(q.k, s)) {
      queue.shift();
      ready?.(q.k, false);
    }
  }
}
const round = (n) => Math.round(n * 100) / 100;
export function networkMatch({
  lan,
  players,
  units,
  remaining,
  posts,
  allied,
  viewOf,
  scans,
  nodes,
  knownOre,
  sites,
  execute,
  receive,
  tip,
  finish,
  clock,
  handover,
  fx,
}) {
  const { socket, host, send } = lan;
  const local = (s) => players.findIndex((p) => p.seat === s);
  let live = false,
    done = false,
    last = -1,
    shots = [];
  const losses = [];
  const messages = new Map();
  function notify(s, text) {
    messages.set(s, text);
  }
  function frame(s, t) {
    const see = viewOf(s),
      visible = units().filter((u) => allied(s, u.s) || see(u.pos, 0, u));
    const ids = new Set(visible.map((u) => u.netId));
    const rows = visible.map((u) => {
      const stop = u.s === s ? destination(u, t) : null;
      const lock = u.target || u.contact;
      return [
        u.netId,
        u.k,
        u.s,
        round(u.pos.x),
        round(u.pos.z),
        round(u.g.rotation.y),
        round(u.h),
        round(u.upper?.rotation.y || 0),
        u.ready,
        u.fastUntil || 0,
        u.xp || 0,
        ids.has(lock?.netId) ? lock.netId : 0,
        stop?.x,
        stop?.z,
        u.cargo || 0,
        u.phase,
        u.state,
        u.dump,
        !!u.stationary,
        u.descending || 0,
        airState(u),
        u.pulse ?? null,
        u.actionUntil || 0,
        u.smokeUntil || 0,
        u.screenUntil || 0,
        u.training || 0,
        serviceState(u),
        u.aegisUntil || 0,
        u.fleetUntil || 0,
        u.revealedUntil || 0,
        !!u.dived,
        ...(u.s === s && u.orbit
          ? [[round(u.orbit.x), round(u.orbit.z), u.circuit]]
          : u.alertUntil > t
            ? [null]
            : []),
        ...(u.alertUntil > t ? [u.alertUntil] : []),
      ];
    });
    const alive = players.some((_, i) => allied(s, i) && remaining[i] > 0);
    const won = !players.some((_, i) => !allied(s, i) && remaining[i] > 0);
    const result = !alive ? "基地失守" : won ? "行动胜利" : "";
    const post = posts[s];
    const ore = [];
    nodes.forEach((n, i) => {
      if (see(n.pos, 10) && (see(n.pos) || n.cells.some((c) => see(c.pos)))) {
        knownOre[s].add(n);
        ore.push([
          i,
          round(n.stock),
          n.boost,
          n.stock === n.capacity ? null : n.cells.map((c) => round(c.stock)),
          n.growth,
          n.nextGrowth,
        ]);
      }
    });
    send({
      type: "frame",
      seat: s,
      t,
      rows,
      result,
      post,
      remaining: remaining.map((n, i) => (allied(s, i) ? n : Number(n > 0))),
      ore,
      sites: sites.map((a) =>
        see(a.pos) ? [a.s, a.captor, a.progress, a.next] : null,
      ),
      scans: scans(s).map((a) => [a.pos.x, a.pos.z, a.vision, a.until]),
      deaths: losses
        .filter((u) => allied(s, u.s) || see(u.pos, 0, u))
        .map((u) => u.netId),
      shots: shots.filter(([a, b]) => ids.has(a) && ids.has(b)),
      tip: messages.get(s),
    });
    messages.delete(s);
  }
  function accept(m) {
    const byID = new Map(units().map((u) => [u.netId, u]));
    receive(m, byID, local);
    for (const [id, target, gun] of m.shots) {
      const a = byID.get(id),
        b = byID.get(target);
      if (a && b) replayShot(a, b, m.t, fx, gun);
    }
    if (m.tip) tip(m.tip);
    if (m.result) {
      done = true;
      finish(m.result);
    }
  }
  socket.onmessage = (e) => {
    if (done) return;
    const m = JSON.parse(e.data);
    if (m.type === "go") {
      live = true;
      tip("联机已就绪 · D 展开基地 · Tab 查看队伍");
    }
    if (m.type === "bot") {
      const p = players[local(m.seat)];
      if (p) {
        if (host) handover(m.seat);
        p.human = false;
        tip(p.name + " 已离线，电脑接管");
      }
    }
    if (!live) return;
    if (
      m.type === "action" &&
      host &&
      players[m.seat]?.human &&
      remaining[m.seat]
    )
      execute(m.seat, m.action, notify);
    if (m.type === "frame" && !host) accept(m);
  };
  socket.onclose = () => {
    if (!done) finish("连接中断");
    done = true;
  };
  tip("等待所有指挥官载入战场…");
  if (socket.readyState === 1) send({ type: "loaded" });
  else socket.onclose();
  return {
    loss(u) {
      losses.push(u);
    },
    shot(a, b, gun = false) {
      if (a.netId && b.netId)
        shots.push(gun ? [a.netId, b.netId, 1] : [a.netId, b.netId]);
    },
    order(group, kind) {
      if (host || !live) return;
      send({
        type: "action",
        action: { kind, ids: group.map((u) => u.netId) },
      });
    },
    run(dt, t, step) {
      if (!live || done) return;
      if (!host) return receive(null, null, null, dt);
      // A host can publish only a completed combat step, never a half-tick.
      function publish() {
        if (!live || done) return;
        const now = clock();
        const ended = !remaining.some(
          (n, i) => n && remaining.some((m, j) => m && !allied(i, j)),
        );
        if (!ended && (now - last < 0.078 || socket.bufferedAmount > 500000))
          return;
        last = now;
        for (let s = 1; s < players.length; s++)
          if (players[s].human) frame(s, now);
        shots = [];
        losses.length = 0;
        if (ended) done = true;
      }
      if (step(dt, publish) !== true) publish();
    },
  };
}
export function readUnit(u, row, V) {
  const [
    ,
    ,
    ,
    x,
    z,
    yaw,
    h,
    turret,
    ready,
    fastUntil,
    xp,
    ,
    gx,
    gz,
    cargo,
    phase,
    state,
    dump,
    stationary,
    descending,
    flight,
    pulse,
    actionUntil,
    smokeUntil,
    screenUntil,
  ] = row;
  readAir(u, flight);
  u.training = row[25] || 0;
  receiveService(u, row[26]);
  u.aegisUntil = row[27] || 0;
  u.fleetUntil = row[28] || 0;
  u.revealedUntil = row[29] || 0;
  u.dived = !!row[30];
  u.alertUntil = row[32] || 0;
  u.orbit = row[31] ? V(row[31][0], row[31][1]) : null;
  u.circuit = row[31]?.[2];
  u.pulse = pulse ?? undefined;
  u.to = V(x, z);
  if (building(u.k) || u.pos.distanceToSquared(u.to) > 144) u.pos.copy(u.to);
  u.g.rotation.y = yaw;
  if (u.upper) u.upper.rotation.y = turret;
  Object.assign(u, {
    h,
    ready,
    fastUntil,
    cargo,
    phase,
    state,
    dump,
    stationary,
    actionUntil,
    smokeUntil,
    screenUntil,
    descending,
    goal: gx == null ? null : V(gx, gz),
  });
  setExperience(u, xp);
}
