const assert = require("node:assert/strict");
const { layoutHealth } = require("./health-bars.js");
const { withBrowser } = require("./test-battle.cjs");
const path = require("node:path");
const fs = require("node:fs");
const v = (x, s = 0) => ({
  k: 14,
  a: [0, 0, 0, 100],
  h: 70,
  s,
  g: { visible: true },
  ring: { visible: !s },
  pos: [x, 300],
});
const a = v(200),
  b = v(208),
  c = v(216, 1),
  d = v(222, 1),
  e = v(224);
const params = {
  width: 1200,
  height: 700,
  zoom: 150,
  altitude: () => 0,
  project: (p) => p,
  clock: 1,
  history: new WeakMap(),
};
const troops = [a, b, c, d, e];
d.g.visible = false;
e.inside = true;
const first = layoutHealth(troops, params);
assert.equal(first.length, 2);
const moved = layoutHealth(troops, { ...params, reserved: [first[0]] });
assert(
  moved[0].top + moved[0].height <= first[0].top ||
    moved[0].top >= first[0].top + first[0].height,
);
assert.equal(first[0].count, 2);
assert.equal(first[1].side, 1);
assert.equal(first[1].count, 1);
assert.equal(first[0].value, 0.7);
a.h = 10;
const hit = layoutHealth(troops, { ...params, clock: 1.1, hover: a });
assert(hit[0].locked && hit[0].count === 1 && hit[0].trail > hit[0].hp);
assert(hit[0].note.includes("10 / 100"));
const after = layoutHealth(troops, { ...params, clock: 2, hover: a });
assert.equal(after[0].trail, 10);
const fleet = [v(390), v(392)];
for (let i = 0; i < 2; i++)
  Object.assign(fleet[i], { k: 34, fuel: 0.3 + i * 0.2 });
assert.equal(layoutHealth(fleet, params)[0].fuel, 0.3);
const hiddenBar = v(210, 1);
hiddenBar.h = 100;
assert.equal(layoutHealth([hiddenBar], params).length, 0);
hiddenBar.h = 65;
assert.equal(
  layoutHealth([hiddenBar], { ...params, clock: 1.1 })[0].trail,
  100,
);
const jetpack = { ...v(394), k: 40 };
assert.equal(
  layoutHealth([...fleet, jetpack], params).find((g) => g.type === 2).fuel,
  0.3,
);
const dense = Array.from({ length: 300 }, (_, i) =>
  v(148 + (i % 30) * 14, i % 2),
);
dense.forEach((u, i) => (u.pos[1] += Math.floor(i / 30) * 14));
const layout = layoutHealth(dense, params);
assert(layout.length > 8 && layout.length < 150);
for (const [i, g] of layout.entries()) {
  assert(g.top + g.height <= params.height && g.left + g.width <= params.width);
  for (const o of layout.slice(i + 1))
    assert(
      g.left + g.width <= o.left ||
        o.left + o.width <= g.left ||
        g.top + g.height <= o.top ||
        o.top + o.height <= g.top,
    );
}
console.log(
  "Health, hostility, history, fuel, fog, garrison and overlap checks OK",
  layout.length,
);
withBrowser(async (open) => {
  const page = await open();
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 500));
  });
  await page.selectOption("#region", "34-dunkirk");
  await page.click("#go");
  await page.waitForFunction(() => window.battle);
  await page.evaluate(() => {
    const d = battle,
      [x, z] = d.starts[0];
    d.expand(d.bases[0]);
    d.advance(0.1);
    d.fog.scan(d.V(x + 10, z), d.clock() + 70, 66);
    const troops = [];
    for (const [k, side, rx, rz, pct] of [
      [33, 0, 10, 6, 0.79],
      [14, 0, 15, 1, 0.42],
      [5, 0, 11, -7, 0.84],
      [33, 1, 24, 0, 0.21],
      [14, 1, 34, -6, 0.74],
      [0, 1, 20.3, 12, 0.41],
      [34, 0, -1, -13, 0.58],
    ]) {
      for (let i = 0; i < 9; i++) {
        const u = d.spawn(
          k,
          side,
          x + rx + (i % 3) * 1.55,
          z + rz + Math.floor(i / 3) * 1.45,
        );
        u.h = u.a[3] * pct;
        if (!side) troops.push(u);
      }
    }
    d.select(troops);
    window.pointAtTank = () => d.project(troops[0].pos);
    window.readouts = [];
    const text = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (label, ...rest) {
      if (/^\d+ \/ \d+$/.test(label)) window.readouts.push(label);
      return text.call(this, label, ...rest);
    };
    window.inspectHealth = (w) => {
      d.focus(x + 15, z + 4, w);
      d.render();
    };
  });
  const out = process.env.DAWN_CAPTURE;
  for (const w of [63, 108, 210, 550]) {
    await page.evaluate((w) => window.inspectHealth(w), w);
    await page.waitForTimeout(160);
    if (out) {
      fs.mkdirSync(out, { recursive: true });
      await page.screenshot({
        path: path.join(out, "health-" + w + ".jpg"),
        quality: 94,
      });
    }
  }
  const [sx, sy] = await page.evaluate(() => {
    inspectHealth(108);
    window.readouts = [];
    return pointAtTank();
  });
  await page.mouse.move(sx, sy);
  await page.evaluate(() => battle.render());
  assert(
    await page.evaluate(() => window.readouts.length > 0),
    "hover should reveal exact HP",
  );
  if (out)
    await page.screenshot({
      path: path.join(out, "health-hover.jpg"),
      quality: 94,
    });
  assert.deepEqual(errors, []);
  console.log("Four camera scales in a 63-unit skirmish OK");
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
