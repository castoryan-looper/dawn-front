const assert = require("node:assert/strict");
const { Vector3 } = require("three");
const { navigatorFor } = require("./navigation.js");
const { withBrowser } = require("./test-battle.cjs");
const V = (x, z) => new Vector3(x, 0, z);
const X = 192,
  Z = 96,
  stride = 2 * X + 5;
function run(
  depth,
  from,
  to,
  blocked = new Set(),
  expected = to,
  tolerance = 0.4,
) {
  const w = { depth, cliff: () => false, deck: () => false };
  const path = navigatorFor(X, Z, () => 0, blocked, stride, w);
  const route = path({ k: 54, pos: from }, to);
  assert(route.length, "empty route");
  let last = from;
  for (const v of route) {
    const steps = Math.ceil(last.distanceTo(v) * 8);
    for (let n = 1; n <= steps; n++) {
      const { x, z } = last.clone().lerp(v, n / steps);
      assert(depth(x, z) <= -1.55, "land collision " + [x, z]);
      assert(
        !blocked.has(Math.round(x) + stride * Math.round(z)),
        "dock collision",
      );
    }
    last = v;
  }
  assert(
    last.distanceTo(expected) <= tolerance,
    "missed goal " + [last.x, last.z],
  );
  return route;
}
// No coarse cell centre falls in this channel, and it has a right angle.
const channel = (x, z) =>
  Math.min(Math.max(x - 2, Math.abs(z - 2)), Math.max(Math.abs(x - 2), 2 - z)) -
  2.23;
run(channel, V(-146, 2), V(2, 82));
// Nearest reachable edge for inland and disconnected basin commands.
run((x, z) => z - 4, V(-18, -8), V(8, 9), new Set(), V(8, 2));
run((x, z) => 10 - Math.abs(x), V(-50, 1), V(30, 1), new Set(), V(-12, 1));
const wall = new Set();
for (let x = -5; x <= 5; x++)
  for (let z = -9; z <= 9; z++) wall.add(x + z * stride);
const arc = run(() => -8, V(-85, 0), V(86, 0), wall);
assert(arc.some((v) => Math.abs(v.z) >= 10));
run(() => -7, V(-25, 0), V(0, 0), wall, V(-6, 0));
// A fractional start, diagonal headland and a jagged coastline.
run((x, z) => 11 - Math.hypot(x, z), V(-39.2, -0.13), V(39.33, 0.22));
const coast = (x) => Math.sin(x * 0.13) * 8;
const path = navigatorFor(X, Z, coast, new Set(), stride);
const trip = path(
  { k: 36, pos: V(-82, coast(-82) + 2.1) },
  V(84, coast(84) + 2.02),
);
assert(trip.length && trip.every((v) => v.z >= coast(v.x) + 1.98));
console.log(
  "Narrow L channel, dry clicks, isolated bays, corners, piers and legacy coasts OK",
);
withBrowser(async (open) => {
  const p = await open();
  p.setDefaultTimeout(90000);
  await p.selectOption("#region", "34-dunkirk");
  await p.click("#go");
  await p.waitForFunction(() => window.battle);
  const passage = await p.evaluate(() => {
    const d = battle,
      w = d.waterways,
      b = w.bridges[0];
    const start = d.V(b.x - 11, b.z),
      end = d.V(b.x + 14, b.z);
    const fleet = [55, 36, 54, 51, 56, 23].map((k) =>
      d.spawn(k, 0, start.x, start.z),
    );
    d.issueMove(fleet, end, null, false);
    let deck = false,
      invalid = 0;
    for (let i = 0; i < 490; i++) {
      d.advance(0.05);
      for (const u of fleet) {
        if (!w.sea(u.pos.x, u.pos.z)) invalid++;
        if (w.deck(u.pos.x, u.pos.z)) deck = true;
      }
    }
    const nearby = fleet.map((u) => +u.pos.distanceTo(end).toFixed(2));
    const pending = fleet.filter((u) => u.goal).length;
    const ship = fleet[0];
    // Try a dry order at a bridge abutment and turn back out to sea.
    const shore = d.V(end.x, end.z + b.half + 5);
    d.issueMove([ship], shore, null, false);
    d.advance(18);
    const settled = !ship.goal && w.sea(ship.pos.x, ship.pos.z);
    d.issueMove([ship], start, null, false);
    d.advance(24);
    return {
      deck,
      invalid,
      nearby,
      pending,
      settled,
      returned: ship.pos.distanceTo(start),
    };
  });
  console.log(passage);
  assert(passage.deck && passage.settled);
  assert.equal(passage.invalid, 0);
  assert.equal(passage.pending, 0);
  assert(passage.nearby.every((n) => n < 8));
  assert(passage.returned < 2);
  console.log(
    "Six overlapping hulls clear the bridge and move off the bank OK",
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
