import { linkRoom } from "./link.js";
export const operations = [
  {
    map: "01-forest",
    name: "松岭补给线",
    side: 0,
    foe: 2,
    level: 0,
    goal: "保护指挥部，累计交付 1,500 资金的矿石",
    kind: "ore",
    value: 1500,
    first: 156,
  },
  {
    map: "02-frost",
    name: "霜原守夜",
    side: 10,
    foe: 5,
    level: 1,
    goal: "守住指挥部 4 分钟，挡住敌方进攻",
    kind: "hold",
    value: 240,
    first: 77,
  },
  {
    map: "03-desert",
    name: "赤砂突围",
    side: 1,
    foe: 3,
    level: 1,
    goal: "率领海豹突击队摧毁对方指挥部",
    kind: "strike",
    first: 123,
  },
];
export function advanceMission(op, time, value, base, won, el) {
  if (!op) return false;
  const ore = op.kind === "ore",
    ticks = Math.max(0, Math.ceil(op.value - time));
  const text = ore
    ? "已交付　" + Math.floor(value) + " / " + op.value
    : op.kind === "hold"
      ? "剩余　" +
        Math.floor(ticks / 60) +
        ":" +
        String(ticks % 60).padStart(2, "0")
      : "敌方指挥部　" + (won ? "已摧毁" : "在场");
  const progress = el("objectives").querySelector("small");
  if (progress.textContent !== text) progress.textContent = text;
  const complete =
    base.h > 0 &&
    (won ||
      (ore && value >= op.value) ||
      (op.kind === "hold" && time >= op.value));
  if (complete) {
    try {
      localStorage.setItem("dawn-front.medal." + op.kind, "1");
    } catch {}
  }
  return complete;
}
export function showObjective(el, title, target) {
  const panel = el("objectives");
  panel.hidden = false;
  panel.querySelector("strong").textContent = title;
  panel.querySelector("p").textContent = target;
}
export function front(el, { settings, launch, factions, getAudio }) {
  const main = el("mainHub"),
    lobby = el("skirmishLobby"),
    boot = el("startup"),
    menu = el("menu");
  const home = () => {
    main.hidden = false;
    lobby.hidden = true;
    (el("quickPlay") || el("skirmish")).focus({ preventScroll: true });
  };
  el("skirmish").onclick = () => {
    main.hidden = true;
    lobby.hidden = false;
    el("returnHub").focus({ preventScroll: true });
    getAudio().ui(390);
  };
  el("returnHub").onclick = home;
  document.addEventListener("keydown", (e) => {
    if (
      menu.hidden ||
      menu.inert ||
      document.querySelector("dialog[open],:popover-open")
    )
      return;
    if (!lobby.hidden && e.key === "Escape") {
      home();
      return;
    }
    if (!main.hidden && ["ArrowUp", "ArrowDown"].includes(e.key)) {
      const items = Array.from(el("frontModes").children),
        i = items.indexOf(document.activeElement);
      items[
        (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
      ].focus();
      e.preventDefault();
    }
  });
  el("hubArsenal").onclick = () => el("inspect").click();
  el("hubGuide").onclick = () => el("guide").click();
  el("hubSettings").onclick = () => el("openSettings").click();
  el("campaign").onclick = () => el("operations").showModal();
  for (const [i, op] of operations.entries()) {
    const row = document.createElement("button");
    let done = false;
    try {
      done = !!localStorage.getItem("dawn-front.medal." + op.kind);
    } catch {}
    row.innerHTML =
      "<b>0" +
      (i + 1) +
      "</b><strong>" +
      op.name +
      "</strong><small>" +
      (done ? "★ 已完成" : factions[op.side].name) +
      "</small><span>" +
      op.goal +
      "</span>";
    row.onclick = () => {
      el("operations").close();
      launch(
        op.map,
        [
          { side: op.side, group: 0, start: 0 },
          { side: op.foe, group: 1, start: 1, difficulty: op.level },
        ],
        op,
      );
    };
    el("sorties").append(row);
  }
  const quick = el("quickPlay");
  if (quick) {
    // The hosted game has no LAN relay. Start the introductory ore operation.
    quick.onclick = () => el("sorties").firstElementChild.click();
  } else linkRoom(el, launch, getAudio);
  let returning = false;
  try {
    returning = !!sessionStorage.getItem("dawn.return");
    sessionStorage.removeItem("dawn.return");
  } catch {}
  if (
    location.hash.startsWith("#lan") ||
    quick ||
    !settings.opening ||
    returning ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    menu.inert = false;
    return;
  }
  menu.inert = true;
  boot.hidden = false;
  const timer = setTimeout(done, 3000);
  function done() {
    if (boot.hidden) return;
    clearTimeout(timer);
    boot.hidden = true;
    menu.inert = false;
    main.classList.add("entered");
    window.removeEventListener("keydown", skip, true);
  }
  function skip(e) {
    if (e.type === "keydown" && !["Escape", "Enter", "Space"].includes(e.code))
      return;
    e.preventDefault();
    e.stopImmediatePropagation();
    done();
  }
  boot.onclick = skip;
  window.addEventListener("keydown", skip, true);
}

// Follow the actual build slot, including cancellation, pausing or placing a
// different building first. The guide never issues orders or captures keys.
export function oreGuide(el) {
  const panel = el("training");
  let last,
    marked,
    finished = false,
    harvesting;
  function dismiss() {
    finished = true;
    panel.hidden = true;
    marked?.classList.remove("tutorialTarget");
  }
  panel.querySelector("button").onclick = dismiss;
  function show(step, text, control) {
    panel.hidden = false;
    const node = control && document.querySelector(control);
    if (node !== marked) {
      marked?.classList.remove("tutorialTarget");
      marked = node;
      marked?.classList.add("tutorialTarget");
    }
    if (last !== text) {
      panel.querySelector("b").textContent = step + " / 4";
      panel.querySelector("span").textContent = text;
      last = text;
    }
    return true;
  }
  return (base, count, job, tab, plan, now) => {
    if (finished) return false;
    if (base === 32) return show(1, "按 D 展开基地。", "#expand");
    const step = count(12) ? 3 : 2;
    if (count(8) && count(28)) {
      harvesting ??= now;
      if (now - harvesting > 12) {
        dismiss();
        return false;
      }
      return show(4, "矿车自动采矿。守住基地，等待交货。", "#miners");
    }
    if (job) {
      if (plan === job.k) return show(step, "在基地附近的绿色区域左键放置。");
      if (el("production").classList.contains("inspecting"))
        return show(step, "打开生产菜单。", "#showProduction");
      if (job.hold) return show(step, "点击进度条继续施工。", "#job");
      return job.left > 0
        ? show(step, "建造中，完成后点击部署。", "#job")
        : show(step, "点击已完成的建筑。", "#job");
    }
    if (el("production").classList.contains("inspecting"))
      return show(step, "打开生产菜单。", "#showProduction");
    if (tab !== "sites") return show(step, "打开基地栏。", "#sites");
    if (step === 2)
      return show(2, "点击发电站，给基地供电。", '#build [data-k="12"]');
    if (!count(8))
      return show(3, "建造精炼厂，获得一辆矿车。", '#build [data-k="8"]');
    return show(4, "矿车损失，在车辆栏补充。", "#vehicles");
  };
}
