const { withBrowser } = require("./test-battle.cjs");
const assert = require("node:assert/strict");
const { combatEffect, reload } = require("./tactics.js");
const { airState, readAir } = require("./sorties.js");
const { armorFactor } = require("./protection.js");
const { readUnit } = require("./lan-battle.js");
const { Vector3 } = require("three");
const jet = { k: 34, landed: 0.51, rtb: true, fuel: 0.188, homeId: 19, bay: 2 };
const received = { k: 34, pos: new Vector3(), g: { rotation: {} } };
readAir(received, airState(jet));
assert.deepEqual(airState(received), airState(jet));
const row = [
  1,
  34,
  0,
  1,
  0,
  0,
  11,
  0,
  3,
  0,
  0,
  0,
  null,
  null,
  0,
  null,
  null,
  0,
  false,
  0,
  airState(jet),
  1,
  2,
  3,
  4,
];
readUnit(received, row, (x, z) => new Vector3(x, 0, z));
assert(received.rtb && received.smokeUntil === 3 && received.actionUntil === 2);
assert.equal(combatEffect({ k: 35, actionUntil: 4 }, jet, 2), 1.3);
assert.equal(combatEffect({ k: 35, actionUntil: 4 }, jet, 5), 1);
assert.equal(combatEffect({ k: 34, actionUntil: 4 }, { k: 5 }, 2), 1.35);
assert.equal(combatEffect({}, { k: 14, actionUntil: 6 }, 3), 0.55);
assert.equal(
  combatEffect({}, { k: 5, actionUntil: 5, smokeUntil: 10 }, 4),
  0.65,
);
assert.equal(reload({ k: 6, actionUntil: 5 }, 4), 0.65);
assert(armorFactor(33, { k: 33 }, 48) > armorFactor(33, { k: 33 }));
withBrowser(async (open) => {
  const p = await open(),
    issues = [];
  p.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text().slice(0, 360));
  });
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  console.log(
    await p.evaluate(() => {
      const d = battle;
      const check = (pass, label) => {
        if (!pass) throw Error(label);
      };
      const {
        aviation,
        spawn,
        advance,
        produce,
        order,
        units,
        select,
        issueMove,
        V,
      } = d;
      check(d.expand(d.bases[0]), "base");
      for (const [i, k] of [12, 17, 9, 19, 13].entries())
        spawn(k, 0, -47 + i * 6, -16);
      const run = spawn(10, 0, -36, -7);
      for (const k of [35, 34, 43]) check(produce(k, 0), "build " + k);
      order(1);
      const cash = d.posts[0].money;
      order(4);
      check(
        d.queues.flight.length === 1 && d.posts[0].money === cash,
        "reserve the last free bay at purchase",
      );
      advance(6);
      let wing = units().filter((u) => u.airbase === run);
      check(
        wing.length === 4 && new Set(wing.map((u) => u.bay)).size === 4,
        "all four stands in use",
      );
      check(!produce(25, 0) && aviation.capacity(0).full, "no fifth aircraft");
      const a = wing[0];
      issueMove([a], V(-18, -4), null, false);
      advance(1);
      check(a.fuel < 1 && !a.parked, "takeoff");
      check(d.mining.cast(a) && !d.mining.cast(a), "air Q cooldown");
      select([a]);
      d.render();
      check(!document.getElementById("recall").hidden, "return control");
      document.getElementById("recall").click();
      check(a.rtb, "manual recall");
      advance(3);
      check(a.parked && a.fuel === 1, "landed and refuelled");
      issueMove([a], V(-11, -6), null, false);
      advance(13);
      check(a.parked, "idle recall");
      issueMove([a], V(-10, -6), null, false);
      advance(0.7);
      check(!a.parked, "second takeoff");
      a.fuel = 0.065;
      advance(0.05);
      check(a.rtb, "reserve recall");
      // Reserve fuel must cover the turn and approach even when flying
      // directly away from the runway at recall.
      for (let i = 0; i < 65 && !a.parked; i++) advance(0.05);
      check(a.parked && a.h > 0 && a.fuel > 0 && a.fuel < 1, "turnaround");
      const b = spawn(10, 0, -27, -4);
      run.h = 0;
      advance(6);
      check(
        wing.every((u) => u.airbase === b && u.h > 0) &&
          new Set(wing.map((u) => u.bay)).size === 4,
        "divert to second base",
      );
      const soldier = spawn(14, 0, -34, -3),
        medic = spawn(15, 0, -34, -4),
        ifv = spawn(0, 0, -32, -3);
      soldier.h -= 46;
      check(
        d.mining.cast(medic) && soldier.h === soldier.a[3] - 8,
        "field medicine",
      );
      check(d.mining.cast(ifv) && ifv.smokeUntil > d.clock(), "smoke");
      const cruiser = spawn(24, 0, -27, 22),
        boat = spawn(23, 0, -24, 22);
      check(
        d.mining.cast(cruiser) && boat.screenUntil > d.clock(),
        "naval protection",
      );
      const deposit = d.nodes[0];
      check(deposit.rig.name === "derrick", "extractor");
      for (const c of deposit.cells.slice().reverse())
        deposit.harvest(c, c.stock, d.clock());
      advance(5);
      check(
        deposit.growing.length === 5 &&
          deposit.cells.slice(0, 5).every((c) => c.stock > 0) &&
          !deposit.cells.at(-1).stock,
        "growth spreads from centre",
      );
      b.h = 0;
      advance(0.2);
      a.fuel = 0.001;
      advance(0.5);
      check(a.h <= 0 && !units().includes(a), "out of fuel without runway");
      return "Four bays, queued reservations, sorties, recall, diversion, fuel, Q and radial regeneration OK";
    }),
  );
  assert.deepEqual(issues, []);
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
