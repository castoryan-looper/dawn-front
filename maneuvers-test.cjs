const assert = require("node:assert/strict");
const { Vector3 } = require("three");
const {
  fixedWing,
  fly,
  steerShip,
  helmRate,
  patrolRadius,
  forwardShot,
} = require("./maneuvers.js");
const { unitStats } = require("./stats.js");
const { navigatorFor } = require("./navigation.js");
const { withBrowser } = require("./test-battle.cjs");
const V = (x, z) => new Vector3(x, 0, z);
const make = (k, x, z, yaw) => ({
  k,
  pos: V(x, z),
  a: unitStats(0, k),
  g: { rotation: { y: yaw } },
});
const dt = 0.05;
const depth = (x, z) =>
  Math.min(Math.max(x - 2, Math.abs(z - 2)), Math.max(Math.abs(x - 2), 2 - z)) -
  2.23;
const path = navigatorFor(112, 112, () => 0, new Set(), 225, { depth });
for (const k of [23, 24, 27, 36, 37, 51, 52, 54, 55, 56]) {
  const u = make(k, -37, 2, Math.PI),
    goal = V(2, 26);
  u.path = path(u, goal);
  let i = 0;
  while (u.path.length && i++ < 1050) {
    const yaw = u.g.rotation.y;
    const p = u.pos.clone();
    steerShip(u, dt, i * dt, u.a[4], path.clearSea);
    const turn = Math.abs(yaw - u.g.rotation.y);
    assert(turn <= dt * helmRate(k) + 1e-8);
    assert(path.clearSea(p, u.pos), "channel " + k);
    if (u.stepLength > 0.001) {
      const f = u.pos.clone().sub(p).normalize(),
        bearing = (yaw + u.g.rotation.y) / 2;
      assert(
        f.dot(V(Math.cos(bearing), -Math.sin(bearing))) > 0.999,
        "side slip " + k,
      );
    }
    while (u.path.length && u.pos.distanceTo(u.path[0]) < 0.23) u.path.shift();
  }
  assert(
    u.pos.distanceTo(goal) < 0.23,
    "narrow channel " + [k, u.pos.x, u.pos.z],
  );
}
assert(
  helmRate(23) > helmRate(51) &&
    helmRate(51) > helmRate(54) &&
    helmRate(54) > helmRate(37),
);
for (const k of [1, 25, 40, 43, 53]) assert(!fixedWing(k));
for (const k of [4, 26, 34, 35, 48, 49, 50]) {
  for (const sign of [1, -1]) {
    const u = make(k, -8, 8, sign * 1.8);
    assert(fixedWing(k));
    u.goal = V(52 * sign, 33 * sign);
    const home = V(-44 * sign, -23 * sign);
    let arc = 0;
    for (let i = 0; i < 800; i++) {
      if (i === 400) {
        assert(!u.goal && u.orbit);
        assert(arc > Math.PI, "incomplete circuit " + k);
        u.rtb = true;
        u.stand = home;
      }
      if (u.rtb && u.pos.distanceTo(home) < 0.58) break;
      const before = u.pos.clone(),
        yaw = u.g.rotation.y;
      fly(u, u.rtb ? home : u.goal, dt, i * dt, 54, 35, u.a[4]);
      assert(u.pos.distanceTo(before) > 0.05, "hover " + [k, i]);
      assert(Math.abs(u.pos.x) <= 53 && Math.abs(u.pos.z) <= 34);
      assert(Math.abs(yaw - u.g.rotation.y) <= 2.37 * dt);
      if (i >= 300 && i < 400) {
        assert(
          Math.abs(u.pos.distanceTo(u.orbit) - patrolRadius(k)) < 0.6,
          "orbit " + [k, i, u.pos.distanceTo(u.orbit)],
        );
        arc += Math.abs(yaw - u.g.rotation.y);
      }
    }
    assert(u.pos.distanceTo(home) < 0.58, "home " + k);
  }
}
const bomber = make(50, 0, 0, 0),
  target = { pos: V(-4, 0) };
assert(!forwardShot(bomber, target));
let fire = 0;
for (let i = 0; i < 200; i++) {
  fly(bomber, target.pos, dt, i * dt, 54, 35, bomber.a[4]);
  if (bomber.pos.distanceTo(target.pos) < 6.5 && forwardShot(bomber, target))
    fire++;
}
assert(fire > 0);
console.log(
  "Ten hulls through a one-cell elbow, heading and all fixed-wing circuits, boundaries, approach and firing arc OK",
);
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(50000);
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    const site = d.spawn(10, 0, -35, -14);
    d.spawn(19, 0, -39, -17);
    d.spawn(9, 0, -44, -20);
    for (const k of [34, 43]) {
      if (!d.produce(k, 0)) throw Error("flight gate " + k);
    }
    const [jet, helo] = d.units().filter((u) => u.airbase === site);
    Object.assign(window, { jet, helo });
    d.issueMove([jet], d.V(-12, -8), null, false);
    d.issueMove([helo], d.V(-23, 4), null, false);
    d.advance(3.6);
    if (!jet.orbit || jet.goal || helo.goal) throw Error("arrival");
    d.select([jet]);
    d.render();
  });
  assert.equal(await p.innerText("#stop"), "盘旋");
  await p.keyboard.press("s");
  await p.evaluate(() => {
    const d = battle,
      x = helo.pos.clone();
    for (let i = 0; i < 140; i++) {
      const pos = jet.pos.clone();
      d.advance(0.05);
      if (jet.pos.distanceTo(pos) < 0.05 || jet.rtb)
        throw Error("fixed wing stopped");
      if (i < 12 && helo.pos.distanceTo(x) > 0.01) throw Error("hover");
    }
    if (!jet.stationary || !jet.orbit) throw Error("hold");
    d.focus(jet.orbit.x, jet.orbit.z, 23);
    d.render();
  });
  if (process.env.DAWN_CAPTURE)
    await p.screenshot({
      path: process.env.DAWN_CAPTURE + "-patrol.jpg",
      quality: 94,
    });
  await p.evaluate(() => {
    const d = battle;
    jet.h = jet.a[3] * 0.4;
    jet.fuel = 0.105;
    d.advance(0.1);
    if (!jet.rtb) throw Error("reserve");
    d.advance(5);
    if (!jet.parked || jet.h <= jet.a[3] * 0.4) throw Error("recovery");
  });
  console.log(
    "Jet holds in flight, helicopter hovers, fuel reserve overrides patrol and repair begins after landing OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
