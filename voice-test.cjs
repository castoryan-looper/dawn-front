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
const cast = require("./audio/cast.json");
assert.deepEqual(cast.units, manifest.units);
assert.deepEqual(cast.roles, manifest.roles);
const routes = [];
for (const [side, voice] of radios.entries()) {
  if (nations[side].code) assert.equal(voice.id, nations[side].code);
  assert.equal(voice.tag, cast.sides[side].tag);
  assert.equal(new Set(voice.actor).size, 10);
  const units = kinds
    .filter((k) => availableTo(side, k) && cast.units.includes(k))
    .sort((a, b) => a - b);
  assert.deepEqual(units, manifest.units.slice(0, side ? 37 : 38));
  assert.equal(voice.roleStart, manifest.network.length + 3 * units.length);
  const seen = new Map();
  const route = (action, k, turn, cut, dived = false) => {
    const call = radioTake(action, k, turn, { k, dived }, side);
    assert(call?.caption && voice.cuts[cut], voice.id + " " + k + " " + action);
    assert.equal(call.cut, cut);
    assert.equal(call.role, k < 0 ? 9 : cast.roles[cast.units.indexOf(k)]);
    if (["hit", "critical", "returnFire", "evade", "base"].includes(action))
      assert(call.urgent);
    if (!seen.has(cut)) seen.set(cut, [action, k, cut, dived]);
  };
  ["contact", "base", "ready", "open", "victory", "defeat"].forEach((a, n) =>
    route(a, -1, 0, n),
  );
  route("special", 52, 0, 6, true);
  route("special", 52, 1, 7, false);
  route("special", 53, 0, 8);
  route("special", side ? 51 : 54, 0, 9);
  const playback = [...seen.values()];
  for (const [index, k] of units.entries()) {
    const first =
      voice.roleStart + cast.roles[index] * manifest.personal.length;
    for (const [n, action] of ["select", "move", "attack"].entries()) {
      const named = manifest.network.length + index * 3 + n;
      if (k === 36 && !side) {
        assert.notEqual(radioTake(action, k, 0, null, side).cut, named);
      } else route(action, k, 0, named);
      route(action, k, 1, first + n * 2);
      route(action, k, 2, first + n * 2 + 1);
      if ([14, 33, 34, 52].includes(k))
        playback.push(
          [action, k, named],
          [action, k, first + n * 2],
          [action, k, first + n * 2 + 1],
        );
    }
    const actions = [
      "guard",
      "guard",
      "contact",
      "skill",
      "special",
      "hit",
      "critical",
      "evade",
      "returnFire",
    ];
    for (const [j, a] of actions.entries()) {
      if ((a === "skill" || a === "special") && (k >= 52 || (k === 51 && side)))
        continue;
      route(a, k, j === 1 ? 1 : 0, first + 6 + j);
      if (k === 14) playback.push([a, k, first + 6 + j]);
    }
  }
  // The three historical Chinese battleship calls are intentionally retired.
  assert.equal(seen.size, voice.cuts.length - (side === 0 ? 3 : 0));
  for (const k of [55, 56, 57, 58])
    for (const action of ["select", "move", "attack", "special", "hit"]) {
      const call = radioTake(action, k, 0, null, side);
      assert(call?.caption && voice.cuts[call.cut]);
      if (action !== "special") assert(call.cut >= voice.roleStart);
    }
  if (side) assert.equal(radioTake("attack", 54, 0, null, side), undefined);
  routes.push(playback);
}
const encoded = Object.fromEntries(
  radios.map(({ id }) => [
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
    const report = await page.evaluate(async (checks) => {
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
      for (let i = 0; i < transceiver.radios.length; i++) {
        const voice = transceiver.radios[i],
          buf = await audio.bindFaction(i);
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
        for (const [a, k, cut, dived] of checks[i]) {
          played = null;
          const result = audio.acknowledge(k < 0 ? [] : [{ k, dived }], a);
          await Promise.resolve();
          if (
            !result ||
            played?.[0] !== buf ||
            played[1] !== voice.cuts[cut][0] ||
            played[2] !== voice.cuts[cut][1]
          )
            throw Error(
              voice.id +
                " routing " +
                a +
                " " +
                k +
                " cut " +
                cut +
                " got " +
                played?.[1],
            );
          routed++;
        }
      }
      const squad = [{ k: 14 }, { k: 33 }];
      if (
        audio.acknowledge(squad, "move")[0] !== 14 ||
        audio.acknowledge(squad, "move")[0] !== 33
      )
        throw Error("mixed crew");
      audio.toggle();
      played = null;
      if (!audio.acknowledge(squad, "attack")[1]) throw Error("caption");
      await Promise.resolve();
      if (played) throw Error("mute");
      await ctx.close();
      return { packs: transceiver.radios.length, total, minimum, routed };
    }, routes);
    assert.equal(report.total, 6147);
    assert.equal(report.routed, routes.flat().length);
    console.log(
      "All cuts decoded, non-silent and addressable. Web Audio playback checks",
      report,
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
