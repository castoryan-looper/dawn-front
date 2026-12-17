const assert = require("node:assert/strict");
const { sightRange, transit } = require("./recon.js");
const { withBrowser } = require("./test-battle.cjs");
assert.equal(transit(54, { k: 1 }, 300), 1);
assert.equal(transit(288, { k: 1 }, 300), 1.85);
assert.equal(transit(2304, { k: 7 }, 300), 4.5);
assert.equal(transit(2304, { k: 7, contact: {} }, 300), 1);
assert.equal(transit(2304, { k: 28 }, 300), 1);
assert.equal(transit(2304, { k: 7 }, 34), 1);
assert(sightRange(2304, 1) > sightRange(2304, 7));
assert(sightRange(2304, 7) > sightRange(2304, 5));
withBrowser(async (open) => {
  const page = await open();
  await page.selectOption("#region", "10-tide");
  await page.click("#go");
  await page.waitForFunction(() => window.battle);
  await page.evaluate(() => battle.render());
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
    d.advance(10.2);
    if (d.fog.visible(scan.pos) || d.fog.scans.length) throw Error("expired");
    d.advance(25);
    d.render();
    if (document.querySelector("#survey").disabled) throw Error("ready");
    return { cruise: far / normal, contact: engaged / normal };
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
