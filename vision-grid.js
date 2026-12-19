import { sonarRange } from "./maritime.js";
import { inSight } from "./equipment.js";

export function visionGrid(radius) {
  let eyes = [];
  // In team games most observers are thousands of cells from a query.
  // Index coverage, including aircraft sweeps and passive sonar. Always
  // confirm the exact visibility and stealth rules for candidate observers.
  const buckets = new Map(),
    spare = [];
  const key = (x, z) => Math.floor(x / 128) + 1024 * Math.floor(z / 128);
  const none = [];
  let indexed = false;
  // Try the last witness for this small patch first. Never cache a yes/no
  // answer: stealth, sonar and scan range differ for each target.
  const witness = new Map();
  function visible(p, extra = 0, target, t) {
    const patch = Math.floor(p.x / 16) + 512 * Math.floor(p.z / 16);
    if (indexed) {
      const eye = witness.get(patch);
      if (
        eye &&
        inSight(eye, p, (eye.vision ?? radius(eye.k)) + extra, target, t)
      )
        return true;
    }
    const local =
      indexed && extra <= 16 ? buckets.get(key(p.x, p.z)) || none : eyes;
    for (const u of local)
      if (inSight(u, p, (u.vision ?? radius(u.k)) + extra, target, t)) {
        if (indexed) witness.set(patch, u);
        return true;
      }
    return false;
  }
  function coverage(observers, t) {
    witness.clear();
    eyes = observers;
    for (const list of buckets.values()) {
      list.length = 0;
      spare.push(list);
    }
    buckets.clear();
    indexed = eyes.length >= 12;
    if (!indexed) return;
    for (const eye of eyes) {
      const { x, z } = eye.pos;
      const r = Math.max(eye.vision ?? radius(eye.k), sonarRange(eye, t)) + 20;
      for (
        let a = Math.floor((x - r) / 128);
        a <= Math.floor((x + r) / 128);
        a++
      )
        for (
          let b = Math.floor((z - r) / 128);
          b <= Math.floor((z + r) / 128);
          b++
        ) {
          const i = a + 1024 * b;
          let list = buckets.get(i);
          if (!list) buckets.set(i, (list = spare.pop() || []));
          list.push(eye);
        }
    }
  }
  return { visible, coverage };
}
