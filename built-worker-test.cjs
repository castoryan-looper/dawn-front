// Exercise the actual built script and automatic threshold, without a test
// clock or simulation hooks. Also usable against a local LAN server URL.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
async function verify() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.report = { count: 0, completed: 0, ready: false };
      window.Worker = class extends Worker {
        constructor(url, options) {
          super(url, options);
          if (options?.name === "Dawn Front combat") {
            this.addEventListener("message", ({ data }) => {
              if (data.ready) report.ready = true;
              else if (data.data instanceof Float64Array) report.completed++;
            });
          }
        }
        postMessage(message, transfer) {
          if (message.count) report.count = message.count;
          return super.postMessage(message, transfer);
        }
      };
    });
    await page.goto(process.env.DAWN_URL || pathToFileURL("play.html").href);
    await page.click("#skirmish");
    await page.selectOption("#region", "34-dunkirk");
    await page.selectOption("#rivals", "7");
    await page.selectOption("#preset", "solo");
    await page.locator(".teamChoice").nth(0).selectOption("1");
    for (let i = 1; i < 7; i++)
      await page.locator(".teamChoice").nth(i).selectOption("2");
    assert.match(await page.innerText("#matchInfo"), /2v6/);
    await page.click("#openRules");
    await page.locator("#startUnits").press("End");
    await page.click("#applyRules");
    await page.click("#go");
    await page.waitForFunction(() => report.completed >= 30);
    const result = await page.evaluate(() => window.report);
    console.log("Built edition, 2v6, real time", result);
    assert(result.ready && result.count >= 256);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
verify().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
