// Inspect in-game landmarks, road edges and strategy zoom using the real shaders.
const { withBrowser, maps } = require("./test-battle.cjs");
const assert = require("node:assert/strict");
withBrowser(async (open) => {
  for (const code of (process.env.CITY || "39,38,40,43,56,04,01").split(",")) {
    const m = maps.find((q) => q.id.startsWith(code + "-"));
    const p = await open(),
      errors = [];
    p.setDefaultTimeout(95000);
    p.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
        console.error(msg.text().slice(-1250));
      }
    });
    await p.selectOption("#region", m.id);
    await p.click("#openRules");
    await p.locator("input[name=explored][value='1']").check({ force: true });
    await p.click("#applyRules");
    await p.click("#go");
    await p.waitForFunction(() => window.battle);
    const shots = m.city
      ? m.city.sights
          .slice(0, process.env.GALLERY ? 5 : 1)
          .map(([name, , , x, z]) =>
            ["eiffel", "tokyo", "empire", "chrysler", "westminster"].includes(
              name,
            )
              ? [name, x - 4, z - 8, 48]
              : [name, x - 2, z - 4, 38],
          )
      : [];
    if (code === "39")
      shots.push(
        ["junction", 3, 6, 39],
        ["streets", 2, -48, 53],
        ["district", 0, -47, 140],
        ["borough", 0, -15, 485],
        ["harbor", -118, 290, 1620],
        ["overview", 0, 0, 5620],
        ["return", 2, -48, 53],
      );
    if (m.size[0] < 4608) shots.push(["survey", 0, 0, m.size[0] * 1.12]);
    else if (["43", "40", "56", "45", "55"].includes(code) || !m.city)
      shots.push(
        ["hills", m.spawns[0][0] + 43, m.spawns[0][1] - 41, 142],
        ["survey", 0, 0, 1200],
      );
    if (code === "38" || code === "34") {
      const b = await p.evaluate(() => battle.waterways.bridges[0]);
      shots.push([
        "bridge",
        b.x - (b.vertical ? 0 : b.half),
        b.z - (b.vertical ? b.half : 0),
        42,
      ]);
    }
    await p.mouse.move(580, 351);
    for (const [tag, x, z, width] of shots) {
      const info = await p.evaluate(
        ([x, z, w]) => {
          const d = battle;
          d.fog.scans.length = 0;
          if (w < 380) d.fog.scan(d.V(x + w * 1.75, z), 100, w * 3);
          d.fog.update(d.units(), d.clock() + 0.15);
          const context = document.querySelector("#overlay").getContext("2d");
          const base = context.fillText,
            words = [];
          context.fillText = function (...args) {
            if (
              /^(开阔地|道路|林地|灌丛|农田|街区|湿地|滩涂|沙地|积雪|碎石地|深水|浅水|陡崖|桥梁)(  ·  .*)?$/.test(
                args[0],
              )
            )
              words.push(args[0]);
            return base.apply(this, args);
          };
          d.focus(x, z, w);
          d.render();
          const { calls, triangles } = d.renderer.info.render;
          context.fillText = base;
          return [
            calls,
            triangles,
            d.renderer.getContext().getError(),
            words.at(-1),
          ];
        },
        [x, z, width],
      );
      console.log(m.id, tag, info);
      assert.equal(info[2], 0);
      if (tag === "survey" || tag === "harbor" || tag === "overview")
        assert.ok(info[3], m.id + " missing terrain readout");
      if (tag === "overview")
        assert(info[1] < 100000, "full map should only use footprints");
      if (tag === "return")
        assert(info[1] > 150000, "near terrain did not return");
      if (process.env.DAWN_CAPTURE)
        await p.screenshot({
          path: process.env.DAWN_CAPTURE + "-" + code + "-" + tag + ".jpg",
          quality: 94,
        });
      assert.equal(errors.length, 0);
    }
    await p.close();
  }
});
