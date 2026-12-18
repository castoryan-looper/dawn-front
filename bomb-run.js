import { compatible } from "./rules.js";

// Commit the fall line at release. Later movement can evade the impact.
// Replays use exactly the same trajectories without an impact resolver.
export function bombRun(u, target, fx, resolve) {
  const heading = target.pos.clone().sub(u.pos).normalize();
  const spread = !!u.salvoAt;
  for (const offset of spread ? [-1.9, 0, 1.9] : [0]) {
    const p = target.pos.clone().addScaledVector(heading, offset);
    p.y = target.mount.position.y + 0.16;
    const start = u.pos.clone().addScaledVector(heading, offset * 0.21);
    start.y = u.mount.position.y + 3.4 * u.size - 0.21;
    fx.launch(u, target, 0, start, spread ? (offset + 1.9) * 0.085 : 0, {
      point: p,
      impact: resolve ? (hit) => resolve(p, spread ? 0.6 : 1, hit) : null,
    });
  }
}
export function blast(u, p, scale, targets, allied, damage, hit) {
  for (const v of targets) {
    if (v.h <= 0 || v.inside || allied(v.s, u.s) || !compatible(50, v.k))
      continue;
    const d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z);
    if (d > 3.2) continue;
    hit(v, scale * damage(u, v) * (1 - (0.6 * d) / 3.2));
  }
}
