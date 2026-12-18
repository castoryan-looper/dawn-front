import { translate } from "./language.js";
import * as T from "three";
import { banner } from "./livery.js";
import { human } from "./rules.js";

const specs = {
  refinery: [8, "公共精炼站", "每秒收入 +20", "#f6c075", "◆"],
  hospital: [13, "野战医院", "18 格内治疗步兵", "#99e9bc", "✚"],
  airfield: [10, "空降机场", "每 75 秒空降 4 人", "#99d7ff", "✈"],
};
export function publicSites({
  explored = false,
  scene,
  config,
  obstacles,
  V,
  elev,
  getModel,
  sides,
  team,
  allied,
  tip,
  spawn,
  units,
  free,
  credit,
}) {
  const all = [],
    chutes = [];
  const pole = new T.CylinderGeometry(0.046, 0.083, 3.72, 8);
  const flag = new T.BoxGeometry(1.18, 0.73, 0.048);
  const metal = new T.MeshStandardMaterial({ color: 0x494f50 });
  const bonusText = {
    refinery: "每秒收入 +40",
    hospital: "36 格内强化治疗步兵",
    airfield: "每 40 秒空降 4 人",
  };
  for (const [index, [type, x, z]] of (config.facilities || []).entries()) {
    const [k, label, description, tint, icon] = specs[type];
    const landmark = index === 0 && config.theater?.landmark;
    const pos = V(x, z);
    if (obstacles.some((o) => o.pos.distanceTo(pos) < o.radius + 2.3)) continue;
    const group = getModel(1, k, 0xc4b692, true);
    const cloth = new T.Mesh(
      flag,
      new T.MeshStandardMaterial({ color: 0xe6ded2 }),
    );
    const post = new T.Mesh(pole, metal);
    post.position.set(1.87, 1.83, 1.88);
    cloth.position.set(2.45, 3.24, 1.88);
    group.add(post, cloth);
    group.position.set(x, elev(x, z), z);
    group.visible = explored;
    scene.add(group);
    const site = {
      type,
      k,
      landmark,
      name: landmark || label,
      text: landmark ? bonusText[type] : description,
      rate: landmark ? 40 : 20,
      tint,
      icon,
      pos,
      group,
      cloth,
      neutral: cloth.material,
      s: -1,
      captor: -1,
      progress: 0,
      known: explored || !!landmark,
      last: -1,
      next: 0,
      rally: null,
    };
    all.push(site);
    obstacles.push({ pos, radius: 2.76, civic: true });
  }
  const income = (s) =>
    all.reduce(
      (sum, a) => sum + (a.s === s && a.type === "refinery" ? a.rate : 0),
      0,
    );
  function ownership(a, s, now) {
    a.s = s;
    a.progress = 0;
    a.captor = -1;
    a.rally = null;
    a.next = now + 15;
    if (s === 0) tip("已接管 " + a.name + " · " + a.text);
  }
  const canopy = new T.SphereGeometry(
    0.81,
    16,
    8,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.5,
  );
  const cloth = new T.MeshStandardMaterial({
    color: 0xb8b696,
    side: T.DoubleSide,
    flatShading: true,
  });
  function drop(a, now) {
    let added = 0;
    for (let i = 0; i < 42 && added < 4; i++) {
      const p = (a.rally || a.pos).clone();
      const r = (a.rally ? 1.6 : 4.6) + i * 0.128;
      p.x = Math.round(p.x + Math.cos(i * 2.4) * r);
      p.z = Math.round(p.z + Math.sin(i * 2.4) * r);
      if (!free(p) || units().some((u) => u.pos.distanceTo(p) < 1)) continue;
      const u = spawn(14, a.s, p.x, p.z);
      const g = new T.Group();
      const dome = new T.Mesh(canopy, cloth);
      dome.scale.y = 0.63;
      dome.position.y = 1.65;
      g.add(dome);
      const pts = [];
      for (let j = 0; j < 8; j++) {
        const angle = (j * Math.PI) / 4;
        pts.push(
          V(0.78 * Math.cos(angle), 0.78 * Math.sin(angle)).setY(1.67),
          V(0, 0).setY(0.47),
        );
      }
      const lines = new T.LineSegments(
        new T.BufferGeometry().setFromPoints(pts),
        new T.LineBasicMaterial({ color: 0x414238 }),
      );
      g.add(lines);
      u.mount.add(g);
      u.descending = now + 2.8 + added * 0.28;
      chutes.push({ u, g, lines });
      added++;
    }
    if (added && !a.s) tip("空降增援抵达 · 步兵 ×" + added);
    a.next = now + (added ? (a.landmark ? 40 : 75) : 5);
    return added;
  }
  function step(dt, now, fog, bases) {
    const troops = units().filter(
      (u) => human(u.k) && u.h > 0 && !u.descending && !u.inside,
    );
    for (const a of all) {
      if (a.s >= 0 && bases[a.s].h <= 0) ownership(a, -1, now);
      let candidate = -1,
        guard = -1,
        disputed = false;
      for (const u of troops) {
        const d = a.pos.distanceToSquared(u.pos);
        if (
          a.type === "hospital" &&
          a.s >= 0 &&
          allied(a.s, u.s) &&
          d <= (a.landmark ? 1296 : 324)
        )
          u.h = Math.min(u.a[3], u.h + dt * (a.landmark ? 10 : 6));
        if (d > 36) continue;
        if (guard < 0) guard = u.s;
        else if (!allied(guard, u.s)) disputed = true;
        if (u.k === 16 && candidate === -1) candidate = u.s;
      }
      if (disputed || candidate < 0 || (a.s >= 0 && allied(a.s, candidate)))
        candidate = -1;
      if (a.captor !== candidate) {
        a.progress = 0;
        a.captor = candidate;
      }
      if (candidate >= 0) {
        a.progress += dt;
        if (a.progress >= 5) ownership(a, candidate, now);
      }
      if (a.s >= 0) {
        if (a.type === "airfield" && now >= a.next) drop(a, now);
        if (a.type === "refinery" && a.s) credit(a.s, dt * a.rate);
      }
      if (fog.visible(a.pos)) {
        a.known = true;
        a.last = a.s;
        a.cloth.material = a.s < 0 ? a.neutral : banner(sides[a.s]);
      }
      a.group.visible = a.known;
    }
    for (let i = chutes.length - 1; i >= 0; i--) {
      const { u, g, lines } = chutes[i],
        h = Math.max(0, u.descending - now) * 2.9;
      g.position.copy(u.pos);
      g.position.y = h;
      u.g.position.y = 0;
      u.shell.position.y = h / u.size;
      if (!h || u.h <= 0) {
        u.descending = 0;
        u.mount.remove(g);
        lines.geometry.dispose();
        lines.material.dispose();
        chutes.splice(i, 1);
      }
    }
  }
  function draw(ctx, mc, project, fog, zoom, mouse, now, point) {
    for (let a of all) {
      if (!a.known) continue;
      const [x, y] = project(a.pos, 3.79);
      const color =
        a.last < 0 ? a.tint : "#" + team[a.last].toString(16).padStart(6, "0");
      mc.fillStyle = color;
      if (a.landmark) {
        mc.strokeStyle = "#ffcd64";
        mc.lineWidth = 1.5;
        mc.beginPath();
        mc.arc(point(a.pos)[0] - 0, point(a.pos)[1] - 0, 5.5, 0, Math.PI * 2);
        mc.stroke();
      }
      mc.fillRect(point(a.pos)[0] - 2, point(a.pos)[1] - 2, 4, 4);
      if (x < 0 || x > ctx.canvas.width || y < 55 || y > ctx.canvas.height)
        continue;
      const seen = fog.visible(a.pos),
        active = seen && a.captor >= 0;
      const detail =
        zoom < 119 && (active || Math.hypot(mouse[0] - x, mouse[1] - y) < 80);
      const badge = translate(
        zoom < 140 || a.landmark
          ? a.icon + " " + a.name + (a.last === 0 ? " · 我方" : "")
          : a.icon,
      );
      ctx.save();
      ctx.font = "bold 12px Microsoft YaHei";
      ctx.textAlign = "center";
      const note = translate(
        active
          ? "接管中 " + Math.ceil(5 - a.progress) + " 秒"
          : a.last === 0 && a.type === "airfield"
            ? "左键设空降点 · " + Math.ceil(a.next - now) + "s"
            : a.last < 0
              ? "工程兵驻留 5 秒 · " + a.text
              : a.text,
      );
      const w =
        Math.max(
          ctx.measureText(badge).width,
          detail ? ctx.measureText(note).width : 0,
        ) + 16;
      ctx.fillStyle = "#131810e8";
      ctx.fillRect(x - w / 2, y - 15, w, detail ? 40 : 21);
      ctx.fillStyle = color;
      ctx.fillText(badge, x, y);
      if (detail) {
        ctx.fillStyle = "#edf1ed";
        ctx.fillText(note, x, y + 18);
      }
      if (active) {
        ctx.fillStyle = a.tint;
        ctx.fillRect(x - w / 2, y + 23, (w * a.progress) / 5, 3);
      }
      ctx.restore();
    }
  }
  return {
    all,
    income,
    step,
    draw,
    sync(rows, local) {
      rows.forEach((row, i) => {
        if (!row) return;
        const a = all[i],
          s = local(row[0]);
        if (a.s !== s) a.rally = null;
        a.s = a.last = s;
        a.captor = local(row[1]);
        a.progress = row[2];
        a.next = row[3];
        a.known = true;
        a.group.visible = true;
        a.cloth.material = s < 0 ? a.neutral : banner(sides[s]);
      });
    },
    airdrop(p, now, s = 0) {
      return drop({ s, pos: p }, now);
    },
  };
}
