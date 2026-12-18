// Exercise the same synthesized reply pack as the offline build in a real AudioContext.
const fs = require("node:fs");
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");

async function run() {
  const bundle = buildSync({
    stdin: {
      contents:
        'export {createAudio} from "./sound.js"; export {sections} from "./rules.js";',
      resolveDir: process.cwd(),
    },
    globalName: "radioTest",
    bundle: true,
    define: {
      __AUDIO__: JSON.stringify({
        command: fs.readFileSync("audio/command.wav").toString("base64"),
        radio: fs.readFileSync("audio/radio.wav").toString("base64"),
      }),
    },
    write: false,
  });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const report = await page.evaluate(
      async ({ texts, regions, more }) => {
        const check = (v, msg) => {
          if (!v) throw new Error(msg);
        };
        const heard = [];
        const play = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (this.buffer.duration > 60)
            heard.push([this.buffer, args[1], args[2]]);
          return play.apply(this, args);
        };
        const sound = radioTest.createAudio();
        const { troops, vehicles, fleet, flight } = radioTest.sections;
        const kinds = [...troops, ...vehicles, ...fleet, ...flight].filter(
          (k) => k <= 32,
        );
        const unique = new Set();
        for (const k of kinds) {
          for (let i = 0; i < 3; i++) {
            const [who, line] = sound.acknowledge([{ k }, { k }]);
            check(who === k && line === texts[k][2 + i], "wrong caption " + k);
            unique.add(line);
            // Also exercise the first request while decoding is still in progress.
            for (let j = 0; j < 500 && !heard.length; ++j)
              await new Promise((r) => setTimeout(r, 5));
            check(heard.length === 1, "expected one reply " + k);
            const [clip, offset, length] = heard.shift();
            const [start, seconds] = regions[k][i];
            check(
              offset === start &&
                length === seconds &&
                start >= 0 &&
                seconds > 0 &&
                start + seconds <= clip.duration + 0.001,
              "clip bounds " + k,
            );
            const a = clip
              .getChannelData(0)
              .subarray(
                Math.round(start * clip.sampleRate),
                Math.round((start + seconds) * clip.sampleRate),
              );
            let energy = 0;
            for (const v of a) energy += v * v;
            check(energy / a.length > 0.00001, "silent clip " + k);
          }
        }
        check(unique.size === kinds.length * 3, "duplicate lines");
        let extra = 0;
        for (const [action, units] of Object.entries(more))
          for (const [id, lines] of Object.entries(units)) {
            for (const [text, at, len] of lines) {
              const [kind, caption] = sound.acknowledge(
                id === "all" ? [] : [{ k: +id }],
                action,
              );
              for (let i = 0; i < 200 && !heard.length; i++)
                await new Promise((r) => setTimeout(r, 5));
              check(
                heard.length === 1 &&
                  caption === text &&
                  kind === (id === "all" ? -1 : +id),
                "command " + text,
              );
              const [clip, offset, length] = heard.shift();
              check(
                offset === at &&
                  length === len &&
                  at + len <= clip.duration + 0.001,
                "clip bounds " + text,
              );
              const samples = clip
                .getChannelData(0)
                .subarray(
                  Math.round(at * clip.sampleRate),
                  Math.round((at + len) * clip.sampleRate),
                );
              check(
                samples.some((v) => Math.abs(v) > 0.1),
                "silent " + text,
              );
              extra++;
            }
          }
        for (const dived of [false, true, false, true]) {
          const line = sound.acknowledge([{ k: 52, dived }], "special", 0);
          check(line[1].includes(dived ? "下潜" : "上浮"), "submarine voice");
        }
        heard.length = 0;
        const mixed = [{ k: 0 }, { k: 14 }, { k: 0 }, { k: 1 }];
        const turns = new Set();
        for (let i = 0; i < 3; i++)
          turns.add(sound.acknowledge(mixed.reverse())[0]);
        check(turns.size === 3, "formation rotation");
        sound.toggle();
        const muted = sound.acknowledge([{ k: 32 }]);
        await new Promise((r) => setTimeout(r, 10));
        check(
          !heard.length && muted[0] === 32 && muted[1] === texts[32][2],
          "mute and captions",
        );
        return {
          kinds: Object.keys(more.select).length,
          clips: unique.size + extra,
          rotation: turns.size,
          mute: true,
        };
      },
      {
        more: require("./audio/command.json"),
        texts: require("./audio/replies.json"),
        regions: require("./audio/offsets.json"),
      },
    );
    console.log("Radio OK", report);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
