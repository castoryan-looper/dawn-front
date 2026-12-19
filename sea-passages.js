import { Vector3 } from "three";
import { frontier } from "./frontier.js";

// Exact fallback when the 4-cell chart erased a channel or the local A*
// exhausted its budget. Condense contiguous wet cells into runs. Every
// traversable horizontal/vertical crossing is represented, including slots
// one cell wide. Segmenting long rows keeps the search local on open seas.
export function passage(start, goal, water, link) {
  const point = (x, z) => new Vector3(x, 0, z);
  const { heap, push, pop } = frontier();
  const rows = new Map();
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const connected = (x, z, a, b) =>
    (water(x, z) === 2 && water(a, b) === 2) || link({ x, z }, { x: a, z: b });
  function runs(x, z) {
    const tile = x >> 5,
      key = tile + z * 65536;
    let row = rows.get(key);
    if (row) return row;
    row = [];
    rows.set(key, row);
    const end = (tile + 1) * 32;
    for (let i = tile * 32; i < end;) {
      if (!water(i, z)) {
        i++;
        continue;
      }
      const left = i;
      while (i + 1 < end && water(i + 1, z) && connected(i, z, i + 1, z)) i++;
      row.push({ left, right: i++, z, cost: Infinity });
    }
    return row;
  }
  function enter(run, x, prev) {
    if (run.closed) return;
    const cost = prev
      ? prev.cost + Math.abs(prev.x - x) + Math.abs(prev.z - run.z)
      : 0;
    if (cost >= run.cost) return;
    run.x = x;
    run.prev = prev;
    run.cost = cost;
    push(run, cost + 1.18 * (Math.abs(goal.x - x) + Math.abs(goal.z - run.z)));
  }
  const root = runs(start.x, start.z).find(
    (r) => r.left <= start.x && r.right >= start.x,
  );
  if (!root) return [];
  enter(root, start.x, null);
  let best = root,
    end = start.x,
    nearest = Infinity;
  while (heap.length) {
    const current = pop();
    if (current.closed) continue;
    current.closed = true;
    const { left, right, z } = current;
    const gx = clamp(goal.x, left, right);
    const d = (gx - goal.x) ** 2 + (z - goal.z) ** 2;
    if (d < nearest) {
      best = current;
      end = gx;
      nearest = d;
      if (!d) break;
    }
    for (const dir of [-1, 1]) {
      const x = dir < 0 ? left : right,
        side = x + dir;
      if (x >> 5 !== side >> 5 && water(side, z) && connected(x, z, side, z)) {
        const next = runs(side, z).find(
          (r) => r.left <= side && r.right >= side,
        );
        if (next) enter(next, side, current);
      }
      for (const other of runs(left, z + dir)) {
        if (other.closed || other.right < left || other.left > right) continue;
        const lo = Math.max(left, other.left),
          hi = Math.min(right, other.right);
        const middle = clamp(goal.x, lo, hi);
        // A shallow sill can split an otherwise valid crossing. Inspect
        // every overlapping edge before declaring the two runs disconnected.
        for (let i = 0; i <= hi - lo; i++) {
          const a = middle - i,
            b = middle + i;
          const via =
            a >= lo && connected(a, z, a, z + dir)
              ? a
              : i && b <= hi && connected(b, z, b, z + dir)
                ? b
                : null;
          if (via != null) {
            enter(other, via, current);
            break;
          }
        }
      }
    }
  }
  const path = [];
  for (let run = best; run; run = run.prev) {
    // Keep adjacent centre points for the helm. A horizontal seam has
    // already consumed its one-cell step when walking back to the parent.
    const dir = Math.sign(run.x - end);
    for (let x = end; x !== run.x; x += dir) path.push(point(x, run.z));
    if (run.prev) {
      path.push(point(run.x, run.z));
      end = clamp(run.x, run.prev.left, run.prev.right);
    }
  }
  return path.reverse();
}
