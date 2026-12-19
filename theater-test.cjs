const assert = require("node:assert/strict");
const { maps, withBrowser } = require("./test-battle.cjs");
const { validate } = require("./maps/format.mjs");
const sectors = maps.filter((m) => m.theater);
assert.equal(sectors.length, 44);
assert.equal(
  new Set(sectors.map((m) => m.theater.coast + m.theater.height)).size,
  sectors.length,
);
for (const broken of [
  { coast: "AAA" },
  { height: "zz" },
  { spans: [[0, 0, 1, 900, 14]] },
])
  assert.throws(() =>
    validate({ ...sectors[0], theater: { ...sectors[0].theater, ...broken } }),
  );
withBrowser(async (open) => {
  const ui = await open();
  await ui.click("#openTheaters");
  assert.equal(await ui.locator(".theaterCard:visible").count(), 44);
  for (const [width, height] of [
    [1024, 650],
    [1440, 900],
  ]) {
    await ui.setViewportSize({ width, height });
    assert(
      await ui
        .locator(".theaterCard")
        .first()
        .evaluate(
          (c) => c.scrollHeight <= c.clientHeight + 1 && c.clientHeight > 145,
        ),
    );
    assert(
      await ui
        .locator("#theaterAtlas")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    );
  }
  await ui.fill("#findTheater", "Eiffel Tower");
  assert.equal(await ui.locator(".theaterCard:visible").count(), 1);
  await ui.fill("#findTheater", "");
  await ui.click("#terrainFilters button:has-text('山地')");
  assert.equal(
    await ui.locator(".theaterCard:visible").count(),
    sectors.filter((m) => m.theater.kind === "山地").length,
  );
  await ui.fill("#findTheater", "中途岛");
  assert(await ui.isDisabled("#drawTheater"));
  await ui.fill("#findTheater", "高加索");
  await ui.keyboard.press("Enter");
  assert.equal(await ui.inputValue("#region"), "19-caucasus");
  assert(!(await ui.isVisible("#theaterAtlas")));
  await ui.click("#openTheaters");
  await ui.click(".theaterCard:has-text('马岛海战')");
  assert.equal(await ui.inputValue("#region"), "20-falklands");
  await ui.click("#mapTools");
  await ui.click("#editMap");
  await ui.click("#saveLayout");
  assert.match(await ui.inputValue("#region"), /^custom-/);
  await ui.close();
  for (const map of sectors.filter(
    (m) => !process.env.SECTOR || new RegExp(process.env.SECTOR).test(m.id),
  )) {
    const p = await open();
    await p.selectOption("#region", map.id);
    await p.selectOption("#rivals", "7");
    await p.click("#openRules");
    await p.locator("#startUnits").press("End");
    await p.click("#applyRules");
    await p.click("#go");
    await p.waitForFunction(() => window.battle);
    const report = await p.evaluate(() => {
      const d = battle;
      const check = (ok, message) => {
        if (!ok) throw Error(message);
      };
      check(d.bases.length === 8 && d.bases.every(d.canExpand), "MCV");
      check(
        d.bases.every(
          (b, s) => d.units().filter((u) => u.s === s).length === 37,
        ),
        "deployment",
      );
      check(
        d.units().every((u) => d.free(u.pos, u.k)),
        "spawn terrain",
      );
      check(
        d.civic.all.length === 24 && d.civic.all[0].landmark,
        "public sites",
      );
      d.advance(6.5);
      check(
        d.bases.slice(1).every((b) => b.k === 3),
        "computer expansion",
      );
      const actor = { k: 14, pos: d.bases[0].pos };
      for (const target of [...d.bases.slice(1), d.civic.all[0]]) {
        const route = d.pathTo(actor, target.pos);
        check(
          route.length && route.at(-1).distanceTo(target.pos) < 9,
          "disconnected " + target.pos.toArray(),
        );
      }
      for (const b of d.waterways.bridges) {
        check(
          d.waterways.deck(b.x, b.z) &&
            d.waterways.land(b.x, b.z) &&
            d.waterways.sea(b.x, b.z),
          "bridge clearance",
        );
      }
      return {
        docks: d.bases.filter(
          (b) => d.shorePoint(b.pos.x, b.pos.z).distance < 17,
        ).length,
        fields: d.nodes.length,
      };
    });
    console.log(map.id, report);
    assert.equal(report.fields, map.mines.length);
    if (["海岛", "港湾", "海岸", "河网"].includes(map.theater.kind))
      assert.equal(report.docks, 8);
    await p.close();
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
