const { withBrowser } = require("./test-battle.cjs");
const assert = require("node:assert/strict");
withBrowser(async (open) => {
  const p = await open();
  await p.selectOption("#region", "34-dunkirk");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const results = await p.evaluate(() => {
    const d = battle;
    const check = (ok, msg) => {
      if (!ok) throw Error(msg);
    };
    check(d.expand(d.bases[0]), "opening");
    const { x, z } = d.bases[0].pos;
    const weapon = d.spawn(5, 0, x + 4, z + 5);
    const enemy = d.spawn(33, 1, x + 9, z + 5);
    const probe = d.spawn(5, 1, x + 8, z + 6);
    const shot = () => {
      const hp = probe.h;
      d.fx.launch(weapon, probe, 20);
      d.fx.step(1);
      return hp - probe.h;
    };
    check(shot() === 20, "base fire");
    d.fx.launch(weapon, enemy, 1000);
    d.fx.launch(weapon, enemy, 1000);
    d.fx.step(1);
    check(
      weapon.xp === 1650 && weapon.rank === 1,
      "lethal impact credited once",
    );
    check(Math.abs(shot() - 22) < 0.001, "promotion increases live fire");
    const before = weapon.h;
    d.fx.launch(probe, weapon, 20);
    d.fx.step(1);
    check(
      Math.abs(before - weapon.h - 18.8) < 0.001,
      "veteran damage reduction",
    );
    probe.h = 0;
    d.select([weapon]);
    d.focus(x, z);
    const drop = d.civic.all[0];
    const infantry = d.spawn(14, 0, drop.pos.x + 4, drop.pos.z);
    d.advance(5.5);
    check(drop.s === -1, "riflemen cannot capture");
    const engineer = d.spawn(16, 0, drop.pos.x - 4, drop.pos.z);
    const guard = d.spawn(15, 1, drop.pos.x + 3, drop.pos.z);
    d.advance(5.5);
    check(drop.s === -1, "opposing troops contest capture");
    guard.h = 0;
    d.advance(5.5);
    check(drop.s === 0 && engineer.h > 0, "engineer capture");
    for (const [k, dx, dz] of [
      [12, 0, 9],
      [17, -10, -1],
      [9, 10, 0],
      [19, -9, -8],
      [10, 8, -9],
      [13, 1, -10],
    ])
      d.deploy(k, 0, x + dx, z + dz);
    check(
      !d.missing(32).length && !d.missing(47).length,
      "MCV and technology prerequisites",
    );
    check(d.missing(46).includes(47), "advanced emplacement locked");
    d.deploy(47, 0, x + 11, z + 8);
    const sentry = d.deploy(46, 0, x - 11, z + 8);
    d.advance(0.1);
    check(
      !d.missing(46).length && d.tech[0] && sentry.a[5] === sentry.baseReach + 2,
      "research with range upgrade",
    );
    d.order(32);
    d.order(14);
    d.order(35);
    d.advance(d.queues.troops[0].total);
    check(
      !d.queues.troops.length &&
        d.queues.vehicles.length &&
        d.queues.flight.length,
      "distinct training times",
    );
    d.advance(
      Math.max(d.queues.vehicles[0].remaining, d.queues.flight[0].remaining),
    );
    const rig = d.units().find((u) => !u.s && u.k === 32);
    check(
      rig && d.units().some((u) => !u.s && u.k === 35),
      "completed parallel build",
    );
    rig.goal = rig.path = rig.anchor = null;
    for (let i = 22; i < 66; i++) {
      rig.pos.set(x + i, 0, z);
      if (d.canExpand(rig)) break;
    }
    check(d.canExpand(rig), "second location");
    d.select([rig]);
    d.focus(x, z, 62);
    document.getElementById("expand").click();
    check(rig.k === 3 && d.bases[0] !== rig, "D targets the new vehicle");
    d.bases[0].h = 0;
    d.advance(0.25);
    check(!d.end() && rig.h > 0 && weapon.h > 0, "original HQ loss");
    const center = d.V(x, z);
    window.pointFor = (k) =>
      d.project(d.units().find((u) => u.k === k && !u.s).pos, 1.55);
    d.focus(x, z, 52);
    return {
      rank: weapon.rank,
      xp: weapon.xp,
      armor: weapon.armor,
      secondHQ: rig.k,
      sites: d.remaining[0],
    };
  });
  console.log(results);
  const draw = () => p.evaluate(() => battle.render());
  const use = async (k) => {
    await p.mouse.click(...(await p.evaluate((k) => pointFor(k), k)));
    await draw();
    assert.equal(
      await p.locator("#skill").isVisible(),
      true,
      "facility ability " + k,
    );
    await p.keyboard.press("q");
    await draw();
  };
  await use(19);
  await p.keyboard.press("n");
  await draw();
  const rect = await p.locator("#map").boundingBox();
  assert(rect.width > 450, "expanded radar");
  await p.mouse.click(rect.x + rect.width * 0.61, rect.y + rect.height * 0.46);
  await draw();
  assert(
    await p.evaluate(
      () =>
        battle.fog.scans.length === 1 &&
        battle.fog.visible(battle.fog.scans[0].pos),
    ),
  );
  if (process.env.DAWN_CAPTURE)
    await p.screenshot({ path: process.env.DAWN_CAPTURE + "-radar.png" });
  await p.keyboard.press("n");
  await p.click("#radarMore");
  await draw();
  assert(
    await p.evaluate(() => {
      const d = battle;
      const v = d.units().find((u) => !u.s && u.k === 19).pos;
      const [x, y] = d.mini.point(v);
      const r = document.getElementById("map").getBoundingClientRect();
      const [a, b] = d.mini.locate({
        clientX: r.left + (x * r.width) / 206,
        clientY: r.top + (y * r.height) / 126,
      });
      return d.mini.zoom() > 1 && Math.hypot(a - v.x, b - v.z) < 0.001;
    }),
  );
  await use(10);
  await p.mouse.click(
    ...(await p.evaluate(() => battle.project(battle.bases[0].pos))),
  );
  await draw();
  assert.equal(
    await p.evaluate(
      () => battle.units().filter((u) => !u.s && u.descending).length,
    ),
    4,
  );
  if (process.env.DAWN_CAPTURE)
    await p.screenshot({ path: process.env.DAWN_CAPTURE + "-field.png" });
  assert(
    await p.evaluate(() => {
      const d = battle;
      d.advance(16);
      if (d.fog.scans.length || d.units().some((u) => !u.s && u.descending))
        return false;
      const hq = d.bases[1];
      const reserve = d.spawn(32, 1, hq.pos.x - 10, hq.pos.z);
      for (const u of d.units())
        if (
          u.s === 1 &&
          u !== reserve &&
          (u.k === 3 ||
            u.k >= 44 ||
            (u.k >= 8 && u.k <= 13) ||
            (u.k >= 17 && u.k <= 22))
        )
          u.h = 0;
      d.advance(0.1);
      if (d.end()) return false;
      reserve.h = 0;
      d.advance(0.1);
      return d.end() === "行动胜利";
    }),
  );
  console.log("Radar, fog scan, parachutes, sites, promotions and victory OK");
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
