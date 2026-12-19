const assert = require("node:assert/strict");
const { sightRange, transit } = require("./recon.js");
const { withBrowser } = require("./test-battle.cjs");
assert.equal(transit(54, { k: 1 }, 300), 1);
assert.equal(transit(288, { k: 1 }, 300), 1.85);
assert.equal(transit(2304, { k: 7 }, 300), 4.5);
assert.equal(transit(2304, { k: 7, contact: {} }, 300), 1);
assert.equal(transit(2304, { k: 28 }, 300), 1);
assert.equal(transit(2304, { k: 7 }, 34), 1);
// Both commanders retain control of their units during recovery. Giving a
// new order clears response/target data but must not grant strategic speed.
for (const s of [0, 1])
  for (const k of [14, 33, 51]) {
    const u = { s, k, combatUntil: 16, h: 100, a: [0, 0, 0, 100] };
    assert.equal(transit(2304, u, 380, 10), 1);
    assert.equal(transit(2304, u, 380, 16), 1);
    assert.equal(transit(2304, u, 380, 18), 2.75);
    assert.equal(transit(2304, u, 380, 20), 4.5);
    u.h = 20;
    assert.equal(transit(2304, u, 380, 60), 1);
    u.h = 50;
    assert.equal(transit(2304, u, 380, 60), 2.75);
    u.h = 100;
    assert.equal(transit(2304, u, 380, 60), 4.5);
  }
assert(sightRange(2304, 1) > sightRange(2304, 7));
assert(sightRange(2304, 7) > sightRange(2304, 5));
withBrowser(async (open) => {
  const page = await open();
  await page.selectOption("#region", "34-dunkirk");
  await page.click("#go");
  await page.waitForFunction(() => window.battle);
  await page.evaluate(() => battle.render());
  assert.equal(
    await page.evaluate(() => battle.fog.known(battle.V(1152, 0))),
    false,
  );
  await page.keyboard.press("v");
  await page.evaluate(() => battle.render());
  assert.match(await page.innerText("#survey"), /取消/);
  const rect = await page.locator("#map").boundingBox();
  await page.mouse.click(
    rect.x + rect.width * 0.75,
    rect.y + rect.height * 0.5,
  );
  const result = await page.evaluate(() => {
    const d = battle;
    const scan = d.fog.scans[0];
    if (!scan || scan.vision !== 200 || !d.fog.visible(scan.pos))
      throw Error("survey");
    d.render();
    if (!document.querySelector("#survey").disabled) throw Error("cooldown");
    const drone = d.spawn(1, 0, ...d.starts[0]);
    const origin = drone.pos.clone();
    const measure = (distance, contact) => {
      drone.pos.copy(origin);
      drone.contact = contact;
      drone.path = null;
      d.move(drone, d.V(origin.x + distance, origin.z), 0.025);
      return drone.pos.distanceTo(origin);
    };
    const normal = measure(27, null),
      far = measure(650, null),
      engaged = measure(650, {});
    // Measure one tick on identical terrain before and after a real hit.
    const retreat = [];
    for (const s of [0, 1]) {
      const tank = d.spawn(33, s, ...d.starts[s]);
      const start = tank.pos.clone();
      const goal = start.clone();
      goal.x += s ? -480 : 480;
      const attacker = d.spawn(6, 1 - s, start.x + 3, start.z);
      const step = (distance) => {
        tank.pos.copy(start);
        const p = start.clone().lerp(goal, distance / 480);
        tank.path = [p.clone()];
        tank.lastGoal = p.clone();
        tank.contact = null;
        d.move(tank, p, 0.025);
        return tank.pos.distanceTo(start);
      };
      const base = step(15),
        before = step(480);
      d.fx.launch(attacker, tank, 8);
      d.fx.step(1);
      if (!tank.response) throw Error("missing hit");
      d.issueMove([tank], goal, null, false);
      const hit = step(480);
      if (
        Math.abs(before / base - 4.5) > 0.001 ||
        Math.abs(hit / base - 1) > 0.001
      )
        throw Error("retreat " + [s, before / base, hit / base]);
      retreat.push([s, before / base, hit / base]);
      tank.h = attacker.h = 0;
    }
    d.advance(10.2);
    if (d.fog.visible(scan.pos) || d.fog.scans.length) throw Error("expired");
    if (!d.fog.known(scan.pos))
      throw Error("lost surveyed terrain after live vision ended");
    d.advance(25);
    d.render();
    if (document.querySelector("#survey").disabled) throw Error("ready");
    return { retreat, cruise: far / normal, contact: engaged / normal };
  });
  console.log(
    "Giant map survey, expiry, recharge and real drone movement",
    result,
  );
  assert(
    Math.abs(result.cruise - 4.5) < 0.001 &&
      Math.abs(result.contact - 1) < 0.001,
  );
});
