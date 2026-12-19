// Exercise the final game without a web server, asset cache or network.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
async function run() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ offline: true });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text().slice(0, 150));
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.goto(pathToFileURL(path.resolve("play.html")).href);
    await page.waitForSelector("#startup");
    await page.keyboard.press("Space");
    await page.selectOption("#hubLanguage", "zh-CN");
    await page.click("#hubSettings");
    await page.click("#closeSettings");
    await page.click("#skirmish");
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((f) => f.status === "loaded")
        .map((f) => f.family)
        .sort();
    });
    assert.deepEqual(fonts, ["Smiley", "Stencil"]);
    for (const [width, height] of [
      [1024, 650],
      [1366, 768],
      [1440, 900],
      [1920, 1080],
      [2560, 1440],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      for (const count of ["1", "3", "7"]) {
        await page.selectOption("#rivals", count);
        assert.equal(
          await page.locator("#lobbyRows .seat").count(),
          Number(count) + 1,
        );
        const clipped = await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              "#menu button,#menu select:not([hidden])",
            ),
          ]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.bottom > innerHeight ||
                r.top < 0 ||
                r.left < 0 ||
                r.right > innerWidth
              );
            })
            .map((el) => el.id || el.className),
        );
        assert.deepEqual(
          clipped,
          [],
          width + "x" + height + " rivals=" + count + " " + clipped,
        );
        assert(
          await page.locator("#lobby .ribbon").evaluate((r) => {
            const bounds = r.getBoundingClientRect();
            return [...r.children]
              .filter((el) => el.offsetWidth)
              .every((el) => {
                const box = el.getBoundingClientRect();
                return (
                  box.top >= bounds.top - 0.5 &&
                  box.bottom <= bounds.bottom + 0.5 &&
                  box.right <= bounds.right + 0.5
                );
              });
          }),
          "lobby ribbon overflow " + [width, height, count],
        );
      }
      await page.click("#openRules");
      assert(
        await page
          .locator("#battleRules")
          .evaluate(
            (panel) =>
              panel.scrollWidth <= panel.clientWidth &&
              panel.scrollHeight <= panel.clientHeight + 1,
          ),
        "rules overflow " + [width, height],
      );
      await page.click("#cancelRules");
    }
    await page.click("#zoomMap");
    assert.equal(
      await page.innerText("#zoneName"),
      await page.textContent("#place"),
    );
    assert.equal(
      await page
        .locator("#overviewMap")
        .evaluate((d) => getComputedStyle(d).animationName),
      "reveal",
    );
    await page.keyboard.press("Escape");
    await page.waitForSelector("#overviewMap", { state: "hidden" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.click("#guide");
    assert.equal(
      await page
        .locator("#manual")
        .evaluate((d) => getComputedStyle(d).animationName),
      "none",
    );
    await page.click("#manual .close");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(await page.isVisible("#editMap"), false);
    await page.click("#mapTools");
    assert.equal(await page.isVisible("#editMap"), true);
    await page.keyboard.press("Escape");
    await page.click("#sideCard");
    await page.locator("#flagList button").nth(10).click();
    assert.equal(await page.textContent("#sideCard strong"), "德国");
    await page.click("#shuffle");
    assert.equal(await page.textContent("#sideCard strong"), "德国");
    const picks = await page
      .locator("#lobbyRows .seat")
      .evaluateAll((rows) => rows.map((r) => r.dataset.side));
    assert.equal(new Set(picks).size, 8);
    await page.selectOption("#rivals", "1");
    await page.click("#openRules");
    await page.click('[aria-label="增加启动资金"]');
    await page.click('[aria-label="减少初始部队"]');
    await page.click('[aria-label="提高游戏速度"]');
    await page.click("#applyRules");
    await page.click("#go");
    await page.waitForSelector("#menu", { state: "hidden" });
    await page.waitForSelector("#arrival");
    assert.match(await page.textContent("#callSign"), /德国/);
    await page.keyboard.press("Space");
    await page.waitForSelector("#expand");
    assert.equal(await page.textContent("#count"), "部队 18");
    assert.equal(await page.textContent("#battleSpeed"), "1.25×");
    await page.keyboard.press("p");
    await page.waitForSelector('#msg[data-state="pause"]');
    assert.equal(await page.innerText("#signalTitle"), "战斗暂停");
    const selection = await page.textContent("#sel");
    await page.keyboard.press("f");
    assert.equal(await page.textContent("#sel"), selection);
    await page.click("#signalAction");
    await page.waitForSelector("#msg", { state: "hidden" });
    await page.click("#pause");
    await page.waitForSelector("#msg");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#msg", { state: "hidden" });
    await page.click("#expand");
    await page.waitForSelector("#expand", { state: "hidden" });
    await page.click("#vehicles");
    assert.match(await page.textContent('[data-k="33"]'), /豹2/);
    await page.click("#menuReturn");
    await page.click("#openSettings");
    await page.selectOption("#resolution", "0.7");
    await page.uncheck("#intro");
    await page.uncheck("#shadows");
    await page.uncheck("#edge");
    await page.locator("#effects").press("Home");
    await page.locator("#music").press("ArrowRight");
    await page.locator("#master").press("ArrowLeft");
    await page.locator("#radio").press("ArrowLeft");
    assert.equal(
      await page.locator("body>canvas:not(#overlay)").evaluate((c) => c.width),
      Math.floor((1280 - 226) * 0.7),
    );
    await page.keyboard.press("Escape");
    await page.waitForSelector("#preferences", { state: "hidden" });
    await page.click("#leaveMatch");
    await page.click("#stay");
    assert.equal(await page.isVisible("#msg"), true);
    await page.click("#leaveMatch");
    await page.click("#leaveNow");
    await page.waitForSelector("#menu:not([inert])");
    await page.click("#skirmish");
    assert.equal(await page.textContent("#fundsSummary"), "11,000");
    assert.equal(await page.textContent("#unitsSummary"), "17");
    assert.equal(await page.textContent("#speedSummary"), "1.25×");
    await page.click("#openRules");
    await page.click("#resetRules");
    await page.click("#applyRules");
    assert.equal(await page.textContent("#unitsSummary"), "18");
    assert.equal(await page.isVisible("#editMap"), false);
    await page.click("#go");
    await page.waitForSelector("#menu", { state: "hidden" });
    assert.equal(await page.isVisible("#arrival"), false);
    await page.keyboard.press("Escape");
    await page.click("#openSettings");
    for (const [id, value] of Object.entries({
      master: "79",
      radio: "99",
      music: "61",
      effects: "0",
      resolution: "0.7",
    }))
      assert.equal(await page.inputValue("#" + id), value);
    for (const id of ["intro", "edge", "shadows"])
      assert.equal(await page.isChecked("#" + id), false);
    await page.click("#defaults");
    assert.equal(await page.inputValue("#resolution"), "1");
    assert.equal(await page.isChecked("#intro"), true);
    assert.deepEqual(errors, []);
    console.log(
      "Offline UI, 6 viewports, dialogs, new seats, intro, pause, exit confirmation and saved settings OK",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
