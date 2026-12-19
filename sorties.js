import { fixedWing, turnAllowance } from "./maneuvers.js";
import { recoveryLeft } from "./recon.js";
import { canEngage } from "./maritime.js";
import { height } from "./rules.js";
import { awareness } from "./perception.js";

// Fleet capacity belongs to a player. A physical bay is occupied only
// while parked or on approach. Carrier aircraft have an independent cycle.
export const stands = (b) => 4 + 2 * (b.apronLevel || 0);
const extensions = [
  { cost: 600, seconds: 10 },
  { cost: 900, seconds: 15 },
];
export function expansion(b) {
  return b?.k === 10 && b.h > 0 ? extensions[b.apronLevel || 0] : null;
}
export function extend(b, t, funds) {
  const tier = expansion(b);
  if (!tier || b.apronUntil || funds < tier.cost) return 0;
  b.apronUntil = t + tier.seconds;
  return tier.cost;
}
export function markApron(b) {
  const level = b.apronLevel || 0;
  if (b.drawnApron === level) return;
  b.drawnApron = level;
  for (let i = 1; i <= 2; i++) {
    const mesh = b.shell?.getObjectByName("stands" + i);
    if (mesh) mesh.visible = i <= level;
  }
}
export const maxSupply = 2.5;
export const hoseRange = 10;
export const endurance = {
  1: 72,
  4: 65,
  25: 60,
  26: 57,
  34: 48,
  35: 54,
  43: 49,
  48: 88,
  49: 82,
  50: 61,
  53: 75,
};
export const aircraft = (k) => Object.hasOwn(endurance, k);
export const airHeight = (u) =>
  u.size * height(u.k) * (1 - (u.landed || 0)) + 0.425 * (u.landed || 0);
// Half a minute repairs a full airframe. Fuel and repairs run in parallel.
export const repairingAircraft = (u) => u.parked && u.h > 0 && u.h < u.a[3];
export const flightStatus = (u) =>
  u.parked
    ? repairingAircraft(u)
      ? "机务维修"
      : u.fuel < 1 || (u.k === 48 && u.supply < maxSupply)
        ? "加油"
        : "待命"
    : u.divert
      ? "缺机位"
      : u.rtb
        ? "返航"
        : u.feeding
          ? "供油中"
          : fixedWing(u.k) && (u.orbit || (!u.goal && !u.target && !u.contact))
            ? "巡航空域"
            : "飞行";
export function airState(u) {
  if (u.k === 10) return [u.apronLevel || 0, u.apronUntil || 0];
  if (!aircraft(u.k)) return null;
  const a = [
    Math.round(u.fuel * 1000),
    Math.round(100 * (u.landed || 0)),
    u.parked ? 2 : u.divert ? 3 : u.rtb ? 1 : 0,
    u.homeId,
    u.bay,
  ];
  if (u.k === 48)
    a.push(Math.round((u.supply ?? maxSupply) * 1000), u.feeding || 0);
  if (u.k === 50) a.push(u.payload ?? 3, u.salvoAt || 0);
  return a;
}
export function readAir(u, state) {
  if (!state) return;
  if (u.k === 10) {
    [u.apronLevel, u.apronUntil] = state;
    markApron(u);
    return;
  }
  if (!aircraft(u.k)) return;
  if (u.k === 48) {
    u.supply = state[5] / 1000;
    u.feeding = state[6];
  }
  if (u.k === 50) {
    u.payload = state[5];
    u.salvoAt = state[6];
  }
  const [fuel, landed, mode, id, bay] = state;
  Object.assign(u, {
    fuel: fuel / 1000,
    landed: landed / 100,
    parked: mode === 2,
    rtb: mode === 1 || mode === 3,
    divert: mode === 3,
    homeId: id,
    bay,
  });
}
export function recall(u) {
  if (!aircraft(u.k) || u.parked || u.rtb) return false;
  u.rtb = true;
  if (u.k === 53) u.actionUntil = 0;
  u.feeding = 0;
  u.task =
    u.goal =
    u.contact =
    u.target =
    u.path =
    u.anchor =
    u.orbit =
    u.flyPast =
      null;
  u.defend = u.returningHQ = false;
  return true;
}
export function flightControl({
  units,
  move,
  nearby,
  allied,
  duel,
  width,
  tip,
}) {
  const hub = duel ? 3 : 10;
  const fields = (s) =>
    units().filter((b) => b.s === s && b.k === hub && b.h > 0);
  const active = (s) =>
    units().filter((u) => u.s === s && aircraft(u.k) && u.h > 0);
  function capacity(s, queued = 0) {
    const total = fields(s).reduce((n, b) => n + stands(b), 0),
      used = active(s).length;
    return { used, total, full: used + queued >= total };
  }
  // Shared, mutable index for the duration of a simulation step. Never
  // keep an occupied bit after a departure, or book one bay twice.
  let roster,
    stamp = -1;
  function parking(t) {
    if (t !== undefined && stamp === t && roster) return roster;
    stamp = t;
    const bases = [],
      taken = new Map();
    for (const u of units()) {
      if (!(u.h > 0)) continue;
      if (u.k === hub) bases.push(u);
      else if (aircraft(u.k) && u.homeId != null && (u.parked || u.rtb))
        taken.set(u.homeId, (taken.get(u.homeId) || 0) | (1 << u.bay));
    }
    return (roster = { bases, taken });
  }
  function vacancy(s, preferred, point, index = parking()) {
    let result,
      best = Infinity;
    for (const base of index.bases) {
      if (base.s !== s || base.h <= 0 || base.sold) continue;
      const mask = index.taken.get(base.netId) || 0;
      if (mask === (1 << stands(base)) - 1) continue;
      const d =
        base === preferred ? -1 : point ? point.distanceToSquared(base.pos) : 0;
      if (d >= best) continue;
      for (let bay = 0; bay < stands(base); bay++)
        if (!(mask & (1 << bay))) {
          result = { base, bay };
          best = d;
          break;
        }
    }
    return result;
  }
  function release(u) {
    if (u.homeId != null && roster) {
      const mask = roster.taken.get(u.homeId) || 0;
      roster.taken.set(u.homeId, mask & ~(1 << u.bay));
    }
    u.airbase = u.homeId = u.stand = u.bay = null;
  }
  function launch(u) {
    release(u);
    u.parked = false;
    u.idle = u.retry = 0;
    u.path = u.transfer = null;
  }
  function openBays(base, index = parking()) {
    const mask = index.taken.get(base.netId) || 0;
    const bays = [];
    for (let bay = 0; bay < stands(base); bay++)
      if (!(mask & (1 << bay))) bays.push(bay);
    return bays;
  }
  function canLand(s, b) {
    return !duel && b?.k === hub && b.h > 0 && !b.sold && allied(s, b.s);
  }
  function landAt(group, base) {
    const index = parking(),
      slots = openBays(base, index);
    let accepted = 0;
    // Existing reservations stay valid when the player repeats an order.
    for (const u of group) {
      if (!aircraft(u.k) || u.h <= 0 || !canLand(u.s, base)) continue;
      if (u.homeId === base.netId && (u.parked || u.rtb)) {
        u.transfer = u.goal = u.task = u.target = u.contact = u.path = null;
        u.parkHold = true;
        accepted++;
        continue;
      }
      if (!slots.length) continue;
      const bay = slots.shift();
      if (u.parked && (u.fuel < 1 || (u.k === 48 && u.supply < maxSupply))) {
        // Keep the current bay until serviced. Revalidate at takeoff.
        u.transfer = base;
        u.goal = u.target = u.task = null;
        accepted++;
        continue;
      }
      launch(u);
      u.rtb = false;
      recall(u);
      u.parkHold = true;
      u.stationary = false;
      assign(u, { base, bay });
      accepted++;
    }
    return accepted;
  }
  function retask(u) {
    if (!aircraft(u.k)) return;
    u.transfer = null;
    u.parkHold = false;
    if (u.rtb) {
      release(u);
      u.rtb = u.divert = false;
      u.retry = u.idle = 0;
    }
  }
  function returnWing(group) {
    const index = parking();
    for (const u of group)
      if (recall(u)) {
        u.parkHold = true;
        const slot = vacancy(u.s, null, u.pos, index);
        if (slot) assign(u, slot);
        else u.divert = true;
      }
  }
  function assign(u, { base, bay }) {
    if (roster)
      roster.taken.set(
        base.netId,
        (roster.taken.get(base.netId) || 0) | (1 << bay),
      );
    u.airbase = base;
    u.homeId = base.netId;
    u.bay = bay;
    u.divert = false;
    const p = base.pos.clone();
    const x = duel ? (bay - 1.5) * 1.48 : ((bay % 4) - 1.5) * 0.866,
      z = duel ? 4.45 : bay < 4 ? 1.35 : 0.472;
    const a = base.g.rotation.y;
    p.x += Math.cos(a) * x + Math.sin(a) * z;
    p.z += Math.cos(a) * z - Math.sin(a) * x;
    u.stand = p;
  }
  function place(u) {
    if (u.k === 50) u.payload = 3;
    u.parked = true;
    u.rtb = false;
    u.landed = 1;
    u.idle = 0;
    u.orbit = null;
    u.contact = null;
    u.pos.copy(u.stand);
    u.g.rotation.y = u.airbase.g.rotation.y - Math.PI / 2;
  }
  function commission(u, slot) {
    assign(u, slot);
    u.fuel = 1;
    if (u.k === 48) u.supply = maxSupply;
    place(u);
  }
  // Estimate the return leg at cruise speed, accounting for slow approach
  // and the long-distance speed bands used on very large theatres.
  function reserve(u, d, t) {
    const v = u.a[4],
      near = Math.min(d, 80);
    const delay = turnAllowance(u.k) + (d > 80 ? recoveryLeft(u, t) : 0);
    if (width <= 80) return d / v + 4 + delay;
    if (width <= 300) return (near + Math.max(0, d - 80) / 1.8) / v + 4 + delay;
    return (
      (near +
        Math.min(180, Math.max(0, d - 80)) / 3 +
        Math.max(0, d - 260) / 4.5) /
        v +
      5 +
      delay
    );
  }
  // Pump into a single receiver. Lock on until topped up so two
  // low aircraft do not steal the hose from each other every frame.
  function refuel(u, dt, t) {
    let next = null;
    if (u.landed === 0 && u.supply > 0) {
      for (const v of nearby(u)) {
        if (
          !aircraft(v.k) ||
          v.k === 48 ||
          v.h <= 0 ||
          v.parked ||
          v.landed > 0 ||
          v.fuel <= 0 ||
          !allied(u.s, v.s)
        )
          continue;
        if (v.pos.distanceToSquared(u.pos) > hoseRange ** 2) continue;
        if (v.netId === u.feeding && v.fuel < 0.95) {
          next = v;
          break;
        }
        if (v.fuel < 0.65 && (!next || v.fuel < next.fuel)) next = v;
      }
    }
    u.feeding = next?.netId || 0;
    if (!next) return;
    const pumped = Math.min(
      dt * 0.15 * (u.actionUntil > t ? 1.6 : 1),
      u.supply,
      0.96 - next.fuel,
    );
    u.supply -= pumped;
    next.fuel += pumped;
    if (u.supply < 0.00001) recall(u);
  }
  function step(u, dt, t) {
    if (u.k === 10 && u.apronUntil && t >= u.apronUntil && u.h > 0) {
      u.apronUntil = 0;
      u.apronLevel = (u.apronLevel || 0) + 1;
      markApron(u);
      if (!u.s) tip("机场扩建完成 · " + stands(u) + " 个机位");
    }
    if (!aircraft(u.k)) return false;
    u.fuel ??= 1;
    if (u.k === 50) u.payload ??= 3;
    if (u.k === 48) u.supply ??= maxSupply;
    u.landed ??= 0;
    if (
      u.airbase &&
      (u.airbase.h <= 0 || u.airbase.sold || !allied(u.s, u.airbase.s))
    ) {
      const sold = u.airbase.sold;
      launch(u);
      u.landed = 0;
      recall(u);
      const slot = vacancy(u.s, null, u.pos, parking(t));
      if (slot) assign(u, slot);
      else u.divert = true;
      if (!u.s && !sold)
        tip(
          slot
            ? "机场被毁 · 已改降备用机场"
            : "机场被毁 · 请在燃油耗尽前补建机场",
        );
    }
    if (u.parked) {
      if (u.airbase?.h > 0 && allied(u.s, u.airbase.s) && repairingAircraft(u))
        u.h = Math.min(u.a[3], u.h + (u.a[3] * dt) / 30);
      u.fuel = Math.min(1, u.fuel + dt / 10);
      if (u.k === 48)
        u.supply = Math.min(maxSupply, u.supply + (dt * maxSupply) / 10);
      // Keep orders received during refuelling. Do not chain takeoffs on fumes.
      if (u.fuel < 1 || (u.k === 48 && u.supply < maxSupply)) return true;
      if (u.transfer) {
        const dest = u.transfer;
        u.transfer = null;
        if (!landAt([u], dest) && !u.s) tip("目标机场无可用机位");
        return true;
      }
      if (u.parkHold && !u.goal && !u.target && !u.task) return true;
      // An explicit sortie can launch on full fuel. Automatic patrols wait
      // for maintenance, including transports that normally take off at once.
      if (!u.goal && !u.target && !u.task && repairingAircraft(u)) return true;
      if (!u.goal && !u.target && !u.task && u.k !== 26) {
        if (
          u.k === 25 ||
          u.k === 49 ||
          u.k === 48 ||
          u.stationary ||
          !nearby(u).some(
            (v) =>
              v.h > 0 &&
              !v.inside &&
              !allied(v.s, u.s) &&
              canEngage(u, v) &&
              v.pos.distanceTo(u.pos) < Math.min(14, awareness[u.k]) &&
              (u.peerVision ? u.peerVision(v) : u.s || v.g.visible),
          )
        )
          return true;
      }
      launch(u);
    }
    const duration =
      endurance[u.k] * (width > 300 ? 3.2 : width > 80 ? 1.55 : 1);
    u.fuel = Math.max(
      0,
      u.fuel -
        (dt / duration) *
          ((u.k === 26 || u.k === 1) && u.actionUntil > t ? 0.5 : 1),
    );
    const slot = !u.stand ? vacancy(u.s, null, u.pos, parking(t)) : null;
    if (u.rtb && !u.stand) {
      if (slot) assign(u, slot);
      else u.divert = true;
    }
    let d = u.stand
      ? u.pos.distanceTo(u.stand)
      : slot
        ? u.pos.distanceTo(slot.base.pos) + 1.85
        : Infinity;
    if (!u.rtb) {
      u.landed = Math.max(0, u.landed - dt * 1.48);
      u.idle =
        u.goal ||
        u.target ||
        u.contact ||
        u.task ||
        (fixedWing(u.k) && u.stationary) ||
        u.k === 26 ||
        u.k === 48 ||
        u.k === 49 ||
        u.k === 53
          ? 0
          : (u.idle || 0) + dt;
      const reserveReached =
        u.stand || slot
          ? u.fuel * duration <= reserve(u, d, t)
          : u.fuel * duration <= 5;
      if (reserveReached || ((u.stand || slot) && u.idle >= 5)) {
        if (slot) {
          assign(u, slot);
          d = u.pos.distanceTo(u.stand);
        }
        u.divert = !u.stand;
        if (!u.s && u.ring.visible && reserveReached)
          tip(u.divert ? "目标机场无可用机位" : "燃油进入返航余量 · 自动返航");
        recall(u);
      }
    }
    if (u.rtb && u.stand && d < 0.58) {
      place(u);
      return true;
    }
    if (u.fuel <= 0) {
      u.h = 0;
      if (!u.s) tip("燃油耗尽 · 飞机损失");
      return true;
    }
    if (u.k === 48 && !u.rtb) refuel(u, dt, t);
    if (!u.rtb) return false;
    u.contact = u.task = null;
    if (u.stand) {
      move(u, u.stand, dt);
      const approach = !fixedWing(u.k) || u.pos.distanceTo(u.stand) < d;
      u.landed = approach ? 1 - Math.min(1, Math.max(0, d - 0.42) / 4.2) : 0;
    } else if (fixedWing(u.k)) move(u, null, dt);
    return true;
  }
  return {
    capacity,
    vacancy,
    commission,
    step,
    openBays,
    canLand,
    landAt,
    retask,
    returnWing,
  };
}
// Keep the actual model on the apron. Scale and altitude blend together
// without changing collision checks or mutating a shared mesh.
export function poseAircraft(u) {
  if (!u.flightFrame) return;
  const blend = u.landed || 0;
  const scale =
    u.k >= 48 && u.k <= 50
      ? 1.36 - 1.168 * blend
      : 1 - blend * (u.k === 26 ? 0.78 : 0.7);
  u.ring.position.y = 0.09 + 0.26 * blend;
  u.ring.scale.setScalar(1 - 0.66 * blend);
  u.flightFrame.scale.setScalar(scale);
  u.flightFrame.position.y = airHeight(u) / u.size - height(u.k) * scale;
}
