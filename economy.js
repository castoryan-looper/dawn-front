import { nearestCell } from "./ore-fields.js";
import { air, building, naval } from "./rules.js";
import { skills } from "./balance.js";

const nearest = (items, p) =>
  items.reduce(
    (a, b) =>
      !a || p.distanceToSquared(b.pos) < p.distanceToSquared(a.pos) ? b : a,
    null,
  );
export function economy({ nodes, allied, move, tip, pay, units, time }) {
  function release(u) {
    if (u.cell?.worker === u) u.cell.worker = null;
    u.cell = null;
    u.path = null;
  }
  function issue(u, p) {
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
      nodes.filter((n) => n.known && n.distance(p) < 1.8),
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
    const home =
      u.destination?.h > 0
        ? u.destination
        : nearest(
            units().filter((b) => b.k === 8 && b.s === u.s && b.h > 0),
            u.pos,
          );
    if (!home) {
      release(u);
      u.state = "等待精炼厂";
      return;
    }
    if (u.returning || u.cargo >= 99.999) {
      if (u.cell) release(u);
      u.returning = true;
      u.state = "返厂";
      if (u.pos.distanceTo(home.pos) > 3.86) move(u, home.pos, dt);
      else {
        if (u.cargo > 0) pay(u.s, Math.round(u.value));
        u.cargo = u.value = 0;
        u.returning = false;
        u.destination = null;
        u.path = null;
        u.state = "卸货";
      }
      return;
    }
    const available = (c) =>
      c.stock > 0.001 &&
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
            (u.s || n.known) &&
            n !== u.defer &&
            n.cells.some(available),
        );
        n = nearest(options, u.pos);
        u.defer = null;
      }
      u.deposit = n;
      if (!n) {
        u.returning = u.cargo > 0;
        u.state = "等待可采矿区";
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
      const amount = Math.min(
        c.stock,
        100 - u.cargo,
        dt * (n.boost > now ? 60 : 32),
      );
      c.stock -= amount;
      n.stock = Math.max(0, n.stock - amount);
      n.dirty = true;
      u.cargo += amount;
      u.value += amount * n.rate;
      if (c.stock < 0.001 || u.cargo >= 99.999) release(u);
      if (u.cargo >= 99.999) u.returning = true;
    }
  }
  function cast(u) {
    const now = time(),
      def = skills[u.k];
    if (!def || u.ready > now) return false;
    if (u.k === 28) {
      release(u);
      u.preferred = u.mark = u.destination = null;
      u.goal = u.path = null;
      u.retry = 0;
      u.auto = true;
      u.deposit = null;
      u.returning = u.cargo > 0;
      return true;
    }
    if (u.k === 29) {
      const n = nearest(
        nodes.filter((n) => n.distance(u.pos) <= 8),
        u.pos,
      );
      if (!n) {
        if (!u.s) tip("勘探员需在矿区 8 格内");
        return false;
      }
      n.restock = 0;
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
          (building(other.k) || [0, 2, 5, 6, 7, 28].includes(other.k)) &&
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
    u.ready = now + def[1];
    u.pulse = now;
    return true;
  }
  return { step, issue, cast };
}
