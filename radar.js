import { building } from "./rules.js";

export function radar(el, canvas, X, Z, allied) {
  const c = canvas.getContext("2d"),
    box = canvas.parentElement;
  const steps = X > 300 ? [1, 4, 12, 32] : X > 80 ? [1, 2, 4, 8] : [1, 2, 3];
  let index = 0,
    scale = 1,
    ox = 0,
    oz = 0,
    freeze = false,
    wide = false;
  function change(i) {
    index = Math.max(0, Math.min(steps.length - 1, i));
    el("radarScale").textContent =
      steps[index] === 1 ? "全区" : "局部 ×" + steps[index];
    el("radarLess").disabled = index === 0;
    el("radarMore").disabled = index === steps.length - 1;
  }
  el("radarLess").onclick = () => change(index - 1);
  el("radarMore").onclick = () => change(index + 1);
  el("radarScale").onclick = () => change(0);
  el("radarWide").onclick = () => {
    wide = !wide;
    box.classList.toggle("largeRadar", wide);
    el("radarWide").textContent = wide ? "收起 N" : "展开 N";
    el("radarWide").setAttribute("aria-expanded", String(wide));
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      change(index + Math.sign(-e.deltaY));
    },
    { passive: false },
  );
  canvas.addEventListener(
    "pointerdown",
    () => {
      freeze = true;
    },
    true,
  );
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(event, () => {
      freeze = false;
    });
  change(0);
  function begin(cx, cz) {
    if (!freeze) {
      scale = steps[index];
      ox = Math.min(
        206 * (scale - 1),
        Math.max(0, 103 * (scale - 1) + (cx * 103 * scale) / X),
      );
      oz = Math.min(
        126 * (scale - 1),
        Math.max(0, 63 * (scale - 1) + (cz * 63 * scale) / Z),
      );
    }
    c.setTransform(4 * scale, 0, 0, 4 * scale, -4 * ox, -4 * oz);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "medium";
  }
  const point = (p) => [
    (103 + (p.x * 103) / X) * scale - ox,
    (63 + (p.z * 63) / Z) * scale - oz,
  ];
  function locate(e) {
    const r = canvas.getBoundingClientRect();
    return [
      (((((e.clientX - r.left) * 206) / r.width + ox) / scale - 103) * X) / 103,
      (((((e.clientY - r.top) * 126) / r.height + oz) / scale - 63) * Z) / 63,
    ];
  }
  function paint(nodes, units, corners) {
    c.setTransform(4, 0, 0, 4, 0, 0);
    const factor = wide ? 0.72 : 1;
    c.lineJoin = "round";
    c.strokeStyle = "#040d13";
    c.lineWidth = 1.15 * factor;
    function icon(p, r, color, shape) {
      const [x, y] = point(p);
      if (x < -8 || x > 214 || y < -8 || y > 134) return;
      c.fillStyle = color;
      c.beginPath();
      if (shape === 0) c.arc(x, y, r, 0, Math.PI * 2);
      else if (shape === 1) c.rect(x - r, y - r, 2 * r, 2 * r);
      else {
        c.moveTo(x, y - r);
        c.lineTo(x + r, y);
        c.lineTo(x, y + r);
        c.lineTo(x - r, y);
        c.closePath();
      }
      c.fill();
      c.stroke();
    }
    for (const n of nodes) if (n.known) icon(n.pos, 2.35 * factor, n.color, 2);
    const posts = [];
    // A whole platoon often projects to one radar pixel. Keep the three
    // relationships separate and never coalesce structures or selected units.
    const pixels = units.length >= 256 ? new Set() : null;
    let visibleTargets = 0;
    for (const u of units) {
      if (!u.g.visible || u.h <= 0 || u.inside) continue;
      if (!allied(0, u.s) && (building(u.k) || u.k === 32)) visibleTargets++;
      const color =
        u.s === 0 ? "#62ffac" : allied(0, u.s) ? "#65ceff" : "#ff6148";
      if (u.k === 3 || u.k === 32) {
        posts.push([u.pos, color]);
        continue;
      }
      const site = building(u.k);
      if (pixels && !site && !u.ring.visible) {
        const [x, y] = point(u.pos);
        if (x < -8 || x > 214 || y < -8 || y > 134) continue;
        const key =
          Math.round(x / factor) +
          Math.round(y / factor) * 512 +
          (u.s === 0 ? 0 : allied(0, u.s) ? 1 : 2) * 131072;
        if (pixels.has(key)) continue;
        pixels.add(key);
      }
      icon(
        u.pos,
        (site ? 2.4 : u.ring.visible ? 2 : 1.55) * factor,
        u.ring.visible && !u.s ? "#f8ffcf" : color,
        site ? 1 : 0,
      );
    }
    for (const [p, color] of posts) {
      icon(p, 4 * factor, color, 2);
      icon(p, 1.25 * factor, "#091617", 1);
    }
    c.beginPath();
    for (const p of corners) c.lineTo(...point(p));
    c.closePath();
    c.lineWidth = 2.3 * factor;
    c.strokeStyle = "#040910bc";
    c.stroke();
    c.lineWidth = 1.05 * factor;
    c.strokeStyle = "#ffffff";
    c.stroke();
    const pts = corners.map(point);
    if (Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) < 12) {
      c.beginPath();
      c.arc(
        (pts[0][0] + pts[2][0]) / 2,
        (pts[0][1] + pts[2][1]) / 2,
        6.2 * factor,
        0,
        Math.PI * 2,
      );
      c.stroke();
    }
    return visibleTargets;
  }
  return { begin, paint, point, locate, zoom: () => scale, wide: () => wide };
}
