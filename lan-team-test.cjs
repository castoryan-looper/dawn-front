// Four separate browser contexts. Manual time and damage hooks are test-only.
const { template } = require("./test-battle.cjs");
const { serve } = require("./lan.cjs");
const { chromium } = require("playwright-core");
const { once } = require("node:events");
const assert = require("node:assert/strict");
async function main() {
  const server = serve(0, true);
  await once(server, "listening");
  const [servePage] = server.listeners("request");
  server.off("request", servePage);
  server.on("request", (req, res) => {
    if (req.url === "/")
      res
        .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end(template);
    else servePage(req, res);
  });
  const origin = "http://127.0.0.1:" + server.address().port + "/";
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: [
      "--no-proxy-server",
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
    ],
  });
  const errors = [];
  async function peer(hash, lang = "zh-CN") {
    const p = await b.newPage({
      reducedMotion: "reduce",
      viewport: { width: 1100, height: 720 },
    });
    p.setDefaultTimeout(35000);
    p.on("pageerror", (e) => {
      console.error(e.message.slice(0, 100));
      errors.push(e.message);
    });

    await p.addInitScript(
      (code) => localStorage.setItem("dawn.language.v1", code),
      lang,
    );
    await p.goto(origin + hash);
    await p.fill("#lanName", "中国基地" + lang);
    return p;
  }
  try {
    const h = await peer("#lan");
    await h.click("#lanCreate");
    await h.selectOption("#lanCPU", "0");
    await h.waitForFunction(
      () => document.querySelectorAll("#lanRows>div").length === 1,
    );

    const all = [h];
    for (let i = 1; i < 4; i++) {
      const code = ["zh-CN", "en", "zh-CN", "ru"][i];
      const p = await peer("#lan", code);
      assert.equal(await p.evaluate(() => document.documentElement.lang), code);
      await p.waitForSelector("#lanList button:enabled bdi");
      assert.equal(
        await p.textContent("#lanList button:enabled bdi"),
        "中国基地zh-CN",
      );
      await p.click("#lanList button:enabled");
      await p.waitForSelector("#lanRows>.mine");
      assert.equal(await p.textContent("#lanTitle bdi"), "中国基地zh-CN");
      assert(
        (await p.textContent("#lanRows>.mine")).includes("中国基地" + code),
      );
      all.push(p);
    }
    for (const p of all.slice(1)) await p.click("#lanReady");
    console.log("Four seats ready");
    await h.click("#lanReady");
    await Promise.all(all.map((p) => p.waitForFunction(() => window.battle)));
    console.log("All clients loaded");
    const step = () =>
      h.evaluate(() => {
        battle.render();
        battle.render();
        battle.render();
      });
    await h.waitForFunction(() =>
      document.getElementById("tip").textContent.includes("联机已就绪"),
    );
    await step();
    for (const p of all.slice(1)) {
      await p.waitForFunction(() => battle.clock() > 0);
      assert.equal(await p.evaluate(() => battle.units().length), 38);
      await p.keyboard.press("d");
    }
    await h.keyboard.press("d");
    await h.waitForFunction(() => battle.bases.every((u) => u.k === 3));
    await step();
    console.log("Four commanders deployed in 2v2");
    const ally = all[2];
    await ally.evaluate(() => battle.order(12));
    await h.waitForFunction(() => battle.posts[2].jobs.sites);
    // Let the client see partial progress before completing the host's job.
    await h.evaluate(() => {
      battle.advance(battle.posts[2].jobs.sites.left / 2);
    });
    await step();
    await ally.waitForFunction(() => {
      battle.render();
      return document.getElementById("job").textContent.includes("%");
    });
    await h.evaluate(() => {
      battle.advance(battle.posts[2].jobs.sites.left + 0.05);
    });
    await step();
    await ally.waitForFunction(() => {
      battle.render();
      return document.getElementById("job").textContent.includes("点击部署");
    });
    // One vanquished commander can still win with their surviving ally.
    await h.evaluate(() => (battle.bases[2].h = 0));
    await step();
    await ally.waitForFunction(() => battle.remaining[0] === 0);
    assert.equal(await ally.evaluate(() => battle.end()), "");
    await h.evaluate(() => {
      battle.bases[1].h = 0;
      battle.bases[3].h = 0;
    });
    await step();
    for (const [i, p] of all.entries()) {
      await p.waitForFunction(() => battle.end());
      assert.equal(
        await p.evaluate(() => battle.end()),
        i % 2 ? "基地失守" : "行动胜利",
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "2v2 shared victory, independent construction, elimination and spectator OK",
    );
  } finally {
    await b.close();
    server.close();
  }
}
main().catch((e) => {
  console.error(e.stack.slice(0, 600));
  process.exitCode = 1;
});
