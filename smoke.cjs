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
          // Stereo soundtrack loops are independent from the six mono files and the active faction.
          if (b.numberOfChannels === 1) {
            clips.add(b);
            window.observed.decoded++;
          }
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
        if (clips.has(this.buffer) && this.buffer.duration > 60)
          window.observed.radio = true;
        return play.apply(this, args);
      };
      window.peak = () => {
        let samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return Math.max(...samples.map(Math.abs));
      };
    });
    await page.goto(pathToFileURL(path.resolve("play.html")).href);
    await page.selectOption("#hubLanguage", "zh-CN");
    await page.click("#skirmish");
    await page.selectOption("#region", "04-omaha");
    await page.click("#sideCard");
    assert.equal(await page.locator("#flagList .flag").count(), 24);
    await page.locator("#flagList button").nth(1).click();
    assert.equal(await page.locator("#foeCard strong").innerText(), "中国");
    await page.click("#foeCard");
    await page.locator("#flagList button").nth(1).click();
    await page.selectOption("#rivals", "7");
    assert.equal(await page.locator("#lobbyRows .flag").count(), 8);
    await page.click("#mapTools");
    await page.click("#editMap");
    await page.fill("#mapName", "测试副本");
    const box = await page.locator("#layoutChart").boundingBox();
    await page.mouse.click(
      box.x + box.width * 0.167,
      box.y + box.height * 0.604,
      { button: "right" },
    );
    assert.match(await page.locator("#counts").innerText(), /7 个基地/);
    await page.click("#undoPoint");
    assert.match(await page.locator("#counts").innerText(), /8 个基地/);
    await page.click("#saveLayout");
    const download = page.waitForEvent("download");
    await page.click("#mapTools");
    await page.click("#exportMap");
    const file = await (await download).path();
    const data = JSON.parse(require("node:fs").readFileSync(file, "utf8"));
    assert.equal(data.name, "测试副本");
    data.name = "导入成功";
    const upload = () =>
      page.setInputFiles("#mapFile", {
        name: "sample.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
    await upload();
    await page.waitForFunction(
      () => document.getElementById("place").textContent === "导入成功",
    );
    data.spawns.push([0, 0]);
    await upload();
    await page.waitForFunction(() =>
      document.getElementById("mapNote").textContent.includes("导入失败"),
    );
    await page.click("#inspect");
    const { sections } = require("./rules.js");
    const totals = await page.evaluate((structures) => {
      const names = [],
        sites = [],
        selector = document.querySelector("#switcher");
      for (let f = 0; f < 8; f++) {
        selector.selectedIndex = f;
        selector.dispatchEvent(new Event("change"));
        document
          .querySelectorAll("#catalog button:not([hidden])")
          .forEach((b) => {
            b.click();
            (structures.includes(Number(b.dataset.kind)) ? sites : names).push(
              document.querySelector("#modelName").textContent,
            );
          });
      }
      return [names.filter(Boolean).length, sites.filter(Boolean).length];
    }, [3, ...sections.sites, ...sections.defense]);
    assert.deepEqual(totals, [42 + 7 * 41, 8 * 18]);
    await page.click("#exitArchive");
    assert.equal(await page.locator("#rivals option").count(), 7);
    await page.selectOption("#region", "01-forest");
    await page.click("#go");
    await page.waitForSelector("#menu", { state: "hidden" });
    await page.waitForSelector("#arrival", { state: "hidden" });
    await page.waitForFunction(() => observed.decoded === 7);

    assert.equal(await page.locator("#mode").count(), 0);
    assert.match(await page.locator("#hp").innerText(), /未知/);
    const clickKind = (k) => page.click('[data-k="' + k + '"]');
    const enabled = (k) => page.isEnabled('[data-k="' + k + '"]');
    const ready = () =>
      page.waitForFunction(() =>
        document.querySelector("#job").textContent.includes("部署"),
      );
    const deploy = async (x, y) => {
      await ready();
      await page.click("#job");
      await page.mouse.click(x, y);
      await page.waitForSelector("#construction", { state: "hidden" });
    };
    assert(!(await enabled(12)));
    assert(await page.isVisible("#expand"));
    await page.keyboard.press("d");
    await page.waitForSelector("#expand", { state: "hidden" });
    await clickKind(12);
    await deploy(319, 517);
    await clickKind(8);
    await deploy(544, 217);
    await page.waitForFunction(
      () => document.getElementById("miners").textContent === "矿车 1",
    );
    assert.equal(await page.getAttribute("#miners", "aria-keyshortcuts"), "G");
    assert.equal(await page.getAttribute("#miners", "data-key"), "G");
    await page.click("#troops");
    assert(!(await enabled(14)));
    await page.click("#vehicles");
    assert(!(await enabled(0)));
    await page.click("#sites");
    assert(!(await enabled(18)));
    await clickKind(17);
    await page.click("#job");
    await page.waitForFunction(() =>
      document.querySelector("#job").textContent.includes("继续"),
    );
    await page.click("#cancelBuild");
    await page.waitForSelector("#construction", { state: "hidden" });
    await clickKind(17);
    await deploy(196, 315);
    await page.click("#troops");
    assert(await enabled(14));
    await clickKind(14);
    await page.click("#sites");
    await clickKind(9);
    await page.waitForFunction(
      () => document.querySelector("#count").textContent === "部队 8",
    );
    await deploy(314, 157);
    assert(await enabled(18));
    await page.click("#vehicles");
    assert(await enabled(0));
    assert(!(await enabled(5)));
    await page.click("#defense");
    assert(await enabled(21));
    assert(!(await enabled(22)));
    await page.click("#fleet");
    assert(!(await enabled(23)));
    await page.keyboard.press("f");
    await page.mouse.click(957, 377, { button: "right" });
    await page.waitForFunction(
      () => observed.radio && observed.voices > 0 && window.peak() > 0.001,
    );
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
