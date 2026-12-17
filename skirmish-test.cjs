// Browser-level controls plus a fixed simulation clock. No diagnostic APIs in the release.
const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const src = fs
  .readFileSync("game.js", "utf8")
  .replaceAll("requestAnimationFrame(frame);", "")
  .replace(
    "let last = performance.now()",
    `
 window.scenario={bases,opponents,rules,civic,nodes,simulate,units:()=>units,canExpand,free,
  run(ms){frame(last+ms)},now:()=>t,cash:()=>money,
  pan(){const x=cx;keys.ArrowRight=true;frame(last+100);keys.ArrowRight=false;return (cx-x)/Math.max(21,zoom*.86)}};
 let last = performance.now()`,
  )
  .replace(
    "terrain.png",
    "data:image/png;base64," +
      fs.readFileSync("terrain.png").toString("base64"),
  );
const js = require("esbuild").buildSync({
  stdin: { contents: src, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  define: { __MAPS__: require("./maps/read.cjs"), __AUDIO__: "{}" },
}).outputFiles[0].text;
const template = require("./template.cjs").replace("/*GAME*/", () => js);
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const mode of ["bare", "full", "campaign"]) {
      const p = await b.newPage({
        viewport: { width: 1366, height: 768 },
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message);
      });
      await p.setContent(template);
      await p.click("#skirmish");
      assert.equal(await p.innerText("#unitsSummary"), "18");
      if (mode === "full") await p.selectOption("#rivals", "7");
      else await p.selectOption("#region", "01-forest");
      const base = mode === "full" ? 18 : 6;
      assert.equal(await p.innerText("#unitsSummary"), String(base));
      await p.click("#openRules");
      await p.locator("#startUnits").press("End");
      await p.keyboard.press("Escape");
      assert.equal(await p.innerText("#unitsSummary"), String(base));
      await p.click("#openRules");
      const key = mode === "bare" ? "Home" : "End";
      for (const id of ["startUnits", "startFunds", "gameSpeed"])
        await p.locator("#" + id).press(key);
      await p
        .locator(
          "[name=oreRate][value='" + (mode === "bare" ? "0" : "2") + "']",
        )
        .check();
      await p.locator('[name=explored][value="1"]').check();
      await p.click("#applyRules");
      await p.click("#openRules");
      await p.click("#resetRules");
      assert.equal(await p.inputValue("#startUnits"), String(base));
      assert.equal(await p.inputValue("#gameSpeed"), "1");
      assert.equal(await p.inputValue("#startFunds"), "10000");
      await p.click("#cancelRules");
      if (mode === "campaign") {
        await p.click("#returnHub");
        await p.click("#campaign");
        await p.locator("#sorties button").first().click();
      } else await p.click("#go");
      await p.waitForFunction(() => window.scenario);
      const check = await p.evaluate(() => {
        const d = scenario;
        const units = d.units(),
          info = {
            rules: d.rules,
            counts: d.bases.map(
              (b, s) => units.filter((u) => u.s === s && u !== b).length,
            ),
            funds: [d.cash(), ...d.opponents.map((bot) => bot.funds)],
            ready: d.bases.every((b) => d.canExpand(b)),
            clear: units.every((u) => d.free(u.pos, u.k)),
            explored:
              d.nodes.every((n) => n.known) &&
              d.civic.all.every((a) => a.known),
            hidden: units.every((u) => !u.s || !u.g.visible),
            label: document.getElementById("battleSpeed").innerText,
          };
        const gold = d.nodes.find((n) => n.rate === 1),
          cell = gold.cells[0];
        gold.harvest(cell, 10, 0);
        const before = cell.stock;
        gold.regenerate(5, 1);
        info.regrowth = cell.stock - before;
        document.getElementById("pause").click();
        d.run(100);
        info.paused = d.now();
        document.getElementById("pause").click();
        const money = d.cash();
        info.pan = d.pan();
        info.clock = d.now();
        info.income = d.cash() - money;
        // The eighth seat unfolds just under six seconds into the match.
        d.simulate(6.5);
        info.deployed = d.bases.slice(1).every((b) => b.k === 3);
        return info;
      });
      console.log(mode, check);
      const full = mode === "full",
        campaign = mode === "campaign";
      const speed = full ? 2 : campaign ? 1 : 0.5;
      assert(
        check.funds.every(
          (n) => n === (full ? 50000 : campaign ? 10000 : 1000),
        ),
      );
      if (!campaign) {
        assert.equal(check.counts.length, full ? 8 : 2);
        assert(check.counts.every((n) => n === (full ? 36 : 0)));
        assert.equal(check.label, speed + "×");
        assert(check.clear);
      } else assert.deepEqual(check.counts, [8, 6]);
      assert(check.ready && check.hidden && check.deployed);
      assert.equal(check.explored, !campaign);
      assert.equal(check.paused, 0);
      assert.equal(check.regrowth, full ? 4 : campaign ? 2 : 0);
      assert(Math.abs(check.pan - 0.1) < 1e-6);
      assert(Math.abs(check.clock - 0.1 * speed) < 1e-6);
      assert(Math.abs(check.income - speed) < 1e-6);
      assert.deepEqual(errors, []);
      await p.close();
    }
    console.log(
      "Skirmish options, 1v7 placement, economy, speed, camera, fog and mission isolation OK",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
