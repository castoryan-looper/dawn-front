import { translate } from "./language.js";
import { building, air, naval } from "./rules.js";

export function rallyOrders({
  units,
  free,
  tip,
  beep,
  project,
  marker,
  onSet,
  config,
  V,
  fog,
}) {
  const preferred = new Map();
  let origin = null,
    chosen = null,
    flash = 0;
  const typeOf = (b) =>
    b.type === "airfield"
      ? 14
      : { 32: 14, 3: 14, 17: 14, 9: 0, 10: 1, 18: 23 }[b.k];
  // Auto points are passive. Never put the cursor in placement mode on startup.
  function seed(b, show = false, base = null) {
    if (!open(b)) return;
    const boat = b.k === 18,
      angle = boat ? b.g.rotation.y : Math.atan2(-b.pos.x, -b.pos.z);
    const center = base?.manualRally && !boat ? base.rally : b.pos;
    for (let j = 0; j < 52; j++) {
      const r =
        center !== b.pos
          ? Math.sqrt(j) * 1.44
          : (boat ? 8.4 : 6.8) + Math.floor(j / 12) * 1.35;
      const phi =
        angle +
        (j % 2 ? 1 : -1) * Math.ceil((j % 12) / 2) * (boat ? 0.187 : 0.524);
      const p = V(center.x + r * Math.sin(phi), center.z + r * Math.cos(phi));
      if (
        !accepts(b, p) ||
        units().some(
          (u) =>
            u.h > 0 &&
            !air(u.k) &&
            u.pos.distanceTo(p) < (building(u.k) ? 3.7 : 1.34),
        )
      )
        continue;
      b.rally = p;
      b.manualRally = false;
      if (show) {
        chosen = b;
        flash = performance.now() + (b.k === 32 ? 9800 : 4000);
      }
      return;
    }
  }
  function open(b) {
    return (
      b &&
      b.s === 0 &&
      (b.type === "airfield" || b.h > 0) &&
      typeOf(b) !== undefined
    );
  }
  function choose(b) {
    if (!open(b)) return;
    chosen = origin = b;
    if (!b.type) preferred.set(b.k, b);
    tip(
      (b.name || b.a[0]) +
        " · 左键选择" +
        (b.type ? "空降点" : "集结点") +
        "，右键或 Esc 取消",
    );
  }
  function cancel() {
    origin = chosen = null;
  }
  function accepts(b, p) {
    const kind = typeOf(b);
    return free(p, kind) && (!b.type || fog.visible(p));
  }
  function set(p) {
    if (!open(origin)) {
      cancel();
      return false;
    }
    if (!accepts(origin, p)) {
      tip(
        origin.type
          ? "空降点需要可见的空旷陆地"
          : origin.k === 18
            ? "请把集结点设在可通航水面"
            : "请选择地图内的可通行位置",
      );
      return false;
    }
    origin.rally = p.clone();
    origin.manualRally = true;
    onSet?.(origin, p);
    flash = performance.now() + 3100;
    marker(p);
    beep(830);
    tip(
      (origin.name || origin.a[0]) +
        " · 已设置" +
        (origin.type ? "空降点" : "集结点") +
        "　" +
        Math.round(p.x) +
        " / " +
        Math.round(p.z),
    );
    origin = null;
    return true;
  }
  function site(k) {
    const active = preferred.get(k);
    return open(active) ? active : null;
  }
  function send(b, u) {
    if (u.s && !b.rally) return;
    if (!b.rally || (!b.manualRally && !accepts(b, b.rally))) seed(b);
    if (!b.rally) return;
    const spot = b.rally;
    let point = null;
    for (let i = 0; i < Math.max(64, units().length * 2); i++) {
      const a = i * 2.4,
        r = Math.sqrt(i) * 0.93;
      const p = V(spot.x + r * Math.cos(a), spot.z + r * Math.sin(a));
      if (
        free(p, u.k) &&
        !units().some(
          (v) =>
            v !== u &&
            !building(v.k) &&
            (v.pos.distanceTo(p) < 1.15 || v.goal?.distanceTo(p) < 1.15),
        )
      ) {
        point = p;
        break;
      }
    }
    if (!point) {
      tip("集结区域已被占用，单位在出口待命");
      return;
    }
    u.goal = point;
    u.advance = false;
    if (u.k === 28) {
      u.auto = false;
      u.toRally = true;
    }
  }
  function draw(ctx, mc, cursor, zoom, point) {
    if (!open(chosen)) {
      cancel();
      return;
    }
    const b = chosen;
    if (!origin && !b.manualRally && performance.now() > flash) {
      chosen = null;
      return;
    }
    if (b.k === 32 && !b.manualRally && b.rally?.distanceTo(b.pos) > 10)
      seed(b);
    const [x, y] = project(b.pos, 1.3);
    const color = "#91f3b9";
    ctx.save();
    ctx.lineWidth = 2;
    const pin = (p, tint, text) => {
      const [a, c] = project(p, 0.1);
      ctx.strokeStyle = tint;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(a, c);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#0b161c";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(a, c);
      ctx.lineTo(a, c - 34);
      ctx.stroke();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = tint;
      ctx.stroke();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(a, c - 34);
      ctx.lineTo(a + 21, c - 28);
      ctx.lineTo(a, c - 22);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(a, c, 7, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (text) {
        text = translate(text);
        ctx.font = "bold 12px Microsoft YaHei";
        ctx.textAlign = "center";
        const w = ctx.measureText(text).width + 20;
        ctx.fillStyle = "#161a12ea";
        ctx.fillRect(a - w / 2, c - 62, w, 21);
        ctx.fillStyle = tint;
        ctx.fillText(text, a, c - 47);
      }
    };
    if (b.rally) {
      pin(
        b.rally,
        color,
        performance.now() < flash
          ? b.type
            ? "空降点已确认"
            : b.manualRally
              ? "集结点已确认"
              : "初始集结点"
          : "",
      );
      mc.fillStyle = color;
      mc.fillRect(point(b.rally)[0] - 3, point(b.rally)[1] - 3, 6, 6);
    }
    if (origin && cursor) {
      const ok = accepts(b, cursor);
      pin(
        cursor,
        ok ? "#ffcf71" : "#ff887d",
        ok ? (b.type ? "左键确认空降点" : "左键确认集结点") : "此处不可用",
      );
    }
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const r = (i * Math.PI) / 24;
      ctx.lineTo(
        ...project(
          b.pos.clone().add(V(Math.cos(r) * 3.2, Math.sin(r) * 3.2)),
          0.14,
        ),
      );
    }
    ctx.stroke();
    ctx.restore();
  }
  return {
    choose,
    seed,
    cancel,
    site,
    send,
    set,
    draw,
    active: () => origin,
    selected: () => chosen,
  };
}
