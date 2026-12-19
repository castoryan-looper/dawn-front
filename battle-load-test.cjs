// Reproducible 2v6 CPU and draw-call workload. Chrome with a manual game clock.
const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
withBrowser(async (open) => {
  const p = await open(),
    size = Number(process.env.ARMY || 3072);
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
  const profile = process.env.PROFILE && (await p.context().newCDPSession(p));
  if (profile) {
    await profile.send("Profiler.enable");
    await p.exposeFunction("begin", async () => {
      await profile.send("Profiler.start");
    });
  }
  const stats = await p.evaluate(
    async ({ size, local, steps, draw }) => {
      const d = battle,
        group = [],
        fired = new Set(),
        teams = new Set();
      d.expand(d.bases[0]);
      d.advance(6.6);
      const [x, z] = d.starts[0];
      // Interleaved rows, all 8 seats, within weapons range across the front.
      // Keep armour, cadence, movement and damage. Raise HP for sustained contact.
      const cols = Math.ceil(Math.sqrt(size) * 1.2);
      for (let i = 0; i < size * 5 && group.length < size; i++) {
        const a = x + ((i % cols) - cols / 2) * 2.05,
          b = z + (((i / cols) | 0) - cols * 0.46) * 2.05;
        if (!d.free(d.V(a, b), 14)) continue;
        const j = group.length;
        const u = d.spawn([0, 14, 5, 33, 14, 0, 5, 14, 33][j % 9], j % 8, a, b);
        u.h = u.a[3] *= 10;
        u.holdUntil = 1000;
        u.cd = ((j * 17) % 47) * 0.01;
        group.push(u);
      }
      const army = new Set(group);
      let rounds = 0;
      const launch = d.fx.launch;
      d.fx.launch = (u, v, ...args) => {
        if (army.has(u)) {
          fired.add(u);
          teams.add(u.s);
          rounds++;
        }
        return launch(u, v, ...args);
      };
      if (window.begin) await window.begin();
      const samples = [],
        cpu = [],
        worker = [];
      for (let i = 0; i < steps; i++) {
        const start = performance.now();
        let timing;
        if (local) d.advance(0.05);
        else timing = await d.threadStep();
        const ms = performance.now() - start;
        samples.push(ms);
        cpu.push(timing?.main ?? ms);
        worker.push(timing?.worker || 0);
      }
      function percent(list) {
        list.sort((a, b) => a - b);
        return [
          list.reduce((a, b) => a + b, 0) / list.length,
          list[list.length >> 1],
          list[Math.floor(list.length * 0.95)],
          list.at(-1),
        ].map((n) => +n.toFixed(2));
      }
      const result = {
        size: group.length,
        steps,
        shooters: fired.size,
        seats: teams.size,
        rounds,
        damaged: group.filter((u) => u.h < u.a[3]).length,
        main: percent(cpu),
        worker: percent(worker),
        wall: percent(samples),
        thread: d.threadInfo?.(),
      };
      if (draw) {
        result.render = [];
        for (const zoom of [125, 75, 185]) {
          d.focus(x, z, zoom);
          const visible = d.units().filter((u) => u.mount.visible).length;
          const start = performance.now();
          d.render();
          result.render.push({
            zoom,
            visible,
            ms: performance.now() - start,
            ...d.renderer.info.render,
          });
        }
      }
      if (draw) d.focus(x, z, 115);
      return result;
    },
    {
      size,
      draw: !!(process.env.DRAW || process.env.LIVE),
      local: !!process.env.LOCAL,
      steps: Number(process.env.STEPS || 64),
    },
  );
  if (process.env.LIVE) {
    const live = await p.evaluate(async () => {
      const d = battle,
        samples = [],
        start = d.threadInfo().completed;
      const gl = d.renderer.getContext(),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      const gpu = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      let prev = await new Promise(requestAnimationFrame);
      for (let i = 0; i < 105; i++) {
        const now = await new Promise(requestAnimationFrame);
        d.liveFrame(now);
        if (i >= 15) samples.push(now - prev);
        prev = now;
      }
      while (d.threadBusy()) await new Promise((r) => setTimeout(r, 5));
      return {
        gpu,
        steps: d.threadInfo().completed - start,
        fps: +(
          (1000 * samples.length) /
          samples.reduce((a, b) => a + b)
        ).toFixed(1),
        p95: samples.sort((a, b) => a - b)[Math.floor(samples.length * 0.95)],
        remaining: d.units().length,
        thread: d.threadInfo(),
      };
    });
    console.log("real frame clock", live);
    assert(live.steps > 0 && !live.thread.failed);
  }
  if (process.env.DRAW && process.env.DAWN_CAPTURE)
    await p.screenshot({ path: process.env.DAWN_CAPTURE + "-mass.jpg" });
  if (profile) {
    const {
      profile: { nodes },
    } = await profile.send("Profiler.stop");
    const times = {};
    for (const entry of nodes) {
      const key =
        entry.callFrame.functionName || "anon" + entry.callFrame.lineNumber;
      times[key] = (times[key] || 0) + entry.hitCount;
    }
    console.log(
      Object.entries(times)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30)
        .map(([k, n]) => k + " " + n)
        .join(", "),
    );
  }
  console.log("2v6 mean/p50/p95/max in ms", JSON.stringify(stats));
  assert.equal(stats.size, size);
  assert.equal(stats.seats, 8);
  assert(stats.shooters > size * 0.93);
  assert(stats.damaged > size * 0.25);
  if (!process.env.LOCAL) {
    assert.equal(stats.thread.completed, stats.steps);
    assert.equal(stats.thread.failed, 0);
  }
});
