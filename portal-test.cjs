// Test the static web build in a cold desktop Chrome iframe, with no
// game hooks, stored settings or LAN host. Run build:portal first.
const { chromium } = require("playwright-core");
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const root = path.resolve("dist/portal");
const capture = process.env.DAWN_CAPTURE;
const types = {
  ".js": "text/javascript",
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ogg": "audio/ogg",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};
const host = http.createServer((req, res) => {
  if (req.url === "/")
    return res.end(
      '<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><iframe title="Dawn Front" src="/game/index.html" style="border:0;display:block;width:100vw;height:100vh"></iframe>',
    );
  const name = new URL(req.url, "http://localhost").pathname;
  const file = path.resolve(root, name.slice(6));
  if (
    !name.startsWith("/game/") ||
    !file.startsWith(root + path.sep) ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": types[path.extname(file)] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(file).pipe(res);
});
async function run() {
  await new Promise((done) => host.listen(0, "127.0.0.1", done));
  const base = "http://127.0.0.1:" + host.address().port;
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    p.setDefaultTimeout(40000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 140));
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(base + "/"))
        errors.push(r.url());
    });
    const start = performance.now();
    await p.goto(base + "/");
    const f = p.frames().find((v) => v.url().includes("/game/"));
    const shot = async (name) => {
      if (capture) {
        fs.mkdirSync(capture, { recursive: true });
        await p.screenshot({
          path: path.join(capture, name + ".jpg"),
          quality: 95,
        });
      }
    };
    const checkEnglish = async (selector) => {
      const text = await f.locator(selector).innerText();
      const missed = text.split(/\n/).filter((t) => /[\u3400-\u9fff]/.test(t));
      assert.deepEqual(missed, []);
    };
    await f.waitForSelector("#menu:not([inert]) #quickPlay");
    const ready = performance.now();
    assert.match(await f.textContent(".release"), /Desktop only/);
    for (const selector of [".hubTitle", "#frontModes", "#mainHub footer"])
      await checkEnglish(selector);
    await f.click("#quickPlay");
    await f.waitForSelector("#expand:visible");
    await f.waitForSelector("#arrival", { state: "hidden" });
    await f.waitForSelector("#training");
    await p.keyboard.press("d");
    await f.waitForSelector('#build [data-k="12"].tutorialTarget');
    const playable = performance.now();
    const info = {
      chrome: browser.version(),
      menuMs: Math.round(ready - start),
      deployMs: Math.round(playable - start),
    };
    console.log("Chrome cold load to accepted D command", info);
    await shot("portal-field");
    assert(
      (await f.locator("#training").boundingBox()).height < 72,
      "Training hint must not cover the battlefield",
    );
    assert.deepEqual(errors, []);
    assert.equal(await f.inputValue("#hubLanguage"), "en");
    assert.equal(await f.inputValue("#music"), "60");
    assert.equal(await f.locator("#hubMusic,#network").count(), 0);
    await checkEnglish("body");
    assert(
      info.deployMs <= 20000,
      "Cold start to first action exceeded 20 seconds",
    );
    const build = async (k, x, y) => {
      await f.click('#build [data-k="' + k + '"]');
      await p.mouse.move(435, 318);
      await f.waitForSelector(
        '#build [data-k="' + k + '"][data-state="deploy"]',
        { timeout: 75000 },
      );
      await f.click("#job");
      await p.mouse.click(x, y);
      await f.waitForSelector("#construction", {
        state: "hidden",
        timeout: 12000,
      });
    };
    await build(12, 319, 517);
    await f.waitForSelector('#build [data-k="8"].tutorialTarget');
    await build(8, 544, 217);
    await f.waitForSelector("#miners.tutorialTarget");
    await checkEnglish("#training");
    await f.click("#training button");
    assert.equal(await f.locator("#training").isVisible(), false);
    console.log("Deployment, power, refinery, harvester and skip OK");
    await p.setViewportSize({ width: 821, height: 462 });
    await f.click("#fleet");
    await f.locator('#build [data-k="51"]').hover();
    await f.waitForSelector("#cardHint");
    const rect = await f.locator("#cardHint").boundingBox();
    assert(
      rect.x >= 0 && rect.y >= 0 && rect.y + rect.height <= 462,
      "Hint fits within frame",
    );
    await checkEnglish("#cardHint");
    await shot("portal-ship");
    await p.mouse.move(300, 245);
    if (process.env.DAWN_PLAYTHROUGH) {
      await p.setViewportSize({ width: 1077, height: 606 });
      await f.waitForSelector(
        "#msg[data-state='victory'],#msg[data-state='defeat']",
        { timeout: 360000 },
      );
      const title = await f.innerText("#signalTitle");
      console.log(
        "Training mission result",
        title,
        await f.textContent("#objectives small"),
      );
      if (capture) {
        await f.locator("#msg").evaluate(async (node) => {
          const effects = node.getAnimations({subtree:true})
            .filter(a=>a.effect.getComputedTiming().endTime!==Infinity);
          await Promise.allSettled(effects.map(a=>a.finished));
        });
        await shot("portal-finish");
      }
      assert.equal(title, "Victory");
    }
    await p.setViewportSize({ width: 1366, height: 768 });
    await p.goto(base + "/");
    const h = p.frames().find((frame) => frame.url().includes("/game/"));
    await h.waitForSelector("#menu:not([inert]) #quickPlay");
    await shot("portal-home");
    for (const [width, height] of [
      [1366, 768],
      [1216, 684],
      [1077, 606],
      [907, 510],
      [821, 462],
    ]) {
      await p.setViewportSize({ width, height });
      await h.waitForFunction((w) => window.innerWidth === w, width);
      const bad = await h
        .locator("#mainHub button,#hubLanguage")
        .evaluateAll((buttons) =>
          buttons
            .filter((b) => {
              const rect = b.getBoundingClientRect();
              return (
                rect.top < 0 ||
                rect.right > innerWidth ||
                rect.bottom > innerHeight ||
                rect.left < 0 ||
                !rect.width ||
                b.scrollWidth > b.clientWidth + 2
              );
            })
            .map((b) => b.id),
        );
      assert.deepEqual(bad, [], width + " " + bad);
    }
    await shot("portal-small");
    await h.click("#hubSettings");
    await h.locator("#music").press("Home");
    await h.click("#closeSettings");
    await p.reload();
    const h2 = p.frames().find((frame) => frame.url().includes("/game/"));
    await h2.waitForSelector("#menu:not([inert]) #quickPlay");
    assert.equal(await h2.inputValue("#music"), "0");
    assert.deepEqual(errors, []);
    console.log("5 desktop iframe sizes, saved silence and error checks OK");
  } finally {
    await browser.close();
  }
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => host.close());
