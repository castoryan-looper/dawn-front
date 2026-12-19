// Reproducible 2v6 CPU and draw-call workload. Chrome with a manual game clock.
const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
withBrowser(async (open) => {
  const p = await open(),
    size = Number(process.env.ARMY || 2048);
  p.setDefaultTimeout(120000);
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(-380));
  });
  await p.selectOption("#region", "38-beijing");
  await p.selectOption("#rivals", "7");
  await p.selectOption("#preset", "solo");
  await p.locator(".teamChoice").nth(0).selectOption("1");
  for (let i = 1; i < 7; i++)
    await p.locator(".teamChoice").nth(i).selectOption("2");
  assert.match(await p.innerText("#matchInfo"), /2v6/);
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const setup = await p.evaluate((size) => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(6.6);
    let n = 0;
    const groups = d.bases.map((b) => []);
    const start = performance.now();
    const kinds = [14, 0, 5, 14, 33, 14, 6, 5, 14, 14, 38, 14];
    for (let s = 0; s < 8; s++) {
      const [x, z] = d.starts[s];
      for (
        let r = 6;
        r < 120 &&
        d.units().length < size &&
        groups[s].length < Math.ceil((size - n) / (8 - s));
        r += 1.55
      ) {
        // Populate rings around all eight bases without placing units in walls.
        const points = Math.round(4 * r);
        for (let i = 0; i < points && d.units().length < size; i++) {
          const pos = d.V(
            x + Math.sin((i * 2 * Math.PI) / points) * r,
            z + Math.cos((i * 2 * Math.PI) / points) * r,
          );
          if (!d.free(pos, 14)) continue;
          const u = d.spawn(
            kinds[groups[s].length % kinds.length],
            s,
            pos.x,
            pos.z,
          );
          u.holdUntil = 1000;
          groups[s].push(u);
          if (groups[s].length >= Math.ceil((size - n) / (8 - s))) break;
        }
      }
      n = d.units().length;
    }
    d.advance(0.35);
    window.armies = groups;
    return [
      d.units().length,
      groups.map((g) => g.length),
      Math.round(performance.now() - start),
    ];
  }, size);
  console.log("setup", JSON.stringify(setup));
  assert(setup[0] >= size - 8);
  const session = await p.context().newCDPSession(p);
  if (process.env.PROFILE) {
    await session.send("Profiler.enable");
    await session.send("Profiler.start");
  }
  for (const stage of ["muster", "march", "engaged"]) {
    const stats = await p.evaluate((stage) => {
      const d = battle;
      if (stage === "march")
        for (const [i, g] of armies.entries()) {
          const [x, z] = d.starts[i];
          for (let j = 0; j < g.length; j += 24)
            d.issueMove(
              g.slice(j, j + 24),
              d.V(x + Math.sin(j + 1) * 17, z + Math.cos(j + 1) * 17),
              null,
              false,
            );
        }
      if (stage === "engaged") {
        const [x, z] = d.starts[0];
        for (let i = 0; i < 100; i++) {
          const a = i * 0.06283;
          const u = d.spawn(
            [0, 5, 14, 33][i % 4],
            2,
            x + 16 * Math.cos(a),
            z + 16 * Math.sin(a),
          );
          u.holdUntil = 999;
        }
      }
      const samples = [];
      for (let i = 0; i < 64; i++) {
        const t = performance.now();
        d.advance(0.05);
        samples.push(performance.now() - t);
      }
      samples.sort((a, b) => a - b);
      return {
        units: d.units().length,
        mean: +(samples.reduce((a, b) => a + b) / samples.length).toFixed(2),
        p50: +samples[32].toFixed(1),
        p95: +samples[60].toFixed(1),
        peak: Math.round(samples.at(-1)),
      };
    }, stage);
    console.log(stage, JSON.stringify(stats));
    if (stage === "muster" && !process.env.NO_DRAW) {
      const report = await p.evaluate(() => {
        const d = battle;
        const [x, z] = d.starts[0];
        d.focus(x, z, 121);
        const units = d.units().filter((u) => u.mount.visible);
        return { visible: units.length, ...d.renderer.info.render };
      });
      console.log("renderer", JSON.stringify(report));
      if (report.visible > 150)
        assert(
          report.calls < report.visible * 2,
          "visible troops should be instanced",
        );

      if (process.env.DAWN_CAPTURE)
        await p.screenshot({
          path: process.env.DAWN_CAPTURE + "-army.jpg",
          quality: 92,
        });
    }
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
        .slice(0, 22),
    );
  }
  const clock = await p.evaluate(() => {
    const d = battle,
      start = d.clock();
    for (let i = 0; i < 24; i++) d.simulate(1 / 60);
    const elapsed = d.clock() - start;
    const [x, z] = d.starts[0];
    d.focus(x, z, 72);
    const near = d.renderer.info.render.calls;
    d.focus(x, z, 34);
    if (!armies[0].some((u) => u.h > 0 && u.mount.visible && u.g.visible))
      throw Error("hidden after zoom");
    const close = d.renderer.info.render.calls;
    // The same airport can receive an ally but may not be used by an enemy.
    // Seats 0 and 7 retain team B, seats 1 through 6 are team C.
    const base = d.spawn(10, 7, x + 8, z + 2);
    const friend = d.spawn(34, 0, x + 7, z + 2),
      foe = d.spawn(34, 2, x + 6, z + 2);
    if (
      d.aviation.landAt([friend, foe], base) !== 1 ||
      friend.airbase !== base ||
      foe.airbase ||
      d.aviation.openBays(base).length !== 3
    )
      throw Error("allied stands");
    d.issueMove([friend], d.V(x + 8, z + 10), null, false);
    if (d.aviation.openBays(base).length !== 4)
      throw Error("aborting approach");
    return { elapsed, near, close };
  });
  assert(Math.abs(clock.elapsed - 0.4) < 0.051);
  console.log("simulation and zoom", JSON.stringify(clock));
  await p.close();
});
