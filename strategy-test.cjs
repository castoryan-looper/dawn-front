const assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");

withBrowser(async (open) => {
  for (const id of ["01-forest", "19-caucasus", "16-midway"]) {
    const p = await open();
    await p.selectOption("#region", id);
    const low = id === "01-forest";
    if (low) {
      await p.click("#openRules");
      await p.locator("#startFunds").press("Home");
      await p.locator("#startUnits").press("Home");
      await p.click("#applyRules");
    }
    await p.click("#go");
    await p.waitForFunction(() => window.battle);
    const r = await p.evaluate((low) => {
      const d = battle,
        bot = d.opponents[0];
      if (!d.expand(d.bases[0])) throw Error("HQ opening");
      const army = () => d.units().filter((u) => u.s === 1 && u.h > 0);
      const owns = (k) => army().some((u) => u.k === k);
      const check = (ok, message) => {
        if (!ok) throw Error(message);
      };
      let rendezvous = false,
        tookPost = false;
      const tactics = new Set();
      for (let i = 1; i <= 60; i++) {
        d.advance(5);
        check(bot.funds >= 0, "overspent");
        rendezvous ||= !!bot.assembly;
        tookPost ||= d.civic.all.some((a) => a.landmark && a.s === 1);
        tactics.add(bot.tactic);
        if (!low && i === 14) {
          check(bot.trained >= 3 && owns(17) && owns(9), "opening production");
          // Destroy the AI's barracks after it has moved to tech construction.
          if (d.waterways.bridges.length === 0)
            army().find((u) => u.k === 17).h = 0;
        }
        if (!low && i === 22) check(owns(17), "barracks was not rebuilt");
      }
      document.getElementById("teamToggle").click();
      check(
        document
          .querySelector("#squads .rival")
          .textContent.includes("已生产 " + bot.trained),
        "production report",
      );
      return {
        paid: bot.trained,
        deliveries: Math.round(d.delivered[1]),
        tookPost,
        launches: bot.launches,
        rendezvous,
        tactics: [...tactics],
        time: Math.round(d.clock()),
        guards: army().filter((u) => !u.task && u.a[6] > 0 && u.a[4]).length,
      };
    }, low);
    console.log(id, JSON.stringify(r));
    assert(r.paid >= (low ? 2 : 14) && r.deliveries > 0 && r.guards >= 2);
    if (low) assert(r.launches > 0, "minimum funds attack");
    if (!low) {
      assert(r.launches > 0 && r.rendezvous && r.tookPost);
      assert(r.tactics.includes(id === "16-midway" ? "海陆协同" : "装甲推进"));
    }
    await p.close();
  }
  // Force a scout sighting, remove the aircraft, then check that a factory
  // still reacts to the recent contact. Exercise the next sortie's flank.
  const p = await open();
  await p.selectOption("#region", "01-forest");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const decision = await p.evaluate(() => {
    const d = battle,
      bot = d.opponents[0],
      b = bot.base;
    d.expand(d.bases[0]);
    d.advance(62);
    const scout = d.spawn(1, 0, b.pos.x - 3, b.pos.z + 4);
    d.advance(2);
    scout.h = 0;
    d.advance(32);
    const aa = d
      .units()
      .filter((u) => u.s === 1 && [38, 39].includes(u.k)).length;
    bot.launches = 1;
    d.advance(29);
    return { aa, tactic: bot.tactic, flank: bot.column.some((u) => u.raider) };
  });
  console.log("Response to reconnaissance", decision);
  assert(decision.aa >= 2 && decision.flank && decision.tactic === "侧翼袭扰");
  await p.close();
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
