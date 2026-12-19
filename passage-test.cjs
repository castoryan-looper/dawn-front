// Use the same helm, waypoint checks and collision rules as the host.
const assert = require("node:assert/strict");
const { Vector3 } = require("three");
const { navigatorFor } = require("./navigation.js");
const { seaCourse, steerShip, helmRate } = require("./maneuvers.js");
const { unitStats } = require("./stats.js");
const { basin } = require("./maps/waterways.mjs");
const maps = JSON.parse(require("./maps/read.cjs"));
const V = (x, z) => new Vector3(x, 0, z);
const X = 2304,
  Z = 1408,
  stride = 2 * X + 5;
function passage(label, w, a, b, k, change) {
  const blocked = new Set();
  const nav = navigatorFor(X, Z, () => 0, blocked, stride, w);
  const u = {
    k,
    pos: V(...a),
    a: unitStats(0, k),
    g: { rotation: { y: Math.PI } },
  };
  const dest = V(...b);
  let stalled = 0,
    count = 0,
    ms = 0,
    steps = 0;
  function route(ship, to) {
    count++;
    const start = performance.now();
    const path = nav(ship, to);
    ms += performance.now() - start;
    assert(
      path.length && path.at(-1).distanceTo(dest) < 0.1,
      label +
        " partial at " +
        path.at(-1)?.toArray() +
        " from " +
        u.pos.toArray(),
    );
    return path;
  }
  route.clearSea = nav.clearSea;
  const dt = 0.05;
  while (steps++ < 110000) {
    const t = dt * steps;
    if (steps === 90 && change) {
      change(blocked, u);
      nav.invalidate();
    }
    seaCourse(u, dest, t, route);
    if (!u.path.length) break;
    const before = u.pos.clone(),
      yaw = u.g.rotation.y;
    steerShip(u, dt, t, u.a[4] * 2, nav.clearSea);
    assert(Math.abs(yaw - u.g.rotation.y) <= helmRate(k) * dt + 1e-7);
    assert(
      nav.clearSea(before, u.pos) && w.depth(u.pos.x, u.pos.z) < -1.55,
      label + " cut bank",
    );
    if (u.stepLength > 0.001) stalled = 0;
    if (++stalled > 220 || count > 20)
      throw Error(
        label +
          " stuck at " +
          u.pos.toArray() +
          " toward " +
          u.path[0]?.toArray() +
          " reroutes " +
          count,
      );
  }
  assert.equal(
    count,
    change ? 2 : 1,
    label + " replanned without a changed obstacle",
  );
  assert(u.pos.distanceTo(dest) < 0.24, label + " missed " + u.pos.toArray());
  console.log(
    label,
    "hull",
    k,
    "steps",
    steps,
    "plans",
    count,
    "routing ms",
    ms.toFixed(1),
  );
}
function water(depth) {
  return { depth, cliff: () => false, deck: () => false };
}
for (const [id, a, b, k] of [
  [31, [412, -1240], [755, 1240], 37],
  [39, [50, -1240], [-1010, 1240], 54],
  [48, [-97, 1240], [1550, -1240], 51],
  [53, [-890, 1240], [1320, -1240], 52],
  [34, [430, 1240], [-1500, -1240], 36],
]) {
  const map = maps.find((m) => parseInt(m.id) === id);
  const w = basin(map);
  w.cliff = (x, z) => w.altitude(x, z) >= 200;
  passage(map.id, w, a, b, k);
}
// The opening in this wall is off the 4-cell lattice. Its entrance is
// hundreds of cells farther from the destination than the tempting dead end.
passage(
  "detour",
  water((x, z) => Math.min(12 - Math.abs(x), Math.abs(z - 502) - 2.23)),
  [-350, 0],
  [350, 0],
  37,
);
passage(
  "tight elbow",
  water(
    (x, z) =>
      Math.min(
        Math.max(x - 2, Math.abs(z - 2)),
        Math.max(Math.abs(x - 2), 2 - z),
      ) - 2.23,
  ),
  [-1820, 2.12],
  [2, 1180],
  54,
);
passage(
  "new pier",
  water(() => -7),
  [-75, 1],
  [85, 2],
  51,
  (blocked, u) => {
    const x = Math.round(u.pos.x) + 3;
    for (let dx = 0; dx <= 10; dx++)
      for (let z = -10; z <= 11; z++) blocked.add(x + dx + z * stride);
  },
);
// A convoy can share its chart, but an invalidated mid-channel obstacle
// must be visible to subsequent ships even with nearby orders.
{
  const dock = new Set();
  const waterway = water((x, z) => 24 - Math.hypot(x, z));
  const nav = navigatorFor(X, Z, () => 0, dock, stride, waterway);
  const cross = (x, z) => {
    const from = V(-510 + x, z),
      to = V(510 + x, z);
    const route = nav({ pos: from, k: 54 }, to);
    assert(route.at(-1)?.equals(to));
    let last = from;
    for (const p of route) {
      assert(nav.clearSea(last, p), "convoy reused an invalid leg");
      last = p;
    }
    return route;
  };
  const route = cross(0, 0);
  cross(1, 2);
  cross(3, -2);
  const pier = route[Math.floor(route.length / 2)];
  for (let i = -3; i <= 3; i++)
    for (let j = -4; j <= 4; j++)
      dock.add(Math.round(pier.x) + i + (Math.round(pier.z) + j) * stride);
  nav.invalidate();
  cross(0, 0);
  cross(-1, 2);
  console.log(
    "Five independent formation orders, shared passage and dock invalidation OK",
  );
}
