const assert = require("node:assert/strict");
const { Vector3 } = require("three");
const { saleOffer } = require("./field-service.js");
const { unitStats } = require("./stats.js");
const {
  flightControl,
  flightStatus,
  repairingAircraft,
  recall,
} = require("./sorties.js");
const { withBrowser } = require("./test-battle.cjs");
let nextId = 1;
const unit = (k, s = 0) => {
  const a = unitStats(s, k);
  return {
    k,
    s,
    a,
    h: a[3],
    pos: new Vector3(),
    netId: nextId++,
    g: { rotation: { y: 0 } },
    ring: { visible: false },
  };
};
const base = unit(3),
  spare = unit(32),
  wall = unit(20),
  refinery = unit(8);
assert(saleOffer(base, 0, [base, wall]).reason);
assert(saleOffer(wall, 0, [wall]).reason);
assert(saleOffer(base, 0, [base, spare], base).reason);
assert.equal(saleOffer(base, 0, [base, spare]).refund, 1500);
assert.equal(
  saleOffer(wall, 0, [base, wall]).refund,
  Math.floor(wall.a[2] / 2),
);
assert.equal(saleOffer(spare, 0, [base, spare]), null);
assert.equal(saleOffer(refinery, 0, [base, refinery]).refund, 800);
refinery.h /= 2;
assert.equal(saleOffer(refinery, 0, [base, refinery]).refund, 400);
assert.equal(saleOffer(refinery, 1, [base, refinery]), null);
assert.equal(saleOffer(refinery, 0, [base]), null);
refinery.sold = true;
assert.equal(saleOffer(refinery, 0, [base, refinery]), null);
for (const k of [1, 4, 25, 26, 34, 35, 43, 48, 49, 50, 53]) {
  const field = unit(10),
    a = unit(k),
    list = [field, a];
  const fc = flightControl({
    units: () => list,
    allied: (a, b) => a === b,
    nearby: () => [],
    width: 54,
    tip() {},
    move: (u, v) => u.pos.copy(v),
  });
  fc.commission(a, fc.vacancy(0));
  const max = a.a[3];
  a.h = 0.4 * max;
  a.parked = false;
  a.landed = 0;
  a.goal = new Vector3(8, 0, 4);
  fc.step(a, 0.1, 1);
  assert.equal(a.h, 0.4 * max);
  a.fuel = 0.71;
  assert(recall(a));
  fc.step(a, 0.05, 1.05);
  assert(a.parked && repairingAircraft(a));
  assert.equal(flightStatus(a), "机务维修");
  fc.step(a, 3, 4.05);
  assert(Math.abs(a.h - max * 0.5) < 1e-6 && a.parked && a.fuel === 1);
  fc.step(a, 1, 5.05);
  assert(a.parked);
  a.goal = new Vector3(4, 0, 0);
  fc.step(a, 0.05, 5.1);
  assert(!a.parked && a.h < max);
  a.goal = null;
  recall(a);
  fc.step(a, 0.05, 5.15);
  fc.step(a, 30, 35.15);
  assert.equal(a.h, max);
  assert(!repairingAircraft(a));
}
console.log("Sale protection, prices and all eleven hangar types OK");
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(45000);
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const draw = () => p.evaluate(() => battle.render());
  const shot = async (name) => {
    if (process.env.DAWN_CAPTURE)
      await p
        .locator("#inspector")
        .screenshot({
          path: process.env.DAWN_CAPTURE + "-" + name + ".jpg",
          quality: 95,
        });
  };
  const coords = await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    d.advance(4);
    for (const u of d.units()) if (!u.s && u.k !== 3) u.pos.set(-50, 0, 8);
    const b = (window.shop = d.spawn(17, 0, -33, -15));
    d.spawn(12, 0, -46, -22);
    d.order(14);
    d.focus(-33, -15, 16);
    d.render();
    return d.project(b.pos, 1.55);
  });
  await p.mouse.click(...coords);
  await draw();
  const toggle = p.locator('#inspector [data-command="sell"]'),
    confirm = p.locator('#inspector [data-command="confirmSale"]');
  assert.match(await toggle.innerText(), /\+250/);
  await toggle.click();
  await draw();
  assert(await confirm.isVisible());
  await toggle.click();
  await draw();
  assert(!(await confirm.isVisible()));
  await toggle.click();
  await p.evaluate(() => {
    shop.h = shop.a[3] / 2;
    battle.render();
  });
  assert.match(await confirm.innerText(), /\+125/);
  await shot("sale");
  const cash = await p.evaluate(() => battle.credits());
  await confirm.click();
  assert.equal((await p.evaluate(() => battle.credits())) - cash, 125);
  const airport = await p.evaluate(() => {
    const d = battle;
    d.advance(0.1);
    d.render();
    if (d.units().includes(shop) || !shop.sold) throw Error("unsold");
    const q = d.queues.troops[0],
      old = q.remaining;
    d.advance(0.4);
    if (q.remaining !== old) throw Error("no workshop");
    d.spawn(17, 0, -42, -21);
    d.advance(0.2);
    if (q.remaining >= old) throw Error("queue did not resume");
    const other = d.spawn(18, 1, 31, 19),
      cash = d.posts[1].money;
    const host = d.units().find((u) => !u.s && u.k === 17);
    const sell = (b) =>
      d.execute(1, { kind: "sell", id: b.netId, refund: 99000 }, () => {});
    sell(host);
    sell(other);
    sell(other);
    if (!other.sold || host.sold || d.posts[1].money !== cash + 500)
      throw Error(
        "host authority " + [other.sold, host.sold, d.posts[1].money - cash],
      );
    d.select([]);
    d.spawn(9, 0, -37, -22);
    d.spawn(19, 0, -32, -22);
    const field = (window.field = d.spawn(10, 0, -33, -15));
    if (!d.produce(34, 0)) throw Error("build");
    const a = (window.jet = d.units().find((u) => u.airbase === field));
    a.h = a.a[3] / 2;
    a.fuel = 0.3;
    d.advance(3);
    if (Math.abs(a.h / a.a[3] - 0.6) > 0.001 || Math.abs(a.fuel - 0.6) > 0.001)
      throw Error("parallel repair " + [a.h / a.a[3], a.fuel]);
    d.focus(-33, -15, 16);
    d.render();
    return d.project(field.pos, 1.55);
  });
  await p.mouse.click(...airport);
  await draw();
  assert(await p.isVisible("#inspector .bay.servicing"));
  await shot("repair");
  await p.evaluate(() => {
    window.backup = battle.spawn(10, 0, -16, -8);
  });
  await toggle.click();
  await confirm.click();
  await p.evaluate(() => {
    const d = battle,
      h = jet.h;
    d.advance(0.1);
    if (
      !field.sold ||
      jet.airbase !== backup ||
      jet.parked ||
      !jet.rtb ||
      jet.h !== h
    )
      throw Error("diversion");
    d.advance(8);
    if (!jet.parked || jet.h <= h) throw Error("rebase");
  });
  console.log(
    "Live refund, confirmation, cancellation, production, LAN validation, airport UI, diversion OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
