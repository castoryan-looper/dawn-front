const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const src = fs
  .readFileSync("game.js", "utf8")
  .replaceAll("requestAnimationFrame(frame);", "")
  .replace(
    "let last = performance.now()",
    `
 window.exercise={naval,bases,opponents,units:()=>units,spawn,deploy,delivered,expand,orders:()=>end,
 advance(n){for(let i=0;i<n*20&&!end;i++)tick(.05)},time:()=>t,
 finishHold(){t=239.91;tick(.1)}};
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
async function test() {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (let id of [-1, 0, 1, 2]) {
      const p = await b.newPage({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message);
      });
      await p.setContent(template);
      if (id < 0) {
        await p.click("#skirmish");
        await p.selectOption("#region", "01-forest");
        // This scenario expects a delayed first wave of at most six attackers.
        await p.selectOption("#level", "0");
        await p.click("#go");
      } else {
        await p.click("#campaign");
        await p.locator("#sorties button").nth(id).click();
      }
      await p.waitForFunction(() => window.exercise);
      const result = await p.evaluate((id) => {
        const {
          bases,
          opponents,
          units,
          delivered,
          expand,
          advance,
          time,
          orders,
          deploy,
          finishHold,
        } = exercise;
        const check = (ok, msg) => {
          if (!ok) throw Error(msg);
        };
        const bot = opponents[0];
        check(expand(bases[0]), "opening deployment");
        if (id < 0) {
          advance(111);
          check(!bot.launches && bot.phase === "guard", "early rush");
          for (let i = 0; i < 60 && !bot.launches; i++) advance(1);
          const first = time(),
            size = bot.column.filter((u) => !exercise.naval(u.k)).length;
          check(bot.column.length - size <= 1, "at most one supporting ship");
          check(
            bot.launches === 1 && size >= 3 && size <= 6 && first >= 115,
            "first attack " +
              JSON.stringify({ first, size, funds: bot.funds, wave: bot.wave }),
          );
          const alive = units().filter(
            (u) => u.s && u.a[4] && u.k !== 28 && !u.task,
          );
          check(alive.length >= 4, "reserve");
          bot.column[0].h = 1;
          advance(2);
          check(!bot.column[0].task, "failed to recall");
          bot.column.slice(1).forEach((u) => (u.h = 0));
          advance(2);
          check(bot.phase === "recover", "regroup after losses");
          advance(64);
          check(bot.launches === 1 && bot.funds >= 0, "no drip feed");
          return { first, size, held: alive.length, phase: bot.phase };
        }
        const pane = document.getElementById("objectives");
        check(!pane.hidden, "no briefing");
        if (id === 0) {
          delivered[0] = 1499;
          advance(0.1);
          check(!orders(), "early ore win");
          delivered[0] = 1500;
          advance(0.1);
        } else if (id === 1) {
          advance(64);
          check(!orders(), "early hold win");
          finishHold();
        } else {
          check(
            units().filter((u) => !u.s && u.k === 41).length === 2,
            "no commandos",
          );
          bases[1].h = 0;
          advance(0.1);
        }
        check(orders() === "行动胜利", "mission result " + orders());
        return [pane.innerText, orders()];
      }, id);
      console.log(id, result);
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    await b.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
