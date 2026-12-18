const { withBrowser } = require("./test-battle.cjs");
const assert = require("node:assert/strict");
const {
  canTrain,
  specializeVeteran,
  combatBonus,
  setExperience,
} = require("./veterancy.js");
const {
  installCrew,
  serviceState,
  receiveService,
  startRepair,
  serviceStep,
} = require("./field-service.js");
const grunt = { k: 14, h: 88, a: ["", "", 150, 88, 1, 1, 4] };
assert(!canTrain(grunt));
setExperience(grunt, 240);
const rival = { ...grunt };
assert(specializeVeteran(grunt, 1) && specializeVeteran(rival, 2));
assert(!specializeVeteran(grunt, 2));
assert.equal(combatBonus(grunt, rival), 1.1 * 0.94 * 1.08 * 0.92);
const b = { k: 17, a: ["", "", 500, 480], h: 200 };
assert.equal(installCrew(b, 1, 124), 0);
assert.equal(installCrew(b, 1, 125), 125);
assert.equal(installCrew(b, 1, 500), 0);
assert(!startRepair(b, 9) && startRepair(b, 11) && !startRepair(b, 12));
serviceStep(b, 19, 8);
assert.equal(b.h, 320);
const copy = {};
receiveService(copy, serviceState(b));
assert.deepEqual(serviceState(copy), serviceState(b));
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(8500);
  await p.selectOption("#region", "01-forest");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const draw = () => p.evaluate(() => battle.render());
  const shot = async (name) => {
    if (process.env.DAWN_CAPTURE)
      await p.screenshot({
        path: process.env.DAWN_CAPTURE + "-" + name + ".jpg",
        quality: 95,
      });
    assert.equal(
      await p.evaluate(() => {
        const body = document.querySelector("#inspector");
        return body.scrollWidth > body.clientWidth + 1;
      }),
      false,
      "clipping " + name,
    );
  };
  const click = async (s, opts) => {
    await p.locator(s).first().click(opts);
    await draw();
  };
  const cmd = (id) => step + "[data-command=" + id + "]",
    step = "#inspector ";
  const rect = await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(4);
    for (const u of d.units()) if (!u.s && u.k !== 3) u.pos.set(-50, 0, 8);
    const troops = [
      [33, -40, -9],
      [33, -36, -9],
      [5, -40, -6],
      [5, -36, -6],
      [14, -40, -3],
      [14, -38, -3],
      [14, -36, -3],
      [15, -34, -3],
      [0, -33, -7],
    ].map(([k, x, z]) => d.spawn(k, 0, x, z));
    troops[0].xp = 1440;
    troops[0].rank = 1;
    troops[1].h = Math.floor(troops[1].a[3] * 0.33);
    troops[3].h = Math.ceil(troops[3].a[3] * 0.63);
    window.testTroops = troops;
    d.focus(-37, -6, 23);
    d.render();
    const pts = troops.map((u) => d.project(u.pos, u.k === 33 ? 1.08 : 0.85));
    return [
      Math.min(...pts.map((p) => p[0])) - 16,
      Math.min(...pts.map((p) => p[1])) - 18,
      Math.max(...pts.map((p) => p[0])) + 18,
      Math.max(...pts.map((p) => p[1])) + 37,
    ];
  });
  await p.mouse.move(rect[0], rect[1]);
  await p.mouse.down();
  await p.mouse.move(rect[2], rect[3]);
  await p.mouse.up();
  await draw();
  await shot("group");
  assert.equal(await p.locator(".unitPick").count(), 5);
  assert.equal(await p.innerText("#inspectSelection"), "已选 9");
  await click('[data-cast="5"]');
  assert(
    await p.evaluate(
      () =>
        testTroops[2].ready > battle.clock() &&
        testTroops[1].ready <= battle.clock(),
    ),
  );
  await click('[data-pick-unit="15"]', { button: "right" });
  assert.equal(await p.innerText("#inspectSelection"), "已选 8");
  await click('[data-pick-unit="33"]');
  assert.equal(await p.innerText("#inspectSelection"), "已选 2");
  await click('[data-pick-unit="33"]');
  await shot("single");
  await click(cmd("training1"));
  assert(
    await p.evaluate(
      () => testTroops[0].training === 1 && !testTroops[1].training,
    ),
  );
  await click(".returnGroup");
  assert.equal(await p.innerText("#inspectSelection"), "已选 9");
  await click("#showProduction");
  assert(await p.isVisible("#build"));
  await p.keyboard.press("z");
  await draw();
  assert(await p.isVisible("#inspector"));
  await click(".weak");
  assert.equal(await p.innerText("#inspectSelection"), "已选 1");
  await p.evaluate(() => {
    testTroops[1].h = 0;
    battle.advance(0.2);
    battle.render();
  });
  assert(await p.isVisible("#build"));
  const coords = await p.evaluate(() => {
    const d = battle;
    d.select([]);
    for (const [i, k] of [12, 17, 9, 19, 13].entries())
      d.spawn(k, 0, -48 + i * 6, -21);
    const a = (window.airport = d.spawn(10, 0, -33, -15));
    a.h = 217;
    for (const k of [35, 48, 34]) d.produce(k, 0);
    d.focus(-33, -15, 16);
    d.render();
    return d.project(a.pos, 1.55);
  });
  const airport = async () => {
    await p.mouse.click(...coords);
    await draw();
  };
  await airport();
  await shot("airport");
  await click(cmd("service"));
  await p.evaluate(() => {
    battle.advance(10.1);
    battle.render();
  });
  await click(cmd("service"));
  assert(await p.evaluate(() => airport.repairUntil > battle.clock()));
  await click(cmd("produce"));
  assert(await p.isVisible('#build [data-k="48"]'));
  await click("#inspectSelection");
  await click(".bay:enabled");
  assert(await p.isVisible(cmd("recall")));
  await airport();
  await click(cmd("support"));
  assert.match(await p.innerText("#orderHint"), /空降/);
  await p.mouse.click(400, 360, { button: "right" });
  await draw();
  await click(cmd("rally"));
  await p.evaluate(() => {
    airport.h = 0;
    battle.advance(0.2);
    battle.render();
  });
  assert(await p.isVisible("#build"));
  console.log(
    "Selection, filtering, group cast, training, production, airport, crew, loss and restore OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
