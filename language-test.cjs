// Run the embedded release with the network disabled. Exercise both menu and in-match switching.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const { factions, units } = require("./audio/voices.json");
const labels = require("./locales/labels.json");
const languages = ["zh-CN", "zh-TW", "en", "ja", "ko", "ru", "es"];
const languageNames = [
  "简体中文",
  "繁體中文",
  "English",
  "日本語",
  "한국어",
  "Русский",
  "Español",
];
const han = /[\u3400-\u9fff]/;
async function run() {
  for (const [key, v] of Object.entries(labels)) {
    assert.equal(v.length, 5, key);
    assert(
      v.every((s, i) => s && (i === 1 || !han.test(s))),
      key,
    );
  }
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: 1366, height: 768 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.addInitScript(() => {
      window.voices = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer.duration > 60 && args.length === 3)
          window.voices.push(args.slice(1));
        return start.apply(this, args);
      };
    });
    await page.goto(pathToFileURL(path.resolve("play.html")).href);
    await page.waitForSelector("#menu:not([inert])");
    const select = (id, value) => page.selectOption("#" + id, String(value));
    const visibleText = (id) => page.locator("#" + id).innerText();
    const set = async (lang, menu = "hubLanguage") => {
      await select(menu, lang);
      assert.equal(
        await page.evaluate(() => document.documentElement.lang),
        lang,
      );
      assert.equal(await page.inputValue("#language"), lang);
    };
    const checkFits = async (query) => {
      const broken = await page
        .locator(query)
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3,
            )
            .map((el) => [
              el.id,
              el.textContent.trim().slice(0, 28),
              el.scrollWidth,
              el.clientWidth,
            ]),
        );
      assert.deepEqual(broken, []);
    };
    assert.deepEqual(
      await page.locator("#hubLanguage option").allTextContents(),
      languageNames,
    );
    for (const [i, lang] of languages.entries()) {
      await set(lang);
      const label = (await visibleText("skirmish")).split("\n")[0];
      assert.equal(label, ["遭遇战", "遭遇戰", ...labels["遭遇战"]][i]);
      await checkFits("#frontModes button");
      await page.click("#hubSettings");
      assert.deepEqual(
        await page.locator("#language option").allTextContents(),
        languageNames,
      );
      await checkFits("#preferences,#previewVoice,#closeSettings");
      await page.click("#closeSettings");
    }
    await set("en");
    await page.click("#hubSettings");
    await page.uncheck("#opening");
    await page.uncheck("#intro");
    await page.reload();
    await page.waitForSelector("#menu:not([inert])");
    assert.equal(await page.inputValue("#hubLanguage"), "en");
    await page.click("#hubSettings");
    assert.equal(await page.locator("#voiceSide option").count(), 24);
    for (const [i, f] of factions.entries()) {
      await select("voiceSide", i);
      assert(
        (await page.textContent("#voiceSide option:checked")).endsWith(f.label),
      );
      await page.evaluate(() => {
        window.voices.length = 0;
      });
      await page.click("#previewVoice");
      await page.waitForFunction(() => window.voices.length > 0, null, {
        timeout: 6000,
      });
      if (i)
        assert.deepEqual(
          await page.evaluate(() => window.voices.at(-1)),
          f.cuts[22 + units.indexOf(33) * 3 + 1],
          f.id,
        );
    }
    await page.click("#closeSettings");
    await page.click("#skirmish");
    assert.equal(await page.textContent("#sideCard strong"), "China");
    await page.click("#openTheaters");
    await page.fill("#findTheater", "Midway");
    assert.equal(await page.locator("#atlasGrid button:visible").count(), 1);
    await page.press("#findTheater", "Enter");
    assert(
      (await page.textContent("#region option:checked")).includes("Midway"),
    );
    await page.click("#sideCard");
    await checkFits("#flagList button");
    await page.locator("#flagList button").nth(2).click();
    assert.equal(await page.textContent("#sideCard strong"), "Russia");
    await page.selectOption("#region", "01-forest");
    await page.evaluate(() => {
      window.voices.length = 0;
    });
    await page.click("#go");
    await page.waitForSelector("#expand");
    await page.waitForFunction(
      ([offset, duration]) =>
        window.voices.some(([a, b]) => a === offset && b === duration),
      factions[2].cuts[14],
      { timeout: 8000 },
    );
    await page.click("#menuReturn");
    await page.click("#openSettings");
    assert.equal(await page.inputValue("#voiceSide"), "2");
    for (const lang of ["ru", "ko", "es", "zh-CN", "ja", "zh-TW", "en"]) {
      await set(lang, "language");
      assert.equal(await page.inputValue("#voiceSide"), "2");
      await checkFits("#preferences,#previewVoice,#closeSettings");
    }
    await page.click("#closeSettings");
    await page.keyboard.press("Escape");
    await page.click("#expand");
    await page.click("#vehicles");
    assert(!han.test(await visibleText("vehicles")));
    await checkFits("#production nav button");
    assert.deepEqual(errors, []);
    console.log(
      "Language controls, saved preferences, offline preview routing, atlas, faction, in-match switching and deployment OK",
      languages.length,
      factions.length,
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
