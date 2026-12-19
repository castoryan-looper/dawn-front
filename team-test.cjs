// Exercise the same game code with a deterministic manual clock. No debug API in play.html.
const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const maps = JSON.parse(require("./maps/read.cjs"));
const src = fs
  .readFileSync("game.js", "utf8")
  .replace(
    "let last = performance.now()",
    "window.sim={jobs,queues,deploy,refund,nodes,mining,delivered,awareness,multiplier,clock:()=>t,credits:()=>money,sides,players,allied,selected,objectives:()=>destinations,camera:()=>[cx,cz,zoom],units:()=>units, end:()=>end, bases, tick, produce, spawn, command, select, coast, starts, V, pathTo, valid, order, missing, opponents, fog, groundAt, project, focus(x,z,w){cx=x;cz=z;zoom=w;view()},render(){view();fog.update(units,t);R.render(S,C);draw()}};let last = performance.now()",
  )
  .replace(
    "terrain.png",
    "data:image/png;base64," +
      fs.readFileSync("terrain.png").toString("base64"),
  );
const js = require("esbuild").buildSync({
  stdin: { contents: src, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  define: { __MAPS__: JSON.stringify(maps), __AUDIO__: "{}" },
}).outputFiles[0].text;
const template = require("./template.cjs").replace("/*GAME*/", () => js);
async function run() {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.setDefaultTimeout(12000);
    await page.setContent(template);
    await page.selectOption("#hubLanguage","zh-CN");
    await page.click("#skirmish");
    await page.selectOption("#region", "04-omaha");
    await page.selectOption("#rivals", "7");
    await page.selectOption("#preset", "balanced");
    assert.match(await page.innerText("#matchInfo"), /4v4/);
    await page.selectOption("#preset", "free");
    assert.match(await page.innerText("#matchInfo"), /混战/);
    await page.selectOption("#preset", "pairs");
    assert.match(await page.innerText("#matchInfo"), /2v2v2v2/);
    await page.selectOption("#preset", "solo");
    await page.locator(".teamChoice").nth(0).selectOption("1");
    assert(await page.isDisabled("#go"));
    await page.selectOption("#preset", "balanced");
    await page.locator(".teamChoice").nth(3).selectOption("2");
    await page.locator(".teamChoice").nth(5).selectOption("2");
    assert.match(await page.innerText("#matchInfo"), /4v2v2/);
    if (process.env.CAPTURE) await page.screenshot({ path: "teams.png" });
    await page.click("#go");
    await page.waitForFunction(() => window.sim);
    await page.keyboard.press("d");
    await page.mouse.move(560, 355);
    await page.keyboard.press("f");
    await page.keyboard.press("h");
    const center = () => page.evaluate(() => sim.camera());
    const first = await center();
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(780, 399, { steps: 5 });
    await page.mouse.up({ button: "middle" });
    const second = await center();
    assert(second[0] < first[0] - 3, "middle drag");
    assert(
      await page.evaluate(
        () =>
          sim.selected().length === 18 && sim.selected().every((u) => !u.goal),
      ),
    );
    await page.mouse.move(1138, 350);
    await page.waitForFunction((x) => sim.camera()[0] > x + 1, second[0]);
    await page.mouse.move(1200, 350);
    let stopped = await center();
    await page.waitForTimeout(350);
    assert.deepEqual(await center(), stopped);
    let rect = await page.locator("#map").boundingBox();
    await page.mouse.move(rect.x + 30, rect.y + 70);
    await page.mouse.down();
    await page.mouse.move(rect.x + 165, rect.y + 50, { steps: 4 });
    await page.mouse.up();
    assert((await center())[0] > 145, "minimap");
    await page.keyboard.press("Tab");
    await page.waitForSelector("#squads .friendly");
    assert.equal(await page.locator("#squads .friendly").count(), 4);
    await page.locator("#squads .friendly").nth(1).click();
    assert(
      await page.evaluate(
        () => Math.abs(sim.camera()[0] - sim.bases[2].pos.x) < 1,
      ),
    );
    if (process.env.CAPTURE) await page.screenshot({ path: "squad.png" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("h");
    await page.evaluate(() => {
      const {
        tick,
        jobs,
        queues,
        spawn,
        bases,
        order,
        refund,
        deploy,
        coast,
        units,
        V,
        mining,
        multiplier,
        nodes,
        awareness,
      } = sim;
      const check = (ok, msg) => {
        if (!ok) throw Error(msg);
      };
      check(
        !document.querySelector("#queue") &&
          !document.querySelector("#progress"),
        "no duplicated queue",
      );
      const { x, z } = bases[0].pos;
      const carriers = () => units().filter((u) => !u.s && u.k === 28);
      check(carriers().length === 0 && bases[0].k === 3, "mobile start");
      deploy(12, 0, x, z + 8);
      deploy(8, 0, x, z - 8);
      check(carriers().length === 1, "first refinery gift");
      order(8);
      order(8);
      refund("sites");
      check(carriers().length === 1, "cancelled refinery");
      deploy(8, 0, x - 6, z - 6);
      check(carriers().length === 2, "one free hauler");
      spawn(9, 0, x - 6, z + 2);
      spawn(17, 0, x - 1, z - 14);
      spawn(13, 0, x - 6, z + 8);
      spawn(19, 0, x + 12, z - 18);
      spawn(10, 0, x - 13, z - 13);
      spawn(18, 0, x - 4, coast(x - 4));
      const [second, truck] = carriers();
      const diamond = nodes
        .filter((n) => n.rate === 2)
        .sort(
          (a, b) => a.pos.distanceTo(truck.pos) - b.pos.distanceTo(truck.pos),
        )[0];
      check(
        diamond.cells.length >= 12 &&
          diamond.known &&
          nodes.some((n) => n.rate === 1 && n.cells.length >= 15),
        "two surface ores",
      );
      const spot = diamond.cells[Math.floor(diamond.cells.length / 2)],
        stock = diamond.stock;
      mining.issue(truck, spot.pos);
      mining.issue(second, spot.pos);
      mining.step(truck, 0.01);
      mining.step(second, 0.01);
      check(
        truck.cell === spot &&
          second.cell !== spot &&
          second.deposit === diamond,
        "independent mining cells",
      );
      truck.pos.copy(spot.pos);
      for (let i = 0; i < 63; i++) mining.step(truck, 0.05);
      check(
        spot.stock < 0.001 &&
          Math.abs(truck.value - 1400) < 0.01 &&
          diamond.stock < stock - 99,
        "cell exhausted and diamond value",
      );
      const survey = spawn(29, 0, diamond.pos.x, diamond.pos.z);
      check(
        mining.cast(survey) && !mining.cast(survey) && diamond.stock > stock,
        "survey cooldown",
      );
      const rescue = spawn(30, 0, x + 1, z + 1),
        comm = spawn(31, 0, x + 4, z - 1);
      bases[0].h -= 100;
      check(mining.cast(rescue) && bases[0].h === bases[0].a[3] - 10, "rescue");
      check(mining.cast(comm) && rescue.fastUntil > sim.clock(), "speed");
      check(
        multiplier(14, 14) > multiplier(14, 5) &&
          multiplier(0, 7, 0) > multiplier(0, 7, 1),
        "game modifiers",
      );
      check(
        awareness.length === 59 && awareness.every((r) => r > 0),
        "all have awareness",
      );
      const watch = spawn(14, 0, -101, -99),
        contact = spawn(28, 1, -94, -99);
      contact.auto = false;
      const start = watch.pos.x;
      tick(0.05);
      check(
        watch.contact === contact && watch.pos.x > start,
        "automatically approach contact",
      );
      contact.pos.copy(watch.pos).add(V(3, 0));
      for (let i = 0; i < 6; i++) tick(0.05);
      check(contact.h < contact.a[3], "automatic engagement");
      order(12);
      order(21);
      order(1);
      order(23);
      order(29);
      order(30);
      document.querySelector("#vehicles").click();
      const icon = () => document.querySelector('[data-k="28"]');
      icon().dispatchEvent(new MouseEvent("click", { shiftKey: true }));
      tick(0.05);
      sim.render();
      check(
        Object.values(jobs).every((j) => j && j.left < j.total) &&
          Object.values(queues).every(
            (q) => q.length && q[0].remaining < q[0].total,
          ),
        "six independent timers",
      );
      check(
        icon().querySelector(".pending").textContent === "5",
        "batch badge",
      );
      const other = queues.troops[0].remaining;
      icon().dispatchEvent(new MouseEvent("contextmenu", { cancelable: true }));
      check(
        queues.troops[0].remaining === other && queues.vehicles.length === 4,
        "local cancellation",
      );
      order(21);
      const remaining = jobs.defense.left,
        normal = jobs.sites.left;
      tick(0.05);
      check(
        jobs.defense.left === remaining && jobs.sites.left < normal,
        "pause just one lane",
      );
      order(21);
      document.querySelector("#troops").click();
      document.querySelector("#vehicles").click();
      sim.render();
      check(
        icon().querySelector(".pending").textContent === "4",
        "badge survived tab switch",
      );
      order(7);
      order(7);
      order(0);
      sim.select([comm]);
      sim.focus(x + 6, z, 53);
      for (let i = 0; i < 14; i++) tick(0.05);
      sim.render();
    });
    if (process.env.CAPTURE) await page.screenshot({ path: "production.png" });
    console.log(
      "Surface mining, gifts, awareness, six parallel lanes, cancellation and skills OK",
    );
    const result = await page.evaluate(() => {
      const {
        tick,
        end,
        allied,
        bases,
        spawn,
        units,
        objectives,
        select,
        selected,
        command,
        V,
      } = sim;
      const check = (ok, msg) => {
        if (!ok) throw Error(msg);
      };
      for (let i = 0; i < 226; i++) tick(0.05);
      check(
        sim.jobs.sites.left === 0 && sim.jobs.defense.left === 0,
        "both buildings ready to deploy",
      );
      for (const kind of [1, 23, 30, 28])
        check(
          units().some((u) => u.s === 0 && u.k === kind),
          "lane output " + kind,
        );
      sim.refund("defense");
      check(
        sim.jobs.sites.left === 0 && !sim.jobs.defense,
        "independent cancellation",
      );
      check(
        allied(0, 2) && !allied(0, 1) && !allied(1, 3) && allied(3, 5),
        "relationship",
      );
      check(bases[2].g.visible && !bases[1].g.visible, "vision");
      check(
        objectives().every((d, i) => !d || !allied(d.s, i)),
        "destinations",
      );
      const a = spawn(14, 2, -111, -70),
        b = spawn(14, 0, -109, -71);
      a.holdUntil = 500;
      select([a, b]);
      check(!selected().includes(a), "ownership");
      command(a.pos, a);
      check(b.target === null, "friendly fire");
      const medic = spawn(15, 0, -110, -71);
      a.h -= 15;
      const hp = a.h;
      for (let i = 0; i < 21; i++) tick(0.05);
      check(a.h > hp, "allied support");
      const structure = (u) =>
        u.k === 3 ||
        u.k === 32 ||
        (u.k >= 8 && u.k <= 13) ||
        (u.k >= 17 && u.k <= 22) ||
        u.k >= 44;
      const removeSites = (s) => {
        for (const u of units()) if (u.s === s && structure(u)) u.h = 0;
      };
      const reserve = spawn(20, 0, 5, 5);
      bases[0].h = 0;
      tick(0.05);
      check(
        !end() && reserve.h > 0 && units().includes(reserve),
        "wall keeps side in play",
      );
      removeSites(0);
      tick(0.05);
      check(!end() && units().every((u) => u.s !== 0), "spectate");
      for (let i of [1, 3, 5, 7]) {
        removeSites(i);
        tick(0.05);
      }
      check(end() === "行动胜利" && bases[2].h > 0, "team victory");
      return end();
    });
    assert.deepEqual(errors, []);
    console.log("Lobby, allies, victory and camera gestures OK", result);
    await page.close();
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
