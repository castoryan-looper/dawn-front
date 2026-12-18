import { trainTime } from "./market.js";
import { armor, penetration } from "./protection.js";
import { describeSite } from "./technology.js";
import { flag } from "./faction-menu.js";
import { awareness } from "./perception.js";
import { details } from "./balance.js";
import { building, duration } from "./rules.js";
import { equipment, performance as weaponStats } from "./equipment.js";
import { unitStats } from "./stats.js";
import { role, designation } from "./roster.js";
import { nations } from "./nations.js";
import { doctrine } from "./doctrine.js";
const defaults = {
  master: 80,
  effects: 100,
  radio: 100,
  music: 60,
  resolution: "1",
  shadows: true,
  edge: true,
  intro: true,
  opening: true,
};
const key = "dawn-front.controls.v1";
function read() {
  const values = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!saved) return values;
    for (const id of Object.keys(values)) {
      const value = saved[id];
      if (typeof value !== typeof defaults[id]) continue;
      if (typeof value === "number" && !(value >= 0 && value <= 100)) continue;
      if (id === "resolution" && !["0.7", "1", "1.3"].includes(value)) continue;
      values[id] = value;
    }
  } catch {
    /* Some browsers isolate file storage. Controls still work in memory. */
  }
  return values;
}
export function controls(el, audio, applyVideo) {
  const settings = read(),
    sheet = el("preferences");
  function sync() {
    for (const [id, value] of Object.entries(settings)) {
      const field = el(id);
      if (field.type === "checkbox") field.checked = value;
      else field.value = value;
      if (field.type === "range") field.nextElementSibling.value = value + "%";
    }
    audio.mix(settings);
  }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(settings));
      el("saveState").textContent = "已保存到本机";
    } catch {
      el("saveState").textContent = "仅在本局生效";
    }
  }
  sync();
  for (const id of Object.keys(defaults)) {
    const field = el(id);
    field.oninput = () => {
      settings[id] =
        field.type === "checkbox"
          ? field.checked
          : field.type === "range"
            ? Number(field.value)
            : field.value;
      sync();
      if (["resolution", "shadows"].includes(id)) applyVideo();
      persist();
    };
    if (field.type === "range")
      field.onchange = () => {
        if (id === "radio")
          audio.acknowledge([{ k: 0 }], "move", el("voiceSide").selectedIndex);
        else if (id !== "music") audio.ui(740);
      };
  }
  el("defaults").onclick = () => {
    Object.assign(settings, defaults);
    sync();
    applyVideo();
    persist();
  };
  el("openSettings").onclick = () => sheet.showModal();
  el("closeSettings").onclick = () => sheet.close();
  el("fieldGuide").onclick = () => el("manual").showModal();
  el("leaveMatch").onclick = () => el("confirmExit").showModal();
  el("stay").onclick = () => el("confirmExit").close();
  el("leaveNow").onclick = () => {
    try {
      sessionStorage.setItem("dawn.return", "1");
    } catch {}
    location.reload();
  };
  return settings;
}

export function arrival(el, settings, audio, map, seat, side, objective) {
  const layer = el("arrival");
  if (!settings.intro || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return () => 0;
  const duration = 2750;
  el("operation").textContent = map.name;
  el("insertion").textContent =
    "战区接入　 /　" + String(seat.start + 1).padStart(2, "0");
  el("callSign").replaceChildren(
    flag(seat.side),
    side.name + "　 /　" + (objective || "摧毁敌方全部建筑与基地车"),
  );
  layer.hidden = false;
  document.body.classList.add("inserting");
  window.onresize();
  const start = performance.now();
  let done = false,
    locked = false;
  function finish() {
    if (done) return;
    done = true;
    layer.hidden = true;
    document.body.classList.remove("inserting");
    window.onresize();
    window.removeEventListener("keydown", skip, true);
    audio.ui(895);
  }
  function skip(e) {
    finish();
    if (["Space", "Enter", "Escape"].includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }
  window.addEventListener("keydown", skip, true);
  layer.onclick = finish;
  audio.ui(450);
  return (now) => {
    if (done) return 0;
    const t = Math.max(0, (now - start) / duration);
    if (t >= 1) {
      finish();
      return 0;
    }
    if (t > 0.43 && !locked) {
      locked = true;
      audio.ui(650);
    }
    return (1 - t) ** 3;
  };
}

// One contextual readout replaces long, constantly visible help text.
export function commandDeck(el, side, thumbs, stats) {
  const portrait = el("portrait"),
    hint = el("cardHint");
  const hide = () => {
    hint.hidden = true;
  };
  el("production").addEventListener("scroll", hide);
  const dock = el("selection");
  const shortcuts = {
    miners: "G",
    skill: "Q",
    all: "F",
    attack: "A",
    stop: "S",
    home: "H",
    teamToggle: "Tab",
    expand: "D",
    evacuate: "E",
  };
  for (const [id, code] of Object.entries(shortcuts)) {
    el(id).dataset.key = code;
    el(id).textContent = el(id)
      .textContent.trim()
      .replace(" " + code, "");
    el(id).setAttribute("aria-keyshortcuts", code);
  }
  function attach(button, k, missing) {
    button.classList.toggle("advanced", k >= 33);
    const [, desc, cost] = stats[k];
    const perk = doctrine(nations[side], k);
    const help = building(k)
      ? "基础工期 " + duration[k] + " 秒　·　点击施工条暂停或继续，右键取消退款"
      : details(k, side) + "　/　Shift 连造 5 个　·　右键撤销一项";
    button.setAttribute(
      "aria-description",
      help + (perk ? " · " + perk.name + " · " + perk.effect : ""),
    );
    function show() {
      const unmet = missing(k);
      hint.querySelector("small").textContent =
        role(side, k) + "　 /　" + cost + " 资金";
      hint.querySelector("strong").textContent = designation(side, k);
      hint.querySelector("p").textContent =
        (describeSite(nations[side], k) || desc) +
        (equipment(side, k)
          ? "　" + weaponStats(k, unitStats(side, k), equipment(side, k))
          : "") +
        (building(k)
          ? ""
          : "　基础 " + Number(trainTime(k, side).toFixed(2)) + " 秒") +
        (armor[k] ? "　装甲 " + armor[k] : "") +
        (penetration[k] ? "　穿甲 " + penetration[k] : "") +
        "　·　感知 " +
        awareness[k] +
        (perk ? "　 /　" + perk.name + " · " + perk.effect : "");
      hint.querySelector("b").textContent = unmet.length
        ? "需要 " + unmet.map((i) => designation(side, i)).join("、")
        : help;
      hint.hidden = false;
      const r = button.getBoundingClientRect();
      hint.style.top =
        Math.max(
          10,
          Math.min(innerHeight - hint.offsetHeight - 14, r.top - 8),
        ) + "px";
    }
    button.onmouseenter = button.onfocus = show;
    button.onmouseleave = button.onblur = hide;
  }
  let last = null;
  function update(group, working, shelter) {
    const u = group.length === 1 ? group[0] : null;
    if (u !== last) {
      last = u;
      portrait.hidden = !u;
      if (u) portrait.src = thumbs[u.k];
    }
    const hp =
        shelter?.health ?? group.reduce((n, a) => n + Math.max(0, a.h), 0),
      capacity = shelter?.max ?? group.reduce((n, a) => n + a.a[3], 0),
      health = capacity ? hp / capacity : 0;
    dock.classList.toggle("unselected", !group.length && !shelter);
    el("integrity").style.setProperty(
      "--health",
      Math.round(health * 100) + "%",
    );
    el("integrity").classList.toggle("damaged", health < 0.35);
    el("condition").textContent = capacity
      ? Math.ceil(hp) + " / " + capacity + " HP"
      : "等待指令";
    if (u && u.k !== 28) el("sel").textContent = designation(side, u.k);
    if (shelter) {
      el("sel").textContent =
        shelter.health <= 0
          ? "民房修缮中"
          : (shelter.s < 0
              ? "空置民房"
              : shelter.s === 0
                ? "己方驻军"
                : "驻防民房") +
            "  " +
            shelter.people.length +
            " / " +
            shelter.slots;
    }
    el("workload").textContent = working ? working + " / 6 运行中" : "待命";
  }
  return { attach, update, hide };
}
