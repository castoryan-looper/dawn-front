import { nations } from "./nations.js";
import { preset, teamLabel, alliesOf, summary } from "./teams.js";
// Local vector badges. Coalition insignia are game artwork.
function star(x, y, r, c, angle = 0) {
  let p = [];
  for (let i = 0; i < 10; i++) {
    let a = ((i * 36 + angle) * Math.PI) / 180,
      d = i % 2 ? r * 0.382 : r;
    p.push(
      (x + Math.sin(a) * d).toFixed(2) + "," + (y - Math.cos(a) * d).toFixed(2),
    );
  }
  return '<polygon fill="' + c + '" points="' + p.join(" ") + '"/>';
}
const rect = (c, y = 0, h = 60) =>
  '<rect y="' + y + '" width="90" height="' + h + '" fill="' + c + '"/>';
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const gold = "#ffdb36";
const designs = {
  4:
    rect("#14623c") +
    '<circle cx="45" cy="30" r="22" fill="none" stroke="#f0c848" stroke-width="2"/><path d="M33 14L48 13L54 20L59 28L63 28L55 36L54 43L47 50L43 42L42 32L35 31L29 25Z" fill="#f3cf6a"/>',
  5:
    rect("#10459b") +
    repeat(12, (i) =>
      star(
        45 + 20 * Math.cos((i * Math.PI) / 6),
        30 + 20 * Math.sin((i * Math.PI) / 6),
        3.9,
        gold,
      ),
    ),
  7:
    rect("#0e6077") +
    '<path fill="#f0c84b" d="M32 11L45 8L58 16L59 20L68 24L61 34L56 35L51 43L47 53L43 50L43 37L33 29L27 19Z"/>' +
    star(45, 22, 8, "#fff"),
};
export function flag(i) {
  const span = document.createElement("span");
  span.className = "flag";
  span.setAttribute("aria-hidden", "true");
  if (nations[i].code) span.dataset.flag = nations[i].code;
  else
    span.innerHTML =
      '<svg viewBox="0 0 90 60" xmlns="http://www.w3.org/2000/svg">' +
      designs[i] +
      "</svg>";
  return span;
}
export const colors = [
  "#df5241",
  "#54a6ed",
  "#54c6b2",
  "#da9f4d",
  "#b48ae1",
  "#9bba57",
  "#dc82b3",
  "#a6b5ca",
];

// Keep eight distinct picks, including the temporarily disabled seats.
export function createLobby(el, factions) {
  const slots = factions.slice(0, 8).map((_, i) => ({
    side: i,
    start: i,
    difficulty: 1,
    group: i ? 1 : 0,
  }));
  const chooser = el("chooseSide"),
    options = el("flagList");
  const current = () => slots.slice(0, 1 + Number(el("rivals").value));
  let map, refresh;
  function swap(i, field, value) {
    const j = slots.findIndex((row) => row[field] === value);
    if (j !== -1) slots[j][field] = slots[i][field];
    slots[i][field] = value;
    refresh();
  }
  function choose(index) {
    const selected = slots[index].side;
    el("chooserTitle").textContent = index
      ? "电脑 " + index + "　/　选择阵营"
      : "选择我方阵营";
    options.replaceChildren();
    for (const [i, f] of factions.entries()) {
      const b = document.createElement("button");
      b.setAttribute("aria-pressed", String(i === selected));
      b.innerHTML = "<div><strong></strong><em></em></div><small></small>";
      b.prepend(flag(i));
      b.querySelector("strong").textContent = f.name;
      b.querySelector("em").textContent = f.tank + " / " + f.fighter;
      b.title = f.detail;
      b.onfocus = b.onmouseenter = () => {
        el("factionDetails").textContent =
          f.name +
          "　" +
          f.tank +
          " · " +
          f.strike +
          " · " +
          f.fighter +
          "　 /　" +
          f.detail;
      };
      const other = current().findIndex((s) => s.side === i);
      b.querySelector("small").textContent =
        other === index
          ? "已选"
          : other === -1
            ? "可选"
            : other
              ? "电脑 " + other
              : "我方";
      b.onclick = () => {
        chooser.close();
        swap(index, "side", i);
        el("lobbyRows").children[index].querySelector("button").focus();
      };
      options.append(b);
    }
    chooser.showModal();
    options.children[selected].focus();
  }
  el("closeChooser").onclick = () => chooser.close();
  chooser.onkeydown = (e) => {
    const columns =
      getComputedStyle(options).gridTemplateColumns.split(" ").length;
    const d = {
      ArrowUp: -columns,
      ArrowDown: columns,
      ArrowLeft: -1,
      ArrowRight: 1,
    }[e.key];
    if (!d) return;
    e.preventDefault();
    let i = [...options.children].indexOf(document.activeElement);
    options.children[(i + d + factions.length) % factions.length].focus();
  };
  el("level").onchange = (e) => {
    if (e.target.value === "mixed") return;
    for (let slot of slots) slot.difficulty = +e.target.value;
    refresh();
  };
  el("shuffle").onclick = () => {
    const pool = factions.map((_, i) => i).filter((i) => i !== slots[0].side);
    for (const row of slots.slice(1))
      row.side = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    refresh();
  };
  el("preset").onchange = () => refresh();
  function render(config, preview) {
    if (map !== config) {
      map = config;
      slots.forEach((row, i) => (row.start = i));
    }
    refresh = preview;
    const list = current();
    preset(slots, list.length, el("preset").value);
    const friends = alliesOf(list);
    const valid = list.some((p, i) => !friends(i, 0));
    el("go").disabled = !valid;
    el("go").textContent = valid ? "开始遭遇战" : "请至少设置一个对手";
    const difficulties = new Set(list.slice(1).map((r) => r.difficulty));
    el("level").value =
      difficulties.size === 1 ? String(slots[1].difficulty) : "mixed";
    el("side").selectedIndex = slots[0].side;
    el("matchInfo").textContent =
      summary(list) + "　" + teamLabel(list[0].group);
    el("groupNote").textContent = valid
      ? list.some((_, i) => i && friends(i, 0))
        ? "盟友共享视野"
        : "独立作战"
      : "请将对手分到其他队伍";
    el("lobbyRows").replaceChildren();
    for (let [i, s] of list.entries()) {
      const row = document.createElement("div");
      row.className = "seat";
      row.style.setProperty("--seat", colors[i]);
      row.dataset.side = s.side;
      const title = i ? "电脑 " + i : "我方";
      const who = document.createElement("span");
      who.textContent = title;
      const b = document.createElement("button");
      b.id = i === 0 ? "sideCard" : i === 1 ? "foeCard" : "foeCard" + i;
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-label", title + "阵营 " + factions[s.side].name);
      b.title = factions[s.side].detail + " · 点击更换";
      const name = document.createElement("strong");
      name.textContent = factions[s.side].name;
      b.append(flag(s.side), name);
      b.onclick = () => choose(i);
      const level = document.createElement(i ? "select" : "span");
      if (i) {
        level.setAttribute("aria-label", title + "难度");
        level.className = "aiLevel";
        level.title =
          "简单 · 留守为主，较慢出击\n中等 · 双矿车，多线出兵和增援\n困难 · 三矿车，更早进攻，连续增援";
        for (let label of ["简单", "中等", "困难"])
          level.add(new Option(label));
        level.selectedIndex = s.difficulty;
        level.onchange = () => {
          s.difficulty = level.selectedIndex;
          refresh();
          el("lobbyRows").children[i].querySelector(".aiLevel").focus();
        };
      } else level.textContent = "玩家";
      const start = document.createElement("select");
      start.className = "startAt";
      start.setAttribute("aria-label", title + "出生点");
      for (let j = 0; j < map.spawns.length; j++)
        start.add(new Option(String(j + 1), String(j)));
      start.value = s.start;
      start.onchange = () => {
        swap(i, "start", +start.value);
        el("lobbyRows").children[i].querySelector(".startAt").focus();
      };
      const group = document.createElement("select");
      group.className = "teamChoice";
      group.setAttribute("aria-label", title + "队伍");
      for (let j = -1; j < 8; j++)
        group.add(new Option(teamLabel(j), String(j)));
      group.value = String(s.group);
      group.onchange = () => {
        el("preset").value = "custom";
        s.group = +group.value;
        refresh();
        el("lobbyRows").children[i].querySelector(".teamChoice").focus();
      };
      row.dataset.friend = String(friends(i, 0));
      row.append(who, b, level, group, start);
      el("lobbyRows").append(row);
    }
    el("playerBonus").textContent = factions[slots[0].side].detail;
    return list;
  }
  return { render, snapshot: () => current().map((row) => ({ ...row })) };
}
