import { returnOre, undock } from "./loading-bay.js";
import { orePrice } from "./market.js";
import { nearestCell } from "./ore-fields.js";
import { air, building, naval, human } from "./rules.js";
import { activate, tactics } from "./tactics.js";
import { skills } from "./balance.js";

const nearest = (items, p) =>
  items.reduce(
    (a, b) =>
      !a || p.distanceToSquared(b.pos) < p.distanceToSquared(a.pos) ? b : a,
    null,
  );
export function economy({
  nodes,
  allied,
  move,
  tip,
  pay,
  units,
  time,
  free,
  known = (u, n) => u.s || n.known,
}) {
  function release(u) {
    if (u.cell?.worker === u) u.cell.worker = null;
    u.cell = null;
    u.path = null;
  }
  function issue(u, p) {
    undock(u);
    u.avoidBay = null;
    release(u);
    u.preferred = null;
    u.mark = null;
    u.destination = null;
    u.defer = null;
    u.path = null;
    u.retry = 0;
    u.goal = null;
    u.deposit = null;
    u.returning = false;
    let n = nearest(
      nodes.filter((n) => known(u, n) && n.distance(p) < 1.8),
      p,
    );
    const shop = units().find(
      (b) => b.k === 8 && b.s === u.s && b.pos.distanceTo(p) < 3.4,
    );
    if (n) {
      u.deposit = n;
      u.mark = p.clone();
      u.preferred = n;
      u.auto = true;
    } else if (shop) {
      u.returning = true;
      u.destination = shop;
      u.auto = true;
    } else {
      u.auto = false;
      u.goal = p.clone();
    }
  }
  function step(u, dt) {
    const now = time();
    if (!u.auto) {
      u.state = u.goal ? "转场" : "已停工";
      if (u.goal) move(u, u.goal, dt);
      return;
    }
    if (u.bay && u.bay.h <= 0) undock(u);
    const home =
      u.bay ||
      (u.destination?.h > 0
        ? u.destination
        : nearest(
            units().filter(
              (b) =>
                b.k === 8 &&
                b.s === u.s &&
                b.h > 0 &&
                (b !== u.avoidBay || u.avoidUntil <= now),
            ),
            u.pos,
          ));
    if (!home) {
      release(u);
      u.state = "等待精炼厂";
      return;
    }
    if (u.returning || u.cargo >= 99.999) {
      if (u.cell) release(u);
      u.returning = true;
      returnOre(u, home, now, dt, move, pay, free);
      return;
    }
    const available = (c) =>
      c.stock > 0.001 &&
      // Finish a reserved cell, but let new sprouts accumulate before a return trip.
      (c === u.cell || u.mark || c.stock >= Math.min(12, 100 - u.cargo)) &&
      (!c.worker ||
        !c.worker.auto ||
        c.worker === u ||
        c.worker.h <= 0 ||
        c.worker.cell !== c);
    if (!u.cell || !available(u.cell)) {
      release(u);
      let n = u.preferred || u.deposit;
      if (!n || n.stock <= 0.001 || !n.cells.some(available)) {
        if (n === u.preferred) {
          u.preferred = null;
          u.mark = null;
        }
        const options = nodes.filter(
          (n) =>
            n.stock > 0.001 &&
            known(u, n) &&
            n !== u.defer &&
            n.cells.some(available),
        );
        n = nearest(options, u.pos);
        u.defer = null;
      }
      u.deposit = n;
      if (!n) {
        u.returning = u.cargo > 0;
        u.state = nodes.some((n) => known(u, n) && (n.growth || n.nextGrowth))
          ? "等待矿石再生"
          : "等待可采矿区";
        return;
      }
      u.cell = nearestCell(n, u.mark || u.pos, available);
      u.mark = null;
      u.cell.worker = u;
    }
    const n = u.deposit,
      c = u.cell;
    if (u.pos.distanceTo(c.pos) > 0.8) {
      u.state = "前往" + n.resource;
      move(u, c.pos, dt);
      if (!u.path && u.retry > now) {
        release(u);
        u.defer = n;
        u.deposit = u.preferred = null;
      }
    } else {
      u.state = "装载" + n.resource;
      const amount = n.harvest(
        c,
        Math.min(100 - u.cargo, dt * (n.boost > now ? 60 : 32)),
        now,
      );
      u.cargo += amount;
      u.value += amount * n.rate * orePrice;
      if (c.stock < 0.001 || u.cargo >= 99.999) release(u);
      if (u.cargo >= 99.999) u.returning = true;
    }
  }
  function cast(u) {
    const now = time(),
      def = u.skill || skills[u.k];
    if (!def || u.ready > now) return false;
    if (u.k === 28) {
      undock(u);
      u.avoidBay = null;
      u.toRally = false;
      release(u);
      u.preferred = u.mark = u.destination = null;
      u.goal = u.path = null;
      u.retry = 0;
      u.auto = true;
      u.deposit = null;
      u.returning = u.cargo > 0;
      return true;
    }
    if (tactics[u.k]) {
      if (!activate(u, now, units(), allied, tip)) return false;
    } else if (u.k === 40) {
      u.fastUntil = now + 5;
    } else if (u.k === 41) {
      u.fastUntil = now + 6;
      u.furyUntil = now + 6;
    } else if (u.k === 42) {
      for (const a of units())
        if (
          a.h > 0 &&
          allied(u.s, a.s) &&
          human(a.k) &&
          a.pos.distanceTo(u.pos) <= 9
        ) {
          a.h = Math.min(a.a[3], a.h + 65);
          a.furyUntil = now + 8;
          a.fastUntil = now + 8;
        }
    } else if (u.k === 29) {
      const n = nearest(
        nodes.filter((n) => n.distance(u.pos) <= 8),
        u.pos,
      );
      if (!n) {
        if (!u.s) tip("勘探员需在矿区 8 格内");
        return false;
      }
      n.replenish(Math.max(0, Math.min(180, n.capacity + 180 - n.stock)));
      n.boost = now + 15;
    } else {
      let affected = false;
      for (let other of units()) {
        if (
          other.h <= 0 ||
          !allied(u.s, other.s) ||
          naval(other.k) ||
          air(other.k)
        )
          continue;
        const d = u.pos.distanceTo(other.pos);
        if (
          u.k === 30 &&
          d <= 7 &&
          (building(other.k) ||
            [0, 2, 5, 6, 7, 28, 33, 39].includes(other.k)) &&
          other.h < other.a[3]
        ) {
          other.h = Math.min(other.h + 90, other.a[3]);
          affected = true;
        }
        if (u.k === 31 && d <= 8 && !building(other.k)) {
          other.fastUntil = now + 9;
          affected = true;
        }
      }
      if (!affected) {
        if (!u.s) tip("附近没有需要抢修的友军");
        return false;
      }
    }
    if (u.fit?.id === "r") u.h = Math.min(u.a[3], u.h + 0.14 * u.a[3]);
    u.ready = now + def[1];
    u.pulse = now;
    return true;
  }
  return {
    step,
    issue,
    cast,
    stop(u) {
      release(u);
      undock(u);
      u.auto = false;
      u.returning = false;
      u.destination = null;
    },
  };
}
