// Exercise the same game code with a deterministic manual clock. No debug API in play.html.
const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const maps = JSON.parse(require("./maps/read.cjs"));
const src = fs
  .readFileSync("game.js", "utf8")
  .replace(
    "let last = performance.now()",
    "window.sim={expand,deploy,delivered,nodes,mining,multiplier,sides,players,units:()=>units, end:()=>end, bases, tick, produce, spawn, command, select, coast, starts, V, pathTo, valid, order, missing, opponents, fog, groundAt, project, focus(x,z,w){cx=x;cz=z;zoom=w;view()},render(){view();fog.update(units,t);R.render(S,C);draw()}};let last = performance.now()",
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
  define: { __MAPS__: JSON.stringify(maps), __AUDIO__: "{}" },
}).outputFiles[0].text;
const template = require("./template.cjs").replace("/*GAME*/", () => js);
async function run() {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const map of maps.filter((m) => /^0[4-9]-/.test(m.id))) {
      const page = await browser.newPage({
        viewport: { width: 1366, height: 768 },
      });
      const errors = [];
      page.on("pageerror", (error) => {
        console.log(error.message);
        errors.push(error.message);
      });
      page.on("console", (msg) => {
        if (msg.type() === "error" && !msg.text().includes("resource"))
          errors.push(msg.text().slice(0, 200));
      });
      await page.setContent(template);
      await page.click("#skirmish");
      await page.selectOption("#region", map.id);
      await page.selectOption("#rivals", String(map.spawns.length - 1));
      await page.click("#foeCard7");
      await page.locator("#flagList button").nth(3).click();
      await page.locator(".aiLevel").nth(2).selectOption({ index: 2 });
      await page.locator(".aiLevel").nth(6).selectOption({ index: 0 });
      await page.locator(".startAt").nth(4).selectOption({ index: 5 });
      assert.equal(await page.locator(".startAt").nth(5).inputValue(), "4");
      assert.equal(await page.locator("#level").inputValue(), "mixed");
      if (process.env.CAPTURE && map.id === "05-anzac")
        await page.screenshot({ path: "alliance.png" });
      await page.click("#go");
      await page.waitForFunction(() => window.sim);
      await page.keyboard.press("Space");
      await page.keyboard.press("m");
      await page.keyboard.press("m");
      await page.keyboard.press("h");
      const result = await page.evaluate((id) => {
        let {
          units,
          starts,
          bases,
          tick,
          V,
          command,
          select,
          spawn,
          produce,
          valid,
          order,
          missing,
          coast,
          pathTo,
          opponents,
          fog,
          focus,
          project,
          groundAt,
        } = sim;
        function check(ok, msg) {
          if (!ok) throw Error(id + " " + msg);
        }
        check(
          starts.length === bases.length &&
            opponents.length === bases.length - 1,
          "spawns",
        );
        check(sim.sides.join() === "0,1,2,7,4,5,6,3", "lobby factions");
        check(
          sim.players[4].start === 5 && sim.players[5].start === 4,
          "spawn swap",
        );
        check(
          opponents[2].difficulty === 2 && opponents[6].difficulty === 0,
          "AI difficulty",
        );
        check(!bases[1].g.visible && !fog.visible(V(0, 0)), "fog");
        let [x, z] = starts[0];
        check(
          bases.every((u) => u.k === 32),
          "MCV opening",
        );
        check(sim.expand(bases[0]), "MCV expansion");
        sim.deploy(12, 0, x, z + 8);
        sim.deploy(8, 0, x, z - 8);

        const step = (n) => {
          for (let i = 0; i < n * 20 && !sim.end(); i++) tick(0.05);
        };
        const a = units().find((u) => !u.s && u.k === 0);
        const boat = { k: 23, pos: V(x, coast(x) + 5) };
        for (let [tx, tz] of starts.slice(1)) {
          const r = pathTo(a, V(tx, tz)),
            b = pathTo(boat, V(tx, coast(tx) + 5));
          check(r.length && r.at(-1).distanceTo(V(tx, tz)) < 7, "land route");
          check(
            b.length && b.at(-1).distanceTo(V(tx, coast(tx) + 5)) < 4,
            "water route",
          );
          check(
            b.every((p) => p.z > coast(p.x) + 1.9) &&
              r.every((p) => p.z < coast(p.x) - 0.9),
            "crossing shoreline",
          );
        }
        let p = V(-68, -112);
        focus(p.x, p.z, 32);
        check(groundAt(...project(p)).distanceTo(p) < 0.3, "height picking");
        focus(x, z, 31);
        const pair = [spawn(14, 1, -86, -104), spawn(14, 2, -85, -105)];
        pair.forEach((u) => (u.holdUntil = 500));
        spawn(9, 0, x - 6, z + 2);
        order(18);
        step(18);
        order(18);
        check(
          sim.delivered[0] > 0,
          "mining " +
            JSON.stringify(
              units()
                .filter((u) => u.k === 28 && !u.s)
                .map((u) => [u.state, u.cargo, u.pos.x, u.pos.z]),
            ),
        );
        check(valid(V(x, coast(x))), "dock placement");
        spawn(18, 0, x, coast(x));
        check(produce(23, 0), "boat production");
        check(
          pair.every((u) => u.h === u.a[3]),
          "allies damaged each other",
        );
        check(
          opponents.every((b) => b.base.h > 0),
          "premature elimination",
        );
        step(60);
        check(
          units().some((u) => u.s === 1 && u.k === 18),
          "AI dock",
        );
        check(
          units().some((u) => u.s === 1 && u.k === 23),
          "AI boat",
        );
        step(21);
        const built = opponents.map(
          (b) => units().filter((u) => u.s === b.s && u.k === 9).length,
        );
        check(
          built.every((n) => n === 1),
          "factory missing",
        );
        const total = units().length;
        for (let i = 1; i < bases.length; i++) {
          bases[i].h = 0;
          tick(0.05);
          check(
            !sim.end() && units().some((u) => u.s === i && u.k === 9),
            "factory remains after HQ loss",
          );
          for (const u of units())
            if (
              u.s === i &&
              (u.k === 32 ||
                (u.k >= 8 && u.k <= 13) ||
                (u.k >= 17 && u.k <= 22) ||
                u.k >= 44)
            )
              u.h = 0;
          tick(0.05);
          check(
            units().every((u) => u.s !== i),
            "elimination",
          );
          check(
            sim.end() === (i === bases.length - 1 ? "行动胜利" : ""),
            "victory",
          );
        }
        return { total, finished: sim.end(), opponents: built.length };
      }, map.id);
      assert.equal(result.opponents, map.spawns.length - 1);
      assert.deepEqual(errors, []);
      console.log(map.id, result);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
