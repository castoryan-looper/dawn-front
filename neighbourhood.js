// Short-range interactions query a local cell list instead of the whole roster.
export function neighbourhood(size = 23, team = null) {
  const grid = new Map();
  // All units sharing a sector inspect the same snapshot during this tick.
  const queries = new Map(),
    pool = [];
  function recycle(table) {
    for (const list of table.values()) {
      list.length = 0;
      pool.push(list);
    }
    table.clear();
  }
  const id = (x, z) => x + z * 1024;
  function index(units) {
    recycle(grid);
    recycle(queries);
    for (const u of units) {
      if (u.inside || u.h <= 0) continue;
      let key = id(Math.floor(u.pos.x / size), Math.floor(u.pos.z / size));
      if (!grid.has(key)) grid.set(key, pool.pop() || []);
      grid.get(key).push(u);
    }
  }
  function around(u, hostileTo, radius) {
    const x = Math.floor(u.pos.x / size),
      z = Math.floor(u.pos.z / size);
    const cells = radius
      ? Math.ceil(radius / size)
      : u.k === 59 ||
          u.k === 22 ||
          u.k === 46 ||
          u.k === 36 ||
          u.k === 37 ||
          u.k === 51 ||
          u.k === 54 ||
          u.k === 53 ||
          u.k === 55 ||
          u.k === 24
        ? 2
        : 1;
    const key =
      id(x, z) +
      cells * 1000000 +
      (hostileTo ? ((team?.[u.s] ?? u.s) + 1) * 10000000 : 0);
    if (queries.has(key)) return queries.get(key);
    const result = pool.pop() || [];
    queries.set(key, result);
    // Never remove allies from the shared list for healing, splash or
    // avoidance. Cache a separate list per firing side and cell.
    if (hostileTo) {
      for (const v of around(u, null, radius))
        if (!hostileTo(u.s, v.s)) result.push(v);
      return result;
    }
    for (let i = x - cells; i <= x + cells; i++)
      for (let j = z - cells; j <= z + cells; j++) {
        const bin = grid.get(id(i, j));
        if (bin) result.push(...bin);
      }
    return result;
  }
  return { index, around };
}
