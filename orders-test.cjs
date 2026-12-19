const { withBrowser } = require("./test-battle.cjs");
const assert = require("node:assert/strict");
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 400));
  });
  const shot = async (n) => {
    if (process.env.DAWN_CAPTURE)
      await p.screenshot({
        path: process.env.DAWN_CAPTURE + "-" + n + ".jpg",
        quality: 95,
      });
  };
  await p.selectOption("#region", "01-forest");
  await p.selectOption("#level", "0");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const { x, y, rect } = await p.evaluate(() => {
    const d = battle;
    d.expand(d.bases[0]);
    for (const [i, k] of [12, 17, 9, 19, 13].entries())
      d.spawn(k, 0, -48 + i * 6, -19);
    window.a = d.spawn(10, 0, -41, -9);
    window.b = d.spawn(10, 0, -15, -9);
    window.wing = [];
    for (const k of [34, 35, 43]) {
      if (!d.produce(k, 0)) throw Error("production");
      wing.push(d.units().at(-1));
    }
    if (wing.some((u) => u.airbase !== a)) throw Error("commission");
    d.issueMove(wing, d.V(-27, 1), null, false);
    d.advance(1.05);
    if (wing.some((u) => u.homeId != null || u.stand || u.airbase))
      throw Error("departure did not release slots");
    if (
      d.aviation.openBays(a).length !== 4 ||
      d.aviation.capacity(0).used !== 3
    )
      throw Error("fleet quota");
    d.focus(-26, -6, 41);
    d.render();
    const [x, y] = d.screen(b),
      spots = wing.map((u) => d.screen(u));
    const xx = spots.map((p) => p[0]),
      yy = spots.map((p) => p[1]);
    return {
      x,
      y,
      rect: [
        Math.min(...xx) - 15,
        Math.min(...yy) - 15,
        Math.max(...xx) + 15,
        Math.max(...yy) + 15,
      ],
    };
  });
  await p.mouse.move(...rect.slice(0, 2));
  await p.mouse.down();
  await p.mouse.move(...rect.slice(2), { steps: 5 });
  await p.mouse.up();
  await p.mouse.move(x, y);
  const hover = await p.evaluate(() => {
    battle.render();
    return {
      selection: battle.selected().map((u) => u.k),
      cursor: battle.renderer.domElement.style.cursor,
    };
  });
  console.log("hover", hover.selection, hover.cursor.slice(0, 32));
  assert(
    hover.selection.includes(34) &&
      hover.selection.includes(35) &&
      hover.selection.includes(43),
  );
  assert.match(hover.cursor, /svg/);
  await shot("land-hint");
  await p.mouse.click(x, y, { button: "right" });
  await p.evaluate(() => {
    const d = battle;
    if (!wing.every((u) => u.rtb && u.airbase === b && u.parkHold))
      throw Error("manual approach");
    if (new Set(wing.map((u) => u.bay)).size !== 3)
      throw Error("double booking");
    d.render();
  });
  await shot("inbound");
  await p.evaluate(() => {
    const d = battle;
    d.advance(9);
    if (!wing.every((u) => u.parked && u.airbase === b && u.fuel === 1))
      throw Error("parking " + wing.map((u) => [u.k, u.rtb, u.parked, u.fuel]));
    const c = d.spawn(10, 0, -5, -6);
    const extra = [1, 25].map((k) => {
      const u = d.spawn(k, 0, a.pos.x, a.pos.z);
      d.aviation.commission(u, d.aviation.vacancy(0, a));
      return u;
    });
    d.issueMove(extra, d.V(-16, -4), null, false);
    d.advance(0.6);
    if (
      d.aviation.landAt(extra, b) !== 1 ||
      !extra[0].rtb ||
      extra[1].rtb ||
      d.aviation.openBays(b).length
    )
      throw Error("partial flight");
    if (d.aviation.landAt([extra[1]], b) !== 0) throw Error("full base");
    if (
      d.aviation.landAt([extra[0]], c) !== 1 ||
      d.aviation.openBays(b).length !== 1
    )
      throw Error("divert while inbound");
    extra[0].pos.copy(d.V(-21, -8));
    c.h = 0;
    d.advance(0.1);
    if (!extra[0].rtb || extra[0].airbase !== b)
      throw Error("nearest viable alternate");
    const hostile = d.spawn(10, 1, -11, -15);
    if (d.aviation.landAt([extra[1]], hostile)) throw Error("hostile airport");
    extra[1].pos.copy(d.V(-29, -10));
    d.aviation.returnWing([extra[1]]);
    if (extra[1].airbase !== a)
      throw Error("nearest alternate with a free bay");
    d.aviation.landAt([wing[0]], a);
    if (!wing[0].rtb || wing[0].airbase !== a) throw Error("transfer");
    d.issueMove([wing[0]], d.V(-31, -11), null, false);
    if (wing[0].rtb || wing[0].stand)
      throw Error("takeoff order retained landing");
    const enemy = d.spawn(34, 1, -23, 2);
    enemy.stationary = true;
    enemy.h = 9000;
    const field = d.spawn(10, 1, 45, 2);
    const guestPlane = d.spawn(43, 1, 23, 2);
    d.execute(
      1,
      { kind: "land", ids: [guestPlane.netId], id: b.netId },
      () => {},
    );
    if (guestPlane.rtb) throw Error("unauthorized airport");
    d.execute(
      1,
      { kind: "land", ids: [guestPlane.netId, wing[0].netId], id: field.netId },
      () => {},
    );
    if (!guestPlane.rtb || guestPlane.airbase !== field || wing[0].rtb)
      throw Error("host validation");
    const group = [38, 5, 38, 14].map((k, i) =>
      d.spawn(k, 0, -34 + i * 1.55, -6 - i * 0.7),
    );
    d.select(group);
    d.command(d.V(-5, -1), enemy);
    if (
      group[0].target !== enemy ||
      group[2].target !== enemy ||
      group[1].target ||
      group[3].target
    )
      throw Error("mixed AA order");
    if (
      !group[1].goal ||
      !group[3].goal ||
      group[1].goal.distanceTo(group[3].goal) < 0.9 ||
      group[1].goal.distanceTo(enemy.pos) > 3
    )
      throw Error("fallback formation");
    const frozen = group[1].goal.clone();
    enemy.pos.x += 2;
    if (!group[1].goal.equals(frozen)) throw Error("fallback chased target");
    d.focus(-27, -4, 35);
    d.render();
  });
  await shot("focus-fire");
  assert.deepEqual(errors, []);
  console.log(
    "Landing, hover, transfer, alternate airports, host validation and mixed AA orders OK",
  );
  await p.close();
});
