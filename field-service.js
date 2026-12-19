import { building } from "./rules.js";
import { stats } from "./stats.js";

// The host computes both the price and the safety checks from live state.
// A deployed HQ recovers part of its MCV. A refinery's free truck stays in
// play, so the net cost can never undercut buying that truck directly.
export function saleOffer(b, side, units, protectedHQ) {
  if (
    !b ||
    b.s !== side ||
    b.h <= 0 ||
    !building(b.k) ||
    b.sold ||
    !units.includes(b)
  )
    return null;
  if (b === protectedHQ) return { reason: "任务目标不可变卖" };
  if (
    b.k === 3 &&
    !units.some(
      (v) => v !== b && v.s === side && v.h > 0 && (v.k === 3 || v.k === 32),
    )
  )
    return { reason: "需保留基地或基地车" };
  if (
    !units.some(
      (v) =>
        v !== b && v.s === side && v.h > 0 && (building(v.k) || v.k === 32),
    )
  )
    return { reason: "必须保留最后一座建筑" };
  const price = stats[b.k === 3 ? 32 : b.k][2];
  const full =
    b.k === 8 ? Math.min(price / 2, price - stats[28][2]) : price / 2;
  const refund = Math.floor(full * Math.min(1, b.h / b.a[3]));
  return { refund };
}

// A repair crew belongs to one structure. Its timers use simulation seconds.
// The first order installs it, subsequent orders trigger a single repair cycle.
export const installTime = 10,
  repairTime = 8,
  serviceCooldown = 60;
export const serviceCost = (b) =>
  Math.max(100, Math.round((b.a[2] || 3000) / 4));
export const supportsCrew = (b) => building(b.k) && b.k !== 20;
export function canRepair(b, t) {
  return (
    b.h > 0 &&
    b.h < b.a[3] &&
    b.crewAt > 0 &&
    t >= b.crewAt &&
    !(b.serviceReady > t)
  );
}
export function installCrew(b, t, credits) {
  if (!supportsCrew(b) || b.h <= 0 || b.crewAt || credits < serviceCost(b))
    return 0;
  b.crewAt = t + installTime;
  return serviceCost(b);
}
export function startRepair(b, t) {
  if (!supportsCrew(b) || !canRepair(b, t)) return false;
  b.repairUntil = t + repairTime;
  b.serviceReady = t + serviceCooldown;
  return true;
}
export function serviceStep(b, t, dt) {
  if (b.h <= 0 || !b.repairUntil) return;
  const active = Math.min(dt, Math.max(0, b.repairUntil - (t - dt)));
  b.h = Math.min(b.a[3], b.h + (b.a[3] * 0.25 * active) / repairTime);
  if (b.repairUntil <= t || b.h === b.a[3]) b.repairUntil = 0;
}
export const serviceState = (b) =>
  b.crewAt ? [b.crewAt, b.repairUntil || 0, b.serviceReady || 0] : null;
export function receiveService(b, state) {
  if (state) [b.crewAt, b.repairUntil, b.serviceReady] = state;
}
