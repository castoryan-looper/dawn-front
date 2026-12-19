const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
withBrowser(async (open) => {
  const page = await open();
  await page.selectOption("#region", "38-beijing");
  await page.click("#go");
  await page.waitForFunction(() => window.battle);
  const result = await page.evaluate(async () => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(6.6);
    const [x, z] = d.starts[0];
    const spawn = (k, s, a, b) => d.spawn(k, s, x + a, z + b);
    const tank = spawn(5, 0, 12, 2),
      victim = spawn(5, 1, 16, 2),
      other = spawn(5, 1, 18, 3);
    for (const u of [tank, victim, other]) {
      u.stationary = true;
      u.holdUntil = Infinity;
    }
    victim.armor = 110;
    // Cross the automatic-worker threshold with a quiet second formation.
    for (let i = 0; i < 260; i++) {
      const u = spawn(14, 0, 40 + (i % 20) * 2, 40 + ((i / 20) | 0) * 2);
      u.stationary = true;
    }
    const shots = [];
    const launch = d.fx.launch;
    d.fx.launch = (u, v, p, ...args) => {
      if (u === tank) shots.push([v.netId, p]);
      return launch(u, v, p, ...args);
    };
    const native = window.Worker;
    let fail = false,
      posts = 0,
      errors = 0;
    window.Worker = class extends native {
      postMessage(msg, transfer) {
        posts++;
        if (!fail) return super.postMessage(msg, transfer);
        // Fail after the real transfer has detached the input buffer.
        super.postMessage(msg, transfer);
        errors++;
        queueMicrotask(() =>
          this.dispatchEvent(new MessageEvent("messageerror")),
        );
      }
    };
    await d.threadWarm();
    const dt = 1 / 30,
      now = d.clock(),
      published = [];
    function step(change) {
      return new Promise((resolve) => {
        const publish = () => {
          published.push(d.clock());
          resolve();
        };
        if (!d.threadClock(dt, publish)) publish();
        change?.();
      });
    }
    tank.target = victim;
    const expected = d.weaponDamage(tank, victim);
    await step();
    tank.cd = 0;
    await step(() => d.issueMove([tank], other.pos, other, false));
    // Steps arriving behind an in-flight job are drained exactly once.
    const pending = step();
    d.threadClock(2 * dt, () => {
      throw Error("published a partial simulation");
    });
    await pending;
    while (d.threadBusy()) await new Promise((r) => setTimeout(r, 1));
    tank.cd = 0;
    fail = true;
    await step();
    const after = d.threadInfo();
    await step();
    window.Worker = native;
    return {
      posts,
      errors,
      victim: victim.netId,
      other: other.netId,
      shots,
      expected,
      published: published.map((t) => Math.round((t - now) / dt)),
      elapsed: (d.clock() - now) / dt,
      after,
    };
  });
  console.log(result);
  assert.deepEqual(
    result.shots.map(([id]) => id),
    [result.victim, result.other, result.other],
  );
  assert(Math.abs(result.shots[0][1] - result.expected) < 1e-6);
  assert.equal(result.after.completed, 5);
  assert(result.after.revised > 0);
  assert.equal(result.after.failed, 1);
  assert.deepEqual(result.published, [1, 2, 3, 4, 5, 6, 7]);
  assert(Math.abs(result.elapsed - 7) < 1e-6);
});
