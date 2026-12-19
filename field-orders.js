import { aircraft } from "./sorties.js";
import { translate } from "./language.js";
import { building } from "./rules.js";

// A valid focus order is tied to a visible unit, never the terrain below
// its sprite. Movement and staging orders keep their own formation endpoints.
export function destination(u, now) {
  if (u.parked || u.inside || u.h <= 0) return null;
  if (u.rtb) return u.stand || u.goal;
  if (u.goal) {
    if (
      u.path?.length &&
      !u.path.more &&
      !aircraft(u.k) &&
      u.lastGoal?.distanceToSquared(u.goal) < 3
    ) {
      const end = u.path.at(-1);
      if (end.distanceToSquared(u.goal) > 0.5) return end;
    }
    return u.goal;
  }
  if (u.entering?.pos) return u.entering.pos;
  if (u.a[6] < 0 && u.contact && now - u.lastMoved < 0.19)
    return u.contact.pos;
  if (u.anchor && !u.contact) return u.anchor;
  if (!u.contact && !u.target && now - u.lastMoved < 0.19)
    return u.orderEnd || u.path?.at(-1);
  return null;
}

function cursor(ok) {
  const color = ok ? "#95fbd6" : "#ff9871";
  const shape = ok
    ? "M16 3v17m-8-8 8 8 8-8M5 18v9h22v-9"
    : "M7 7l18 18M7 25 25 7";
  const path =
    ' d="' +
    shape +
    '" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path stroke="#091511" stroke-width="6"' +
    path +
    '<path stroke="' +
    color +
    '" stroke-width="3"' +
    path +
    "</svg>";
  return (
    'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") 16 16, pointer'
  );
}
const landCursor = cursor(true),
  fullCursor = cursor(false);

export function airfieldAt(
  x,
  y,
  over,
  selection,
  units,
  aviation,
  screen,
  scale,
) {
  if (
    !selection.some((u) => aircraft(u.k)) ||
    (over && !aviation.canLand(0, over) && over.s && !over.parked)
  )
    return;
  let best = Infinity,
    base;
  if (aviation.canLand(0, over)) base = over;
  else
    for (const b of units) {
      if (b.k !== 10 || !b.g.visible || !aviation.canLand(0, b)) continue;
      const [a, c] = screen(b);
      const d =
        ((a - x) / Math.max(15, scale * 3.45)) ** 2 +
        ((c - y) / Math.max(12, scale * 2.9)) ** 2;
      if (d < 1 && d < best) {
        base = b;
        best = d;
      }
    }
  if (!base) return;
  const free = aviation.openBays(base).length;
  const wing = selection.filter((u) => aircraft(u.k));
  const incoming = wing.filter((u) => u.homeId !== base.netId).length;
  return {
    base,
    wing,
    incoming,
    free,
    cursor: free || !incoming ? landCursor : fullCursor,
  };
}

export function showLanding(ctx, order, x, y, width, height) {
  const { free, incoming } = order;
  const text = !incoming
    ? translate("已在场或返航中")
    : free
      ? translate("右键入场") +
        "   " +
        Math.min(incoming, free) +
        " / " +
        incoming +
        "    " +
        translate("空闲机位") +
        " " +
        free
      : translate("机场机位已满");
  const color = free >= incoming ? "#90f7d9" : "#ffb46c";
  ctx.save();
  ctx.font = "bold 14px system-ui,sans-serif";
  const w = Math.ceil(ctx.measureText(text).width) + 29;
  const left = Math.max(3, Math.min(x + 14, width - w - 4)),
    top = y + 55 > height ? y - 54 : y + 19;
  ctx.fillStyle = "#101c1bf5";
  ctx.fillRect(left, top, w, 31);
  ctx.fillStyle = color;
  ctx.fillRect(left, top, 3, 31);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + 14, top + 15.5);
  ctx.restore();
}

// Batch in a few canvas strokes instead of creating a Three.js line,
// geometry and material per soldier. The HUD receives world-space endpoints.
export function drawOrders(
  ctx,
  units,
  now,
  zoom,
  project,
  screen,
  width,
  height,
) {
  const groups = [],
    marks = new Set(),
    flat = zoom >= 155;
  for (const u of units) {
    if (
      u.s ||
      !u.g.visible ||
      u.h <= 0 ||
      u.inside ||
      u.parked ||
      building(u.k)
    )
      continue;
    const selected = u.ring.visible;
    const enemy =
      u.target || ((!u.goal || u.advance) && u.a[6] > 0 ? u.contact : null);
    const attack = enemy?.h > 0 && enemy.g?.visible;
    const end = attack ? enemy.pos : destination(u, now);
    if (!end) continue;
    const [x, y] = flat ? project(u.pos, 0, true) : screen(u);
    const [a, b] = flat
      ? project(end, 0, true)
      : attack && enemy.g && enemy.size
        ? screen(enemy)
        : project(end, 0.1);
    if (
      (x < 0 && a < 0) ||
      (y < 0 && b < 0) ||
      (x > width && a > width) ||
      (y > height && b > height)
    )
      continue;
    const len = Math.hypot(x - a, y - b);
    if (len < (selected ? 3 : 7)) continue;
    const type = attack ? 1 : u.rtb ? 2 : 0;
    const key = type * 2 + Number(selected);
    const batch = (groups[key] ??= {
      lines: new Path2D(),
      ends: new Path2D(),
      n: 0,
    });
    const { lines, ends } = batch;
    batch.n++;
    // Keep very long world orders inside a small canvas coordinate range.
    const clip = Math.min(1, (Math.hypot(width, height) + 20) / len);
    const ox = x < 0 || x > width || y < 0 || y > height;
    if (ox && a >= 0 && a <= width && b >= 0 && b <= height) {
      lines.moveTo(a + (x - a) * clip, b + (y - b) * clip);
      lines.lineTo(a, b);
    } else {
      lines.moveTo(x, y);
      lines.lineTo(ox ? a : x + (a - x) * clip, ox ? b : y + (b - y) * clip);
    }
    if (a < 0 || b < 0 || a > width || b > height) continue;
    if (attack) {
      if (marks.has(enemy)) continue;
      marks.add(enemy);
      const r = selected ? 10 : 7;
      ends.moveTo(a + r, b);
      ends.arc(a, b, r, 0, Math.PI * 2);
      for (const s of [-1, 1]) {
        ends.moveTo(a + s * (r - 3), b);
        ends.lineTo(a + s * (r + 4), b);
        ends.moveTo(a, b + s * (r - 3));
        ends.lineTo(a, b + s * (r + 4));
      }
    } else {
      const r = selected ? 4.3 : 2.5;
      ends.moveTo(a - r, b);
      ends.lineTo(a, b - r);
      ends.lineTo(a + r, b);
      ends.lineTo(a, b + r);
      ends.closePath();
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  groups.forEach(({ lines, ends, n }, i) => {
    const bright = i % 2,
      ink = ["#96ff92", "#ff7954", "#71e2ff"][i >> 1];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const strength = bright ? 0.95 : 0.51;
    ctx.globalAlpha = strength * (n > 100 ? 0.51 : n > 34 ? 0.72 : 1);
    ctx.strokeStyle = "#101b17";
    ctx.lineWidth = bright ? 3 : 1.9;
    ctx.stroke(lines);
    ctx.strokeStyle = ink;
    ctx.lineWidth = bright ? 1.65 : 1.08;
    ctx.setLineDash(i >> 1 === 1 ? [9, 3] : [5, 4]);
    ctx.lineDashOffset = -now * 19;
    ctx.stroke(lines);
    ctx.setLineDash([]);
    ctx.globalAlpha = strength;
    ctx.lineWidth = bright ? 3.5 : 2.5;
    ctx.strokeStyle = "#102020";
    ctx.stroke(ends);
    ctx.strokeStyle = ink;
    ctx.lineWidth = bright ? 1.9 : 1.25;
    ctx.stroke(ends);
  });
  ctx.restore();
}
