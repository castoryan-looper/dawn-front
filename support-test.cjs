const { withBrowser } = require("./test-battle.cjs");
const assert = require("node:assert/strict");
const { Vector3 } = require("three");
const {
  equipment,
  concealed,
  detects,
  missiles,
  weaponReach,
} = require("./equipment.js");
const { nations } = require("./nations.js");
const { designation } = require("./roster.js");
const { unitStats } = require("./stats.js");
const { skillFor } = require("./balance.js");
const { missileVolley } = require("./naval-wing.js");
const { activate, reload, combatEffect } = require("./tactics.js");
const { airState, readAir } = require("./sorties.js");
const { compatible } = require("./rules.js");
const { warningRange } = require("./recon.js");
const bomber = {
    k: 50,
    landed: 0,
    homeId: 1,
    fuel: 0.75,
    bay: 1,
    payload: 2,
    salvoAt: 5,
  },
  remote = { k: 50 };
readAir(remote, airState(bomber));
assert.deepEqual(airState(remote), airState(bomber));
assert.deepEqual(
  [60, 160, 450].map((x) => warningRange(x, { actionUntil: 15 }, 3)),
  [51, 112.2, 255],
);
for (const k of [24, 35, 37, 49, 51]) assert.equal(compatible(50, k), false);
for (const k of [0, 12, 34, 36]) assert.equal(compatible(49, k), false);
const ship = { k: 51, actionUntil: 10 },
  fighter = { k: 35 },
  escorted = { k: 37, screenUntil: 7, aegisUntil: 10 };
assert.equal(combatEffect(ship, fighter, 2), 1.4);
assert.equal(combatEffect(ship, escorted, 2), 0.75);
assert.equal(combatEffect(fighter, escorted, 2), 0.65);
assert.equal(combatEffect(fighter, escorted, 12), 1);

// All nations have independent equipment rows and all nine destroyer abilities.
assert.equal(new Set(nations.map((_, f) => designation(f, 51))).size, 24);
assert.equal(new Set(nations.map((_, f) => skillFor(f, 51)[0])).size, 24);
for (const [f, nation] of nations.entries()) {
  for (const k of [0, 5, 6, 7, 23, 24, 33, 34, 35, 36, 37, 48, 49, 50, 51]) {
    assert(equipment(f, k) && skillFor(f, k), nation.name + " " + k);
    assert(unitStats(f, k).slice(2).every(Number.isFinite));
  }
  const fit = equipment(f, 51),
    a = unitStats(f, 51);
  const u = {
    k: 51,
    s: 0,
    h: a[3] * 0.5,
    a,
    fit,
    baseReach: a[5],
    pos: new Vector3(),
    shell: { localToWorld: (p) => p },
  };
  const ally = { k: 24, s: 0, pos: new Vector3(4, 0, 0), h: 100 },
    enemy = { k: 24, s: 1, pos: new Vector3(4, 0, 0), h: 100 };
  const allies = (a, b) => a === b;
  assert(
    activate(u, 1, [u, ally, enemy], allies, () => {}),
    fit.title,
  );
  assert.equal(u.actionUntil, fit.time + 1);
  assert.equal(missiles(u, 2), fit.count + (fit.id === "burst" ? 2 : 0));
  assert.equal(missiles(u, fit.time + 2), fit.count);
  const launches = [];
  missileVolley(u, enemy, a[6], 2, {
    launch: (_u, _v, damage) => launches.push(damage),
  });
  assert.equal(launches.length, missiles(u, 2));
  assert(launches.every((x) => x === fit.hit));
  if (fit.id === "area") assert.equal(ally.aegisUntil, fit.time + 1);
  if (fit.id === "guard") assert.equal(ally.fleetUntil, fit.time + 1);
  if (fit.id === "range") assert.equal(weaponReach(u, 2), fit.range + 4);
  if (fit.id === "aa") assert.equal(weaponReach(u, 2), fit.range + 2);
  if (fit.id === "dash") assert(u.fastUntil > 2 && reload(u, 2) < 1);
  if (fit.id === "surface") assert.equal(combatEffect(u, enemy, 2), 1.55);
  if (fit.id === "repair") assert(u.h > a[3] * 0.65);
  if (fit.id === "veil") {
    const distant = { k: 23, pos: new Vector3(8, 0, 0) };
    assert(concealed(u, 2) && !detects(distant, u, 2));
    assert(detects({ ...distant, k: 19 }, u, 2));
    assert(
      detects({ ...distant, k: 49, parked: false }, u, 2) &&
        !detects({ ...distant, k: 49, parked: true }, u, 2),
    );
    assert(detects({ ...distant, pos: new Vector3(5, 0, 0) }, u, 2));
    u.revealedUntil = 4;
    assert(detects(distant, u, 3) && !detects(distant, u, 4.1));
  }
  assert(!enemy.aegisUntil && !enemy.fleetUntil);
}
console.log(
  "24 faction equipment tables, missile counts, Q effects and detection OK",
);
withBrowser(async (open) => {
  const p = await open();
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  async function capture(name) {
    if (process.env.DAWN_CAPTURE)
      await p.screenshot({
        path: process.env.DAWN_CAPTURE + "-" + name + ".jpg",
        quality: 96,
      });
  }
  await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    for (const [i, k] of [12, 17, 9, 13, 10].entries())
      d.spawn(k, 0, -46 + i * 5, -14);
    d.spawn(18, 0, -15, 18);
    if ([49, 50, 51].some((k) => d.produce(k, 0))) throw Error("missing radar");
    d.spawn(19, 0, -40, -8);
    if (d.produce(50, 0)) throw Error("missing technology");
    d.spawn(47, 0, -43, -3);
    for (const k of [49, 50, 51])
      if (!d.produce(k, 0)) throw Error("production " + k);
    d.advance(0.4);
    const a = d.units().find((v) => !v.s && v.k === 49);
    if (a.vision !== 8 || d.mining.cast(a))
      throw Error("parked radar " + a.vision);
    d.issueMove([a], d.V(-12, 3), null, false);
    d.advance(4);
    const edge = d.V(a.pos.x + 42, a.pos.z);
    if (a.vision !== 30 || d.fog.visible(edge))
      throw Error("passive range " + a.vision);
    if (!d.mining.cast(a) || d.mining.cast(a)) throw Error("radar cooldown");
    d.advance(0.4);
    if (a.vision !== 51 || !d.fog.visible(edge))
      throw Error("scan range " + a.vision);
    d.select([a]);
    d.focus(a.pos.x, a.pos.z, 11);
    d.render();
  });
  await capture("awacs");
  await p.evaluate(() => {
    const d = battle,
      a = d.units().find((v) => !v.s && v.k === 49);
    d.advance(12.1);
    if (a.parked || a.rtb || a.vision !== 30 || a.fuel >= 1)
      throw Error("end of scan / patrol");
    const b = d.units().find((v) => !v.s && v.k === 50);
    if (b.payload !== 3) throw Error("payload");
    d.issueMove([b], d.V(-8, -4), null, false);
    d.advance(2.8);
    if (!d.mining.cast(b)) throw Error("salvo");
    const target = d.spawn(12, 1, -4, -4),
      side = d.spawn(12, 1, -4, -2),
      ally = d.spawn(12, 0, -4, -3);
    target.h = side.h = ally.h = 2000;
    d.issueMove([b], target.pos, target, false);
    // Release follows the next inbound pass. The airframe cannot hover
    // at the last waypoint or instantaneously face the new target.
    for (let i = 0; i < 100 && b.payload === 3; i++) d.advance(0.05);
    if (b.payload !== 2 || target.h !== 2000 || !b.salvoAt)
      throw Error(
        "release " + [b.payload, target.h, b.salvoAt, b.pos.toArray(), b.cd],
      );
    d.select([b]);
    d.focus(-6, -4, 10);
    d.render();
    window.checkBomb = { b, target, side, ally };
  });
  await capture("bomber");
  await p.evaluate(() => {
    const d = battle,
      { b, target, side, ally } = checkBomb;
    d.advance(1.45);
    if (!(target.h < side.h && side.h < 2000 && ally.h === 2000))
      throw Error("blast falloff " + [target.h, side.h, ally.h]);
    for (let i = 0; i < 360 && !b.rtb; i++) d.advance(0.05);
    if (b.payload !== 0 || !b.rtb || b.salvoAt)
      throw Error("return " + [b.payload, b.rtb, b.salvoAt, b.cd]);
    for (let i = 0; i < 180 && !b.parked; i++) d.advance(0.05);
    if (!b.parked || b.payload !== 3) throw Error("reload");
    const ship = d.units().find((v) => !v.s && v.k === 51);
    ship.pos.copy(d.V(-8, 23));
    const escort = d.spawn(24, 0, -3, 23),
      far = d.spawn(23, 0, 5, 23),
      foe = d.spawn(23, 1, -1, 23);
    if (
      !d.mining.cast(ship) ||
      d.mining.cast(ship) ||
      !escort.aegisUntil ||
      far.aegisUntil ||
      foe.aegisUntil ||
      ship.aegisUntil !== d.clock() + 10
    )
      throw Error("fleet screen");
    if (
      !ship.shell.getObjectByName("scanner") ||
      !ship.shell.getObjectByName("bowGun")
    )
      throw Error("destroyer model");
    d.select([ship]);
    d.focus(-8, 23, 10);
    d.render();
  });
  await capture("ship");
  await p.evaluate(() => {
    const d = battle,
      ship = d.units().find((v) => !v.s && v.k === 51),
      foe = d.units().find((v) => v.s && v.k === 23);
    const h = foe.h;
    d.advance(2.1);
    if (foe.h >= h || ship.actionUntil <= d.clock()) throw Error("missile");
  });
  console.log(
    "Radar, patrol, bomb delay, area damage, return and reload, ship production, missiles and fleet screen OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
