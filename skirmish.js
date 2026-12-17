import { startingFunds } from "./market.js";
import { human } from "./rules.js";

export const defaultRules = Object.freeze({
  funds: startingFunds,
  escorts: null,
  speed: 1,
  oreRate: 1,
  explored: false,
});
const storageKey = "dawn-front.skirmish.v1";
const opening = [
  0, 14, 2, 15, 7, 14, 14, 14, 16, 14, 14, 14, 15, 14, 14, 7, 0, 7,
];
const reinforcements = [38, 14, 5, 14, 39, 14, 41, 14, 33];
export function escortRoster(count) {
  return Array.from(
    { length: count },
    (_, i) =>
      opening[i] ??
      reinforcements[(i - opening.length) % reinforcements.length],
  );
}
export function startingCount(rules, map) {
  return rules.escorts ?? (map.size[0] === 108 ? 6 : 18);
}
const credits = (n) => n.toLocaleString("en-US");
export const speedLabel = (n) => n + "×";

// Try the original forward screen first. Spread additional platoons onto
// the flanks and keep a clear pad for the construction vehicle to unfold.
function station(i, small) {
  if (i < 6) return [i === 2 ? 5 : 8, (i - 2.5) * 1.79];
  // Small maps have a mine and often a village directly ahead of the MCV.
  if (small && i < 15)
    return [-5.2 - (i % 3) * 1.26, Math.floor((i - 6) / 3) * 1.27 - 5.25];
  if (small && i < 18) return [-6.5, (i - 15) * 3.15];
  if (i < 15)
    return [10.4 + (i % 3) * 0.92, Math.floor((i - 6) / 3) * 1.25 - 0.84];
  if (i < 18) return [14.51, (i - 16) * 3.1 + 1.4];
  const j = Math.floor((i - 18) / 2);
  return [
    4.5 + (j % 3) * 2.1,
    (i % 2 ? -1 : 1) * (6.9 + Math.floor(j / 3) * 1.95),
  ];
}
export function deployEscorts(
  count,
  { starts, spawn, units, free, nodes, obstacles, small, V },
) {
  const list = escortRoster(count);
  for (const [s, [x, z]] of starts.entries()) {
    // Keep the established deployment side on large maps, independent of
    // which half of the map an island happens to occupy.
    const sign = (small ? x > 0 : s !== 0) ? -1 : 1;
    for (const [i, k] of list.entries()) {
      const [a, b] = station(i, small);
      const foot = human(k);
      const open = (p) =>
        nodes.every((n) => n.distance(p) > (foot ? 1.12 : 2.05)) &&
        obstacles.every(
          (o) => o.pos.distanceTo(p) > o.radius + (foot ? 0.35 : 1.08),
        );
      const safe = (p) =>
        free(p, k) &&
        units.every((u) => {
          const clearance =
            u.k === 32
              ? 4.9
              : human(u.k) && foot
                ? 0.85
                : foot || human(u.k)
                  ? 1.69
                  : 2.88;
          return u.pos.distanceToSquared(p) >= clearance ** 2;
        });
      let p = V(x + sign * a, z + b);
      if (!safe(p) || !open(p)) {
        let fallback = safe(p) ? p : null;
        for (let j = 0; j < 280; j++) {
          const r = 5.4 + Math.floor(j / 32) * 1.3,
            theta = (j + i) * 2.4;
          const candidate = V(
            x + sign * r * Math.cos(theta),
            z + r * Math.sin(theta),
          );
          if (!safe(candidate)) continue;
          fallback ??= candidate;
          if (
            open(candidate) &&
            (small || (candidate.x - x) * sign >= 1 || j >= 160)
          ) {
            fallback = candidate;
            break;
          }
        }
        if (!fallback) continue;
        p = fallback;
      }
      const u = spawn(k, s, p.x, p.z);
      if (s) u.holdUntil = starts.length > 2 ? 24 + 8 * s : 38;
    }
  }
}

// A closed sheet discards the draft. Only a confirmed skirmish can change
// the saved setup. The automatic unit count follows the currently loaded map.
export function setupSkirmish(el) {
  const dialog = el("battleRules"),
    trigger = el("openRules");
  const sliders = {
    funds: el("startFunds"),
    escorts: el("startUnits"),
    speed: el("gameSpeed"),
  };
  const radios = Array.from(dialog.querySelectorAll('input[type="radio"]'));
  const applied = { ...defaultRules };
  let draft, map;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      for (const [key, slider] of Object.entries(sliders)) {
        const n = saved[key];
        if (
          Number.isFinite(n) &&
          n >= +slider.min &&
          n <= +slider.max &&
          Number.isInteger((n - slider.min) / slider.step)
        )
          applied[key] = n;
      }
      if ([0, 1, 2].includes(saved.oreRate)) applied.oreRate = saved.oreRate;
      applied.explored = saved.explored === true;
    }
  } catch {}
  function summary() {
    const n = startingCount(applied, map);
    el("fundsSummary").textContent = credits(applied.funds);
    el("unitsSummary").textContent = n;
    el("speedSummary").textContent = speedLabel(applied.speed);
    const text =
      "启动资金 " +
      credits(applied.funds) +
      " · 初始部队 " +
      n +
      " · 游戏速度 " +
      speedLabel(applied.speed) +
      " · 矿石再生" +
      ["关闭", "标准", "双倍"][applied.oreRate] +
      " · " +
      (applied.explored ? "地形已知" : "自行探索");
    trigger.title = text;
    trigger.setAttribute("aria-label", "战前设置　" + text);
  }
  function draw() {
    const count = startingCount(draft, map),
      foot = escortRoster(count).filter(human).length;
    for (const [key, slider] of Object.entries(sliders)) {
      const n = key === "escorts" ? count : draft[key];
      slider.value = n;
      slider.style.setProperty(
        "--fill",
        (100 * (n - slider.min)) / (slider.max - slider.min) + "%",
      );
      slider.previousElementSibling.disabled = n <= +slider.min;
      slider.nextElementSibling.disabled = n >= +slider.max;
    }
    el("autoUnits").setAttribute(
      "aria-pressed",
      String(draft.escorts === null),
    );
    el("fundsValue").value = credits(draft.funds);
    el("unitsValue").value = count;
    el("speedValue").value = speedLabel(draft.speed);
    sliders.funds.setAttribute(
      "aria-valuetext",
      credits(draft.funds) + " 资金",
    );
    sliders.escorts.setAttribute(
      "aria-valuetext",
      count ? count + " 个护卫单位" : "仅基地车",
    );
    sliders.speed.setAttribute("aria-valuetext", draft.speed + " 倍速");
    el("fundsNote").textContent =
      draft.funds < 2800
        ? "建电站和精炼厂共需 2,800，差额可由基础收入补足。"
        : "每方开局获得同额资金，基础收入每秒 10。";
    el("unitsNote").textContent = count
      ? "步兵 " + foot + "　/　车辆 " + (count - foot) + "　·　另配 1 辆基地车"
      : "仅 1 辆基地车，展开后自行组建部队。";
    el("speedNote").textContent =
      "现实 1 分钟 = 战场 " + 60 * draft.speed + " 秒，镜头操作速度不变。";
    el("intelNote").textContent = draft.explored
      ? "开局标出地形、矿区和公共设施，敌军仍需侦察。"
      : "派部队探索地图，盟友共享视野。";
    for (const r of radios) r.checked = +r.value === +draft[r.name];
  }
  for (const [key, slider] of Object.entries(sliders)) {
    slider.oninput = () => {
      draft[key] = slider.valueAsNumber;
      draw();
    };
    slider.previousElementSibling.onclick = () => {
      slider.stepDown();
      slider.oninput();
    };
    slider.nextElementSibling.onclick = () => {
      slider.stepUp();
      slider.oninput();
    };
  }
  for (const r of radios)
    r.onchange = () => {
      draft[r.name] = r.name === "explored" ? r.value === "1" : +r.value;
      draw();
    };
  el("autoUnits").onclick = () => {
    draft.escorts = null;
    draw();
  };
  el("resetRules").onclick = () => {
    draft = { ...defaultRules };
    draw();
  };
  el("cancelRules").onclick = () => dialog.close();
  el("applyRules").onclick = () => {
    Object.assign(applied, draft);
    try {
      localStorage.setItem(storageKey, JSON.stringify(applied));
    } catch {}
    summary();
    dialog.close();
  };
  trigger.onclick = () => {
    draft = { ...applied };
    el("ruleMap").textContent = map.name;
    draw();
    dialog.showModal();
  };
  return {
    setMap(current) {
      map = current;
      summary();
    },
    snapshot: () => ({ ...applied }),
  };
}
