// Use a manual simulation clock in a separate test bundle. No hooks in play.html.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");

const source = fs
  .readFileSync("game.js", "utf8")
  .replaceAll("requestAnimationFrame(frame);", "")
  .replace(
    "let last = performance.now()",
    `
    window.sim = {
      units: () => units, bases, nodes, mining, spawn, deploy, expand, V, fog, select, delivered,
      now: () => t, zoom: () => zoom, scene: S, model: getModel,
      focus(x,z,w) { cx=x;cz=z;zoom=w;view() },
      step(frames) { for(let i=0;i<frames;i++) tick(1/40) },
      paint() { frame(last) }
    };
    let last = performance.now()`,
  )
  .replace(
    "terrain.png",
    "data:image/png;base64," +
      fs.readFileSync("terrain.png").toString("base64"),
  );
const code = require("esbuild").buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  define: { __MAPS__: require("./maps/read.cjs"), __AUDIO__: "{}" },
}).outputFiles[0].text;
const template = require("./template.cjs").replace("/*GAME*/", () => code);

async function run() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 840 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 400));
    });
    await page.setContent(template);
    await page.click("#skirmish");
    await page.selectOption("#region", "01-forest");
    await page.click("#go");
    await page.waitForFunction(() => window.sim);
    await page.keyboard.press("Space");
    const snap = async (name) => {
      await page.evaluate(() => sim.paint());
      if (process.env.FX_CAPTURE_DIR)
        await page.screenshot({
          path: path.join(process.env.FX_CAPTURE_DIR, name + ".png"),
        });
    };
    const stats = await page.evaluate(() => {
      const { nodes, now, model, bases, expand, focus, step } = sim;
      const check = (window.check = (ok, label) => {
        if (!ok) throw Error(label);
      });
      const near = (a, b) => Math.abs(a - b) < 0.00001;
      for (const rate of [1, 2]) {
        const n = nodes.find((n) => n.rate === rate);
        const [first, second] = n.cells;
        n.harvest(first, 100, 0);
        n.update();
        check(!first.last, "empty cell hidden");
        n.regenerate(4, 4);
        check(first.stock === 0, "four second delay");
        n.regenerate(5, 1);
        n.update();
        check(
          near(first.stock, 2 / rate) && first.last > 0,
          "individual cell regrowth before patch depletion",
        );
        n.harvest(second, 15, 5);
        n.regenerate(6, 1);
        check(
          near(second.stock, 85) && near(first.stock, 4 / rate),
          "independent timers",
        );
        for (const c of n.cells) n.harvest(c, 100, 6);
        n.regenerate(11, 1);
        check(
          near(n.stock, 10 / rate) && n.growing.length === 5,
          "bounded recovery after full depletion",
        );
        for (let i = 1; i <= 2400; i++) n.regenerate(11 + i / 2, 0.5);
        check(
          n.stock === n.capacity && n.cells.every((c) => c.stock === 100),
          "full natural recovery",
        );
        n.replenish(180);
        n.regenerate(1300, 1);
        check(
          n.stock === n.capacity + 180 && !n.growth,
          "survey bonus preserved",
        );
        n.harvest(first, 180, now());
        n.update();
      }
      let variants = 0;
      for (let f = 0; f < 8; f++)
        for (const kind of [0, 2, 5, 6, 7, 28, 32]) {
          const vehicle = model(f, kind, 0x8f4124);
          const chassis = vehicle.children.find(
            (o) => o.geometry.userData.wheelRadius,
          );
          check(
            chassis && chassis.morphTargetInfluences.length === 2,
            "wheel rig " + f + "/" + kind,
          );
          const geo = chassis.geometry,
            indices = geo.index.array;
          const target = geo.morphAttributes.position[0];
          const spins = (i) =>
            Math.abs(target.getX(i)) + Math.abs(target.getY(i)) > 1e-6;
          // Only truck assets select wheel vertices from a Blender body. The
          // procedural cylinder fans have stationary vertices on their axes.
          if (kind === 2 || kind === 28)
            for (let i = 0; i < indices.length; i += 3) {
              const count =
                +spins(indices[i]) +
                spins(indices[i + 1]) +
                spins(indices[i + 2]);
              if (count && count !== 3)
                throw Error("split triangle " + f + "/" + kind + "/" + i);
            }
          variants++;
        }
      const b = bases[0];
      focus(b.pos.x - 0.6, b.pos.z - 1.2, 15);
      check(
        expand(b) && b.k === 3 && b.assembly,
        "expansion starts with active HQ",
      );
      step(14);
      return variants;
    });
    await snap("01-pad");
    await page.evaluate(() => sim.step(28));
    await snap("02-frame");
    await page.evaluate(() => {
      const { step, bases, deploy } = sim;
      step(45);
      const b = bases[0];
      check(
        !b.assembly && b.shell.getObjectByName("structure").visible,
        "temporary assembly removed",
      );
      check(!bases[1].g.visible, "unseen HQ concealed");
      deploy(12, 0, b.pos.x, b.pos.z + 8);
    });
    await snap("03-ready");
    await page.evaluate(() => {
      const { step, units, V, focus, scene, bases } = sim;
      const people = units().filter((u) => u.k === 14 && !u.s);
      const vehicle = units().find((u) => !u.s && u.k === 0);
      for (const u of [...people, vehicle]) u.goal = V(-20, u.pos.z);
      focus(-32, -2, 11);
      step(39);
      check(!bases[1].assembly, "no hidden assembly effects");
      check(
        people[0].motion.limbs.some((l) => Math.abs(l.hip.rotation.z) > 0.15),
        "articulated stride",
      );
      check(
        vehicle.motion.wheels.morphTargetInfluences[0] !== 0,
        "rotating wheels",
      );
      check(
        scene.getObjectByName("ground-trails").count > 2,
        "tracks and footprints",
      );
    });
    await snap("04-move");
    await page.evaluate(() => {
      const { step, spawn, V, focus } = sim;
      const boat = spawn(23, 0, -31, 20);
      boat.goal = V(-6, 20);
      focus(-26, 20, 13);
      step(66);
      check(boat.motion.distance > 3, "under way");
    });
    await snap("05-wake");
    await page.evaluate(() => {
      const { step, focus, nodes, now, deploy, units, mining } = sim;
      const n = nodes.find((n) => n.pos.x === -23);
      focus(n.pos.x, n.pos.z, 16);
      deploy(8, 0, -32, -1);
      const truck = units().find((u) => u.k === 28 && !u.s);
      const spot = n.cells[Math.floor(n.cells.length / 2)];
      truck.pos.copy(spot.pos);
      n.known = true;
      mining.issue(truck, spot.pos);
      step(42);
      check(truck.cargo > 25 && truck.motion.load.visible, "ore loaded");
      for (const c of n.cells) n.harvest(c, 100, now());
      step(17);
      check(n.stock === 0, "empty field rests");
    });
    await snap("06-rest");
    await page.evaluate(() => {
      const n = sim.nodes.find((n) => n.pos.x === -23);
      sim.step(244);
      check(n.growth === 10 && n.stock > 10, "field regrows during play");
    });
    await snap("07-regrow");
    await page.evaluate(() => {
      const n = sim.nodes.find((n) => n.pos.x === -23);
      const truck = sim.units().find((u) => u.k === 28 && !u.s);
      sim.mining.cast(truck);
      truck.cargo = truck.value = 0;
      truck.returning = false;
      truck.deposit = n;
      truck.pos.copy(n.cells[0].pos);
      for (const field of sim.nodes) field.known = field === n;
      sim.mining.step(truck, 0.025);
      check(!truck.cell, "wait for harvestable amount");
      for (let i = 0; i < 240; i++) n.regenerate(sim.now() + i / 40, 0.025);
      sim.mining.step(truck, 0.025);
      check(truck.deposit === n && truck.cargo > 0, "automatic resumption");
      check(
        Math.abs(n.stock - n.cells.reduce((sum, c) => sum + c.stock, 0)) < 1e-6,
        "ore totals consistent",
      );
    });
    assert.deepEqual(errors, []);
    console.log(
      "Deployment, movement, " +
        stats +
        " wheel variants, mineral recovery and automatic mining OK",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
