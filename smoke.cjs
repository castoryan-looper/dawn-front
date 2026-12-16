// Offline browser regression. Run npm run build before npm test.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
    });
    const issues = [];
    page.on("pageerror", (e) => issues.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text());
    });
    page.setDefaultTimeout(30000);
    await page.addInitScript(() => {
      // Verify both decoded clips and the mixed output before it reaches the device.
      window.observed = { decoded: 0, voices: 0 };
      const clips = new WeakSet();
      const decode = AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData = function (...args) {
        return decode.apply(this, args).then((b) => {
          clips.add(b);
          window.observed.decoded++;
          return b;
        });
      };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (...args) {
        if (args[0] === this.context.destination) {
          window.meter = this.context.createAnalyser();
          connect.call(this, window.meter);
        }
        return connect.apply(this, args);
      };
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (clips.has(this.buffer)) window.observed.voices++;
        return play.apply(this, args);
      };
      window.peak = () => {
        let samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return Math.max(...samples.map(Math.abs));
      };
    });
    await page.goto(pathToFileURL(path.resolve("play.html")).href);
    await page.click("#inspect");
    const totals = await page.evaluate(() => {
      const names = new Set(),
        sites = new Set(),
        selector = document.querySelector("#switcher");
      for (let f = 0; f < 8; f++) {
        selector.selectedIndex = f;
        selector.dispatchEvent(new Event("change"));
        document.querySelectorAll("#catalog button").forEach((b, i) => {
          b.click();
          (i < 7 ? names : sites).add(
            document.querySelector("#modelName").textContent,
          );
        });
      }
      return [names.size, sites.size];
    });
    assert.deepEqual(totals, [56, 56]);
    await page.click("#exitArchive");
    await page.click("#go");
    await page.waitForSelector("#menu", { state: "hidden" });
    await page.waitForFunction(() => observed.decoded === 6);
    await page.click("#sites");
    const factory = page.locator('[data-k="9"]');
    await factory.click();
    await page.click("#job");
    await page.waitForFunction(() =>
      document.querySelector("#job").textContent.includes("继续"),
    );
    await page.click("#cancelBuild");
    await page.waitForSelector("#construction", { state: "hidden" });
    await factory.click();
    await page.click("#troops");
    assert(await page.isDisabled('[data-k="5"]'));
    await page.click('[data-k="7"]');
    await page.waitForFunction(() =>
      document.querySelector("#count").textContent.includes("6/40"),
    );
    await page.waitForFunction(() =>
      document.querySelector("#job").textContent.includes("部署"),
    );
    await page.waitForFunction(
      () => observed.voices > 2 && window.peak() > 0.001,
    );
    await page.click("#job");
    await page.mouse.click(475, 683);
    await page.waitForSelector("#construction", { state: "hidden" });
    assert(await page.isEnabled('[data-k="5"]'));
    await page.click("#mute");
    await page.waitForFunction(() => window.peak() < 0.0005);
    await page.click("#mute");
    assert.deepEqual(issues, []);
    console.log(
      "Offline OK",
      totals,
      await page.evaluate(() => window.observed),
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
