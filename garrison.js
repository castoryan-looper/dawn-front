import { translate } from "./language.js";
import { detects } from "./equipment.js";
import * as T from "three";
import { human, compatible } from "./rules.js";
import { armorFactor } from "./protection.js";
import { multiplier } from "./balance.js";

// A house remains part of the terrain. While occupied it exposes one combat
// target; its squad remains in the army, with individual health and cooldowns.
export function garrisons({
  coverFor,
  houses,
  scene,
  fog,
  elev,
  free,
  move,
  fx,
  tip,
  project,
  allied,
  units,
  bases,
  team,
  colors,
  sides,
  config,
  select,
  button,
}) {
  let focus = null;
  const active = new Set(),
    box = new T.BoxGeometry(),
    materials = new Map();
  for (const h of houses) {
    h.slots = h.style % 2 ? 6 : 4;
    h.health = h.max = 400 + h.slots * 50;
    h.s = -1;
    h.people = [];
    h.known = false;
  }
  function reinforce(h, s) {
    const group = (h.trim ??= new T.Group());
    group.clear();
    group.position.copy(h.pos);
    group.position.y = elev(h.pos.x, h.pos.z);
    if (!group.parent) scene.add(group);
    function put(x, y, z, w, d, l, c) {
      if (!materials.has(c))
        materials.set(
          c,
          new T.MeshStandardMaterial({ color: c, roughness: 0.79 }),
        );
      const a = new T.Mesh(box, materials.get(c));
      a.position.set(x, y, z);
      a.scale.set(w, d, l);
      a.castShadow = true;
      group.add(a);
      return a;
    }
    if (h.health <= 0) {
      for (const sign of [-1, 1]) {
        put(
          0,
          h.roof - 0.32,
          sign * 0.688,
          h.w + 0.42,
          0.165,
          1.641,
          0x383632,
        ).rotation.x = 0.446 * sign;
        for (const a of [-1, 1])
          put(
            h.w * 0.313 * a,
            h.roof - 1.08,
            sign * 1.354,
            0.75,
            0.288,
            0.106,
            0x4c4336,
          ).rotation.z = 0.32 * a;
      }
      return;
    }
    if (s < 0) return;
    const tint = team[s];
    put(0.41, h.roof + 0.64, 0, 0.044, 1.64, 0.044, 0x353830);
    put(0.93, h.roof + 1.16, 0, 1.07, 0.62, 0.066, tint);
    put(0.649, h.roof + 1.16, 0.045, 0.062, 0.47, 0.027, 0xf3dfae);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        put(
          (j - 2.5) * 0.65,
          0.327,
          side * 1.56,
          0.636,
          0.284,
          0.365,
          0x80714c,
        );
      for (let j of [-1, 1]) {
        put(
          j * h.w * 0.314,
          h.roof - 1.074,
          side * 1.362,
          0.62,
          0.173,
          0.154,
          0x121916,
        );
        put(
          j * h.w * 0.314,
          h.roof - 1.07,
          side * 1.62,
          0.078,
          0.078,
          0.71,
          0x292d2d,
        );
        put(
          j * h.w * 0.314,
          h.roof - 1.324,
          side * 1.371,
          0.729,
          0.139,
          0.179,
          tint,
        );
      }
    }
  }
  function pick(x, y, zoom, visible) {
    if (zoom > 170) return null;
    let nearest = null,
      best = 1.18;
    for (const h of visible ?? houses) {
      if (!visible && !fog.visible(h.pos)) continue;
      const [a, b] = project(h.pos, h.roof * 0.53),
        scale = innerWidth / zoom;
      const d = Math.hypot((x - a) / (scale * 2.25), (y - b) / (scale * 1.91));
      if (d < best) {
        nearest = h;
        best = d;
      }
    }
    return nearest;
  }
  function clear() {
    focus = null;
    button.hidden = true;
  }
  function inspect(h) {
    clear();
    focus = h;
    button.hidden = h.s !== 0;
    tip(
      h.health <= 0
        ? "房屋受损 · 暂时无法驻防"
        : h.s === 0
          ? "己方驻军 · 按 E 撤出"
          : h.s < 0
            ? "民房 · 选中步兵后右键进驻"
            : "驻防民房 · " + h.people.length + " 名守军",
    );
  }
  function assign(h, list) {
    if (h.health <= 0 || h.s > 0) return 0;
    const foot = list.filter(
      (u) => human(u.k) && u.h > 0 && !u.inside && !u.descending,
    );
    if (!foot.length) return 0;
    let left =
      h.slots -
      h.people.length -
      units().filter((u) => u.entering === h && !foot.includes(u)).length;
    const coming = foot
      .sort(
        (a, b) =>
          a.pos.distanceToSquared(h.pos) - b.pos.distanceToSquared(h.pos),
      )
      .slice(0, Math.max(0, left));
    for (const u of coming) {
      u.entering = h;
      u.goal = u.path = u.target = u.contact = u.anchor = null;
      u.advance = u.stationary = false;
      u.retry = 0;
    }
    if (left <= 0) tip("这栋民房的驻防位已满");
    else
      tip(
        "步兵进驻 ×" +
          coming.length +
          (coming.length < foot.length
            ? " · 其余人员在外待命"
            : " · 左键民房后按 E 撤出"),
      );
    return coming.length;
  }
  function walkIn(u, t, dt) {
    const h = u.entering;
    if (
      h.health <= 0 ||
      h.people.length >= h.slots ||
      (h.s >= 0 && u.s !== h.s)
    ) {
      u.entering = null;
      u.path = null;
      return;
    }
    if (h.pos.distanceToSquared(u.pos) > 3.47 ** 2) {
      move(u, h.pos, dt);
      if (!u.path && u.retry > t) {
        u.entering = null;
        if (!u.s) tip("无法抵达这栋民房");
      }
      return;
    }
    if (!h.people.length) {
      h.s = u.s;
      reinforce(h, u.s);
      h.post = {
        k: 21,
        s: h.s,
        a: ["驻防民房", "", "", h.max, 0, 10, 0, 1],
        h: h.health,
        size: 1,
        pos: h.pos,
        mount: h.trim,
        g: h.trim,
      };
      active.add(h);
    }
    u.entering = null;
    u.inside = h;
    u.goal = u.path = u.contact = u.task = null;
    u.ring.visible = false;
    u.pos.copy(h.pos);
    u.mount.visible = u.g.visible = false;
    u.cd = 0.084 * h.people.length;
    h.people.push(u);
    if (!u.s)
      tip(
        "驻防就位　" +
          h.people.length +
          " / " +
          h.slots +
          "　·　左键民房后按 E 撤出",
      );
  }
  function evacuate(h, damaged = false) {
    const saved = [];
    for (const [i, u] of h.people.entries()) {
      u.inside = null;
      u.path = null;
      u.target = u.contact = null;
      if (u.h <= 0) continue;
      for (let j = 0; j < 96; j++) {
        const theta = (i + j) * 2.4,
          r = 3.37 + j * 0.105,
          p = h.pos.clone();
        p.x += r * Math.cos(theta);
        p.z += r * Math.sin(theta);
        if (!free(p, u.k) || saved.some((v) => v.pos.distanceTo(p) < 1.1))
          continue;
        u.pos.copy(p);
        u.safePosition = null;
        break;
      }
      if (damaged) u.h = Math.max(1, Math.ceil(u.h * 0.62));
      u.mount.visible = u.g.visible = true;
      saved.push(u);
    }
    h.health = Math.max(0, h.post.h);
    h.post.h = 0;
    h.post = null;
    if (damaged) {
      if (h.trim.visible) fx.destroy(h.trim.position, true);
      if (!h.s) tip("驻防点失守 · 守军已撤离");
    }
    h.s = -1;
    h.people = [];
    active.delete(h);
    reinforce(h, -1);
    if (focus === h) clear();
    return saved;
  }
  button.onclick = () => {
    if (!focus || focus.s !== 0 || !focus.post || focus.post.h <= 0) return;
    const out = evacuate(focus);
    select(out);
    tip("已撤出 " + out.length + " 名驻军");
  };
  function step(t) {
    for (const h of active) {
      if (
        h.post.h <= 0 ||
        bases[h.s].h <= 0 ||
        h.people.every((u) => u.h <= 0)
      ) {
        const damaged = h.post.h <= 0;
        evacuate(h, damaged);
        if (damaged) h.restore = t + 70;
        continue;
      }
      h.health = h.post.h;
      if (h.people.some((u) => u.h <= 0))
        h.people = h.people.filter((u) => u.h > 0);
      h.trim.visible = allied(0, h.s) || fog.visible(h.pos);
    }
    for (const h of houses)
      if (h.restore && t >= h.restore) {
        h.restore = 0;
        h.health = h.max;
        reinforce(h, -1);
      }
    // Leave the AI's mobile reserve intact; a spare rifleman can hold a nearby house.
    for (let s = 1; s < bases.length; s++) {
      const b = bases[s];
      if (t < 157 + s * 7 || b.h <= 0 || t < (b.checkHousing || 0)) continue;
      b.checkHousing = t + 32;
      if ([...active].some((h) => h.s === s)) continue;
      const rifles = units().filter(
        (u) =>
          u.s === s &&
          u.k === 14 &&
          u.h > 0 &&
          !u.task &&
          !u.entering &&
          !u.inside &&
          !u.contact,
      );
      if (rifles.length < 3) continue;
      const house = houses.find(
        (h) => h.s < 0 && h.health > 0 && h.pos.distanceTo(b.pos) < 18,
      );
      if (house) rifles[0].entering = house;
    }
  }
  function fire(dt, nearby, t) {
    for (const h of active) {
      const foes = nearby
        .around(h.post)
        .filter(
          (v) => !allied(h.s, v.s) && !v.inside && v.h > 0 && v !== h.post,
        );
      for (const [j, u] of h.people.entries()) {
        u.cd -= dt;
        if (u.cd > 0 || u.h <= 0) continue;
        const kind = u.a[6] > 0 ? u.k : 14;
        let target = null,
          best = Math.max(10, (kind === 14 ? 5 : u.a[5]) + 2.25);
        for (const v of foes) {
          const d = h.pos.distanceTo(v.pos);
          if (
            d <= best &&
            !v.dived &&
            compatible(kind, v.k) &&
            detects(h.post, v, t)
          ) {
            best = d;
            target = v;
          }
        }
        if (!target) continue;
        const delta = target.pos.clone().sub(h.pos);
        const p = h.trim.position.clone(),
          s = Math.max(
            0.1,
            Math.abs(delta.x) / (h.w * 0.5),
            Math.abs(delta.z) / 1.3,
          );
        p.addScaledVector(delta, 1 / s);
        p.y += h.roof - 1.07 - (j % 2 && h.slots === 6 ? 0.83 : 0);
        u.cd = (u.a[6] > 0 ? u.a[7] : 0.39) * 1.05;
        fx.launch(
          u,
          target,
          (u.a[6] > 0 ? u.a[6] : 4) *
            1.27 *
            multiplier(kind, target.k, sides[h.s]) *
            armorFactor(kind, target) *
            coverFor(target),
          p,
        );
      }
    }
  }
  function draw(ctx, mc, zoom, mouse, selection, point) {
    const visible = houses.filter((h) => fog.visible(h.pos));
    const hot = pick(...mouse, zoom, visible);
    const canEnter = selection.some((u) => human(u.k));
    for (const h of visible) {
      const tint =
        h.health <= 0
          ? "#c18c6c"
          : h.s === -1
            ? "#f7c977"
            : h.s === 0
              ? "#aeec9c"
              : colors[h.s];
      mc.fillStyle = tint;
      mc.fillRect(point(h.pos)[0] - 2, point(h.pos)[1] - 2, 4, 4);
      if (
        zoom > 150 ||
        !(hot === h || h.s >= 0 || focus === h || (canEnter && zoom < 68))
      )
        continue;
      const [x, y] = project(h.pos, h.roof + 1.22);
      if (x < 0 || x > innerWidth - 205 || y < 3 || y > innerHeight) continue;
      const text = translate(
        h.health <= 0
          ? "民房修缮中"
          : h.s < 0
            ? (canEnter ? "右键进驻" : "民房") + "  " + h.slots + " 席"
            : (h.s === 0 ? "驻军" : allied(0, h.s) ? "友军" : "敌军") +
              "  " +
              h.people.length +
              "/" +
              h.slots,
      );
      ctx.save();
      ctx.font = "bold 12px Microsoft YaHei";
      ctx.textAlign = "center";
      const w = ctx.measureText(text).width + 22;
      ctx.fillStyle = "#141712e8";
      ctx.fillRect(x - w / 2, y - 16, w, 23);
      ctx.fillStyle = tint;
      ctx.fillText(text, x, y);
      ctx.fillRect(x - w / 2, y + 4, (w * h.health) / h.max, 3);
      ctx.restore();
    }
    if (focus && !visible.includes(focus)) clear();
    button.hidden = focus?.s !== 0;
    return hot;
  }
  return {
    active,
    postList: () => Array.from(active, (h) => h.post),
    assign,
    walkIn,
    fire,
    step,
    draw,
    pick,
    inspect,
    clear,
    focused: () => focus,
  };
}
