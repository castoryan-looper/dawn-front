const assert = require("node:assert/strict");
const { Vector3 } = require("three");
const { withBrowser } = require("./test-battle.cjs");
const {
  alertBase,
  coverBattery,
  splash,
  batteryPriority,
  blastRadius,
} = require("./defenses.js");
const { decide } = require("./perception.js");
const { unitStats } = require("./stats.js");
const { equipment } = require("./equipment.js");
const { canEngage, torpedoShot } = require("./maritime.js");
const { missileVolley, launchTorpedoes } = require("./naval-wing.js");
const { missileMount, deckThreat } = require("./ship-systems.js");
const { verticalTrack } = require("./ordnance.js");
const { capabilities } = require("./unit-panel.js");
const { reload } = require("./tactics.js");
const { nations } = require("./nations.js");
const same = (s, t) => s === t;
function unit(k, x = 0, s = 0, f = 0) {
  return {
    k,
    s,
    h: 500,
    pos: new Vector3(x, 0, 0),
    fit: equipment(f, k),
    a: unitStats(f, k),
    g: { visible: true },
    shell: { localToWorld: (p) => p.add(new Vector3(x, 0, 0)) },
  };
}
const jet = unit(34, 10, 1),
  boat = unit(23, 5, 1),
  cv = unit(37, 39, 1),
  soldier = unit(14, 1, 1),
  armor = unit(33, 2, 1);
const sub = { ...unit(52, 4, 1), dived: true };
for (const f of nations.keys()) {
  for (const k of [23, 24, 51, 55]) {
    const u = unit(k, 0, 0, f),
      kit = u.fit.systems;
    assert(kit && capabilities(f, k).rows.length);
    if (k === 24) assert.equal(canEngage(u, jet), kit.aa);
    if (kit.gun)
      assert(kit.gun.cycle > 0 && kit.gun.power > 0 && kit.gun.range <= u.a[5]);
    if (kit.sub !== "T") assert(torpedoShot(u, sub));
    if (missileMount(u, jet) === "V") assert(kit.vertical);
  }
  assert(unitStats(f, 59)[5] >= 39);
}
for (const [f, count, mm] of [
  [1, 3, 406],
  [2, 4, 305],
  [8, 4, 381],
  [9, 2, 380],
  [15, 6, 305],
  [17, 3, 460],
  [19, 5, 280],
]) {
  const c = capabilities(f, 36);
  assert.equal(c.fit.battery.count, count);
  assert(
    c.rows[0][2].startsWith(count + " ×") &&
      c.rows[0][0].startsWith(mm + " mm"),
  );
}
const coast = unit(59),
  ciws = unit(45, 10),
  plant = unit(12),
  far = unit(45, 21);
const contacts = [jet, boat, cv, soldier, armor, sub];
const choose = (u, t) =>
  decide(
    u,
    contacts,
    same,
    null,
    t,
    () => -1,
    null,
    () => 1,
  ).target;
assert.equal(choose(ciws, 0), jet);
assert.equal(choose(unit(44), 0), armor);
assert.equal(choose(unit(11), 0), soldier);
assert.equal(choose(unit(22), 0), jet);
assert(
  !canEngage(coast, sub) && !canEngage(coast, jet) && canEngage(coast, boat),
);
alertBase(plant, cv, 3, [coast, ciws, far], same);
assert.equal(far.alertUntil, undefined);
assert.equal(reload(coast, 4), 0.8);
assert.equal(reload(coast, 11), 1);
assert(batteryPriority(coast, cv, 4) > 39);
assert.equal(choose(coast, 4), cv);
cv.g.visible = false;
assert.equal(choose(coast, 4), boat);
assert.equal(coverBattery(plant, "missile", [far, ciws], same), ciws);
assert.equal(coverBattery(plant, "bomb", [far], same), undefined);
assert.equal(coverBattery(plant, "shell", [ciws], same), undefined);
assert.equal(coverBattery(plant, "bomb", [{ ...ciws, h: 0 }], same), undefined);
assert.equal(
  coverBattery(plant, "missile", [{ ...ciws, s: 1 }], same),
  undefined,
);
const harbor = unit(18, 6, 1);
for (const f of nations.keys()) {
  const sub = unit(52, 0, 0, f),
    carrier = unit(37, 0, 0, f);
  const hasSAM = [2, 5, 6, 9].includes(f);
  assert.equal(!!carrier.fit.samDeck, hasSAM);
  if (hasSAM) {
    assert.equal(deckThreat(carrier, [boat, jet, soldier], same), jet);
    assert.equal(missileMount(carrier, jet), "V");
    assert.equal(missileMount(carrier, boat), null);
    assert(capabilities(f, 37).aaRate > 0);
  }
  assert.equal(torpedoShot(sub, harbor), f !== 1 && f !== 2);
  assert(torpedoShot(sub, boat));
  if ([1, 2].includes(f)) assert.equal(missileMount(sub, harbor), "V");
}
const dd = unit(54);
for (const [f, k, aa, surface] of [
  [0, 54, "V", "V"],
  [0, 51, "V", "V"],
  [0, 24, "V", "D"],
  [0, 23, "G", "D"],
  [1, 51, "V", "V"],
  [1, 24, "R", "R"],
  [2, 51, "R", "D"],
  [6, 24, "R", "V"],
  [17, 51, "V", "D"],
  [17, 24, "D", "D"],
]) {
  const u = unit(k, 0, 0, f);
  assert.equal(missileMount(u, jet), aa);
  assert.equal(missileMount(u, boat), surface);
}
const shots = [],
  fx = { launch: (...args) => shots.push(args) };
missileVolley(dd, boat, dd.a[6], 0, fx);
assert.equal(shots.length, 8);
assert(shots.every((p) => p[2] === 48) && shots[7][4] > 1.4 && dd.a[7] === 5.2);
assert(shots[0][3].x > 0 && shots[7][3].x < 0);
for (const [f, k, n] of [
  [0, 54, 1],
  [0, 24, 3],
  [2, 51, 3],
  [6, 51, 3],
  [1, 24, 1],
]) {
  shots.length = 0;
  launchTorpedoes(unit(k, 0, 0, f), sub, 90, fx);
  assert.equal(shots.length, n);
  assert.equal(
    shots.reduce((d, q) => d + q[2], 0),
    90,
  );
}
const start = new Vector3(2, 1, 4),
  dest = new Vector3(20, 2, 12),
  pos = dest.clone(),
  dir = new Vector3();
verticalTrack(start, pos, dir, 0.2);
assert(
  pos.y > start.y && pos.x === start.x && pos.z === start.z && dir.y === 1,
);
verticalTrack(start, pos.copy(dest), dir, 1);
assert(pos.distanceTo(dest) < 1e-7);
const hits = new Map(),
  target = unit(14, 0, 1);
function blast(shooter, v, options = {}) {
  hits.clear();
  splash(
    { shooter, target: v, type: "missile", damage: 100, ...options },
    v.pos,
    [target, soldier, armor, jet, plant, sub, unit(14, 7, 1), unit(34, 9, 1)],
    same,
    () => 100,
    (w, d) => hits.set(w, d),
  );
}
blast(unit(6), target);
assert(hits.size === 2 && hits.get(soldier) > hits.get(armor));
blast(unit(22), jet);
assert.equal(hits.size, 1);
blast(dd, target);
assert(hits.get(soldier) < 4);
for (const opt of [
  { gun: true },
  { damage: 0 },
  { type: "torpedo" },
  { drop: {} },
]) {
  blast(dd, target, opt);
  assert.equal(hits.size, 0);
}
assert.equal(blastRadius(44), 0);
console.log(
  "24 fleets, battery alerts, target masks, vertical trajectories, salvo weights and falloff OK",
);

withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(60000);
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const capture = async (name) => {
    if (process.env.DAWN_CAPTURE)
      await p.screenshot({
        path: process.env.DAWN_CAPTURE + "-" + name + ".jpg",
        quality: 94,
      });
  };
  const coords = await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(2);
    for (const u of d.units()) if (!u.s && u.k !== 3) u.pos.set(-50, 0, 8);
    if (!d.missing(59, 0).length)
      throw Error("coastal site unlocked without radar");
    d.spawn(12, 0, -26, -10);
    d.spawn(19, 0, -18, -11);
    const station = d.spawn(45, 0, -16, -5),
      plant = d.spawn(12, 0, -9, -7),
      battery = d.spawn(59, 0, -5, -2);
    d.spawn(45, 0, -4, -12);
    if (d.missing(59, 0).length) throw Error("coastal site locked after radar");
    const shooter = d.spawn(6, 1, 26, -4);
    shooter.cd = 200;
    d.advance(0.15);
    const hp = plant.h;
    d.fx.launch(shooter, plant, 100);
    d.fx.step(2);
    if (
      Math.abs(hp - plant.h - 68) > 0.001 ||
      !(station.alertUntil > d.clock()) ||
      !(battery.alertUntil > d.clock())
    )
      throw Error(
        "shield " + [hp - plant.h, station.alertUntil, battery.alertUntil],
      );
    d.fx.launch(shooter, plant, 100);
    d.fx.step(2);
    if (Math.abs(hp - plant.h - 136) > 0.001) throw Error("stacked shield");
    d.focus(-5, -2, 32);
    d.render();
    return d.project(battery.pos, 1.55);
  });
  await p.mouse.click(...coords);
  await p.evaluate(() => battle.render());
  await capture("coast");
  const result = await p.evaluate(() => {
    const d = battle,
      battery = d.units().find((u) => u.k === 59);
    const scout = d.spawn(27, 0, 8, 21);
    const ship = d.spawn(37, 1, 14, 24);
    ship.cd = 100;
    ship.stationary = true;
    const start = ship.h;
    d.render();
    for (let i = 0; i < 90 && ship.h >= start; i++) d.advance(0.05);
    if (ship.h >= start || battery.contact !== ship)
      throw Error(
        "coastal shot " +
          [ship.h, start, battery.contact?.k, ship.g.visible, battery.cd],
      );
    battery.cd = 100;
    const dd = d.spawn(54, 0, -4, 24);
    dd.target = ship;
    dd.cd = 0;
    const hp = ship.h;
    d.select([dd]);
    d.advance(0.45);
    d.focus(-2, 24, 13);
    d.render();
    return [hp, dd.cd, ship.h];
  });
  assert(result[1] > 4 && result[2] === result[0]);
  await capture("vls");
  const after = await p.evaluate(() => {
    const d = battle,
      ship = d.units().find((u) => u.k === 37);
    d.advance(2.5);
    const dd = d.units().find((u) => u.k === 54);
    const boat = d.spawn(24, 1, 3, 24);
    boat.cd = 100;
    dd.target = boat;
    dd.cd = 100;
    const hp = boat.h;
    d.advance(0.85);
    if (boat.h >= hp || !(dd.gunReady > d.clock()))
      throw Error("secondary during reload");
    return ship.h;
  });
  assert(after < result[0]);
  console.log(
    "Chrome: CIWS, coastal engagement, VLS impact and independent gun OK",
    result[0] - after,
  );
  await p.close();
  const q = await open();
  await q.selectOption("#region", "01-forest");
  await q.selectOption("#level", "0");
  await q.locator("#lobbyRows button").first().click();
  await q.locator("#flagList button").nth(2).click();
  await q.click("#go");
  await q.waitForFunction(() => window.battle);
  await q.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(1);
    const cv = d.spawn(37, 0, -20, 25),
      sub = d.spawn(52, 0, -15, 25);
    const yard = d.spawn(18, 1, -7, 18),
      air = d.spawn(1, 1, -17, 20);
    if (!cv.fit.samDeck || !sub.fit.dockVLS) throw Error("fleet choice");
    air.cd = 100;
    air.stationary = true;
    const hp = air.h,
      base = yard.h;
    sub.target = cv.target = yard;
    d.focus(-14, 22, 23);
    d.advance(0.28);
    const missiles = d.scene.getObjectByName("missile").count;
    if (!(cv.samReady > d.clock()) || !cv.sortie || missiles < 2)
      throw Error("SAM plus sub " + [missiles, cv.samReady, sub.cd]);
    d.advance(0.72);
    if (air.h >= hp || yard.h >= base)
      throw Error("independent VLS damage " + [hp - air.h, base - yard.h]);
  });
  console.log("Carrier VLS and air wing active during submarine strike OK");
});
