const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");

// Observe calls in an offline skirmish. The test battle intentionally has no
// recordings. The full decode, playback and subtitle tests live in voice-test.
withBrowser(async (open) => {
  const page = await open();
  await page.click("#go");
  await page.waitForFunction(() => window.battle);
  const result = await page.evaluate(() => {
    const d = battle;
    const [x, z] = d.starts[0];
    const a = d.spawn(14, 0, x + 3, z + 3);
    const b = d.spawn(33, 0, x + 2, z + 1);
    const c = d.spawn(14, 1, x + 150, z + 110);
    const calls = [];
    let now = performance.now() + 15000;
    const original = performance.now.bind(performance);
    performance.now = () => now;
    d.sound.acknowledge = (group, action) => {
      calls.push([group[0]?.k, action]);
      return [group[0]?.k ?? -1, action, 0.54];
    };
    d.render();
    c.h *= 0.22;
    d.render();
    const enemyReports = calls.length;
    a.h *= 0.86;
    d.render();
    const subtitle = document.getElementById("reply").textContent;
    a.h *= 0.8;
    b.h *= 0.86;
    d.render();
    const flood = calls.length;
    d.speak([a], "attack", 3);
    now += 600;
    d.speak([a], "move", 3);
    now += 2800;
    d.advance(6.4);
    b.h = b.a[3] * 0.23;
    d.render();
    now += 3600;
    d.speak([a], "move", 3);
    performance.now = original;
    return { calls, subtitle, flood, enemyReports };
  });
  assert.equal(result.enemyReports, 0);
  assert.equal(result.flood, 1);
  assert(result.subtitle.includes("hit"));
  assert.deepEqual(
    result.calls.filter((c) =>
      ["hit", "critical", "evade", "move", "returnFire"].includes(c[1]),
    ),
    [
      [14, "hit"],
      [14, "returnFire"],
      [14, "evade"],
      [33, "critical"],
      [14, "move"],
    ],
  );
  console.log(
    "Battle reports, combat orders, cooldown, quiet recovery and enemy silence OK",
  );
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
