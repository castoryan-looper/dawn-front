// Inspect decoded loops and the final Web Audio mix on the actual offline page.
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
async function run() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: [
      "--enable-unsafe-swiftshader",
      "--autoplay-policy=user-gesture-required",
    ],
  });
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: 1280, height: 720 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const tracks = (window.tracks = []);
      const next = new WeakMap();
      window.radioEnvelope = [];
      const ramp = AudioParam.prototype.setTargetAtTime;
      AudioParam.prototype.setTargetAtTime = function (...args) {
        if (this === tracks[0]?.gains[3]) window.radioEnvelope.push(args[0]);
        return ramp.apply(this, args);
      };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (...args) {
        next.set(this, args[0]);
        if (args[0] === this.context.destination) {
          const meter = this.context.createAnalyser();
          connect.call(this, meter);
          window.peak = () => {
            const data = new Float32Array(meter.fftSize);
            meter.getFloatTimeDomainData(data);
            return Math.max(...data.map(Math.abs));
          };
        }
        return connect.apply(this, args);
      };
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (at, ...rest) {
        if (this.loop && this.buffer?.numberOfChannels === 2) {
          const track = {
            seconds: Math.round(this.buffer.duration),
            at,
            ended: false,
            gains: [],
          };
          for (let node = next.get(this); node; node = next.get(node))
            if (node instanceof GainNode) track.gains.push(node.gain);
          this.addEventListener("ended", () => (track.ended = true));
          tracks.push(track);
        }
        return play.call(this, at, ...rest);
      };
    });
    await page.goto(pathToFileURL(resolve("play.html")).href);
    const wait = (fn) =>
      page.waitForFunction(fn, undefined, { timeout: 16000 });
    await page.click("#hubSettings");
    await wait(() => tracks.length === 1 && peak() > 0.008);
    assert.equal(await page.inputValue("#music"), "60");
    assert.equal(await page.evaluate(() => tracks[0].seconds), 96);
    await page.locator("#radio").press("ArrowLeft");
    // The volume control no longer starts a preview. Wait for the actual
    // commander's greeting before checking ducking and recovery.
    assert.deepEqual(await page.evaluate(()=>radioEnvelope), []);
    assert.equal(await page.locator("#hubMusic").count(), 0);
    await page.locator("#music").press("Home");
    await wait(() => peak() < 0.0001);
    await page.locator("#music").press("End");
    await wait(() => peak() > 0.007);
    await page.click("#closeSettings");
    await page.click("#skirmish");
    await page.selectOption("#region", "01-forest");
    await page.click("#go");
    await page.waitForSelector("#expand");
    await wait(() => tracks.length === 3 && tracks[0].ended && peak() > 0.002);
    assert.deepEqual(
      await page.evaluate(() => tracks.map((row) => row.seconds)),
      [96, 128, 64],
    );
    assert(await page.evaluate(() => tracks[1].at === tracks[2].at));
    await wait(() => radioEnvelope.length>=2);
    const [underSpeech,recovery]=await page.evaluate(()=>radioEnvelope);
    assert(underSpeech<.7 && recovery===1);
    await wait(() => tracks[1].gains[3].value>.95);
    await wait(() => tracks[1].gains[0].value > 1.22);
    console.log("Field gain before master",await page.evaluate(()=>tracks[1].gains[0].value*tracks[1].gains[1].value));
    await page.click("#pause");
    await wait(() => tracks[1].gains[2].value < 0.4);
    await page.click("#openSettings");
    await page.locator("#music").press("Home");
    await wait(() => tracks[1].gains[1].value < 0.001);
    await page.locator("#music").press("End");
    await wait(() => tracks[1].gains[1].value > 0.99);
    await page.click("#closeSettings");
    await page.keyboard.press("p");
    await wait(() => tracks[1].gains[2].value > 0.97);
    await page.click("#mute");
    await wait(() => peak() < 0.0001);
    await page.click("#mute");
    await wait(() => peak() > 0.002);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await wait(() => tracks[1].gains[2].value < 0.01);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await wait(() => tracks[1].gains[2].value > 0.97);
    assert.equal(await page.evaluate(() => tracks.length), 3);
    console.log(
      "Offline menu, settings volume, crossfade, field sync, pause, volume and hidden tab OK",
    );

    // Render an isolated constant percussion signal, so the gain envelope
    // can be checked without dependence on the current bar or a live opponent.
    const src = buildSync({
      entryPoints: ["music.js"],
      bundle: true,
      write: false,
      globalName: "testScore",
    }).outputFiles[0].text;
    await page.addScriptTag({ content: src });
    const gains = await page.evaluate(async () => {
      const rate = 8000;
      const context = new OfflineAudioContext(1, rate * 22, rate);
      let n = 0;
      context.decodeAudioData = async () => {
        const time = ++n === 1 ? 128 : 64;
        const b = context.createBuffer(1, time * rate, rate);
        if (time === 64) b.getChannelData(0).fill(1);
        return b;
      };
      const score = testScore.soundtrack(context, context.destination, {
        march: "",
        surge: "",
      });
      score.scene("battle");
      score.mix(100);
      await new Promise((resolve) => setTimeout(resolve, 0));
      const stops = [1, 1.5, 2, 2.5, 18].map((t) =>
        context.suspend(t).then(() => {
          if (t === 18) score.scene("end");
          else score.contact(0.4);
          return context.resume();
        }),
      );
      const output = await context.startRendering();
      await Promise.all(stops);
      return [0.8, 1.4, 4, 16, 21].map(
        (t) => output.getChannelData(0)[t * rate],
      );
    });
    assert(
      gains[0] === 0 &&
        gains[1] > 0.04 &&
        gains[2] > 0.42 &&
        gains[3] < gains[2]*.05 &&
        gains[4] < 0.001,
      JSON.stringify(gains),
    );
    assert.deepEqual(errors, []);
    console.log("Combat build-up, decay and end OK", gains);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
