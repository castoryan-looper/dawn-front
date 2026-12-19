import { building, human, naval, air } from "./rules.js";
import { aircraft } from "./sorties.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const groupOf = (k) =>
  human(k) || k === 40 ? 1 : air(k) || aircraft(k) ? 2 : naval(k) ? 3 : 4;

// At strategic scale the badge represents just the visible section under it.
// Never combine opposing players, buildings, or selected and unselected troops.
// Bucket in screen pixels so zoom, viewport scale and terrain all agree.
export function layoutHealth(units, options) {
  const {
    project,
    altitude,
    zoom,
    width,
    height,
    hover,
    focus,
    clock,
    history,
  } = options;
  const scale = width / zoom,
    far = scale < 16,
    overview = zoom >= 390;
  const dots = options.dots ?? overview;
  const dense = units.length >= 512 && scale < 27;
  const crowded = dense || (scale < 31 && options.selected > 20);
  const tactical = far || crowded;
  const buckets = new Map(),
    groups = [];
  for (const u of units) {
    if (!u.g.visible || u.h <= 0 || u.inside || u.absent) continue;
    const selected = u.ring.visible,
      locked =
        u === hover || u === focus || (selected && options.selected === 1);
    const site = building(u.k),
      hq = u.k === 3 || u.k === 32;
    const hp = clamp(u.h / u.a[3], 0, 1);
    if (
      !locked &&
      !selected &&
      !hq &&
      (overview ? hp > 0.28 : hp === 1) &&
      !(u.combatUntil > clock)
    ) {
      // Keep a baseline even while the full-strength badge is suppressed.
      if (hp === 1) {
        const record = history.get(u);
        if (record?.value === 1) record.seen = clock;
        else history.set(u, { value: 1, from: 1, stamp: clock, seen: clock });
      }
      continue;
    }
    const [x, top] = project(
      u.pos,
      dots
        ? 0
        : site
          ? hq
            ? 5.2
            : 3.45
          : altitude(u) +
            (u.k === 32 ? 1.78 : human(u.k) ? 0.74 : naval(u.k) ? 1.65 : 1.09),
      dots,
      !dots && u.mount?.visible ? u.mount.position : undefined,
    );
    if (x < -6 || x > width + 6 || top < 0 || top > height + 28) continue;
    const y = top - (locked ? 25 : dots ? 17 : far ? 14 : 11);
    let echo = history.get(u);
    if (!echo || clock < echo.stamp || clock - echo.seen > 0.65)
      echo = { value: hp, from: hp, stamp: clock };
    if (hp < echo.value) {
      echo.from = Math.max(echo.value, echo.trail ?? 0);
      echo.stamp = clock;
    }
    echo.seen = clock;
    echo.value = hp;
    echo.trail = Math.max(
      hp,
      echo.from -
        clamp((clock - echo.stamp - 0.14) / 0.56, 0, 1) * (echo.from - hp),
    );
    history.set(u, echo);
    const type = hq ? 0 : site ? 5 : groupOf(u.k);
    const merge = tactical && !locked && !site && !hq;
    const key = u.s * 32 + type * 2 + Number(selected);
    const pitch = dense ? 108 : far ? 64 : 75,
      row = dense ? 58 : far ? 35 : 46;
    const col = Math.floor(x / pitch),
      line = Math.floor(y / row);
    const index = key * 1000000 + line * 1000 + col;
    let group;
    if (merge) {
      let nearest = 1;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const a = buckets.get(index + dy * 1000 + dx);
          if (!a) continue;
          const d = ((a.x - x) / pitch) ** 2 + ((a.y - y) / row) ** 2;
          if (d < nearest) {
            nearest = d;
            group = a;
          }
        }
    }
    if (!group) {
      group = {
        side: u.s,
        selected,
        locked,
        type,
        hq,
        site,
        high: y,
        x,
        y,
        count: 0,
        hp: 0,
        total: 0,
        trail: 0,
        rank: u.rank || 0,
        fuel: aircraft(u.k) && !u.s ? u.fuel : null,
        weakest: 1,
        flash: 0,
        far,
        tactical,
      };
      groups.push(group);
      if (merge) buckets.set(index, group);
    }
    const g = group;
    g.high = Math.min(g.high, y);
    g.count++;
    g.x += (x - g.x) / g.count;
    g.y += (y - g.y) / g.count;
    g.hp += Math.min(u.h, u.a[3]);
    g.total += u.a[3];
    g.trail += echo.trail * u.a[3];
    g.weakest = Math.min(g.weakest, hp);
    g.flash = Math.max(
      g.flash,
      echo.trail > hp ? 1 - clamp((clock - echo.stamp) * 4, 0, 1) : 0,
    );
    if (g.fuel != null) g.fuel = Math.min(g.fuel, u.fuel);
  }
  for (const g of groups) {
    g.value = g.hp / g.total;
    g.priority =
      (g.locked ? 128 : 0) +
      (g.selected ? 64 : 0) +
      (g.hq ? 32 : 0) +
      (g.weakest < 0.3 ? 16 : 0) +
      g.flash * 4 +
      Math.min(g.count, 8);
    g.badge = g.far || g.count > 1 || g.locked;
    g.w = g.locked
      ? 76
      : g.hq
        ? 52
        : g.site
          ? 44
          : g.count > 1
            ? 41
            : g.far
              ? 28
              : crowded
                ? 19
                : clamp(Math.round(scale * 0.73), 28, 42);
    g.gauge = g.locked ? 8 : g.far || g.count > 1 ? 7 : 5;
    g.note = g.locked
      ? Math.ceil(g.hp) + " / " + Math.ceil(g.total)
      : g.count > 1
        ? "×" + g.count
        : "";
    g.width =
      g.w +
      (g.badge ? 18 : 7) +
      (g.note && !g.locked ? g.note.length * 7 + 5 : 0) +
      5;
    g.height =
      (g.badge ? 17 : 10) +
      (g.fuel != null ? 3 : 0) +
      (g.locked ? 14 : g.rank && g.count === 1 ? 6 : 0);
  }
  // Give inspected units first choice of space. Offset labels stay tethered
  // to the units, and hidden contacts never participate in packing.
  groups.sort((a, b) => b.priority - a.priority);
  const visible = [],
    occupied = new Map();
  // Leave room for orders and silhouettes on crowded fronts. Hovered,
  // selected and headquarters badges retain their normal priority.
  const cap = Math.max(18, Math.floor((width * height) / 22000));
  const sectors = new Set();
  for (const g of groups) {
    const sector = ((g.x / 125) | 0) + ((g.y / 76) | 0) * 1024;
    if (dense && !g.locked && !g.hq) {
      if (visible.length >= cap) continue;
      if (sectors.has(sector)) continue;
    }
    const x = Math.round(clamp(g.x - g.width / 2, 3, width - g.width - 3));
    const y = Math.round(
      clamp(g.high - g.height / 2, 3, height - g.height - 3),
    );
    const left = Math.floor(x / 96),
      right = Math.floor((x + g.width + 3) / 96);
    const increment = g.height + 2;
    for (const offset of [0, -1, 1, -2, 2, -3]) {
      const top = y + offset * increment;
      if (top < 3 || top + g.height > height - 2) continue;
      const overlaps = (a) =>
        x < a.left + a.width + 3 &&
        x + g.width + 3 > a.left &&
        top < a.top + a.height + 2 &&
        top + g.height + 2 > a.top;
      if (options.reserved?.some(overlaps)) continue;
      let blocked = false;
      const occupiedCells = [];
      for (
        let j = Math.floor(top / 36);
        j <= Math.floor((top + g.height + 2) / 36);
        j++
      )
        for (let i = left; i <= right; i++) {
          const k = j * 1024 + i;
          occupiedCells.push(k);
          if (occupied.get(k)?.some(overlaps)) blocked = true;
        }
      if (blocked) continue;
      Object.assign(g, { left: x, top, offset });
      visible.push(g);
      if (dense) sectors.add(sector);
      for (const k of occupiedCells) {
        if (!occupied.has(k)) occupied.set(k, []);
        occupied.get(k).push(g);
      }
      break;
    }
  }
  return visible;
}

function symbol(ctx, type, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  if (type === 0 || type === 5) {
    ctx.moveTo(-5, 4);
    ctx.lineTo(-5, -1);
    ctx.lineTo(0, -5);
    ctx.lineTo(5, -1);
    ctx.lineTo(5, 4);
    ctx.lineTo(2, 4);
    ctx.lineTo(2, 0);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-2, 4);
  } else if (type === 1) {
    ctx.arc(0, -2.5, 2.55, 0, Math.PI * 2);
    ctx.moveTo(-4, 4);
    ctx.quadraticCurveTo(0, -3, 4, 4);
  } else if (type === 2) {
    ctx.moveTo(0, -6);
    ctx.lineTo(1.5, -1);
    ctx.lineTo(6, 2);
    ctx.lineTo(1, 1);
    ctx.lineTo(2, 5);
    ctx.lineTo(-2, 5);
    ctx.lineTo(-1, 1);
    ctx.lineTo(-6, 2);
    ctx.lineTo(-1.5, -1);
  } else if (type === 3) {
    ctx.rect(-2, -4, 4, 4);
    ctx.moveTo(-6, -1);
    ctx.lineTo(6, -1);
    ctx.lineTo(3, 4);
    ctx.lineTo(-3, 4);
  } else {
    ctx.rect(-5, 0, 10, 4);
    ctx.rect(-3, -3, 5, 3);
    ctx.rect(1, -3, 5, 1.3);
  }
  ctx.fill();
  ctx.restore();
}

export function drawHealth(ctx, groups, colors, allied) {
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.font = "bold 12px 'Bahnschrift','Segoe UI',sans-serif";
  ctx.textBaseline = "middle";
  for (const g of groups)
    if (g.offset || g.y - g.high > 8) {
      ctx.strokeStyle = "#132128de";
      ctx.lineWidth = 2.75;
      ctx.beginPath();
      ctx.moveTo(g.left + g.width / 2, g.top + g.height / 2);
      ctx.lineTo(g.x, g.y + 9);
      ctx.stroke();
      ctx.strokeStyle = "#dee7cd9a";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  for (const g of groups) {
    const x = g.left,
      y = g.top,
      w = g.width,
      h = g.height;
    const faction = colors[g.side],
      friend = allied(0, g.side);
    const hp = g.value;
    const fill =
      hp <= 0.28
        ? "#ff6047"
        : hp <= 0.55
          ? "#ffbe4b"
          : !friend
            ? "#ff8b68"
            : g.side
              ? "#62d6f2"
              : "#86e487";
    const outline =
      g.flash > 0.5
        ? "#fff4dd"
        : g.locked
          ? "#ffdc8a"
          : g.selected
            ? "#cee4bee0"
            : "#839497a8";
    const gx = x + (g.badge ? 18 : 7),
      gy = y + h - 2 - g.gauge - (g.fuel != null ? 4 : 0) - (g.badge ? 3 : 0);
    ctx.fillStyle = "#060d11ed";
    ctx.beginPath();
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - 3);
    ctx.lineTo(x + w - 3, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = faction;
    ctx.fillRect(x + 2, y + 3, 2, h - 5);
    if (g.selected || g.locked) {
      ctx.fillStyle = g.locked ? "#ffd27b" : "#e7eed8";
      ctx.fillRect(x + 4, y, Math.min(12, w * 0.21), 1.5);
      ctx.fillRect(x + w - 2, y, 2, 4);
    }
    if (g.badge) {
      ctx.fillStyle = g.selected ? "#fff7d6" : !friend ? "#ff9683" : "#ccdde0";
      symbol(ctx, g.type, x + 10, gy + 3);
    }
    ctx.fillStyle = "#364244";
    ctx.fillRect(gx, gy, g.w, g.gauge);
    const n = Math.max(1, Math.round(g.w * hp));
    if (g.trail > g.hp) {
      ctx.fillStyle = "#ffcdaa";
      ctx.fillRect(gx, gy, Math.round((g.w * g.trail) / g.total), g.gauge);
    }
    ctx.fillStyle = fill;
    ctx.fillRect(gx, gy, n, g.gauge);
    ctx.fillStyle = "#fff7";
    ctx.fillRect(gx, gy, n, 1);
    ctx.fillStyle = "#0004";
    ctx.fillRect(gx, gy + g.gauge - 2, n, 2);
    const sections = g.w >= 44 ? 8 : g.w >= 28 ? 5 : 3;
    ctx.fillStyle = "#081314ba";
    for (let i = 1; i < sections; i++)
      ctx.fillRect(gx + Math.round((i * g.w) / sections), gy, 1, g.gauge);
    if (g.fuel != null) {
      ctx.fillStyle = "#223137";
      ctx.fillRect(gx, gy + g.gauge + 1, g.w, 2);
      ctx.fillStyle = g.fuel < 0.25 ? "#ff904a" : "#67d5f2";
      ctx.fillRect(gx, gy + g.gauge + 1, Math.round(g.w * g.fuel), 2);
    }
    if (g.note) {
      ctx.fillStyle = g.count > 1 && g.weakest < 0.28 ? "#ffb183" : "#f3f6eb";
      ctx.textAlign = g.locked ? "center" : "left";
      ctx.fillText(
        g.note,
        g.locked ? x + w / 2 + (g.rank ? 8 : 0) : gx + g.w + 3,
        g.locked ? y + 8 : gy + 3.5,
        g.locked ? w - (g.rank ? 37 : 10) : w - g.w - 22,
      );
    }
    if (g.rank && g.count === 1) {
      ctx.fillStyle = "#ffd47a";
      for (let i = 0; i < g.rank; i++) {
        const a = x + 7 + i * 5;
        ctx.beginPath();
        ctx.moveTo(a, y + 2);
        ctx.lineTo(a + 2, y + 4);
        ctx.lineTo(a, y + 6);
        ctx.lineTo(a - 2, y + 4);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
