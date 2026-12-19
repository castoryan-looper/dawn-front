const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
const { underFire, respond } = require("./reaction.js");
const { unitStats } = require("./stats.js"),
  { equipment } = require("./equipment.js");
const { Vector3 } = require("three");
const V = (x, z = 0) => new Vector3(x, 0, z);
const unit = (k, x, s = 0) => ({
  k,
  s,
  a: unitStats(s, k),
  fit: equipment(s, k),
  pos: V(x),
  h: 100,
  netId: 101,
  g: { visible: true },
});
const allied = (a, b) => a === b;
const react = (
  u,
  v,
  plan = { dest: null, target: null },
  free = () => true,
) => {
  underFire(u, v, v.pos, 1, allied);
  return respond(u, plan, 1.1, free, () => 20, null);
};
const tank = unit(33, 0),
  gun = unit(6, 14, 1),
  fighter = unit(35, 5, 1);
assert.equal(react(tank, gun).dest, gun.pos);
const hold = unit(33, 0);
hold.stationary = true;
assert(!react(hold, gun).dest);
const closer = unit(5, 4, 1);
assert.equal(react(hold, closer).target, closer);
const march = unit(33, 0);
march.goal = V(-14);
const walk = react(march, closer, { dest: march.goal, target: null });
assert.equal(walk.dest, march.goal);
assert.equal(walk.target, closer);
const pinned = unit(5, 0);
pinned.target = gun;
assert.equal(react(pinned, closer, { dest: gun.pos, target: gun }).target, gun);
const duck = react(unit(5, 0), fighter);
assert(duck.dest.x < 0 && !duck.target);
const hidden = unit(33, 4, 1);
hidden.g.visible = false;
const unknown = react(unit(7, 0), hidden);
assert(!unknown.target && unknown.dest.x < 0);
assert(!react(unit(7, 0), hidden, undefined, () => false).dest);
assert(!react(unit(13, 0), fighter).dest);
const medic = unit(15, 0);
assert(react(medic, fighter).dest.x < 0);
assert(
  !respond(
    medic,
    { target: null, dest: null },
    10,
    () => true,
    () => 20,
  ).dest,
);
assert.deepEqual(
  [36, 37, 51, 54, 55].map((k) => unitStats(0, k)[5]),
  [26, 39, 24, 29, 26],
);
console.log(
  "Retaliation, player order priority, hold, terrain and unseen threats OK",
);
withBrowser(async (open) => {
  const page = await open();
  page.setDefaultTimeout(80000);
  await page.selectOption("#region", "01-forest");
  await page.selectOption("#level", "0");
  await page.click("#go");
  await page.waitForFunction(() => window.battle);
  const result = await page.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(2);
    const gun = d.spawn(6, 1, 4, -14),
      tank = d.spawn(33, 0, -7, -14);
    gun.stationary = true;
    gun.cd = 100;
    tank.holdUntil = Infinity;
    d.spawn(19, 0, -10, -8);
    d.advance(0.35);
    const h = gun.h;
    // A real impact must pull the tank away from a closer decoy.
    const decoy = d.spawn(7, 1, -5, -13);
    decoy.cd = 120;
    decoy.stationary = true;
    gun.pos.copy(d.V(1, -14));
    tank.pos.copy(d.V(-6, -14));
    tank.cd = 0;
    d.fx.launch(gun, tank, 18);
    d.fx.step(0.95);
    const attacked = tank.response?.attacker === gun;
    d.advance(1.2);
    const hit = gun.h < h;
    const ship = d.spawn(37, 0, -17, 25),
      plant = d.spawn(12, 1, -9, -9);
    ship.stationary = true;
    d.spawn(19, 0, -18, -4);
    const range = ship.pos.distanceTo(plant.pos),
      a = plant.h;
    d.issueMove([ship], plant.pos, plant, false);
    ship.stationary = true;
    d.advance(2.6);
    const loss = a - plant.h;
    return { attacked, hit, range, loss };
  });
  console.log("Live shot and distant air strike", result);
  assert(result.attacked && result.hit);
  assert(result.range > 30 && result.loss > 265);
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
