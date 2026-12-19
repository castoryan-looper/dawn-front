const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { withBrowser } = require("./test-battle.cjs");
const { sections } = require("./rules.js");
const { damageGrade } = require("./structural-damage.js");
assert.deepEqual(
  [1, 0.8, 0.78, 0.51, 0.5, 0.26, 0.25, 0.07].map(damageGrade),
  [0, 0, 1, 1, 2, 2, 3, 3],
);
withBrowser(async (open) => {
  const page = await open();
  page.setDefaultTimeout(75000);
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 450));
  });
  await page.selectOption("#region", "34-dunkirk");
  await page.click("#go");
  await page.waitForFunction(() => window.battle);
  const out = process.env.DAWN_CAPTURE;
  const shot = async (name) => {
    if (!out) return;
    fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, name + ".jpg"), quality: 95 });
  };
  await page.evaluate(() => {
    const d = battle,
      [x, z] = d.starts[0];
    d.expand(d.bases[0]);
    d.advance(2.3);
    d.select([]);
    document.getElementById("sites").click();
    window.factory = d.spawn(9, 0, x + 8, z - 2);
    window.bodyOf = (u) => u.shell.getObjectByName("structure");
    window.clean = bodyOf(factory).geometry;
    window.neighbor = d.spawn(9, 0, x + 8, z + 6);
    d.focus(x + 8, z - 2, 10.6);
  });
  for (const [grade, pct] of [
    [0, 1],
    [1, 0.68],
    [2, 0.42],
    [3, 0.19],
    [0, 1],
  ]) {
    const view = await page.evaluate((pct) => {
      const d = battle,
        u = factory;
      u.h = u.a[3] * pct;
      d.render();
      d.advance(pct === 1 ? 3.1 : 0.36);
      d.render();
      const mesh = bodyOf(u);
      return {
        grade: u.damageStage || 0,
        healthy: mesh.geometry === clean,
        fragments: !!mesh.getObjectByName("exposedFrame"),
        neighbor: bodyOf(neighbor).geometry === clean,
        size: mesh.geometry.boundingBox?.max.y,
        vents: u.wounds?.vents.length || 0,
      };
    }, pct);
    console.log(view);
    assert.equal(view.grade, grade);
    assert.equal(view.healthy, !grade);
    assert.equal(view.fragments, !!grade);
    assert(view.neighbor);
    await shot("factory-" + grade);
  }
  await page.evaluate(() => {
    const d = battle,
      [x, z] = d.starts[0];
    // Find a clear test field for all four models, away from the starting base.
    window.openPlot = (a, b, r) => {
      for (let j = 0; j < 190; j += 3)
        for (let i = 0; i < 140; i += 3) {
          let ok = true;
          for (let dz = -r; dz <= r && ok; dz++)
            for (let dx = -r; dx <= r; dx++) {
              if (!d.free(d.V(a + i + dx, b + j + dz), 14)) {
                ok = false;
                break;
              }
            }
          if (ok) return [a + i, b + j];
        }
      throw Error("No clear test field");
    };
    const [cx, cz] = openPlot(x - 46, z - 119, 10);
    window.facilities = [1, 0.67, 0.42, 0.17].map((ratio, i) => {
      const right = ((i % 2) - 0.5) * 7.6,
        down = (Math.floor(i / 2) - 0.5) * 7.6;
      const u = d.spawn(
        9,
        0,
        cx + 0.899 * right + 0.438 * down,
        cz - 0.438 * right + 0.899 * down,
      );
      u.h = u.a[3] * ratio;
      return u;
    });
    d.spawn(12, 0, x + 6, z + 6);
    d.focus(cx - 0.5, cz - 1, 22.6);
    for (let i = 0; i < 5; i++) {
      d.advance(0.1);
      d.render();
    }
  });
  await shot("facilities");
  const impacts = await page.evaluate(() => {
    const d = battle,
      [x, z] = d.starts[0],
      [cx, cz] = openPlot(x + 26, z - 84, 8);
    const b = d.spawn(9, 0, cx, cz);
    b.h *= 0.47;
    const gun = d.spawn(33, 0, cx + 1.1, cz + 6.3);
    gun.g.rotation.y = Math.PI / 2;
    const hp = b.h;
    d.focus(cx - 1.78, cz - 2.36, 16.8);
    d.advance(0.28);
    d.render();
    const marks = d.scene.getObjectByName("impactScars"),
      chunks = d.scene.getObjectByName("debris");
    d.fx.launch(gun, b, 36);
    for (let i = 0; i < 9; i++) d.fx.step(0.025);
    d.render();
    window.hitTarget = b;
    return { hp: hp - b.h, impacts: marks.count, chunks: chunks.count };
  });
  assert.equal(impacts.hp, 36);
  assert(impacts.impacts > 0 && impacts.chunks > 0, JSON.stringify(impacts));
  await shot("impact");
  const repaired = await page.evaluate(() => {
    const d = battle;
    hitTarget.h = hitTarget.a[3];
    d.render();
    d.render();
    return d.scene.getObjectByName("impactScars").count;
  });
  assert.equal(repaired, 0);
  const checks = await page.evaluate(
    (keys) => {
      const d = battle,
        [x, z] = d.starts[0];
      d.focus(x, z, 45);
      const samples = keys.map((k, i) =>
        d.spawn(k, 0, x - 10 + (i % 6) * 3, z - 5 + Math.floor(i / 6) * 4),
      );
      const original = samples.map((u) => bodyOf(u).geometry);
      const failures = [];
      for (const [grade, h] of [
        [1, 0.76],
        [2, 0.47],
        [3, 0.17],
        [0, 0.99],
      ]) {
        for (const u of samples) u.h = u.a[3] * h;
        d.render();
        samples.forEach((u, i) => {
          const mesh = bodyOf(u),
            g = mesh.geometry,
            p = g.attributes.position.array;
          if (
            (u.damageStage || 0) !== grade ||
            (g === original[i]) !== !grade ||
            !p.every(Number.isFinite) ||
            (grade && !u.wounds?.vents?.length) ||
            !!mesh.getObjectByName("exposedFrame") !== !!grade
          )
            failures.push([u.k, grade, u.wounds?.vents.length]);
        });
      }
      return failures;
    },
    [3, ...sections.sites, ...sections.defense],
  );
  assert.deepEqual(checks, []);
  assert.deepEqual(errors, []);
  console.log(
    "All structures and defenses: independent geometry, 3 damage stages and full restoration OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
