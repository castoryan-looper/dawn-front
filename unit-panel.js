import { flag } from "./faction-menu.js";
import { armor, penetration } from "./protection.js";
import { equipment, missiles } from "./equipment.js";
import { sonarRange, isDestroyer } from "./maritime.js";
import { reload, combatEffect } from "./tactics.js";
import { awareness } from "./perception.js";
import { multiplier, skillFor, targetClasses } from "./balance.js";
import { compatible, building } from "./rules.js";
import { unitStats } from "./stats.js";
import { designation, role } from "./roster.js";
import { nations } from "./nations.js";
import { doctrine } from "./doctrine.js";
import { navalLabels } from "./ship-systems.js";
import { blastRadius } from "./defenses.js";
import { describeSite } from "./technology.js";

const add = (parent, tag, css, text) => {
  const e = document.createElement(tag);
  e.className = css;
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
};
const num = (n) => +n.toFixed(2),
  pct = (n) => Math.round(n * 100) + "%";
const reference = [14, 7, 5, 8, 1, 23];
const serviceLabels = ["步兵", "车辆", "建筑", "飞机", "舰船", "船厂"];
const serviceKinds = [14, 7, 9, 1, 23, 18];

// Use the actual target filters, secondary weapon and class multipliers.
// Sonar alone does not mean the main weapon can fire at a submerged contact.
export function capabilities(f, k, unit, t = 0) {
  const fit = unit?.fit ?? equipment(f, k),
    a = unit?.a ?? unitStats(f, k);
  const attacks = a[6] > 0,
    support = a[6] < 0;
  const multiple = (j) =>
    attacks
      ? multiplier(k, j, f) * (unit ? combatEffect(unit, { k: j }, t) : 1)
      : 0;
  const aa = multiple(1);
  const pierce = attacks
    ? (penetration[k] || 0) + (k === 33 && unit?.actionUntil > t ? 48 : 0)
    : 0;
  const sonar = unit ? sonarRange(unit, t) : fit?.sonar || 0;
  const anti = attacks && fit?.sonar && compatible(k, 52);
  const range = anti ? (fit.asw?.range ?? a[5]) : 0;
  const count = isDestroyer(k)
    ? unit
      ? missiles(unit, t)
      : fit.count
    : k === 52 || k === 37
      ? 2
      : fit?.heloDeck
        ? 4
        : k === 36
          ? (fit?.battery?.count ?? 3)
          : 1;
  const kit = fit?.systems;
  const cycle = unit ? reload(unit, t) : 1;
  const rows = [];
  if (attacks || support) {
    const power = isDestroyer(k) ? fit.hit : num(Math.abs(a[6]) / count);
    const title = support
      ? k === 15 || k === 57
        ? "救治"
        : "修复"
      : k === 36 && fit?.battery
        ? fit.battery.mm + " mm 舰炮"
        : k === 59
          ? "反舰导弹"
          : kit
            ? kit.mount === "G"
              ? "舰炮"
              : "导弹"
            : k === 52 || k === 53
              ? "鱼雷"
              : fit?.heloDeck
                ? "火箭弹"
                : k === 37 || k === 50
                  ? "航弹"
                  : "主武器";
    rows.push([
      title,
      num(a[5]),
      (count > 1 ? count + " × " : "") + power,
      num(a[7] * cycle),
    ]);
    if (fit?.asw)
      rows.push([
        kit?.sub === "B"
          ? "反潜火箭"
          : kit?.sub === "A"
            ? "火箭助飞鱼雷"
            : "反潜鱼雷",
        range,
        fit.asw.hit,
        num(
          fit.asw.cycle *
            cycle *
            (k === 54 && unit?.actionUntil > t ? 0.75 : 1),
        ),
      ]);
    if (fit?.samDeck) {
      const sam = fit.samDeck;
      rows.push(["防空垂发", sam.range, sam.power, num(sam.cycle * cycle)]);
    }
    if (fit?.dockVLS)
      rows.push(["对船厂垂发", num(a[5]), num(a[6]), num(a[7] * cycle)]);
    if (kit?.gun)
      rows.push([
        "舰炮",
        kit.gun.range,
        kit.gun.power,
        num(kit.gun.cycle * cycle),
      ]);
  }
  const aaRate = aa
    ? Math.round(
        ((aa *
          (fit?.samDeck?.power ?? (isDestroyer(k) ? fit.hit * count : a[6]))) /
          ((fit?.samDeck?.cycle ?? a[7]) * cycle)) *
          10,
      ) / 10
    : 0;
  return {
    a,
    fit,
    attacks,
    support,
    aa,
    aaRate,
    pierce,
    sonar,
    range,
    rows,
    armor: unit?.armor ?? fit?.plate ?? armor[k] ?? 0,
    places: fit?.places ?? 1,
    targets: reference.map(multiple),
  };
}
export function markCard(button, k, f) {
  const c = capabilities(f, k);
  const marks = [];
  if (c.aa >= 1) marks.push(["air", "防空"]);
  if (c.range) marks.push(["asw", "反潜"]);
  if (!marks.length && c.pierce >= 75) marks.push(["ap", "穿甲"]);
  if (c.support) marks.push(["aid", k === 57 || k === 15 ? "救治" : "修复"]);
  if (!marks.length) return;
  const line = add(button, "span", "specialty");
  for (const [cls, title] of marks) add(line, "span", cls, title);
  button.insertBefore(line, button.querySelector("small"));
}
function signatures(root, c) {
  const row = add(root, "div", "metrics");
  const list = c.support
    ? [
        ["aid", "单次恢复", "+" + num(-c.a[6])],
        ["aid", "支援半径", c.a[5]],
        ["aid", "同时支援", "×" + c.places],
      ]
    : [
        ["air", "防空秒伤", c.aaRate || null],
        ["ap", "穿甲", c.pierce || null],
        ["asw", "反潜射程", c.range ? c.range + " 格" : null],
      ];
  for (const [kind, name, value] of list) {
    const el = add(row, "div", value ? kind : "off");
    const key = add(el, "span", "metricName");
    add(el, "i", kind).setAttribute("aria-hidden", "true");
    add(key, "span", "", name);
    add(el, "strong", "", value ?? "—");
  }
}
function weapons(root, c) {
  const table = add(root, "div", "weapons");
  for (const label of [
    "武器",
    "射程",
    c.support ? "恢复量" : "每轮威力",
    "间隔",
  ])
    add(table, "span", "column", label);
  for (const row of c.rows)
    row.forEach((s, i) =>
      add(table, "span", i === 0 ? "gun" : "", i === 3 ? s + " s" : s),
    );
}
function effectGrid(root, c, k) {
  const block = add(root, "div", "effectGrid");
  if (c.support) {
    serviceKinds.forEach((target, i) => {
      const on = compatible(k, target);
      const item = add(block, "div", on ? "effective" : "off");
      add(item, "span", "", serviceLabels[i]);
      add(item, "strong", "", on ? "✓" : "—");
    });
    return;
  }
  c.targets.forEach((power, i) => {
    const item = add(
      block,
      "div",
      !power ? "off" : power >= 1.2 ? "effective" : power < 0.75 ? "weak" : "",
    );
    add(
      item,
      "span",
      "",
      i === 3 && k === 52
        ? "船厂"
        : i === 5 && k === 52
          ? "巡逻艇"
          : targetClasses[i],
    );
    add(item, "span", "scale").setAttribute("aria-hidden", "true");
    add(item, "strong", "", power ? pct(power) : "—");
    if (power)
      item.style.setProperty("--amount", Math.min(100, 50 * power) + "%");
  });
}

export function dossier(root, f, k, missing = [], gallery = false, thumbnail) {
  const c = capabilities(f, k),
    { a, fit } = c;
  const paper = document.createDocumentFragment();
  const top = add(paper, "div", "identity");
  const left = add(top, "div", "titleGroup");
  const category = add(left, "span", "roleName", role(f, k));
  category.prepend(flag(f));
  add(left, "strong", "designation", designation(f, k));
  if (a[2])
    add(
      thumbnail ? left : top,
      "span",
      "listPrice",
      a[2].toLocaleString("en-US"),
    );
  if (thumbnail) {
    const img = add(top, "img", "recognition");
    img.alt = "";
    img.src = thumbnail;
  }
  const info = describeSite(nations[f], k) || a[1];
  const blast = blastRadius(k);
  if (info && (!c.attacks || fit?.heloDeck || building(k)))
    add(paper, "div", "purpose", info);
  if (fit?.systems)
    add(
      paper,
      "div",
      "purpose",
      navalLabels(fit.systems, fit.asw, k).join(" · "),
    );
  if (blast)
    add(
      paper,
      "div",
      "purpose",
      (k === 22 ? "空爆半径" : "对地海爆炸半径") + " " + blast + " 格",
    );
  if (c.attacks || c.support) signatures(paper, c);
  const stats = add(paper, "div", "chassis");
  const params = [
    ["耐久", a[3]],
    ["装甲", c.armor],
    ["感知", awareness[k]],
  ];
  if (a[4]) params.push(["移速", num(a[4] * 0.71)]);
  if (fit?.sonar) params.push(["声呐", c.sonar]);
  for (const [label, value] of params) {
    const cell = add(stats, "span", "", label);
    add(cell, "strong", "", value);
  }
  if (c.rows.length) {
    if (c.support) {
      const pulse = add(paper, "div", "supportCycle");
      add(pulse, "span", "", "支援间隔");
      add(pulse, "strong", "", c.rows[0][3] + " s");
      add(pulse, "span", "", "每秒恢复");
      add(pulse, "strong", "", +(-a[6] / a[7]).toFixed(1));
    } else weapons(paper, c);
    add(
      paper,
      "div",
      "groupLabel",
      c.support ? "可支援目标" : "对各类目标的伤害倍率",
    );
    effectGrid(paper, c, k);
  }
  const skill = skillFor(f, k);
  if (skill) {
    const section = add(paper, "div", "signatureSkill");
    const title = add(section, "div", "skillTitle");
    add(title, "kbd", "", "Q");
    add(title, "strong", "", skill[0]);
    if (skill[1]) add(title, "span", "skillWait", "冷却 " + skill[1] + " s");
    add(section, "div", "skillHelp", skill[2].replace(/^Q /, ""));
  }
  const perk = doctrine(nations[f], k);
  if (perk) add(paper, "div", "perkLine", perk.name + " · " + perk.effect);
  if (gallery && c.aaRate)
    add(
      paper,
      "div",
      "dossierTip",
      "防空秒伤按武器威力、对空倍率与装填间隔计算，未计目标护甲。",
    );
  if (!gallery)
    add(
      paper,
      "div",
      "orderHelp" + (missing.length ? " missing" : ""),
      missing.length
        ? "需要 " + missing.map((i) => designation(f, i)).join("、")
        : building(k)
          ? "点击施工条暂停或继续，右键取消退款"
          : "Shift 连造 5 个　·　右键撤销一项",
    );
  root.replaceChildren(paper);
}

// The inspection column is narrower than a tooltip. Preserve the same three
// landmarks, with a vertical layout for the secondary weapon.
export function fieldReadout(root, f, u, listen) {
  if (!u.a[6]) return;
  const info = add(root, "div", "unitNumbers");
  let last;
  listen(({ t }) => {
    const c = capabilities(f, u.k, u, t);
    const key = [c.aaRate, c.pierce, c.range, c.sonar, ...c.rows].join("/");
    if (last === key) return;
    last = key;
    const frag = document.createDocumentFragment();
    signatures(frag, c);
    if (c.fit?.systems)
      add(
        frag,
        "p",
        "fieldNote",
        navalLabels(c.fit.systems, c.fit.asw, u.k).join(" · "),
      );
    if (blastRadius(u.k)) {
      const item = add(frag, "div", "statLine");
      add(item, "span", "", u.k === 22 ? "空爆半径" : "对地海爆炸半径");
      add(item, "strong", "", blastRadius(u.k) + " 格");
    }
    if (c.fit?.sonar) {
      const item = add(frag, "div", "statLine");
      add(item, "span", "", "声呐");
      add(item, "strong", "", c.sonar ? c.sonar + " 格" : "声呐关闭");
    }
    for (const [name, , value, interval] of c.rows) {
      const item = add(frag, "div", "statLine");
      add(item, "span", "", name);
      add(item, "strong", "", value + " / " + interval + " s");
    }
    info.replaceChildren(frag);
  });
}
