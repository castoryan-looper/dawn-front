// Deterministic matched-budget benchmark, not a prediction of player win rates.
// Both sides field the same roster. Exchange simultaneous volleys on one lane
// with the live cost, health, range, cooldown, movement, matchup and perk tables.
import assert from "node:assert/strict";
import { armorFactor } from "./protection.js";
import { stats, unitStats } from "./stats.js";
import { nations } from "./nations.js";
import { doctrine, factor } from "./doctrine.js";
import { multiplier } from "./balance.js";
import { compatible } from "./rules.js";

const scenarios = [
  [51, 24, 23, 37, 35, 35],
  [51, 51, 36, 24, 34, 43],
  [50, 33, 5, 39, 0, 35, 34],
  [14, 14, 14, 7, 7, 0, 1, 38],
  [0, 0, 5, 6, 14, 7, 14, 38],
  [33, 33, 5, 0, 6, 39],
  [33, 34, 35, 43, 39, 14],
  [35, 34, 1, 4, 40, 35, 43],
  [41, 14, 38, 39, 40, 42, 7],
  [23, 23, 24, 24, 36],
  [37, 36, 24, 35, 34, 23],
  [33, 33, 0, 0, 7, 5],
  [6, 6, 5, 14, 14, 0, 4],
];
import { equipment } from "./equipment.js";
const armies = nations.map((n, f) =>
  stats.map((_, k) => ({
    k,
    f,
    armor: equipment(f, k)?.plate,
    a: unitStats(f, k),
    perk: doctrine(n, k),
  })),
);
function duel(f, g, kinds, spacing) {
  const total = kinds.reduce((s, k) => s + stats[k][2], 0);
  const roster = (side, dir) =>
    kinds.map((k, i) => {
      const unit = armies[side][k];
      return {
        ...unit,
        x: -dir * (spacing / 2 + 0.17 * i),
        h: unit.a[3],
        cd: 0,
        damage: 0,
        next: 0,
        lastMoved: 0,
        createdAt: 0,
        dir,
      };
    });
  const left = roster(f, 1),
    right = roster(g, -1),
    units = [...left, ...right];
  const dt = 0.125;
  for (let time = 0; time < 22; time += dt) {
    for (const u of units) {
      if (u.h <= 0) continue;
      const enemies = u.dir > 0 ? right : left;
      let distance = Infinity,
        foe;
      for (const v of enemies) {
        if (v.h <= 0 || !compatible(u.k, v.k)) continue;
        const d = Math.abs(u.x - v.x);
        if (d < distance) {
          distance = d;
          foe = v;
        }
      }
      u.next = u.x;
      u.cd = Math.max(-dt, u.cd - dt);
      if (!foe) continue;
      if (distance > u.a[5]) {
        u.next += Math.sign(foe.x - u.x) * u.a[4] * 0.71 * dt;
        u.lastMoved = time;
      } else if (u.cd <= 0) {
        foe.damage +=
          u.a[6] *
          multiplier(u.k, foe.k, u.f) *
          armorFactor(u.k, foe) *
          factor(u, foe, time);
        u.cd += u.a[7];
      }
    }
    for (const u of units) {
      u.h -= u.damage;
      u.damage = 0;
      u.x = u.next;
    }
    if (!left.some((u) => u.h > 0) || !right.some((u) => u.h > 0)) break;
  }
  const value = (side) =>
    side.reduce((s, u) => s + (Math.max(0, u.h) / u.a[3]) * u.a[2], 0);
  return (value(left) - value(right)) / total;
}
const scores = nations.map(() => 0);
let rounds = 0;
for (let i = 0; i < scores.length; i++)
  for (let j = i + 1; j < scores.length; j++) {
    for (const line of scenarios)
      for (const separation of [5, 21]) {
        const result = duel(i, j, line, separation);
        scores[i] += result;
        scores[j] -= result;
        rounds++;
      }
  }
const ranked = scores
  .map((v, i) => ({
    name: nations[i].name,
    margin: (100 * v) / ((2 * rounds) / nations.length),
  }))
  .sort((a, b) => b.margin - a.margin);
console.log(
  rounds,
  "matched scenarios. Mean remaining value difference (percentage points)",
);
console.log(ranked.map((v) => v.name + " " + v.margin.toFixed(2)).join(" / "));
const span = ranked[0].margin - ranked.at(-1).margin;
console.log("Spread", span.toFixed(2));
assert(span < 10, "Check stacking of class, equipment and national bonuses");
assert(multiplier(7, 14) > 2 && multiplier(7, 5) < 0.3);
assert(multiplier(5, 5) > 1.5 && multiplier(5, 14) < 0.5);
assert(multiplier(6, 8) > 1.8 && multiplier(6, 14) < 0.7);
assert(multiplier(35, 34) > 1.65 && multiplier(34, 5) > 1.3);
assert(multiplier(41, 8) > 1.7 && multiplier(23, 24) > 1.5);
assert(multiplier(38, 7) === 0 && multiplier(38, 34) > 1.5);
for (const [k] of stats.entries())
  for (const [v] of stats.entries()) {
    const scale = multiplier(k, v);
    if (stats[k][6] > 0 && compatible(k, v))
      assert(scale > 0 && scale < 2.1, k + " vs " + v);
    else assert.equal(scale, 0);
  }

// Exercise actual in-range target choice separately from the nearest-target
// benchmark, which keeps the same policy when comparing tuning passes.
import { decide } from "./perception.js";
function choose(k, a, b, focused = false) {
  const make = (kind, x, s) => ({
    k: kind,
    s,
    a: stats[kind],
    pos: { x, distanceTo: (p) => Math.abs(p.x - x) },
    g: { visible: true },
    h: 10,
  });
  const u = make(k, 0, 0),
    first = make(a, 3, 1),
    second = make(b, 4, 1);
  if (focused) u.target = first;
  const { target } = decide(
    u,
    [first, second],
    (x, y) => x === y,
    () => null,
    0,
    () => 30,
    null,
    multiplier,
  );
  return target.k;
}
assert.equal(choose(7, 5, 14), 14);
assert.equal(choose(5, 14, 33), 33);
assert.equal(choose(35, 7, 34), 34);
assert.equal(choose(5, 14, 33, true), 14);
assert.equal(choose(7, 5, 14, true), 5);

import { combatBonus, award, setExperience } from "./veterancy.js";
import { productionTimes } from "./market.js";
import { sections } from "./rules.js";
assert(armorFactor(14, { k: 33 }) < 0.45);
assert(armorFactor(33, { k: 33 }) > 0.75);
assert.equal(armorFactor(14, { k: 14 }), 1);
const soldier = { h: 5, s: 0, k: 14, a: stats[14] };
const enemy = { h: 0, s: 1, k: 33, a: stats[33] };
const allies = (a, b) => a === b;
assert(!award(soldier, { ...enemy, s: 0 }, allies));
assert(award(soldier, enemy, allies));
assert.equal(soldier.xp, 1650);
assert.equal(soldier.rank, 3);
assert(!award(soldier, enemy, allies));
const novice = { ...soldier, rank: 0 };
for (const [xp, damage, taken] of [
  [0, 1, 1],
  [240, 1.1, 0.94],
  [525, 1.19, 0.89],
  [900, 1.28, 0.84],
]) {
  setExperience(soldier, xp);
  assert.equal(combatBonus(soldier, novice), damage);
  assert.equal(combatBonus(novice, soldier), taken);
}
for (const k of [
  ...sections.troops,
  ...sections.vehicles,
  ...sections.flight,
  ...sections.fleet,
])
  assert(productionTimes[k] > 0);
for (let f = 0; f < nations.length; f++) {
  const v = (k) => unitStats(f, k)[4];
  assert(v(14) < v(5) && v(5) < v(7) && v(7) < v(43) && v(43) < v(35));
}
