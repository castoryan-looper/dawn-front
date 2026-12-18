import { building } from "./rules.js";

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
