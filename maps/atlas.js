import { translate } from "../language.js";
import { paintSurvey } from "./survey.js";

export function landmarkNote(map) {
  const perks = {
    hospital: "36 格治疗",
    refinery: "+40 / 秒",
    airfield: "40 秒空降",
  };
  return map.theater.landmark + " · " + perks[map.facilities[0][0]];
}

export function markLandmark(ctx, map) {
  const [, x, z] = map.facilities[0];
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.translate((0.5 + x / 4608) * width, (0.5 + z / 2816) * height);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "#201f13";
  ctx.fillStyle = "#ffcf52";
  ctx.lineWidth = 3;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeRect(-6, -6, 12, 12);
  ctx.fillStyle = "#55381d";
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();
}

export function theaterAtlas(el, maps, select) {
  const panel = el("theaterAtlas"),
    grid = el("atlasGrid"),
    search = el("findTheater");
  const entries = maps
    .map((map, index) => ({ map, index }))
    .filter((e) => e.map.theater)
    .sort((a, b) => Number(!!b.map.city) - Number(!!a.map.city));
  const filters = el("terrainFilters"),
    any = "全部";
  let kind = any,
    visible = [];
  el("theaterCount").textContent = entries.length;
  function pick(entry) {
    select(entry.index);
    panel.close();
  }
  const thumbs = new IntersectionObserver(
    (events) => {
      for (const e of events)
        if (e.isIntersecting) {
          thumbs.unobserve(e.target);
          const map = maps[Number(e.target.dataset.index)];
          const ctx = e.target.getContext("2d");
          paintSurvey(ctx, map);
          markLandmark(ctx, map);
        }
    },
    { root: grid, rootMargin: "100px" },
  );
  function init() {
    for (const label of [
      any,
      ...new Set(entries.map((e) => e.map.theater.kind)),
    ]) {
      const button = document.createElement("button");
      button.textContent = label;
      button.dataset.kind = label;
      button.onclick = () => {
        kind = label;
        filter();
      };
      filters.append(button);
    }
    for (const entry of entries) {
      const { map, index } = entry;
      const btn = document.createElement("button");
      btn.className = "theaterCard";
      btn.innerHTML =
        '<canvas width="432" height="264" aria-hidden="true"></canvas><span class="sectorTag"></span><span class="sectorName"><b></b><time></time></span><span class="sectorBonus"></span>';
      const canvas = btn.querySelector("canvas");
      canvas.dataset.index = index;
      thumbs.observe(canvas);
      btn.querySelector(".sectorTag").textContent = map.theater.kind;
      btn.querySelector("b").textContent = map.name;
      btn.querySelector("time").textContent = map.date;
      btn.querySelector(".sectorBonus").textContent = "◆  " + landmarkNote(map);
      btn.title = map.location + " · " + map.description;
      btn.onclick = () => pick(entry);
      entry.btn = btn;
      grid.append(btn);
    }
    const empty = document.createElement("p");
    empty.id = "atlasEmpty";
    empty.textContent = "没有符合条件的战区，请调整筛选条件。";
    grid.append(empty);
  }
  function filter() {
    const needle = search.value.trim().toLowerCase();
    for (const btn of filters.children)
      btn.setAttribute("aria-pressed", btn.dataset.kind === kind);
    visible = entries.filter(({ map, btn, index }) => {
      const haystack = [
        map.id,
        map.name,
        map.date,
        map.location,
        map.description,
        ...(map.city?.sights.flatMap(([, cn, en]) => [cn, en]) || []),
        landmarkNote(map),
      ].join(" ");
      btn.hidden =
        (kind !== any && map.theater.kind !== kind) ||
        (!haystack.toLowerCase().includes(needle) &&
          !translate(haystack).toLowerCase().includes(needle));
      btn.setAttribute("aria-current", index === el("region").selectedIndex);
      return !btn.hidden;
    });
    el("atlasCount").textContent =
      visible.length + " / " + entries.length + "　超大战区";
    el("atlasEmpty").hidden = !!visible.length;
    el("drawTheater").disabled = !visible.length;
    grid.scrollTop = 0;
  }
  el("openTheaters").onclick = () => {
    if (!grid.childElementCount) init();
    kind = any;
    search.value = "";
    panel.showModal();
    filter();
    grid
      .querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: "nearest" });
  };
  search.oninput = filter;
  search.onkeydown = (e) => {
    if (e.key === "Enter" && visible.length === 1) {
      e.preventDefault();
      pick(visible[0]);
    }
  };
  el("drawTheater").onclick = () =>
    pick(visible[Math.floor(Math.random() * visible.length)]);
}
