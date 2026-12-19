const assert = require("node:assert/strict");
const { Vector3 } = require("three");
const { withBrowser } = require("./test-battle.cjs");
const { equipment, detects } = require("./equipment.js");
const {
  sonarRange,
  waterPath,
  canEngage,
  antiSubWeapon,
} = require("./maritime.js");
const { unitStats } = require("./stats.js");
const { activate } = require("./tactics.js");
const { launchTorpedoes, replayShot } = require("./naval-wing.js");
const { requestProduction, commandPost } = require("./lan-battle.js");
const { nations } = require("./nations.js");
const { availableTo, compatible } = require("./rules.js");
const { multiplier, skillFor } = require("./balance.js");
const { armor, armorFactor } = require("./protection.js");
const { doctrine, factor } = require("./doctrine.js");
const { designation } = require("./roster.js");
const ship = (f, k, x = 0) => ({
  k,
  s: 0,
  fit: equipment(f, k),
  a: unitStats(f, k),
  pos: new Vector3(x, 0, 23),
  shell: { localToWorld: (point) => point.add(new Vector3(x, 0, 23)) },
  armor: armor[k],
  size: 0.79,
  perk: doctrine(nations[f], k),
  createdAt: 0,
});
const sub = ship(0, 52);
assert(activate(sub, 0, [], () => false));
const strengths = new Set();
for (const [f, nation] of nations.entries()) {
  for (const k of [51, 52, 53]) {
    assert(designation(f, k) && skillFor(f, k), nation.name);
    assert(unitStats(f, k).slice(2).every(Number.isFinite));
  }
  const u = ship(f, 51),
    w = antiSubWeapon(u, sub);
  assert(w.range > 0 && w.range <= u.fit.sonar && w.hit > 0 && w.cycle > 0);
  strengths.add(JSON.stringify([u.fit.sonar, w]));
  u.pos.x = u.fit.sonar - 0.1;
  assert(detects(u, sub, 1));
  u.pos.x += 0.2;
  assert(!detects(u, sub, 1));
  const post = commandPost(5000);
  requestProduction(post, 54, f, false, 0);
  assert.equal(post.queues.fleet.length, f === 0 ? 1 : 0);
  assert.equal(availableTo(f, 54), f === 0);
}
assert.equal(strengths.size, nations.length);
for (const k of [3, 19, 23, 27, 36, 37, 49]) {
  const a = ship(0, k);
  assert(!detects(a, sub, 1));
  assert(!canEngage(a, sub));
}
assert(!detects({ pos: sub.pos }, sub, 1));
assert(!compatible(52, 53) && !compatible(53, 14) && compatible(52, 18));
assert(
  multiplier(52, 37) > multiplier(52, 51) &&
    multiplier(53, 52) > multiplier(53, 37) * 2,
);
const heli = ship(0, 53, 26);
assert(!detects(heli, sub, 1));
activate(heli, 1, [], () => false);
assert(detects(heli, sub, 2));
assert(!detects(heli, sub, 14));
heli.parked = true;
assert.equal(sonarRange(heli, 2), 0);
assert(
  !waterPath(sub.pos, heli.pos, () => 21, {
    depth: (x) => (x > 8 && x < 11 ? 5 : -2),
  }),
);
assert(waterPath(sub.pos, heli.pos, () => 21));
const log = [];
const fx = { launch: (a, b, d, p, t) => log.push([d, p.z, t]) };
launchTorpedoes(sub, heli, 140, fx);
assert.equal(log.length, 2);
assert.equal(log[0][0] + log[1][0], 140);
assert.notEqual(log[0][1], log[1][1]);
assert(log[1][2] > 0);
replayShot(ship(0, 54), sub, 0, fx);
assert.equal(log.length, 3);
assert.equal(log[2][0], 0);
function siege(k, fire) {
  const a = ship(0, fire),
    b = ship(0, k);
  const d =
    6 *
    a.a[6] *
    multiplier(fire, k, 0) *
    armorFactor(fire, b) *
    factor(a, b, 4);
  return +((Math.ceil(b.a[3] / d) - 1) * a.a[7]).toFixed(2);
}
for (const k of [3, 9, 12]) {
  const tank = siege(k, 33),
    siegeTime = siege(k, 6);
  assert(armor[k] > 0 && siegeTime < tank);
  if (k === 3) assert(tank >= 17 && tank <= 28);
  if (k === 9) assert(tank >= 7 && tank <= 14);
  console.log("First impact to destruction", designation(0, k), {
    tank,
    siegeTime,
  });
}
withBrowser(async (open) => {
  const p = await open();
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    for (const [i, k] of [12, 17, 9, 13, 10].entries())
      d.spawn(k, 0, -46 + i * 5, -14);
    d.spawn(18, 0, -30, 18);
    if ([52, 53, 54].some((k) => d.produce(k, 0))) throw Error("radar gate");
    d.spawn(19, 0, -40, -8);
    if (!d.produce(52, 0) || !d.produce(53, 0) || d.produce(54, 0))
      throw Error("ship and flight tech");
    d.spawn(47, 0, -43, -3);
    if (!d.produce(54, 0) || !d.produce(51, 0)) throw Error("both destroyers");
    const units = d.units(),
      u = units.find((a) => a.k === 52);
    const dd = units.find((a) => a.k === 54),
      heli = units.find((a) => a.k === 53);
    if (
      !dd.shell.getObjectByName("scanner") ||
      !dd.shell.getObjectByName("bowGun") ||
      !heli.shell.getObjectByName("rotor")
    )
      throw Error("moving parts");
    d.advance(0.25);
    if (!heli.parked || d.mining.cast(heli)) throw Error("flight readiness");
    u.pos.set(13, 0, 23);
    u.goal = u.path = null;
    d.select([u]);
    d.focus(13, 23, 17);
    d.render();
    window.ships = { u, dd, heli };
  });
  await p.keyboard.press("q");
  await p.evaluate(() => {
    const d = battle,
      { u } = ships;
    d.advance(0.7);
    d.render();
    if (!u.dived || d.mining.cast(u) || u.shell.position.y > -0.5)
      throw Error("dive " + [u.dived, u.ready, u.shell.position.y]);
    if (!document.querySelector("#inspector").innerText.includes("上浮"))
      throw Error("dive button");
    const gun = d.spawn(23, 1, 20, 23);
    gun.stationary = true;
    d.issueMove([u], d.V(10, 23), null, false);
    u.cd = 0;
    d.advance(0.3);
    if (u.contact || u.revealedUntil > d.clock()) throw Error("silent transit");
    d.issueMove([u], gun.pos, gun, false);
    u.cd = 2;
    d.advance(0.25);
    if (gun.contact || gun.peerVision(u))
      throw Error("ordinary sensors saw submerged target");
    const before = gun.h;
    d.advance(2.2);
    if (!gun.peerVision(u) || gun.contact || !(u.revealedUntil > d.clock()))
      throw Error("exposure vs targetability");
    const fish = d.scene.getObjectByName("torpedo");
    if (!fish || fish.count !== 2)
      throw Error("paired running torpedoes " + fish?.count);
    u.cd = 60;
    d.advance(1.1);
    if (!(gun.h < before && u.h === u.a[3])) throw Error("torpedo damage");
    d.advance(2);
    if (gun.peerVision(u) || !d.mining.cast(u) || u.dived)
      throw Error("exposure expiry / surface");
    d.advance(0.4);
    if (!gun.contact) throw Error("surfaced targeting");
    gun.h = 0;
    u.pos.set(-35, 0, 23);
  });
  await p.evaluate(() => {
    const d = battle,
      { dd, heli } = ships;
    const foe = d.spawn(52, 1, 18, 23);
    foe.ready = 100;
    foe.dived = true;
    foe.cd = 100;
    foe.stationary = true;
    const radar = d.spawn(19, 0, 14, 17);
    d.advance(0.1);
    if (foe.g.visible) throw Error("radar tracked a dived boat");
    radar.h = 0;
    d.issueMove([heli], d.V(-8, 23), null, false);
    d.advance(0.55);
    heli.pos.set(-8, 0, 23);
    heli.goal = heli.path = null;
    heli.landed = 0;
    d.advance(0.1);
    if (foe.g.visible || !d.mining.cast(heli))
      throw Error("passive sonar or hover");
    d.advance(0.1);
    if (!foe.g.visible || d.fog.visible(foe.pos))
      throw Error("sonar should reveal only the contact");
    if (!heli.shell.getObjectByName("sonarCable").visible)
      throw Error("no dipping cable");
    heli.pos.set(9, 0, 23);
    d.advance(1.6);
    if (foe.h === foe.a[3] || heli.contact !== foe || heli.fuel >= 1)
      throw Error(
        "dipping sonar torpedo " + [foe.h, heli.fuel, heli.contact?.k],
      );
    heli.pos.set(-36, 0, 23);
    heli.cd = 60;
    dd.pos.set(5, 0, 23);
    dd.goal = dd.path = null;
    d.mining.cast(dd);
    dd.cd = 4;
    d.advance(0.15);
    const reload = dd.aswReady - d.clock();
    if (dd.contact !== foe || !(reload > 1.44 && reload <= 1.66) || dd.cd < 3.8)
      throw Error("055 independent ASW reload " + [reload, dd.cd]);
    const h = foe.h;
    d.select([dd]);
    d.focus(11, 22, 21);
    d.render();
    d.advance(1.5);
    if (foe.h >= h) throw Error("055 torpedo");
  });
  if (process.env.DAWN_CAPTURE)
    await p.screenshot({
      path: process.env.DAWN_CAPTURE + "-naval.jpg",
      quality: 93,
    });
  const timings = await p.evaluate(() => {
    const d = battle,
      output = [];
    // Use separate stationary targets, disable return fire and time *from first damage*.
    for (const [k, x] of [
      [3, -10],
      [9, 18],
    ]) {
      const structure = d.spawn(k, 1, x, 0);
      structure.a[6] = 0;
      const tanks = Array.from({ length: 6 }, (_, i) => {
        const v = d.spawn(33, 0, x - 5, (i - 2.5) * 1.84);
        v.target = structure;
        v.stationary = true;
        return v;
      });
      let start;
      for (let i = 0; i < 700 && structure.h > 0; i++) {
        d.advance(0.05);
        if (structure.h < structure.a[3] && start === undefined)
          start = d.clock();
      }
      if (structure.h > 0 || !start)
        throw Error("live siege failed " + k + " " + structure.h);
      output.push([k, +(d.clock() - start).toFixed(2)]);
      tanks.forEach((v) => (v.h = 0));
    }
    return output;
  });
  console.log("Six tanks, live game seconds", timings);
  assert(timings[0][1] > 14 && timings[1][1] > 5);
  console.log("Dive, exposure, ASW, production, sonar, fuel, models and UI OK");
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
