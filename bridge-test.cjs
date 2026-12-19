// Exercise both orientations on the actual map, including a camera LOD change.
const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 380));
  });
  await p.selectOption("#region", "38-beijing");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  await p.keyboard.press("l");
  assert.match(await p.innerText("#tip"), /故宫太和殿/);
  await p.keyboard.press("l");
  assert.match(await p.innerText("#tip"), /天坛祈年殿/);
  await p.keyboard.press("h");
  for (const vertical of [false, true]) {
    const info = await p.evaluate((vertical) => {
      const d = battle;
      const b = d.waterways.bridges.find((b) => b.vertical === vertical);
      const at = (t, u = 0) =>
        d.V(b.x + (vertical ? u : t), b.z + (vertical ? t : u));
      const fleet = [];
      for (const off of [-3, 0, 3]) {
        const a = at(-b.half - 6, off);
        if (!d.free(a, 5)) throw Error("Approach occupied");
        const unit = d.spawn(5, 0, a.x, a.z);
        fleet.push(unit);
        d.issueMove([unit], at(b.half + 5, off), null, false);
      }
      const progress = () =>
        fleet.map((u) => (vertical ? u.pos.z - b.z : u.pos.x - b.x));
      window.convoy = { fleet, b, progress };
      const scan = at(b.half + 13, -4);
      d.fog.scan(scan, d.clock() + 80, 135);
      for (let i = 0; i < 100 && Math.min(...progress()) < 3 - b.half; i++)
        d.advance(0.1);
      const anchor = at(-b.half);
      d.focus(anchor.x, anchor.z, 48);
      d.render();
      return {
        edge: -b.half,
        progress: progress(),
        onDeck: fleet.every((u) => d.waterways.deck(u.pos.x, u.pos.z)),
      };
    }, vertical);
    console.log(vertical ? "NS" : "EW", info);
    assert(info.onDeck);
    if (process.env.DAWN_CAPTURE)
      await p.screenshot({
        path:
          process.env.DAWN_CAPTURE + "-crossing-" + Number(vertical) + ".jpg",
        quality: 96,
      });
    for (const width of [110, 225, 52])
      await p.evaluate((width) => {
        const b = convoy.b;
        battle.focus(b.x, b.z, width);
        battle.render();
      }, width);
    const crossed = await p.evaluate(() => {
      const { b, progress } = convoy;
      for (let i = 0; i < 140 && Math.min(...progress()) < b.half + 1; i++)
        battle.advance(0.25);
      return { min: Math.min(...progress()), half: b.half };
    });
    assert(crossed.min > crossed.half, JSON.stringify(crossed));
  }
  assert.deepEqual(errors, []);
  await p.close();
});
