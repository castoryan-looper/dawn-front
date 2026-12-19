const { withBrowser } = require("./test-battle.cjs");
const assert = require("node:assert/strict");
const { airState, readAir, extend, stands } = require("./sorties.js");
const base = { k: 10, h: 120 };
assert.equal(extend(base, 1, 599), 0);
assert.equal(extend(base, 2, 600), 600);
assert.equal(extend(base, 3, 900), 0);
const remote = { k: 10 };
readAir(remote, airState(base));
assert.equal(remote.apronUntil, 12);
assert.equal(stands(remote), 4);
const tanker = {
    k: 48,
    landed: 0,
    fuel: 0.874,
    homeId: 5,
    bay: 4,
    supply: 1.81,
    feeding: 3,
  },
  peer = { k: 48 };
readAir(peer, airState(tanker));
assert.deepEqual(airState(peer), airState(tanker));
withBrowser(async (open) => {
  const p = await open();
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const spot = await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    for (const [i, k] of [12, 17, 9, 19, 13].entries())
      d.spawn(k, 0, -47 + i * 6, -16);
    const b = d.spawn(10, 0, -36, -7);
    d.advance(3);
    d.focus(-36, -7, 12);
    d.render();
    return d.project(b.pos, 1.55);
  });
  await p.mouse.click(...spot);
  await p.evaluate(() => battle.render());
  const upgrade = p.locator("#apron");
  assert.match(await upgrade.innerText(), /6 机位/);
  await upgrade.click({ timeout: 5000 });
  await p.evaluate(() => {
    const d = battle;
    d.render();
    const b = d.units().find((u) => u.s === 0 && u.k === 10);
    if (!b.apronUntil || d.aviation.capacity(0).total !== 4)
      throw Error("capacity before completion");
    for (const k of [34, 35, 43, 4])
      if (!d.produce(k, 0)) throw Error("blocked production during upgrade");
    if (d.produce(48, 0)) throw Error("fifth plane before completion");
    d.advance(10.1);
    d.render();
    if (
      d.aviation.capacity(0).total !== 6 ||
      !b.shell.getObjectByName("stands1").visible
    )
      throw Error("first upgrade");
    d.order(48);
    d.order(1);
    d.order(25);
    if (d.queues.flight.length !== 2) throw Error("reservation after upgrade");
  });
  assert.match(await upgrade.innerText(), /8 机位/);
  await upgrade.click({ timeout: 5000 });
  await p.evaluate(() => {
    const d = battle;
    d.advance(d.queues.flight.reduce((total, q) => total + q.remaining, 0));
    d.render();
    if (
      d.aviation.capacity(0).total !== 8 ||
      !d.produce(25, 0) ||
      !d.produce(34, 0) ||
      d.produce(1, 0)
    )
      throw Error("upgrade cap");
    const wing = d.units().filter((u) => !u.s && u.airbase);
    if (
      wing.length !== 8 ||
      new Set(wing.map((u) => u.bay)).size !== 8 ||
      new Set(wing.map((u) => u.stand.toArray().join())).size !== 8
    )
      throw Error("distinct stands");
    d.focus(-36, -7, 12);
    d.render();
  });
  assert.match(await upgrade.innerText(), /已扩至 8/);
  if (process.env.DAWN_CAPTURE)
    await p.screenshot({
      path: process.env.DAWN_CAPTURE + "-apron.jpg",
      quality: 94,
    });
  await p.evaluate(() => {
    const d = battle,
      { advance, issueMove, V } = d;
    const own = (k) => d.units().find((u) => u.s === 0 && u.k === k),
      t = own(48),
      a = own(35),
      c = own(34);
    const enemy = d.spawn(1, 1, -23, -7);
    enemy.h = 10000;
    enemy.a[6] = 0;
    enemy.fuel = 0.34;
    issueMove([t, a, c], V(-21, -7), null, false);
    advance(1);
    enemy.pos.copy(t.pos);
    enemy.fuel = 0.31;
    a.fuel = 0.41;
    c.fuel = 0.58;
    advance(0.25);
    if (!(
      a.fuel > 0.41 &&
      c.fuel < 0.58 &&
      t.supply < 2.5 &&
      enemy.fuel < 0.31 &&
      t.feeding === a.netId
    ))
      throw Error(
        "lowest friendly first " +
          [a.fuel, c.fuel, t.supply, enemy.fuel, t.feeding],
      );
    enemy.h = 0;
    d.select([t]);
    d.focus(t.pos.x, t.pos.z, 16);
    d.render();
    if (!document.getElementById("recall").textContent.includes("供油储备"))
      throw Error("supply status");
  });
  if (process.env.DAWN_CAPTURE)
    await p.screenshot({
      path: process.env.DAWN_CAPTURE + "-fuel.jpg",
      quality: 94,
    });
  await p.evaluate(() => {
    const d = battle,
      t = d.units().find((u) => u.s === 0 && u.k === 48);
    t.supply = 0.001;
    d.advance(0.1);
    if (!t.rtb || t.feeding) throw Error("dry tanker RTB");
    d.advance(14);
    if (!t.parked || t.supply !== 2.5 || t.fuel !== 1)
      throw Error("tanker replenishment");
    const b = t.airbase;
    const other = d.spawn(10, 0, -23, -8);
    b.h = 0;
    d.advance(0.3);
    const cap = d.aviation.capacity(0);
    if (
      cap.total !== 4 ||
      !cap.full ||
      d.units().filter((u) => u.airbase === other).length !== 4
    )
      throw Error("lost expanded base");
  });
  console.log(
    "Apron 4/6/8, production while upgrading, one hose, ally filter, reserve fuel, replenishment and lost capacity OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
