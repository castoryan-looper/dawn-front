import { air, naval } from "./rules.js";

// Order follows nations.js. These are representative fits, not weapon
// inventories. A zero gun calibre means no specific calibre is claimed.
// V = vertical strike. M = vertical SAMs and separate deck canisters.
// P = ASW-only vertical cells, deck SAM/SSM. H = vertical strike with a separate SAM rail. D = deck/angled launch, R = trainable rail, G = gun boat.
// A = rocket-assisted torpedo, B = short ASW rocket salvo, T = torpedo.
const escorts = [
  ["M", 76, "B"],
  ["R", 76],
  ["V", 130, "A"],
  ["D", 100, "B"],
  ["D", 0],
  ["M", 76],
  ["H", 76, "B"],
  ["D", 0],
  ["M", 114],
  ["M", 76],
  ["M", 76],
  ["M", 20],
  ["D", 114],
  ["D", 100],
  ["D", 76],
  ["M", 76],
  ["D", 76],
  ["P", 127, "A"],
  ["M", 127, "A"],
  ["D", 76],
  ["D", 76, "B"],
  ["M", 127],
  ["M", 76],
  ["M", 76],
];
const destroyers = [
  ["V", 130, "A"],
  ["V", 127, "A"],
  ["D", 130, "B"],
  ["V", 127],
  ["D", 0],
  ["M", 76],
  ["V", 76, "B"],
  ["D", 0],
  ["M", 114],
  ["M", 76],
  ["M", 76],
  ["M", 76],
  ["D", 76],
  ["M", 76],
  ["M", 76],
  ["D", 114],
  ["D", 127],
  ["M", 127, "A"],
  ["V", 127, "A"],
  ["M", 76],
  ["M", 76, "B"],
  ["M", 127],
  ["M", 127],
  ["M", 76],
];
const pickets = [
  100, 127, 130, 0, 0, 0, 0, 0, 114, 76, 76, 0, 0, 0, 0, 0, 0, 127, 127, 0, 0,
  127, 0, 0,
];
const patrol = [
  30, 25, 14.5, 0, 0, 0, 0, 0, 0, 0, 76, 0, 76, 76, 0, 40, 30, 76, 76, 76, 25,
  25, 76, 76,
];
const fastAttack = new Set([0, 10, 12, 13, 14, 17, 18, 19, 20, 22, 23]);
export function shipSystems(f, k) {
  const spec =
    k === 23
      ? [fastAttack.has(f) ? "D" : "G", patrol[f]]
      : k === 24
        ? escorts[f]
        : k === 51
          ? destroyers[f]
          : k === 54 && f === 0
            ? ["V", 130, "A"]
            : k === 55
              ? ["M", pickets[f]]
              : null;
  if (!spec) return;
  const [mount, mm, sub = "T"] = spec;
  // Game values. A small secondary mount does not spend a missile reload.
  const gun =
    mount === "G"
      ? null
      : {
          range: k === 23 ? 6 : mm >= 100 ? 12 : 9,
          power: k === 23 ? 5 : mm >= 100 ? 17 : 10,
          cycle: k === 23 ? 0.44 : mm >= 100 ? 1.65 : 1.14,
        };
  return {
    mount,
    mm,
    sub,
    gun,
    roundCells: k === 55 && f === 0,
    rail: mount === "R" || mount === "H" || (k === 51 && f === 2),
    vertical: mount === "P" || mount === "M" || mount === "V" || mount === "H",
    aa:
      k === 24 &&
      (mount === "P" ||
        mount === "M" ||
        mount === "V" ||
        mount === "R" ||
        mount === "H"),
  };
}

export function missileMount(u, v) {
  if (dockStrike(u, v) || deckDefense(u, v)) return "V";
  const kit = u.fit?.systems;
  if (!kit) return null;
  if (kit.rail && air(v.k)) return "R";
  if (kit.mount === "H") return "V";
  if (kit.mount === "P") return "D";
  if (kit.mount === "M") return air(v.k) ? "V" : "D";
  if (u.k === 23 && !naval(v.k)) return "G";
  return kit.mount;
}

export function navalLabels(kit, asw, k) {
  const labels = [];
  if (kit.vertical)
    labels.push(
      kit.mount === "P"
        ? "反潜垂发"
        : kit.mount === "M"
          ? "防空垂发"
          : kit.mount === "H"
            ? "反舰垂发"
            : "垂发",
    );
  if (kit.mount === "D" || kit.mount === "P" || (kit.mount === "M" && k !== 55))
    labels.push("反舰发射箱");
  if (kit.rail) labels.push(kit.mount === "R" ? "单臂发射" : "防空单臂发射");
  labels.push(kit.mm ? kit.mm + " mm 舰炮" : "舰炮");
  if (asw)
    labels.push(
      kit.sub === "B"
        ? "反潜火箭"
        : kit.sub === "A"
          ? "火箭助飞鱼雷"
          : "反潜鱼雷",
    );
  return labels;
}

// Represent a whole turret by one projectile. Historical turret counts
// change the grouping of hits, not the aggregate game damage of a broadside.
const historicGuns = {
  1: [406, 3, 3],
  2: [305, 4, 3],
  5: [381, 3, 3],
  8: [381, 4, 2],
  9: [380, 2, 4],
  10: [380, 4, 2],
  15: [305, 6, 2],
  16: [305, 6, 2],
  17: [460, 3, 3],
  19: [280, 5, 2],
};
export function mainBattery(f) {
  const spec = historicGuns[f];
  if (!spec) return;
  const [mm, count, barrels] = spec;
  return { mm, count, barrels, level: f === 2 };
}

// Retain the submarine's existing target set. Only a dock gets a cruise
// missile, never a ship, a concealed sub, or an inland building.
export const dockStrike = (u, v) => !!u.fit?.dockVLS && v.k === 18;
export const deckDefense = (u, v) => !!u.fit?.samDeck && air(v.k);
export function deckThreat(u, nearby, allied) {
  let best = u.fit.samDeck.range ** 2,
    target = null;
  for (const v of nearby) {
    if (!air(v.k) || v.h <= 0 || v.parked || v.inside || allied(v.s, u.s))
      continue;
    const d = u.pos.distanceToSquared(v.pos);
    if (d > best || !(u.peerVision ? u.peerVision(v) : v.g.visible)) continue;
    target = v;
    best = d;
  }
  return target;
}
