import { translate } from "./language.js";
import { hulls, sonarRange } from "./maritime.js";

// These cues run after fog culling. Never draw an undetected vessel.
export function drawContact(ctx, u, t, project, zoom, friend) {
  const pos = u.pos.clone(),
    a = u.g.rotation.y,
    c = Math.cos(a),
    s = Math.sin(a);
  const [length, beam, sail] = hulls[u.fit.hull];
  const l = (u.size * length) / 2,
    r = (u.size * beam) / 2;
  const point = (x, z) => {
    pos.x = u.pos.x + c * x + s * z;
    pos.z = u.pos.z - s * x + c * z;
    return project(pos, 0.08, true);
  };
  const [cx, cy] = point(0, 0);
  const exposed = u.revealedUntil > t;
  const tint = friend ? (exposed ? "#ffcd71" : "#78ebff") : "#ff8972";
  ctx.save();
  ctx.lineWidth = u.ring.visible ? 1.9 : 1.25;
  ctx.strokeStyle = tint;
  ctx.fillStyle = friend ? "#0b637d9c" : "#941c198c";
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const path = [
      [1, 0],
      [0.96, 0.65],
      [0.83, 0.93],
      [0.57, 1],
      [-0.38, 1],
      [-0.75, 0.58],
      [-0.86, 1.6],
      [-0.9, 1.6],
      [-0.85, 0.37],
      [-1, 0.13],
      [-1, 0],
    ];
    if (side > 0) path.reverse();
    for (const [x, z] of path) ctx.lineTo(...point(l * x, r * z * side));
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...point(sail * u.size, -r * 1.3));
  ctx.lineTo(...point(sail * u.size, r * 1.3));
  ctx.stroke();
  if (zoom < 115 && (u.ring.visible || !friend || exposed)) {
    const label = translate(
      exposed
        ? "暴露 " + Math.ceil(u.revealedUntil - t) + "s"
        : friend
          ? "潜航"
          : "敌潜",
    );
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = "#031925e6";
    ctx.fillRect(cx - w / 2, cy + 14, w, 18);
    ctx.fillStyle = tint;
    ctx.fillText(label, cx, cy + 27);
  }
  ctx.restore();
}
export function drawSonar(ctx, u, t, project) {
  const r = sonarRange(u, t);
  if (!r) return;
  const p = u.pos.clone(),
    pulse = (t * 0.65) % 1;
  function wave(d) {
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i * Math.PI) / 32;
      p.x = u.pos.x + Math.cos(a) * d;
      p.z = u.pos.z + Math.sin(a) * d;
      ctx.lineTo(...project(p, 0.09, true));
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#41ddffdc";
  ctx.setLineDash([5, 4]);
  wave(r);
  if (u.actionUntil > t && (u.k === 53 || u.k === 54)) {
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.72 * (1 - pulse);
    ctx.lineWidth = 2.4;
    wave(r * pulse);
  }
  ctx.restore();
}
