// Production, mesh, faction identity and attack checks with a manual simulation clock.
// No debug API is included in the release.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const source = fs
  .readFileSync("game.js", "utf8")
  .replace(/^/, 'import { compatible } from "./rules.js";\n')
  .replaceAll("requestAnimationFrame(frame);", "")
  .replace(
    "let last = performance.now()",
    `
 window.trial={sides,factions,getModel,designation,requirements,produce,units:()=>units,spawn,deploy,fx,select,
  missing,order,queues,team:teams[0],V,canTravel,doctrine,factor,compatible,mining,
  advance(n){for(let i=0;i<n;i++)tick(1/40)},
  camera(x,z,w){cx=x;cz=z;zoom=w;view()},
  paint(){frame(last)}};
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
async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const issues = [];
    p.on("pageerror", (e) => issues.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text().slice(0, 210));
    });
    await p.setContent(
      require("./template.cjs").replace("/*GAME*/", () => code),
    );
    await p.click("#skirmish");
    await p.selectOption("#region", "01-forest");
    await p.click("#go");
    await p.waitForFunction(() => window.trial);
    await p.keyboard.press("Space");
    const result = await p.evaluate(() => {
      const {
        factions,
        getModel,
        designation,
        produce,
        units,
        spawn,
        deploy,
        advance,
        canTravel,
        missing,
        select,
        order,
        queues,
      } = trial;
      const check = (condition, message) => {
        if (!condition) throw new Error(message);
      };
      const advanced = Array.from({ length: 11 }, (_, i) => 33 + i);
      const silhouettes = advanced.map(() => new Set());
      check(factions.length === 24, "24 choices");
      const loadouts = new Set(
        factions.map((n) =>
          [33, 34, 35].map((k) => trial.doctrine(n, k).id).join(""),
        ),
      );
      check(loadouts.size === factions.length, "distinct national loadouts");
      const tank = {
        k: 33,
        createdAt: 0,
        perk: trial.doctrine(factions[0], 33),
      };
      const assault = {
        k: 33,
        lastMoved: 1,
        perk: trial.doctrine(factions[1], 33),
      };
      check(trial.factor(assault, tank, 1) === 1.08, "advance bonus");
      check(trial.factor(assault, tank, 4) === 0.92, "entrenchment");
      check(
        trial.factor(
          { ...assault, perk: trial.doctrine(factions[10], 33) },
          tank,
          1,
        ) === 1.05,
        "armor bonus",
      );
      const strike = { k: 34, perk: trial.doctrine(factions[0], 34) };
      check(
        trial.factor(strike, { k: 37 }, 1) === 1.13 &&
          trial.factor(strike, tank, 1) === 1,
        "naval strike",
      );
      const fighter = { k: 35, perk: trial.doctrine(factions[1], 35) };
      check(trial.factor(fighter, { k: 34 }, 1) === 1.09, "air intercept");
      for (const [i, nation] of factions.entries()) {
        for (let k = 0; k <= 43; k++)
          check(!!designation(i, k), nation.name + " " + k);
        for (const k of advanced) {
          const g = getModel(i, k, 0xbd3526);
          let triangles = 0,
            hash = 2166136261;
          g.traverse((part) => {
            if (!part.isMesh) return;
            const pos = part.geometry.attributes.position;
            check(
              pos.array.every(Number.isFinite),
              nation.name + " vertices " + k,
            );
            part.updateMatrix();
            for (const x of [pos.array, part.matrix.elements])
              for (const a of x)
                hash = Math.imul(hash ^ Math.round(a * 10000), 16777619);
            triangles += (part.geometry.index?.count ?? pos.count) / 3;
          });
          silhouettes[k - 33].add(hash);
          check(triangles > 30, "empty model " + k);
        }
      }
      const counts = silhouettes.map((s) => s.size);
      console.log("Distinct mesh signatures", counts);
      check(
        counts.every((n) => n === 24),
        "duplicate geometry " + counts,
      );
      check(
        !trial.compatible(38, 0) &&
          !trial.compatible(39, 0) &&
          trial.compatible(38, 40) &&
          trial.compatible(39, 43) &&
          canTravel(1, 24, 40),
        "anti-air targets and jetpack travel",
      );
      check(
        designation(0, 33) === "99式" &&
          designation(0, 34) === "歼-35" &&
          designation(0, 35) === "歼-20",
        "China",
      );
      check(
        designation(1, 33) === "M1A2" &&
          designation(1, 34) === "F-16" &&
          designation(1, 35) === "F-22",
        "US",
      );
      check(designation(10, 33) === "豹2", "Germany");
      for (const k of advanced) check(!produce(k, 0), "missing facility " + k);
      deploy(9, 0, -35, -13);
      deploy(18, 0, -30, 14);
      deploy(19, 0, -25, -12);
      check(
        missing(33).includes(13) && missing(37).includes(10),
        "tech dependencies",
      );
      deploy(13, 0, -32, -20);
      deploy(10, 0, -18, -17);
      deploy(12, 0, -28, -23);
      deploy(17, 0, -25, -18);
      for (const k of advanced) {
        check(produce(k, 0), "production " + k);
        const u = units().at(-1);
        check(u.k === k && canTravel(u.pos.x, u.pos.z, k), "spawn " + k);
        if (k === 42) {
          check(!produce(42, 0), "duplicate hero");
          const ally = spawn(14, 0, u.pos.x + 1, u.pos.z);
          ally.h = 1;
          check(
            trial.mining.cast(u) &&
              ally.h === 66 &&
              ally.fastUntil > 0 &&
              !trial.mining.cast(u),
            "hero heal and cooldown",
          );
          ally.h = 0;
        }
        u.h = 0;
      }
      advance(1);
      order(33);
      order(34);
      check(
        queues.vehicles[0].k === 33 && queues.flight[0].k === 34,
        "parallel queues",
      );
      const fights = [];
      // China now operates a helicopter deck. Also exercise the gunship
      // on the opposing side so both k=36 loadouts keep their live checks.
      for (const [k, side] of [...advanced.map((k) => [k, 0]), [36, 1]]) {
        const ship = k === 36 || k === 37,
          z = ship ? 25 : -19;
        const attacker = spawn(k, side, 0, z);
        const target = spawn(
          ship ? 23 : [35, 38, 39].includes(k) ? 4 : 0,
          1 - side,
          ship ? 14 : 6,
          z,
        );
        target.a[6] = 0;
        target.h = target.a[3] = 2500;
        attacker.stationary = true;
        attacker.target = target;
        const deck = attacker.shell.getObjectByName("deck0");
        const parked = deck?.position.clone();
        if (k === 36 && side)
          for (let i = 0; i < 3; i++) {
            const gun = attacker.shell.getObjectByName("battery" + i);
            check(
              Math.cos(gun.rotation.y) * gun.position.x > 0,
              "clear idle firing arc",
            );
          }
        trial.camera(0, z, 31);
        if (k === 40) check(trial.mining.cast(attacker), "jet pack activation");
        advance(24);
        if (k === 39)
          check(
            Math.abs(attacker.shell.getObjectByName("scanner").rotation.y) >
              0.001,
            "radar scan",
          );
        if (k === 40)
          check(
            attacker.shell.getObjectByName("boost").scale.y > 1.6,
            "jet plume",
          );
        if (k === 43)
          check(
            Math.abs(attacker.shell.getObjectByName("rotor").rotation.y) > 0.1,
            "spinning rotor",
          );
        if (deck) check(deck.position.distanceTo(parked) > 2, "carrier launch");
        if (k === 36 && side) {
          check(attacker.batteries.length === 3, "three gun mounts");
          check(
            attacker.batteries.every(
              (g) => Math.abs(g.rotation.x) + Math.abs(g.rotation.z) < 0.001,
            ),
            "all guns pivot about the local vertical",
          );
          const yawChange = Math.abs(attacker.g.rotation.y - Math.PI);
          check(
            yawChange > 0.27 && yawChange < 0.3,
            "limited turn for broadside",
          );
        }
        advance(108);
        check(target.h < 2500, "no hits " + k);
        if (deck)
          check(
            !attacker.sortie && deck.position.distanceTo(parked) < 0.001,
            "aircraft return",
          );
        fights.push([
          designation(trial.sides[side], k),
          Math.round(2500 - target.h),
        ]);
        attacker.h = target.h = 0;
        advance(1);
      }
      const jet = spawn(35, 0, 1, -17);
      const closer = spawn(0, 1, 3, -17),
        plane = spawn(4, 1, 10, -17);
      advance(2);
      check(jet.contact === plane, "air priority");
      jet.target = closer;
      advance(1);
      check(jet.contact === closer, "manual attack");
      return {
        factions: factions.length,
        models: advanced.length * factions.length,
        fights,
      };
    });
    assert.deepEqual(issues, []);
    console.log("Advanced production, aircraft recovery and combat OK", result);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
