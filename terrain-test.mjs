import assert from "node:assert/strict";
import { landSampler, terrainRules } from "./ground.js";
import { validate } from "./maps/format.mjs";
import packed from "./maps/read.cjs";
const maps = JSON.parse(packed);
const grids = maps.filter((m) => m.landCover);
assert(grids.length >= 24);
const map = (id) => maps.find((m) => m.id.startsWith(id + "-"));
for (const m of maps) {
  const sample = landSampler(m);
  const copy = landSampler(m);
  for (const [x, z] of m.spawns)
    assert.equal(sample.natural(x, z), copy.natural(x, z));
}
const trees = (id) =>
  Buffer.from(map(id).landCover, "base64").filter((c) => c === 10).length /
  (289 * 177);
assert(trees("14") > 0.65 && trees("33") > 0.4 && trees("23") < 0.01);
assert(!landSampler(map("05")).cold);
assert(landSampler(map("27")).tropical);
assert(["brush", "rock"].includes(landSampler(map("37")).natural(0, 0)));
assert.throws(() => validate({ ...grids[0], landCover: "AA" }), /地表数据/);
assert.throws(
  () =>
    validate({
      ...grids[0],
      landCover: Buffer.alloc(289 * 177, 77).toString("base64"),
    }),
  /地表类型/,
);
const flat = {
  id: "test",
  theme: 0,
  seed: 91,
  size: [108, 66],
  roads: [
    [
      [-50, -20],
      [50, -20],
    ],
  ],
  spawns: [],
};
const depth = (x, z) => (z < 21 ? 10 : 24 - z);
const slope = (x, z) => 0.25 * Math.max(0, x - 20);
const land = terrainRules(flat, depth, slope);
land.grove(-15, 0, "woods");
land.grove(0, -20, "woods");
const unit = (k, x = 0, z = 0) => ({ k, pos: { x, z } });
const speed = (u, x = 1) => land.motion(u, { x, z: 0 }, 1);
const soldier = unit(14, -15);
assert.equal(land.protection(soldier, false), 0.77);
assert.equal(land.protection(soldier, true), 0.77);
assert.equal(land.protection(unit(7, -15), true), 1);
assert.match(land.describe(soldier, false), /林地.*移速 −3%.*承伤 −23%/);
soldier.pos.x = 0;
assert.equal(land.protection(soldier, true), 0.84);
assert.equal(land.protection(soldier, false), 1);
assert.equal(speed(unit(7, 0, -20)), 1.24);
assert.equal(speed(unit(5, 0, -20)), 1.12);
assert.equal(speed(unit(7, -15)), 0.69);
assert.equal(speed(unit(33, -15)), 0.81);
assert.equal(speed(unit(34, -15)), 1);
assert.equal(speed(unit(7, 0, 22)), 0.72);
assert.equal(speed(unit(23, 0, 26)), 1.06);
assert.equal(speed(unit(24, 0, 26)), 0.81);
assert.equal(speed(unit(36, 0, 33)), 1);
assert.equal(speed(unit(27, 0, 26)), 1);
assert(speed(unit(7, 30)) < speed(unit(33, 30)));
assert.equal(speed(unit(7, 30), -1), 1);
assert.equal(speed(unit(35, 30)), 1);
assert.equal(land.advantage(unit(14, 30), soldier), 1.08);
assert.equal(land.advantage(unit(14, 30), unit(35)), 1);
assert.equal(land.advantage(unit(14, 30), unit(23)), 1);
assert.equal(land.advantage(unit(11, 30), soldier), 1);
for (const [code, name] of [
  [10, "woods"],
  [20, "brush"],
  [30, "plain"],
  [40, "crop"],
  [50, "town"],
  [60, "rock"],
  [70, "snow"],
  [80, "wet"],
  [90, "wet"],
  [95, "woods"],
  [100, "brush"],
]) {
  const probe = terrainRules(
    { ...flat, landCover: Buffer.alloc(289 * 177, code).toString("base64") },
    depth,
    slope,
  );
  assert.equal(probe.at(0, 0, 14), name);
  if (name === "wet") {
    assert.equal(probe.sample(unit(7)).speed, 0.63);
    assert.equal(probe.sample(unit(33)).speed, 0.79);
  }
}
const bridge = terrainRules(flat, () => -12, slope, {
  bridges: [{ x: 30, z: 0, vertical: false, half: 20, width: 4 }],
  deck: () => true,
});
assert.equal(bridge.at(30, 0, 14), "road");
assert.equal(bridge.at(30, 0, 23), "sea");
assert.equal(bridge.motion(unit(7, 30), { x: 1, z: 0 }, 1), 1.24);
console.log(
  maps.length,
  "maps,",
  grids.length,
  "land-cover grids. Ground, slope, protection, bridge, sea and air checks passed.",
);
