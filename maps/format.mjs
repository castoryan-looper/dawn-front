import { basin } from "./waterways.mjs";
// Shared by the game, the menu and offline validation. A map contains no scripts or URLs.
export const edgeAt = (map, x) => {
  const coast = map.coast;
  let u = Math.max(0, Math.min(1, x / map.size[0] + 0.5)) * (coast.length - 1);
  let a = Math.min(coast.length - 2, Math.floor(u));
  return coast[a] + (coast[a + 1] - coast[a]) * (u - a);
};
const styles = new Set(
  "hutong manhattan paris berlin london highland iraq nile oldtown gulf bund walled tokyo korea rome strait bay winter farm prairie".split(
    " ",
  ),
);
const models = new Set(
  "arc arch barn basil blue bolshoi brandenburg buckingham cairotower cathay cctv chapel chrysler citadel clock colosseum customs dom drum eiffel empire farm ferry freedom galata gate grand gwang haye heaven keep kremlin kuwait liberty louvre martyr mausoleum nineveh notredame nuri octagon pagoda palace pantheon pass peter pyramid pyramids reichstag rotunda seminary seoulgate sky sophia station stpaul tokyo victory village wallgate warehouse westminster".split(
    " ",
  ),
);
export function validate(map) {
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  check(map?.format === "dawn-map/1", "格式应为 dawn-map/1");
  check(
    typeof map.id === "string" && /^[a-z0-9_-]{1,48}$/.test(map.id),
    "地图 ID 不合法",
  );
  for (let k of ["name", "location", "description", "date"]) {
    if (k !== "name" && map[k] === undefined) continue;
    check(
      typeof map[k] === "string" &&
        map[k].trim() &&
        map[k].length <= (k === "description" ? 110 : 26),
      "请检查 " + k,
    );
  }
  check(
    [0, 1, 2].includes(map.theme) &&
      Number.isInteger(map.seed) &&
      map.seed > 0 &&
      map.seed < 2147483647,
    "主题或随机种子无效",
  );
  check(
    Array.isArray(map.size) &&
      map.size.length === 2 &&
      ["108,66", "576,352", "4608,2816"].includes(map.size.join(",")) &&
      map.size.every(Number.isInteger),
    "尺寸支持 108×66、576×352 或 4608×2816",
  );
  const [X, Z] = map.size.map((n) => n / 2);
  const list = (a, limit) => Array.isArray(a) && a.length <= limit;
  const point = (p, border = 0) =>
    list(p, 2) &&
    p.length === 2 &&
    p.every(Number.isFinite) &&
    Math.abs(p[0]) <= X + border &&
    Math.abs(p[1]) <= Z + border;
  if (map.landCover !== undefined) {
    check(
      typeof map.landCover === "string" &&
        map.landCover.length === Math.ceil((289 * 177) / 3) * 4 &&
        /^[A-Za-z0-9+/]+$/.test(map.landCover),
      "地表数据应为 289 × 177 字节",
    );
    const grid = atob(map.landCover);
    for (let i = 0; i < grid.length; i++)
      check(
        [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100].includes(
          grid.charCodeAt(i),
        ),
        "未知的地表类型",
      );
  }
  const mega = X === 2304;
  if (map.theater !== undefined) {
    const t = map.theater;
    check(
      mega &&
        t &&
        ["城市", "海岸", "山地", "港湾", "河网", "陆战", "海岛"].includes(
          t.kind,
        ) &&
        typeof t.tint === "string" &&
        /^[0-9a-f]{6}$/.test(t.tint) &&
        typeof t.landmark === "string" &&
        t.landmark.length <= 18,
      "战区资料无效",
    );
    for (const layer of [t.coast, t.height])
      check(
        typeof layer === "string" &&
          layer.length === ((289 * 177) / 3) * 4 &&
          atob(layer).length === 289 * 177,
        "战区地形网格无效",
      );
    check(
      list(t.spans, 32) &&
        t.spans.every((b) => {
          if (!list(b, 5) || b.length !== 5 || !b.every(Number.isFinite))
            return false;
          const [x, z, axis, r, w] = b;
          return (
            [0, 1].includes(axis) &&
            r >= 8 &&
            r <= 300 &&
            w >= 8 &&
            w <= 18 &&
            Math.abs(x) + (axis ? w / 2 : r) < X &&
            Math.abs(z) + (axis ? r : w / 2) < Z
          );
        }),
      "战区桥跨无效",
    );
  } else if (mega) {
    check(
      list(map.channels, 10) &&
        map.channels.length > 0 &&
        map.channels.every(
          (c) =>
            list(c, 6) &&
            c.length === 6 &&
            ["x", "z"].includes(c[0]) &&
            c.slice(1).every(Number.isFinite) &&
            Math.abs(c[1]) <= (c[0] === "x" ? X : Z) &&
            c[2] >= 9 &&
            c[2] <= 100 &&
            c[3] >= 0 &&
            c[3] <= 250 &&
            c[4] >= 75 &&
            c[4] <= 600 &&
            Math.abs(c[5]) < 1000,
        ),
      "水道参数无效",
    );
    check(
      list(map.bridges, 96) &&
        map.bridges.every(
          (b) =>
            list(b, 3) &&
            b.length === 3 &&
            b.every(Number.isFinite) &&
            Number.isInteger(b[0]) &&
            map.channels[b[0]] &&
            Math.abs(b[1]) < (map.channels[b[0]][0] === "x" ? Z : X) &&
            b[2] >= 8 &&
            b[2] <= 18,
        ),
      "桥梁参数无效",
    );
    check(
      list(map.bays || [], 24) &&
        (map.bays || []).every(
          (b) =>
            list(b, 3) &&
            b.length === 3 &&
            point(b.slice(0, 2)) &&
            Number.isFinite(b[2]) &&
            b[2] > 0 &&
            b[2] < 500,
        ),
      "海湾参数无效",
    );
  } else
    check(
      list(map.coast, 2 * X + 1) &&
        map.coast.length >= 2 &&
        map.coast.every((v) => Number.isFinite(v) && v >= -Z + 12 && v <= Z),
      "岸线数据无效",
    );
  const grid = mega && basin(map);
  if (map.city !== undefined) {
    const c = map.city;
    check(
      map.theater &&
        map.landCover &&
        c &&
        styles.has(c.style) &&
        list(c.ranks, 3200) &&
        c.ranks.length === map.roads?.length &&
        c.ranks.every((r) => Number.isInteger(r) && r >= 0 && r <= 2),
      "街区或路网等级无效",
    );
    check(
      list(c.sights, 10) &&
        c.sights.length > 0 &&
        c.sights.every(
          (s) =>
            list(s, 6) &&
            s.length === 6 &&
            models.has(s[0]) &&
            s
              .slice(1, 3)
              .every(
                (n) => typeof n === "string" && n.trim() && n.length <= 48,
              ) &&
            point(s.slice(3, 5), -12) &&
            Number.isFinite(s[5]) &&
            Math.abs(s[5]) <= 360 &&
            grid.depth(s[3], s[4]) > 1 &&
            grid.altitude(s[3], s[4]) < 200,
        ),
      "城市地标无效",
    );
    check(
      list(map.roads, 3200) &&
        map.roads.reduce((n, r) => n + (r?.length ?? 10000), 0) <= 10000,
      "路网过长",
    );
  }
  const distance = mega
    ? (x, z) => (grid.altitude?.(x, z) >= 200 ? 0 : grid.depth(x, z))
    : (x, z) => edgeAt(map, x) - z;
  check(list(map.spawns, 8) && map.spawns.length >= 2, "需要 2 至 8 个出生点");
  for (let [i, p] of map.spawns.entries()) {
    check(
      point(p, -12) && distance(...p) >= 12,
      "出生点 " + (i + 1) + " 太靠近地图边缘或水域",
    );
    check(
      !map.city?.sights.some((s) => Math.hypot(p[0] - s[3], p[1] - s[4]) < 18),
      "出生点太靠近地标",
    );
    check(
      map.spawns
        .slice(0, i)
        .every(([x, z]) => Math.hypot(x - p[0], z - p[1]) >= 30),
      "出生点过近",
    );
  }
  check(
    list(map.facilities || [], 96) &&
      (map.facilities || []).every(
        (v) =>
          list(v, 3) &&
          v.length === 3 &&
          ["hospital", "refinery", "airfield"].includes(v[0]) &&
          point(v.slice(1), -3) &&
          distance(v[1], v[2]) > 3 &&
          map.spawns.every(([x, z]) => Math.hypot(x - v[1], z - v[2]) > 9),
      ),
    "请检查公共建筑类别和位置",
  );
  if (map.theater?.landmark)
    check(map.facilities?.length > 0, "请放置战略要地");
  for (let k of ["mines", "groves"]) {
    check(
      list(map[k], k === "mines" ? 64 : 540) &&
        map[k].every(
          (p) =>
            (point(p) ||
              (k === "mines" &&
                list(p, 3) &&
                p.length === 3 &&
                point(p.slice(0, 2)) &&
                ["gold", "diamond"].includes(p[2]))) &&
            distance(p[0], p[1]) > 0 &&
            map.spawns.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) > 10),
        ),
      "请检查 " + k + " 的数量、位置或与出生点的距离",
    );
  }
  check(
    list(map.roads, map.city ? 3200 : 64) &&
      map.roads.every(
        (r) => list(r, 600) && r.length >= 2 && r.every((p) => point(p, 4)),
      ),
    "道路无效",
  );
  check(
    !map.hills ||
      (X === 288 &&
        list(map.hills, 32) &&
        map.hills.every(
          (h) =>
            list(h, 4) &&
            h.length === 4 &&
            h.every(Number.isFinite) &&
            point(h.slice(0, 2)) &&
            h[2] >= 5 &&
            h[2] <= 300 &&
            h[3] >= 0 &&
            h[3] <= 600,
        )),
    "山丘无效",
  );
  if (map.relief !== undefined) {
    check(
      X === 288 &&
        typeof map.relief === "string" &&
        map.relief.length === Math.ceil((577 * 353 * 2) / 3) * 4 &&
        atob(map.relief).length === 577 * 353 * 2,
      "高程网格无效",
    );
  }
  if (map.meters !== undefined)
    check(
      Number.isFinite(map.meters) && map.meters >= 1 && map.meters < 1000,
      "比例尺无效",
    );
  return map;
}
