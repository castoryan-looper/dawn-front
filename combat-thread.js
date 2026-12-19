import { concealed } from "./equipment.js";
import { sidestep } from "./reaction.js";
import {
  input as a,
  output as b,
  stride,
  flags as f,
  destination as dest,
} from "./combat-packet.js";

// Single writer, one job in flight. Never clone a scene object or expose a
// shared mutable army. Keep the reference table until the returned step commits.
export function combatThread({
  map,
  sides,
  allied,
  remote,
  visible,
  tech,
  V,
  objective,
  free,
}) {
  let worker,
    url,
    ready = false,
    disabled = false,
    pending,
    buffer,
    timer,
    serial = 0;
  const refs = [null],
    orders = [],
    previous = [],
    states = [],
    info = { completed: 0, failed: 0, worker: 0, revised: 0 };
  function revoke() {
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function stop() {
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    ready = false;
    revoke();
  }
  function finish(packet) {
    const job = pending;
    pending = null;
    clearTimeout(timer);
    if (!job) return;
    if (packet) {
      info.completed++;
      info.worker = packet.ms;
      buffer = packet.data;
    } else info.worker = 0;
    info.returned = performance.now();
    job(packet ? read : null);
  }
  function fail() {
    disabled = true;
    info.failed++;
    stop();
    buffer = null;
    finish(null);
  }
  function warm() {
    if (worker || disabled || typeof __BATTLE_WORKER__ === "undefined") return;
    try {
      url = URL.createObjectURL(
        new Blob([__BATTLE_WORKER__], { type: "text/javascript" }),
      );
      const thread = (worker = new Worker(url, { name: "Dawn Front combat" }));
      thread.onerror = (e) => {
        e.preventDefault();
        if (worker === thread) fail();
      };
      thread.addEventListener("messageerror", () => {
        if (worker === thread) fail();
      });
      thread.onmessage = ({ data }) => {
        if (worker !== thread) return;
        if (data.ready) {
          clearTimeout(timer);
          revoke();
          ready = true;
        } else finish(data);
      };
      thread.postMessage({
        map,
        sides,
        allies: sides.map((_, i) => sides.map((_, j) => allied(i, j))),
      });
      timer = setTimeout(fail, 4000);
    } catch {
      fail();
    }
  }
  const index = (v) => (v?.combatSerial === serial ? v.combatIndex : 0);
  function dispatch(units, fighters, t, done) {
    if (!ready || pending) return false;
    const count = units.length;
    serial++;
    refs.length = orders.length = previous.length = states.length = count + 1;
    const length = (count + 1) * stride;
    if (!buffer || buffer.length < length)
      buffer = new Float64Array(Math.ceil(length / 16384) * 16384);
    const d = buffer;
    let batteries = 0;
    for (let i = 1; i <= count; i++) {
      const u = (refs[i] = units[i - 1]);
      u.combatIndex = i;
      u.combatSerial = serial;
    }
    for (const u of fighters) {
      u.fightSerial = serial;
      if (u.k === 59) batteries |= 1 << u.s;
    }
    const everyone = (1 << sides.length) - 1;
    for (let i = 1; i <= count; i++) {
      const u = refs[i],
        o = i * stride;
      const active = u.fightSerial === serial;
      const flags =
        (active ? f.fighter : 0) |
        (u.inside ? f.inside : 0) |
        (u.dived ? f.dived : 0) |
        (u.goal ? f.goal : 0) |
        (u.advance ? f.advance : 0) |
        (u.stationary ? f.stationary : 0) |
        (u.holdUntil > t ? f.hold : 0) |
        (u.sortie ? f.sortie : 0) |
        (u.braced ? f.braced : 0) |
        (u.parked || u.rtb || u.entering || u.lockedToBay || u.descending
          ? f.noReaction
          : 0);
      d[o + a.flags] = states[i] = flags;
      d[o + a.id] = u.netId;
      d[o + a.kind] = u.k;
      d[o + a.side] = u.s;
      d[o + a.x] = u.pos.x;
      d[o + a.y] = u.pos.y;
      d[o + a.z] = u.pos.z;
      d[o + a.hp] = u.h;
      d[o + a.max] = u.a[3];
      d[o + a.range] = u.a[5];
      d[o + a.hit] = u.a[6];
      d[o + a.cycle] = u.a[7];
      d[o + a.armor] = u.armor ?? NaN;
      // Single player AI needs fog queries only for concealed units or coastal batteries.
      const check = concealed(u, t) ? everyone : remote;
      let seen = u.g.visible ? 1 : 0;
      for (let bits = (check | batteries) & ~1; bits; bits &= bits - 1) {
        const s = 31 - Math.clz32(bits & -bits);
        if (!allied(s, u.s) && visible(s, u)) seen |= 1 << s;
      }
      d[o + a.observed] = seen;
      d[o + a.visible] = seen | (everyone & ~(check | 1));
      d[o + a.action] = u.actionUntil;
      d[o + a.fury] = u.furyUntil;
      d[o + a.alert] = u.alertUntil;
      d[o + a.lastMove] = u.lastMoved ?? u.createdAt;
      d[o + a.pulse] = u.pulse ?? NaN;
      d[o + a.fleet] = u.fleetUntil;
      d[o + a.aegis] = u.aegisUntil;
      d[o + a.smoke] = u.smokeUntil;
      d[o + a.screen] = u.screenUntil;
      if (!active) {
        previous[i] = orders[i] = null;
        continue;
      }
      previous[i] = u.target;
      orders[i] = u.goal;
      d[o + a.lock] = index(u.target);
      d[o + a.contact] = index(u.contact);
      d[o + a.raider] = index(u.raider);
      d[o + a.anchorX] = u.anchor?.x ?? NaN;
      d[o + a.anchorZ] = u.anchor?.z ?? NaN;
      d[o + a.cd] = u.cd;
      d[o + a.asw] = u.aswReady;
      d[o + a.scan] = u.nextSweep;
      d[o + a.tech] = tech(u);
      const r = u.response;
      d[o + a.until] = r?.until;
      if (r) {
        d[o + a.attacker] = index(r.attacker);
        d[o + a.expires] = r.expires;
        d[o + a.homeX] = r.home.x;
        d[o + a.homeZ] = r.home.z;
      }
    }
    pending = done;
    buffer = null;
    try {
      worker.postMessage({ data: d, count, t }, [d.buffer]);
      timer = setTimeout(fail, 1500);
    } catch {
      fail();
    }
    return true;
  }
  function read(u, t) {
    const i = index(u),
      o = i * stride,
      d = buffer;
    // Re-evaluate changed orders locally. The result cannot override a stop,
    // target switch or move that arrived while the worker was computing.
    const target = refs[d[o + b.target]],
      contact = refs[d[o + b.contact]];
    if (
      !i ||
      orders[i] !== u.goal ||
      previous[i] !== u.target ||
      !!(states[i] & f.stationary) !== !!u.stationary ||
      !!(states[i] & f.advance) !== !!u.advance ||
      (contact &&
        (contact.h <= 0 ||
          contact.inside ||
          (!u.s && !contact.g.visible && u.a[6] > 0) ||
          (u.a[6] < 0 && contact.h >= contact.a[3])))
    ) {
      info.revised++;
      u.nextSweep = 0;
      return null;
    }
    u.contact = contact;
    u.target = refs[d[o + b.lock]];
    u.nextSweep = d[o + b.scan];
    if (Number.isNaN(d[o + b.anchorX])) u.anchor = null;
    else if (
      !u.anchor ||
      u.anchor.x !== d[o + b.anchorX] ||
      u.anchor.z !== d[o + b.anchorZ]
    )
      u.anchor = V(d[o + b.anchorX], d[o + b.anchorZ]);
    if (u.response && t >= u.response.until) u.response = null;
    const kind = d[o + b.dest];
    let p =
      kind === dest.order
        ? u.goal
        : kind === dest.anchor
          ? u.anchor
          : kind === dest.chase
            ? contact?.pos
            : kind === dest.objective
              ? objective(u)
              : null;
    if (d[o + b.evade] && u.response)
      p = sidestep(u, u.response, t, free, d[o + b.evade] === 1) || p;
    return {
      target,
      dest: p,
      shot: d[o + b.fire]
        ? { damage: d[o + b.damage], cd: d[o + b.cd], aswReady: d[o + b.asw] }
        : null,
    };
  }
  window.addEventListener("pagehide", () => {
    disabled = true;
    stop();
    finish(null);
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) disabled = false;
  });
  return {
    warm,
    dispatch,
    info,
    get busy() {
      return !!pending;
    },
    get ready() {
      return ready;
    },
    get disabled() {
      return disabled;
    },
  };
}
