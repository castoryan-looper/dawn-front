// Manual-clock CPU benchmark for 2v6. Real Chrome, no GPU timing assumptions.
const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(120000);
  await p.selectOption("#region", process.env.SECTOR || "34-dunkirk");
  await p.selectOption("#rivals", "7");
  await p.selectOption("#preset", "solo");
  await p.locator(".teamChoice").nth(0).selectOption("1");
  for (let i = 1; i < 7; i++)
    await p.locator(".teamChoice").nth(i).selectOption("2");
  const teams = await p.innerText("#matchInfo");
  console.log(teams);
  assert.match(teams, /2v6/);
  await p.click("#openRules");
  await p.locator("#startUnits").press("End");
  await p.click("#applyRules");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  await p.evaluate(() => {
    battle.expand(battle.bases[0]);
    battle.advance(3);
  });
  const session = await p.context().newCDPSession(p);
  if (process.env.PROFILE) {
    await session.send("Profiler.enable");
    await session.send("Profiler.start");
  }
  for (const phase of ["opening", "columns", "combat"]) {
    const result = await p.evaluate((phase) => {
      const d = battle;
      const start = performance.now();
      if (phase === "columns") {
        const troops = d
          .units()
          .filter((u) => u.s === 0 && u.k !== 3 && u.k !== 28 && u.a[4] > 0);
        d.issueMove(troops, d.bases[2].pos, null, false);
      }
      if (phase === "combat") {
        const [x, z] = d.starts[0];
        for (let i = 0; i < 64; i++)
          d.spawn(
            [0, 5, 6, 14][i % 4],
            i % 2 ? 0 : 2,
            x + Math.floor(i / 8) * 1.7 - 6,
            z + (i % 2 ? 1 : -1) * (7 + (i % 8)),
          );
      }
      if (phase === "columns") d.advance(0.05);
      const orderMs =
        phase === "columns" ? Math.round(performance.now() - start) : 0;
      const samples = [];
      for (let i = 0; i < 120; i++) {
        const s = performance.now();
        d.advance(0.05);
        samples.push(performance.now() - s);
      }
      samples.sort((a, b) => a - b);
      const cpu = Math.round(samples.reduce((a, b) => a + b, 0));
      return {
        phase,
        orderMs,
        units: d.units().length,
        cpu,
        p50: samples[60],
        p95: samples[114],
        max: samples.at(-1),
      };
    }, phase);
    console.log(JSON.stringify(result));
  }
  if (process.env.PROFILE) {
    const { profile } = await session.send("Profiler.stop");
    const totals = {};
    for (const n of profile.nodes) {
      const k = n.callFrame.functionName + " " + n.callFrame.lineNumber;
      totals[k] = (totals[k] || 0) + n.hitCount;
    }
    console.log(
      Object.entries(totals)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30),
    );
  }
  await p.close();
});
