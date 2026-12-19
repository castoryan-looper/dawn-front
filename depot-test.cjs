// Browser-level controls plus a fixed simulation clock. No diagnostic APIs in the release.
const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const src = fs
  .readFileSync("game.js", "utf8")
  .replaceAll("requestAnimationFrame(frame);", "")
  .replace(
    "let last = performance.now()",
    `
 window.depot={units:()=>units,army,spawn,deploy,produce,order,queues,jobs,cash:()=>money,delivered,bases,expand,rebuild,nodes,
  shelters,bunkers,select,selected,command,free,project,V,rally,stats,mining,canTravel,fx,valid,move,lane,getModel,preview:()=>ghost.rotation.y,direction:(p,a)=>chooseDoor(p,0,free,obstacles,units,nodes,a),
  step(n){for(let i=0;i<n;i++)tick(.025)},
  finish(work){this.step(Math.ceil(work / (productionRate(count(12)) * .025)) + 1)}, now:()=>t,paint(){frame(last)}, focus(x,z,w){cx=x;cz=z;zoom=w;view();frame(last)}};
 let last = performance.now()`,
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
  define: { __MAPS__: require("./maps/read.cjs"), __AUDIO__: "{}" },
}).outputFiles[0].text;
const template = require("./template.cjs").replace("/*GAME*/", () => js);
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    await p.setContent(template);
    await p.click("#skirmish");
    await p.selectOption("#region", "01-forest");
    await p.click("#go");
    await p.waitForFunction(() => window.depot);
    const coords = await p.evaluate(() => {
      window.check = (ok, label) => {
        if (!ok) throw Error(label);
      };
      const { bases, select, expand, spawn, shelters, focus, project, free } =
        depot;
      const b = bases[0];
      check(
        b.rally && b.rally.distanceTo(b.pos) < 12 && free(b.rally),
        "missing start flag",
      );
      check(expand(b), "base expansion");
      check(shelters.length >= 2, "local houses");
      const h = (window.house = shelters.find(
        (h) => h.pos.distanceTo(b.pos) < 17,
      ));
      check(h, "house in range");
      const squad = (window.foot = [0, 1, 2].map((i) =>
        spawn(14, 0, h.pos.x - 6, h.pos.z + i),
      ));
      select(squad);
      focus(h.pos.x, h.pos.z, 24);
      return project(h.pos, h.roof * 0.55);
    });
    await p.mouse.click(...coords, { button: "right" });
    await p.evaluate(() => {
      depot.step(185);
      depot.paint();
      check(
        house.people.length === 3 &&
          house.s === 0 &&
          foot.every((u) => u.inside && !u.g.visible),
        "enter via mouse " + house.people.length,
      );
      const enemy = depot.spawn(0, 1, house.pos.x + 6, house.pos.z + 1);
      enemy.stationary = true;
      enemy.target = house.post;
      enemy.h = enemy.a[3] = 1600;
      depot.step(75);
      depot.paint();
      check(enemy.h < 1600 && house.health < house.max, "two-way exchange");
      enemy.h = 0;
    });
    await p.mouse.click(...coords);
    await p.evaluate(() => depot.paint());
    assert(await p.isVisible("#evacuate"));
    assert.match(await p.locator("#sel").innerText(), /己方驻军\s+3/);
    assert.match(await p.locator("#condition").innerText(), /HP/);
    await p.keyboard.press("e");
    await p.evaluate(() => {
      check(
        !house.people.length &&
          depot.selected().length === 3 &&
          foot.every((u) => !u.inside && depot.free(u.pos)),
        "evacuate",
      );
      depot.bunkers.assign(house, foot);
      depot.step(70);
      check(house.post, "re-enter");
      house.post.h = 0;
      depot.step(1);
      check(
        !house.people.length && house.restore && foot.every((u) => !u.inside),
        "forced escape",
      );
      for (const u of foot) u.h = 0;
      depot.step(1);
    });
    console.log("House controls, defence, fire, evacuation and collapse OK");
    const results = await p.evaluate(() => {
      const {
        deploy,
        units,
        spawn,
        step,
        lane,
        delivered,
        mining,
        rebuild,
        focus,
        select,
        command,
      } = depot;
      const shop = deploy(8, 0, -41, -9);
      rebuild();
      focus(-41, -8, 24);
      const a = units().find((u) => !u.s && u.k === 28),
        c = spawn(28, 0, -36, -10);
      a.pos.copy(shop.pos).add(depot.V(-3.3, 0));
      for (const u of [a, c]) {
        u.cargo = 100;
        u.value = u === a ? 700 : 1400;
      }
      select([a, c]);
      command(shop.pos);
      step(4);
      check(delivered[0] === 0, "unloaded from wrong side");
      const states = new Set();
      let paid = 0,
        visits = 0;
      for (let i = 0; i < 1600 && paid < 2100; i++) {
        step(1);
        for (const u of [a, c]) {
          states.add(u.state);
          if (u.state === "卸货") {
            check(
              shop.berthTruck === u &&
                u.pos.distanceTo(lane(shop, 2.37)) < 0.025,
              "not on pad",
            );
            check(
              Math.cos(u.g.rotation.y - shop.g.rotation.y + Math.PI / 2) >
                0.999,
              "misaligned",
            );
            visits++;
          }
        }
        if (delivered[0] !== paid) {
          check(
            [700, 1400].includes(delivered[0] - paid) &&
              shop.berthTruck?.phase === "exit",
            "must finish unloading before payment",
          );
          paid = delivered[0];
        }
      }
      check(
        visits >= 120 && paid === 2100 && states.has("排队等候"),
        "traffic " + [paid, visits, ...states],
      );
      select([a, c]);
      command(shop.pos);
      step(1);
      mining.stop(a);
      mining.stop(c);
      check(!shop.berthTruck && !shop.trucks.length, "release berth");
      const next = deploy(8, 0, -43, 7);
      rebuild();
      const truck = units()
        .filter((u) => u.k === 28 && !u.s)
        .at(-1);
      truck.value = 350;
      truck.cargo = 50;
      mining.issue(truck, shop.pos);
      step(5);
      shop.h = 0;
      step(2);
      check(
        truck.bay === next && truck.cargo === 50,
        "retarget when refinery dies",
      );
      return { paid, visits, states: [...states] };
    });
    console.log("Docking OK", results);
    const army = await p.evaluate(() => {
      const { spawn, deploy, rebuild, order, queues, army, paint, free } =
        depot;
      const b = deploy(17, 0, -42, -10);
      deploy(12, 0, -48, 0);
      rebuild();
      check(b.rally && free(b.rally), "default barracks rally");
      for (let i = 0; i < 151; i++)
        spawn(14, 0, -29 + (i % 14), -28 + Math.floor(i / 14) * 1.2);
      for (let i = 0; i < 42; i++) order(14);
      const before = army().length;
      check(queues.troops.length === 42 && before > 144, "queue cap");
      depot.finish(queues.troops[0].remaining);
      paint();
      check(
        army().length > before && queues.troops.length === 41,
        "population cap",
      );
      check(
        !document.getElementById("count").innerText.includes("/"),
        "HUD cap",
      );
      return [before, army().length];
    });
    await p.keyboard.press("f");
    await p.keyboard.press("Control+1");
    await p.evaluate(() => depot.select([]));
    await p.keyboard.press("1");
    await p.evaluate(() => {
      const fighters = depot.army().filter((u) => u.k !== 28 && u.k !== 32);
      check(
        fighters.length > 144 && depot.selected().length === fighters.length,
        "control group lost units",
      );
    });
    const cursor = await p.evaluate(() => {
      const d = depot;
      d.order(8);
      d.finish(d.jobs.sites.left);
      d.order(8);
      for (let x = -48; x < -32; x++)
        for (let z = -13; z < 13; z++) {
          const point = d.V(x, z);
          if (!d.valid(point)) continue;
          const choices = [0, Math.PI / 2, Math.PI, -Math.PI / 2].filter(
            (a) => d.direction(point, a) === a,
          );
          if (choices.length < 2) continue;
          d.focus(x, z, 23);
          return d.project(point);
        }
      throw Error("no clear bay site");
    });
    await p.mouse.move(...cursor);
    const yaw = () =>
      p.evaluate(() => {
        depot.paint();
        return depot.preview();
      });
    const before = await yaw();
    await p.keyboard.press("r");
    const after = await yaw();
    assert.notEqual(after, before);
    await p.mouse.click(...cursor);
    assert.equal(
      await p.evaluate(
        () =>
          depot
            .units()
            .filter((u) => !u.s && u.k === 8)
            .at(-1).g.rotation.y,
      ),
      after,
    );
    console.log("Bay preview rotation and placement OK");
    const report = await p.evaluate(() => {
      const { getModel } = depot;
      const report = {};
      for (const k of [3, 8, 9, 10, 11, 12, 13, 17, 18, 19, 20, 21, 22]) {
        const seen = new Set();
        for (let nation = 0; nation < 24; nation++) {
          const model = getModel(nation, k, 0xc0341b);
          const attrs =
            model.getObjectByName("structure").geometry.attributes.position;
          let hash = 2166136261;
          for (const x of attrs.array) {
            if (!Number.isFinite(x))
              throw new Error("invalid coordinate " + [k, nation]);
            hash = Math.imul(hash ^ Math.round(x * 10000), 16777619);
          }
          seen.add(hash);
        }
        report[k] = seen.size;
      }
      return report;
    });
    for (const n of Object.values(report)) assert.equal(n, 24);
    console.log("24 factions x 13 different building meshes OK");
    assert.deepEqual(errors, []);
    console.log("Production beyond 144 units OK", army);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
