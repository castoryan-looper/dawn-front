const { withBrowser } = require("./test-battle.cjs");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { capabilities } = require("./unit-panel.js");
const { role, designation, catalog } = require("./roster.js");
const { compatible, availableTo } = require("./rules.js");
const { skillFor, multiplier } = require("./balance.js");
const { equipment } = require("./equipment.js");
const { nations } = require("./nations.js");
const { activate } = require("./tactics.js");
const { canEngage } = require("./maritime.js");
const { Vector3 } = require("three");
for (const f of nations.keys())
  for (const k of catalog) {
    if (!availableTo(f, k)) continue;
    const c = capabilities(f, k);
    assert(designation(f, k) && role(f, k));
    assert.equal(c.aa, c.attacks ? multiplier(k, 1, f) : 0);
    if (c.range) assert(canEngage({ k, fit: c.fit }, { k: 52, dived: true }));
    if (k >= 55 && k <= 58) assert(skillFor(f, k));
    if (k === 59) assert(c.attacks && c.aa === 0);
  }
for (const f of nations.keys())
  assert.notEqual(designation(f, 51), designation(f, 55));
assert.equal(designation(0, 36), "075 型");
assert.equal(role(1, 36), "战列舰");
assert.equal(capabilities(0, 51).rows[1][1], 12);
assert.equal(capabilities(0, 54).range, 15);
assert.equal(capabilities(0, 55).range, 0);
assert(!compatible(55, 14) && !compatible(55, 23) && compatible(55, 35));
assert(
  !compatible(57, 7) &&
    compatible(57, 15) &&
    compatible(58, 3) &&
    compatible(58, 33),
);
assert(
  compatible(56, 23) &&
    compatible(56, 18) &&
    compatible(56, 34) &&
    !compatible(56, 14),
);
console.log(
  "All faction names, damage classes, weapon rows and support filters OK",
);
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 240));
  });
  const out = process.env.DAWN_CAPTURE;
  const capture = async (name, selector) => {
    if (!out) return;
    fs.mkdirSync(out, { recursive: true });
    await p.waitForTimeout(250);
    await (selector ? p.locator(selector) : p).screenshot({
      path: path.join(out, name + ".jpg"),
      quality: 95,
    });
  };
  await p.setViewportSize({ width: 1440, height: 945 });
  await p.click("#inspect");
  await p.waitForSelector("#archive[open] #catalog button");
  const view = async (k) => {
    await p.locator("#catalog button").nth(catalog.indexOf(k)).click();
    await p.mouse.move(20, 20);
  };
  await view(36);
  const box = await p.locator("#stage").boundingBox();
  await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.54);
  await p.mouse.down();
  await p.mouse.move(
    box.x + box.width * 0.5 - 143,
    box.y + box.height * 0.54 + 17,
    { steps: 5 },
  );
  await p.mouse.up();
  await capture("assault", "#archive");
  await view(51);
  await capture("catalog", "#archive");
  await p.click("#exitArchive");
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(2.3);
    d.spawn(18, 0, -30, 18);
    d.spawn(12, 0, -45, -16);
    if (
      d.produce(55, 0) ||
      d.produce(56, 0) ||
      d.produce(57, 0) ||
      d.produce(58, 0)
    )
      throw Error("prerequisites");
    for (const [i, k] of [17, 9, 13, 10, 19, 47, 8].entries())
      d.spawn(k, 0, -44 + i * 5, -10);
    window.deckship = d.spawn(36, 0, -10, 25);
    window.escort = d.spawn(51, 0, -4, 20);
    d.spawn(55, 0, -13, 19);
    d.spawn(56, 0, -4, 27);
    d.spawn(24, 0, -1, 24);
    d.select([]);
    document.getElementById("fleet").click();
    d.focus(-8, 23, 24.5);
    d.render();
  });
  const hover = async (k) => {
    await p.locator('#build [data-k="' + k + '"]').hover();
    await p.waitForSelector("#cardHint");
  };
  await hover(51);
  assert.deepEqual(
    await p.locator("#cardHint .metrics strong").allTextContents(),
    ["89.9", "76", "12 格"],
  );
  assert(
    await p
      .locator("#cardHint img.recognition")
      .evaluate((img) => img.complete && img.naturalWidth === 224),
  );
  await capture("fleet");
  await capture("spec", "#cardHint");
  await p.evaluate(() => {
    const language = document.querySelector("#language");
    language.value = "en";
    language.dispatchEvent(new Event("change"));
    document
      .querySelector('#build [data-k="51"]')
      .dispatchEvent(new MouseEvent("mouseenter"));
  });
  await capture("english", "#cardHint");
  await p.evaluate(() => {
    const language = document.querySelector("#language");
    language.value = "zh-CN";
    language.dispatchEvent(new Event("change"));
  });
  await hover(55);
  assert.deepEqual(
    await p.locator("#cardHint .metrics strong").allTextContents(),
    ["79.7", "31", "—"],
  );
  await hover(56);
  await capture("tender", "#cardHint");
  await p.setViewportSize({ width: 1100, height: 540 });
  for (const lang of ["en", "ru", "ko", "es", "ja", "zh-TW", "zh-CN"]) {
    const issues = await p.evaluate(async (lang) => {
      const el = document.getElementById("language");
      el.value = lang;
      el.dispatchEvent(new Event("change"));
      const hint = document.getElementById("cardHint"),
        issues = [];
      for (const k of [23, 24, 51, 52, 54, 55, 56, 36, 37]) {
        const b = document.querySelector('#build [data-k="' + k + '"]');
        b.dispatchEvent(new MouseEvent("mouseenter"));
        await new Promise((resolve) => queueMicrotask(resolve));
        const rect = hint.getBoundingClientRect();
        if (
          rect.bottom > innerHeight ||
          rect.top < 0 ||
          rect.left < 0 ||
          rect.width < 200
        )
          issues.push([lang, k, rect.toJSON()]);
        if (["en", "ru", "ko", "es"].includes(lang)) {
          const missed = hint.textContent.match(/[\u3400-\u9fff]+/g);
          if (missed) issues.push([lang, k, missed]);
        }
        b.dispatchEvent(new MouseEvent("mouseleave"));
      }
      return issues;
    }, lang);
    assert.deepEqual(issues, []);
  }
  await p.setViewportSize({ width: 1440, height: 945 });
  await p.click("#vehicles");
  await p.evaluate(() => battle.render());
  await hover(58);
  await capture("rescue");
  await p.mouse.move(300, 320);
  const result = await p.evaluate(() => {
    const d = battle,
      h = deckship;
    d.select([escort]);
    d.render();
    const target = d.spawn(5, 1, 1, 9);
    const log = [],
      test = {
        launch(a, b, n, start) {
          log.push([n, start.y]);
        },
        flyby() {
          throw Error("jet wash on rotorcraft");
        },
      };
    const positions = [0, 1].map((i) =>
      h.shell.getObjectByName("deck" + i).position.clone(),
    );
    d.scramble(h, target, h.a[6], 0);
    for (let t = 0; t < 3.5; t += 0.05) d.updateWing(h, t, test);
    return [
      log.length,
      log.reduce((s, [v]) => s + v, 0),
      log.every(([, y]) => y > 1.7),
      positions.every((p, i) =>
        p.equals(h.shell.getObjectByName("deck" + i).position),
      ),
      !!h.sortie,
    ];
  });
  assert.deepEqual(result, [4, 300, true, true, false]);
  await p.click("#inspectSelection");
  await p.evaluate(() => battle.render());
  await p.waitForSelector("#inspector .metrics");
  await capture("selected", "#production");
  const aids = await p.evaluate(() => {
    const d = battle;
    for (const k of [55, 56, 57, 58])
      if (!d.produce(k, 0)) throw Error("production " + k);
    const care = d.spawn(57, 0, -5, -21),
      med = [];
    for (let i = 0; i < 5; i++) {
      const a = d.spawn(14, 0, -5 + i, -20);
      a.h = 20 + i;
      med.push(a);
    }
    const truck = d.spawn(7, 0, -5, -22);
    truck.h = 60;
    const adversary = d.spawn(14, 1, -4, -22);
    adversary.h = 30;
    adversary.cd = 99;
    care.cd = 0;
    d.advance(0.05);
    const n = med.filter((a) => a.h > 25).length;
    d.mining.cast(care);
    const pulse = med.every((a) => a.h >= 65);
    return [n, pulse, truck.h, adversary.h <= 30];
  });
  assert.deepEqual(aids, [3, true, 60, true]);
  assert.deepEqual(errors, []);
  console.log(
    "Dossiers, live inspector, 075 sorties, factory gates, triage and field care OK",
  );
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
