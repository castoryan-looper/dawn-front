// Exercise the same game code with a deterministic manual clock. No debug API in play.html.
const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const maps = JSON.parse(require("./maps/read.cjs"));
const src = fs
  .readFileSync("game.js", "utf8")
  .replace(
    "let last = performance.now()",
    "window.sim={move,camera:()=>[cx,cz,zoom],shorePoint,waterways,rally,canExpand,free,rebuild,civic,canTravel,screen,bounds:[X,Z],expand,deploy,delivered,nodes,mining,multiplier,sides,players,units:()=>units, end:()=>end, bases, tick, produce, spawn, command, select, coast, starts, V, pathTo, valid, order, missing, opponents, fog, groundAt, project, focus(x,z,w){cx=x;cz=z;zoom=w;view()},render(){view();fog.update(units,t);R.render(S,C);draw()}};let last = performance.now()",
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
    const only = process.env.ISLAND;
    for (const map of maps.filter(
      (m) =>
        ["29-leyte", "30-singapore", "34-dunkirk", "35-arnhem"].includes(
          m.id,
        ) &&
        (!only || m.id.startsWith(only)),
    )) {
      const page = await browser.newPage({
        viewport: { width: 1366, height: 768 },
      });
      const errors = [];
      page.on("pageerror", (error) => {
        console.log(error.message);
        errors.push(error.message);
      });
      page.on("console", (msg) => {
        if (msg.type() === "error" && !msg.text().includes("resource"))
          errors.push(msg.text().slice(0, 200));
      });
      await page.setContent(template);
      await page.selectOption("#hubLanguage", "zh-CN");
      await page.click("#skirmish");
      await page.selectOption("#region", map.id);
      await page.selectOption("#rivals", String(map.spawns.length - 1));
      await page.click("#go");
      await page.waitForFunction(() => window.sim);
      await page.keyboard.press("Space");
      if (process.env.CAPTURE && map.id === "34-dunkirk") {
        await page.screenshot({ path: "preview.png" });
        await page.keyboard.press("m");
        await page.screenshot({ path: "islands.png" });
        await page.keyboard.press("m");
      }
      const report = await page.evaluate(() => {
        const {
          waterways: w,
          bases,
          units,
          canExpand,
          V,
          starts,
          pathTo,
          free,
          civic,
        } = sim;
        const check = (ok, msg) => {
          if (!ok) throw Error(msg);
        };
        check(
          units().every((u) => ![3, 8, 12, 28].includes(u.k)),
          "starting structures",
        );
        check(
          bases.every(canExpand),
          "invalid MCV start " + bases.map(canExpand),
        );
        check(bases.length === 8, "eight MCVs");
        const [x, z] = starts[0];
        check(
          sim.bounds[0] * sim.bounds[1] === 64 * 288 * 176,
          "playable area",
        );
        const land = { k: 14, pos: V(x, z) };
        const routeInfo = [];
        for (let [a, b] of starts.slice(1)) {
          const r = pathTo(land, V(a, b));
          const missing = (r.at(-1) || land.pos).distanceTo(V(a, b));
          check(missing <= 6, "island route gap " + missing + " to " + [a, b]);
          check(
            r.every((p) => w.land(p.x, p.z, 0.79)),
            "invalid ground route",
          );
          routeInfo.push(r.length);
        }
        const bridge = w.bridges[0],
          b = V(bridge.x, bridge.z);
        const crossing = pathTo(
          { k: 0, pos: b.clone().add(V(0, -bridge.half - 4)) },
          b.clone().add(V(0, bridge.half + 4)),
        );
        check(
          crossing.some((p) => w.deck(p.x, p.z) && w.sea(p.x, p.z)),
          "no bridge crossing",
        );
        const boat = pathTo(
          { k: 23, pos: b.clone().add(V(-10, 0)) },
          b.clone().add(V(10, 0)),
        );
        check(
          boat.length > 10 &&
            boat.every((p) => w.sea(p.x, p.z)) &&
            boat.some((p) => w.deck(p.x, p.z)),
          "boat passage",
        );
        const rover = sim.spawn(7, 0, bridge.x, bridge.z - bridge.half - 5);
        const target = b.clone().add(V(0, bridge.half + 5));
        let onBridge = false;
        for (let i = 0; i < 1300; i++) {
          sim.move(rover, target, 0.05);
          if (w.depth(rover.pos.x, rover.pos.z) < -1) {
            onBridge = true;
            check(w.deck(rover.pos.x, rover.pos.z), "road vehicle left bridge");
          }
          if (rover.pos.distanceTo(target) < 1) break;
        }
        check(onBridge && rover.pos.distanceTo(target) < 1.5, "bridge driving");
        check(civic.all.length >= 24, "public sites");
        return { routeInfo, buildings: civic.all.length };
      });
      console.log(map.id, report);
      await page.keyboard.press("m");
      const jump = await page.evaluate(() =>
        sim.project(sim.V(800, 100), 0, true),
      );
      await page.mouse.click(...jump);
      assert(
        await page.evaluate(
          () => Math.abs(sim.camera()[0] - 800) < 12 && sim.camera()[2] === 72,
        ),
        "overview click",
      );
      await page.keyboard.press("h");
      await page.mouse.move(550, 350);
      const next = await page.evaluate(() => {
        const { bases, project, V } = sim;
        return project(bases[0].pos.clone().add(V(-4, 3)));
      });
      await page.mouse.click(...next, { button: "right" });
      await page.waitForFunction(() =>
        document.querySelector("#reply").textContent.includes("基地车"),
      );
      await page.evaluate(() => {
        for (let i = 0; i < 64; i++) sim.tick(0.05);
      });
      assert(
        await page.evaluate(
          () => sim.bases[0].pos.distanceTo(sim.V(...sim.starts[0])) > 3,
        ),
      );
      await page.keyboard.press("d");
      assert(
        await page.evaluate(() => sim.bases[0].k === 3),
        "mobile deployment",
      );
      const clicks = await page.evaluate(() => {
        const { deploy, bases, screen, focus, V, free, project } = sim;
        const [x, z] = sim.starts[0];
        deploy(12, 0, x - 4, z - 8);
        deploy(8, 0, x + 6, z - 10);
        const barracks = deploy(17, 0, x - 7, z + 10);
        sim.rebuild();
        focus(x + 3, z, 59);
        let goal = V(x + 3, z + 8);
        if (!free(goal)) goal = V(x + 3, z + 5);
        return [screen(barracks), project(goal)];
      });
      await page.mouse.click(...clicks[0]);
      assert(
        await page.evaluate(() => sim.rally.active()?.k === 17),
        "barracks left selection",
      );
      await page.mouse.move(...clicks[1]);
      await page.mouse.click(...clicks[1]);
      const path = await page.evaluate(() => {
        const { units, produce, rally, tick } = sim;
        if (!produce(14, 0)) throw Error("production failed");
        const man = units().at(-1),
          goal = rally.site(17).rally;
        return man.goal.distanceTo(goal);
      });
      assert(path < 1, "rally assignment");
      if (process.env.CAPTURE && map.id === "34-dunkirk")
        await page.screenshot({ path: "rally.png" });
      const bonus = await page.evaluate(() => {
        const { units, bases, civic, tick, spawn, deploy, V, free } = sim;
        const check = (ok, msg) => {
          if (!ok) throw Error(msg);
        };
        const capture = {};
        for (const type of ["refinery", "airfield", "hospital"]) {
          const a = civic.all
            .filter((a) => a.type === type)
            .sort(
              (a, b) =>
                a.pos.distanceTo(bases[0].pos) - b.pos.distanceTo(bases[0].pos),
            )[0];
          let p = a.pos.clone().add(V(4, 0));
          if (!free(p)) p = a.pos.clone().add(V(-4, 0));
          const man = spawn(16, 0, p.x, p.z);
          man.h = 50;
          man.stationary = true;
          capture[type] = { a, man };
        }
        for (let i = 0; i < 110; i++) tick(0.05);
        check(
          Object.values(capture).every(({ a }) => a.s === 0),
          "public capture " + Object.values(capture).map(({ a }) => a.s),
        );
        check(
          civic.income(0) === (capture.refinery.a.landmark ? 40 : 20),
          "public income",
        );
        const hp = capture.hospital.man.h;
        for (let i = 0; i < 302; i++) tick(0.05);
        check(capture.hospital.man.h > hp, "hospital");
        check(units().filter((u) => !u.s && u.descending).length === 4, "drop");
        check(
          bases.every((b) => b.k === 3),
          "AI deployment",
        );
        return "MCV, rally, public services and parachutes OK";
      });
      console.log(bonus);
      const extra = await page.evaluate(() => {
        const {
          units,
          starts,
          shorePoint,
          deploy,
          rally,
          produce,
          tick,
          V,
          waterways: w,
          free,
          civic,
          focus,
          render,
        } = sim;
        const [x, z] = starts[0];
        const check = (ok, msg) => {
          if (!ok) throw Error(msg);
        };
        const port = shorePoint(x, z);
        check(port.distance <= 20, "shoreline access");
        const dock = deploy(18, 0, port.x, port.z);
        const assembly = deploy(9, 0, x - 12, z + 4);
        const runway = deploy(10, 0, x + 2, z - 17);
        sim.rebuild();
        const water = V(
          port.x + 7 * Math.sin(port.angle),
          port.z + 7 * Math.cos(port.angle),
        );
        const land = V(x + 4, z + 5);
        for (const [b, k, p] of [
          [dock, 23, water],
          [assembly, 7, land],
          [runway, 1, water],
        ]) {
          rally.choose(b);
          if (k === 23)
            check(
              !rally.set(land) && rally.active() === b,
              "invalid naval order",
            );
          check(rally.set(p), "point rejected " + k);
          check(
            produce(k, 0) && units().at(-1).goal?.distanceTo(p) < 3,
            "assembly " + k,
          );
        }
        const airport = civic.all.find(
          (a) => a.s === 0 && a.type === "airfield",
        );
        rally.choose(airport);
        check(!rally.set(water) && rally.set(land), "drop target validation");
        const hospital = civic.all.find(
          (a) => a.s === 0 && a.type === "hospital",
        );
        const medic = units().find(
          (u) => !u.s && u.k === 16 && u.pos.distanceTo(hospital.pos) < 6,
        );
        if (medic) medic.stationary = true;
        const { pos } = airport;
        focus(pos.x, pos.z, 34);
        render();
        return "All production types routed";
      });
      console.log(extra);
      if (process.env.CAPTURE && map.id === "34-dunkirk")
        await page.screenshot({ path: "airfield.png" });
      if (process.env.STRESS) {
        console.log(
          await page.evaluate(() => {
            const start = performance.now();
            for (let i = 0; i < 1500; i++) sim.tick(0.05);
            return {
              ms: performance.now() - start,
              count: sim.units().length,
              docks: sim.units().filter((u) => u.k === 18).length,
              who: sim.bases.map((b) => b.h),
            };
          }),
        );
      }

      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
