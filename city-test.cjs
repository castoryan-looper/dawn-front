const { archipelago, bridgeSurface } = require("./archipelago.js");
const { kitFor } = require("./city-kits.js");
const { terrainRules, terrainLabel } = require("./ground.js");
const { cityPlan } = require("./district.js");
const { navigatorFor } = require("./navigation.js");
const { monument } = require("./monuments.js");
const { Vector3 } = require("three");
const maps = JSON.parse(require("./maps/read.cjs"));
const assert = require("node:assert/strict");
const city = maps.filter((m) => m.city);
assert.equal(city.length, 20);
let errors = 0;
for (const m of city) {
  if (process.env.SECTOR && !new RegExp(process.env.SECTOR).test(m.id))
    continue;
  const f = archipelago(m),
    w = f.waterways,
    l = terrainRules(m, w.depth, f.elevation, w);
  const plan = cityPlan(m, f, l, 4613);
  const path = navigatorFor(2304, 1408, f.coast, { has: plan.blocks }, 4613, w);
  const point = ([x, z]) => new Vector3(x, 0, z),
    actor = { pos: point(m.spawns[0]), k: 14 };
  assert(plan.count > 0);
  const shapes = new Set();
  for (const group of plan.bins.values())
    for (const a of group) {
      const [pattern, wall, roof, trim, shape] = kitFor(a, m.city.style);
      assert([pattern, wall, roof, trim].every(Number.isInteger));
      shapes.add(shape);
    }
  assert(shapes.size >= 2, m.id);
  for (const b of w.bridges)
    assert.equal(terrainLabel(l, w, b.x, b.z)[0], "bridge");
  for (let x = -2100; x < 2200; x += 137)
    for (let z = -1300; z < 1320; z += 168) {
      const [label, ...words] = terrainLabel(l, w, x, z);
      assert(words.every(Boolean));
      if (w.deck(x, z)) continue;
      if (w.depth(x, z) < 0) assert.equal(label, l.at(x, z, 23));
      else if (w.cliff(x, z)) assert.equal(label, "cliff");
      else assert.equal(label, l.at(x, z, 14));
    }
  for (const [x, z] of m.spawns) assert(!plan.overlaps(x, z, 9));
  for (const [id, , , x, z] of plan.sights) {
    assert(plan.overlaps(x, z, 0));
    const geometry = monument(id).geometry;
    const { position, normal } = geometry.attributes;
    assert.equal(position.count, normal.count, id);
    for (let i = 0; i < position.count; i++) {
      assert(
        Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)),
        id,
      );
      assert(
        Math.abs(
          Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1,
        ) < 0.001,
        id,
      );
    }
    if (position.count === 0) {
      console.error("Missing", id);
      errors++;
    }
  }
  console.time(m.id);
  for (const pos of [...m.spawns.slice(1), m.facilities[0].slice(1)]) {
    const target = point(pos),
      route = path(actor, target);
    const err = (route.at(-1) || actor.pos).distanceTo(target);
    if (err >= 9) {
      console.error("unreachable", m.id, pos, err);
      errors++;
    }
  }
  console.log(m.id, plan.count, "blocks", w.bridges.length, "bridges");
  console.timeEnd(m.id);
}
for (const m of maps.filter((m) => m.theater)) {
  const f = archipelago(m);
  for (const b of f.waterways.bridges) {
    const { geometry } = bridgeSurface(b, Math.ceil((b.half * 2) / 1.72));
    const p = geometry.attributes.position,
      n = geometry.attributes.normal;
    for (let i = 0; i < p.count; i += 3) {
      assert(Number.isFinite(p.getY(i)));
      assert(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.99);
    }
    for (const side of [-1, 1])
      for (let a = 0; a < 10; a++) {
        const t = side * (b.half - a);
        const x = b.x + (b.vertical ? 0 : t),
          z = b.z + (b.vertical ? t : 0);
        if (f.waterways.ground(x, z) > f.elevation(x, z) + 0.001)
          throw Error(m.id + " deck buried");
      }
  }
}
assert.equal(errors, 0);
