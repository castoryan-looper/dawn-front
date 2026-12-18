const fs = require("node:fs"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const manifest = require("./audio/voices.json");
const { nations } = require("./nations.js");
const { sections, availableTo } = require("./rules.js");
const { radios, radioTake } = require("./radio.js");
assert.equal(radios.length, nations.length);
assert.equal(new Set(radios.map((v) => v.id)).size, 24);
const kinds = [
  ...sections.troops,
  ...sections.vehicles,
  ...sections.fleet,
  ...sections.flight,
];
assert.deepEqual(
  kinds.filter((k) => availableTo(1, k)).sort((a, b) => a - b),
  manifest.units,
);
for (const [side, voice] of radios.entries()) {
  if (nations[side].code) assert.equal(voice.id, nations[side].code);
  if (!side) continue;
  const issued = new Set();
  for (const k of manifest.units)
    for (const action of ["select", "move", "attack"]) {
      const call = radioTake(action, k, 0);
      assert(call.cut >= 22 && voice.cuts[call.cut]);
      issued.add(call.cut);
    }
  assert.equal(issued.size, 3 * manifest.units.length);
}
const encoded = Object.fromEntries(
  radios
    .slice(1)
    .map(({ id }) => [
      id,
      fs.readFileSync("audio/net/" + id + ".ogg").toString("base64"),
    ]),
);
const code = require("esbuild").buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents:
      'export {createAudio} from "./sound.js";export {radios} from "./radio.js"',
  },
  globalName: "transceiver",
  bundle: true,
  define: { __AUDIO__: JSON.stringify({ radios: encoded }) },
  write: false,
}).outputFiles[0].text;
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage({ offline: true });
    await page.addScriptTag({ content: code });
    const report = await page.evaluate(async (units) => {
      const ctx = new AudioContext({ sampleRate: 24000 });
      const audio = transceiver.createAudio(ctx);
      let played;
      const real = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) {
        if (this.buffer.duration > 100) played = [this.buffer, a[1], a[2]];
        return real.apply(this, a);
      };
      let total = 0,
        minimum = Infinity,
        routed = 0;
      for (let i = 1; i < transceiver.radios.length; i++) {
        const voice = transceiver.radios[i],
          buf = await audio.loadRadio(i);
        if (!buf) throw Error("decode " + voice.id);
        const data = buf.getChannelData(0);
        let end = 0;
        for (const [offset, seconds] of voice.cuts) {
          if (
            offset < end ||
            offset + seconds > buf.duration + 0.001 ||
            seconds < 0.08
          )
            throw Error("duration " + voice.id + " " + offset);
          end = offset + seconds;
          let power = 0,
            peaks = 0;
          const part = data.subarray(
            Math.round(offset * buf.sampleRate),
            Math.round(end * buf.sampleRate),
          );
          for (const x of part) {
            power += x * x;
            if (Math.abs(x) > 0.99) peaks++;
          }
          const rms = Math.sqrt(power / part.length);
          minimum = Math.min(minimum, rms);
          if (!(rms > 0.015) || peaks > part.length / 100)
            throw Error("energy " + voice.id + " " + offset);
          total++;
        }
        const routes = units.flatMap((k, role) =>
          ["select", "move", "attack"].map((action, step) => [
            action,
            k,
            22 + role * 3 + step,
          ]),
        );
        for (const [action, first] of [
          ["select", 0],
          ["move", 3],
          ["attack", 6],
        ]) {
          routes.push(
            [action, 0, first + 1],
            [action, 0, first + 2],
            [action, 0, first],
          );
        }
        routes.push(
          ["guard", 0, 9],
          ["guard", 0, 10],
          ["contact", -1, 11],
          ["base", -1, 12],
          ["ready", 33, 13],
          ["open", -1, 14],
          ["victory", -1, 15],
          ["defeat", -1, 16],
          ["skill", 14, 17],
          ["special", 51, 18],
          ["special", 52, 19],
          ["special", 52, 20],
          ["special", 53, 21],
        );
        if (new Set(routes.map((r) => r[2])).size !== voice.cuts.length)
          throw Error("missing cuts");
        for (const [a, k, cut] of routes) {
          played = null;
          const result = audio.acknowledge(
            k < 0 ? [] : [{ k, dived: cut === 19 }],
            a,
            i,
          );
          await Promise.resolve();
          if (
            !result ||
            played?.[0] !== buf ||
            played[1] !== voice.cuts[cut][0] ||
            played[2] !== voice.cuts[cut][1]
          )
            throw Error(voice.id + " routing " + a + " " + k);
          routed++;
        }
      }
      await ctx.close();
      return { packs: transceiver.radios.length - 1, total, minimum, routed };
    }, manifest.units);
    assert.equal(report.total, 3059);
    assert.equal(report.routed, 3059);
    console.log(
      "All non-Mandarin packs decoded, playable, non-silent, routed",
      report,
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
