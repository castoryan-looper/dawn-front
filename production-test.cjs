const { withBrowser } = require("./test-battle.cjs");
const { trainTime, productionRate } = require("./market.js");
const { duration, sections, building } = require("./rules.js");
const {
  commandPost,
  requestProduction,
  advanceProduction,
} = require("./lan-battle.js");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");

const kinds = Object.values(sections).flat();
assert.equal(kinds.length, 59);
for (const k of kinds) {
  const post = commandPost(50000),
    total = building(k) ? duration[k] : trainTime(k, 0);
  assert(total > 0);
  requestProduction(post, k, 0, false, 0);
  let output = [];
  const advance = (dt) =>
    advanceProduction(
      post,
      0,
      dt,
      9,
      () => [],
      () => true,
      (k) => output.push(k),
    );
  advance(total / productionRate(4) - 0.01);
  assert.deepEqual(output, []);
  advance(0.02);
  assert.deepEqual(output, [k]);
}
for (const order of [
  [14, 15, 16, 41, 42],
  [7, 0, 5, 33, 32],
  [1, 34, 35, 50],
  [23, 24, 51, 54, 37],
  [20, 17, 12, 8, 18, 9, 47],
]) {
  const values = order.map((k) => (building(k) ? duration[k] : trainTime(k)));
  assert(values.every((t, i) => !i || t > values[i - 1]));
}
console.log("All 59 production times, power cap and weight classes OK");
withBrowser(async (open) => {
  const p = await open(1.5);
  p.setDefaultTimeout(65000);
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 320));
  });
  await p.setViewportSize({ width: 1440, height: 990 });
  await p.selectOption("#region", "34-dunkirk");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  await p.evaluate(() => {
    const d = battle,
      [x, z] = d.starts[0];
    d.expand(d.bases[0]);
    d.spawn(12, 0, x + 7, z - 4);
    d.advance(2.1);
    d.select([]);
    document.getElementById("sites").click();
    d.focus(x, z, 31);
    d.render();
  });
  const shot = async (name) => {
    if (!process.env.DAWN_CAPTURE) return;
    const out = process.env.DAWN_CAPTURE;
    fs.mkdirSync(out, { recursive: true });
    await p.mouse.move(300, 280);
    await p
      .locator("#production")
      .screenshot({ path: path.join(out, name + ".jpg"), quality: 96 });
  };
  const read = async (k) =>
    p
      .locator('#build [data-k="' + k + '"]')
      .evaluate((b) => [
        b.dataset.state,
        b.disabled,
        b.lastChild.textContent,
        b.querySelector(".pending").textContent,
      ]);
  assert.deepEqual((await read(8)).slice(0, 3), ["ready", false, "可建造"]);
  assert.deepEqual((await read(9)).slice(0, 2), ["locked", true]);
  await shot("cards");
  if (process.env.DAWN_CAPTURE)
    await p
      .locator("#build")
      .screenshot({
        path: path.join(process.env.DAWN_CAPTURE, "options.jpg"),
        quality: 96,
      });
  await p.locator('#build [data-k="8"]').hover();
  assert(!/工期|[\d.]+\s*秒/.test(await p.textContent("#cardHint")));
  await p.evaluate(() => {
    battle.order(8);
    battle.advance(3);
    battle.render();
  });
  assert.equal((await read(8))[0], "working");
  assert((await read(8))[2].includes("%"));
  assert((await read(17))[1]);
  assert(!/[\d.]+\s*(秒|s)/.test(await p.textContent("#job")));
  await shot("cards-building");
  await p.evaluate(() => {
    battle.order(8);
    battle.render();
  });
  assert.equal((await read(8))[0], "hold");
  await p.evaluate(() => {
    battle.order(8);
    battle.advance(9);
    battle.render();
  });
  assert.equal((await read(8))[0], "deploy");
  await p.evaluate(() => {
    const d = battle,
      [x, z] = d.starts[0];
    d.spawn(17, 0, x - 7, z - 4);
    document.getElementById("troops").click();
    d.order(14);
    d.order(14);
    d.order(15);
    d.advance(0.4);
    d.render();
  });
  assert.equal((await read(14))[0], "working");
  assert.equal((await read(14))[3], "2");
  assert.equal((await read(15))[0], "queued");
  await shot("cards-troops");
  for (const id of Object.keys(sections)) {
    await p.evaluate((id) => {
      document.getElementById(id).click();
      battle.render();
    }, id);
    const labels = await p.locator("#build small").allTextContents();
    assert(labels.length && !labels.some((t) => /[\d.]+\s*(秒|s)/.test(t)), id);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Available, locked, queue, progress, hold and ready cards across all tabs OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
