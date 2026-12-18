import { awareness } from "./perception.js";
// Vision is independent of weapon range, target acquisition and aggro.
export function warningRange(X, u, t) {
  if (u.parked || u.landed > 0.5) return 8;
  return sightRange(X, 49) * (u.actionUntil > t ? 1.7 : 1);
}
export function sightRange(X, k) {
  if (k === 49) return X > 300 ? 150 : X > 80 ? 66 : 30;
  const base = k === 3 ? 15 : k === 11 ? 14 : k === 22 ? 16 : awareness[k];
  if (X <= 80) return base;
  const factor = X > 300 ? 2.35 : 1.48;
  const scout =
    k === 1 || k === 4
      ? X > 300
        ? 2.8
        : 1.8
      : k === 7 || k === 29
        ? X > 300
          ? 2.1
          : 1.6
        : 1;
  return base * factor * scout;
}
export function scanRange(X, survey = false) {
  return X > 300 ? (survey ? 200 : 280) : X > 80 ? (survey ? 46 : 70) : 19;
}
export function transit(X, u, distance) {
  if (X <= 80 || u.contact || u.k === 28 || distance <= 36) return 1;
  // Ease back to tactical speed well before the destination.
  const maximum = X > 300 ? (distance > 260 ? 4.5 : 3) : 1.85;
  return 1 + (maximum - 1) * Math.min(1, (distance - 36) / 44);
}

// Mark every potential starting pad, including vacant ones. Last reports
// are fixed coordinates; only a fresh observation can erase a stale marker.
export function intelligence(spawns, V, allied) {
  const pads = spawns.map(([x, z]) => V(x, z)),
    reports = new Map();
  function update(units, visible) {
    for (const [id, p] of reports) if (visible(p)) reports.delete(id);
    for (const u of units)
      if (
        u.g.visible &&
        u.h > 0 &&
        u.k === 3 &&
        !allied(0, u.s) &&
        !reports.has(u.netId)
      )
        reports.set(u.netId, u.pos.clone());
  }
  function paint(c, mini, visible, aim, preview, range, X) {
    c.save();
    c.lineWidth = 1.2;
    c.strokeStyle = "#ffa082";
    for (const pos of reports.values()) {
      if (visible(pos)) continue;
      const [x, y] = mini.point(pos);
      c.beginPath();
      c.moveTo(x, y - 3.5);
      c.lineTo(x + 3.5, y);
      c.lineTo(x, y + 3.5);
      c.lineTo(x - 3.5, y);
      c.closePath();
      c.stroke();
    }
    if (aim) {
      for (const pad of pads) {
        const [x, y] = mini.point(pad);
        if (x < 0 || y < 0 || x > 206 || y > 126) continue;
        c.strokeStyle = "#ffce75";
        c.fillStyle = "#10120fc9";
        c.beginPath();
        c.arc(x, y, 3.3, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      if (preview) {
        c.strokeStyle = "#b3ffef";
        c.fillStyle = "#79fff52b";
        c.beginPath();
        c.arc(
          ...mini.point(preview),
          Math.max(3, (range * 103 * mini.zoom()) / X),
          0,
          Math.PI * 2,
        );
        c.fill();
        c.stroke();
      }
    }
    c.restore();
  }
  return { update, paint };
}
