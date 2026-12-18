import { translate } from "./language.js";
import { surfaceMaps } from "./surfaces.js";
import { derrick } from "./derrick.js";
import * as T from "three";

const cellCapacity = 100;
const restSeconds = 4;
const growingCells = 5;

// One instanced mesh per patch. Each cell has its own ore balance and shrinks as it is harvested.
function depositGeometry(diamond) {
  const verts = [],
    shades = [];
  const facet = (a, b, c, color) => {
    verts.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) shades.push(color.r, color.g, color.b);
  };
  let seed = diamond ? 331 : 819;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rock = (x, z, r, h, palette, crystal = false) => {
    const n = crystal ? 5 : 7,
      phase = rand() * 6.28,
      lean = 0.29 * (rand() - 0.5);
    const rows = crystal
      ? [
          [0.46, -0.1],
          [1, 0.64],
          [0.84, 0.8],
          [0.34, 1],
        ]
      : [
          [0.76, -0.17],
          [1, 0.29],
          [0.65, 0.77],
          [0.21, 1],
        ];
    let below;
    const pick = () =>
      new T.Color(palette[Math.floor(rand() * palette.length)]);
    for (let [w, t] of rows) {
      const ring = [];
      for (let i = 0; i < n; i++) {
        const a = phase + (i * 6.283185) / n,
          R = w * r * (crystal ? 1 : 0.76 + rand() * 0.44);
        ring.push([
          x + R * Math.cos(a) + h * lean * t,
          h * (t + (crystal ? 0 : rand() * 0.13)),
          z + R * Math.sin(a),
        ]);
      }
      if (below)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n,
            c = pick().multiplyScalar(t < 0.65 ? 0.52 : 1);
          facet(below[i], ring[i], ring[j], c);
          facet(below[i], ring[j], below[j], c);
        }
      below = ring;
    }
    for (let i = 1; i < n - 1; i++)
      facet(below[0], below[i + 1], below[i], pick());
  };
  const matrix = diamond
    ? [0x444e58, 0x525762, 0x625d6b]
    : [0x79684f, 0x65533d, 0x493e38];
  rock(0, 0, 0.94, 0.115, matrix);
  for (let j = 0; j < 14; j++) {
    const a = j * 2.39996,
      r = Math.sqrt(j / 14) * 0.84;
    const size = (0.16 + 0.21 * (1 - r)) * (0.76 + rand() * 0.5);
    rock(
      Math.cos(a) * r,
      Math.sin(a) * r,
      size,
      size * (0.63 + rand() * 0.7),
      matrix,
    );
  }
  for (let j = 0; j < 12; j++) {
    const a = j * 2.39996 + 1,
      r = Math.sqrt(j / 12) * 0.78;
    const size = (0.12 + 0.16 * (1 - r)) * (0.65 + rand() * 0.61);
    const palette = diamond
      ? j % 3
        ? [0x78e6fa, 0xa6ffff, 0x428ecf, 0x48c8d9, 0xe8fbff]
        : [0xb2b9fb, 0xe7efff, 0x887add, 0x818bea]
      : [0xc09038, 0xe0b765, 0xc3933a, 0xe9c876, 0x997231];
    rock(
      Math.cos(a) * r,
      Math.sin(a) * r,
      size,
      size * (diamond ? 1.92 : 1.37),
      palette,
      diamond,
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  g.computeVertexNormals();
  return g;
}
export function oreFields({
  explored = false,
  oreRate = 1,
  scene,
  config,
  coast,
  waterways,
  elev,
  road = () => false,
  obstacles,
  V,
}) {
  const big = config.size[0] > 108,
    used = new Set(),
    shapes = [false, true].map(depositGeometry);
  const mat = [false, true].map(
    (d) =>
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: d ? 0.23 : 0.56,
        metalness: d ? 0.12 : 0.32,
      }),
  );
  for (const mineral of mat) {
    mineral.onBeforeCompile = (shader) => {
      if (!surfaceMaps(shader, { seamRock: "rocky_terrain_02-Diffuse" }))
        return;
      shader.vertexShader =
        "varying vec3 localRock;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlocalRock=position;",
        );
      shader.fragmentShader =
        "varying vec3 localRock;\n" +
        shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        vec2 veinUv=localRock.xz*.51+localRock.y*vec2(.174,.42);
        vec3 grain=texture2D(seamRock,veinUv).rgb;
        float weathering=texture2D(seamRock,veinUv*3.54).r;
        float fissure=smoothstep(.22,.64,grain.r*.66+.34*weathering);
        float mineral=step(.29,max(diffuseColor.r,diffuseColor.b));
        vec3 gangue=vec3(.152,.124,.092);
        diffuseColor.rgb*=clamp(.38+grain.r*1.03+weathering*.42,.43,1.39);
        diffuseColor.rgb=mix(diffuseColor.rgb,gangue*grain,(1.-fissure)*(.30+.37*mineral));
        roughnessFactor=mix(.92,roughnessFactor,fissure*.81+.19);
      `,
        );
    };
  }
  const fields = [];
  for (let [index, [x, z, type]] of config.mines.entries()) {
    const diamond = type === "diamond";
    const radius = (big ? 7.85 : 5.55) * (diamond ? 0.88 : 1);
    let seed = (config.seed + index * 173 + 1) % 2147483647;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cells = [],
      phase = rand() * Math.PI * 2;
    for (let j = -6; j <= 6; j++)
      for (let i = -6; i <= 6; i++) {
        let a = Math.round(x + 1.52 * i + 0.72 * (j % 2)),
          b = Math.round(z + j * 1.39);
        const angle = Math.atan2(b - z, a - x);
        if (
          Math.hypot(a - x, (b - z) * 1.14) >
          radius *
            (0.94 +
              0.105 * Math.sin(3 * angle + phase) +
              0.12 * Math.sin(5 * angle + phase) +
              0.15 * rand())
        )
          continue;
        const p = V(a, b);
        if (
          Math.abs(a) >= config.size[0] / 2 - 1 ||
          Math.abs(b) >= config.size[1] / 2 - 1 ||
          (waterways
            ? waterways.depth(a, b) < 1.6 ||
              waterways.cliff(a, b) ||
              waterways.bridges.some((h) => {
                const side = Math.abs(h.vertical ? a - h.x : b - h.z),
                  along = Math.abs(h.vertical ? b - h.z : a - h.x) - h.half;
                return (
                  along < 28 &&
                  side <
                    h.width *
                      (0.5 - 0.25 * Math.min(1, Math.max(0, along) / 16)) +
                      0.75
                );
              })
            : b > coast(a) - 1.6) ||
          obstacles.some((o) => o.pos.distanceTo(p) < o.radius + 0.78) ||
          config.spawns.some(
            ([sx, sz]) =>
              Math.hypot(a - sx, b - sz) < 10 ||
              (big && Math.abs(a - sx) < 16 && Math.abs(b - sz) < 2.2) ||
              Math.hypot(a - sx, b - sz + 7) < 5,
          ) ||
          used.has(a + "," + b)
        )
          continue;
        used.add(a + "," + b);
        cells.push({
          pos: p,
          y: elev(a, b),
          stock: cellCapacity,
          last: -1,
          angle: rand() * 6.28,
          size: 0.8 + 0.42 * rand(),
        });
      }
    if (!cells.length) continue;
    // Keep the generator on dry, usable ground, even for clipped deposits.
    const center = V(x, z);
    cells.sort(
      (a, b) =>
        a.pos.distanceToSquared(center) - b.pos.distanceToSquared(center),
    );
    const candidate =
      cells.find(
        (c) => !road(c.pos.x, c.pos.z) && c.pos.distanceTo(center) <= 3,
      ) ?? cells[0];
    const origin = candidate.pos.clone();
    if (cells.length > 6) cells.splice(cells.indexOf(candidate), 1);
    for (const c of cells) c.ring = c.pos.distanceToSquared(origin);
    cells.sort((a, b) => a.ring - b.ring);
    const rig = derrick(diamond, oreRate);
    rig.position.set(origin.x - x, elev(origin.x, origin.z), origin.z - z);
    const mesh = new T.InstancedMesh(
      shapes[+diamond],
      mat[+diamond],
      cells.length,
    );
    mesh.receiveShadow = true;
    mesh.position.set(x, 0, z);
    mesh.add(rig);
    scene.add(mesh);
    const dummy = new T.Object3D();
    // Recover the nearest eligible rings first. A cell being worked cannot block another.
    const recovering = new Set();
    const perSecond = (diamond ? 1 : 2) * oreRate;
    const field = {
      pos: origin,
      rig,
      cells,
      mesh,
      known: explored,
      resource: diamond ? "钻石矿" : "金矿",
      rate: diamond ? 2 : 1,
      color: diamond ? "#7cecff" : "#ffd263",
      stock: cells.length * cellCapacity,
      capacity: cells.length * cellCapacity,
      growth: 0,
      nextGrowth: 0,
      growing: [],
      harvest(c, amount, now) {
        const taken = Math.min(c.stock, amount);
        if (!(taken > 0)) return 0;
        c.stock -= taken;
        this.stock -= taken;
        if (this.stock < 1e-8) this.stock = 0;
        this.dirty = true;
        if (oreRate && c.stock < cellCapacity) {
          c.recoverAt = now + restSeconds;
          recovering.add(c);
        }
        return taken;
      },
      regenerate(now, dt) {
        this.growth = this.nextGrowth = this.growing.length = 0;
        if (!recovering.size || this.stock >= this.capacity) return;
        this.nextGrowth = Infinity;
        for (const c of cells) {
          if (this.growing.length === growingCells) break;
          if (!recovering.has(c)) continue;
          if (c.recoverAt >= now) {
            this.nextGrowth = Math.min(this.nextGrowth, c.recoverAt);
            continue;
          }
          const remaining = Math.min(
            cellCapacity - c.stock,
            this.capacity - this.stock,
          );
          const step = perSecond * Math.min(dt, now - c.recoverAt);
          const added = step + 1e-8 >= remaining ? remaining : step;
          c.stock = Math.min(cellCapacity, c.stock + added);
          this.stock = Math.min(this.capacity, this.stock + added);
          this.dirty = true;
          this.growing.push(c);
          if (c.stock >= cellCapacity - 1e-8) {
            c.stock = cellCapacity;
            recovering.delete(c);
          }
          if (this.stock >= this.capacity) break;
        }
        if (Math.abs(this.capacity - this.stock) < 1e-8)
          this.stock = this.capacity;
        if (!Number.isFinite(this.nextGrowth)) this.nextGrowth = 0;
        this.growth = this.growing.length * perSecond;
      },
      distance(p) {
        if (this.pos.distanceTo(p) > radius * 1.5 + 10) return Infinity;
        return nearestCell(this, p).pos.distanceTo(p);
      },
      replenish(amount) {
        for (const c of cells.slice().sort((a, b) => a.stock - b.stock)) {
          const add = Math.max(0, Math.min(amount, cellCapacity - c.stock));
          c.stock += add;
          if (c.stock >= cellCapacity) recovering.delete(c);
          this.stock += add;
          amount -= add;
          if (amount <= 0) break;
        }
        // A survey on a fresh field enriches one vein.
        if (amount > 0) {
          cells[0].stock += amount;
          this.stock += amount;
        }
        this.dirty = true;
      },
      update() {
        let changed = false;
        for (let i = 0; i < cells.length; i++) {
          const c = cells[i],
            level =
              c.stock < 0.001
                ? 0
                : Math.min(1, Math.ceil(c.stock) / cellCapacity);
          if (level === c.last) continue;
          changed = true;
          c.last = level;
          dummy.position.set(c.pos.x - x, c.y, c.pos.z - z);
          dummy.rotation.y = c.angle;
          const scale = Math.sqrt(level);
          const size = level ? c.size * (0.35 + 0.65 * scale) : 0;
          dummy.scale.set(size, size * (0.22 + 0.5 * scale), size);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        if (changed) mesh.instanceMatrix.needsUpdate = true;
        this.dirty = false;
      },
    };
    field.update();
    fields.push(field);
  }
  return fields;
}
export function drawOreLabel(ctx, n, x, y, t) {
  const status = translate(
    n.growth
      ? "+" + n.growth + "/秒"
      : !n.rig.userData.enabled
        ? "再生关闭"
        : n.nextGrowth > t
          ? Math.ceil(n.nextGrowth - t) + "秒后再生"
          : "",
  );
  ctx.save();
  ctx.font = "bold 12px Microsoft YaHei";
  const resource = "◆ " + translate(n.resource);
  const part = Math.max(104, Math.ceil(ctx.measureText(resource).width) + 58);
  const extra = status
    ? Math.max(64, Math.ceil(ctx.measureText(status).width) + 12)
    : 0;
  const w = part + extra;
  const left = Math.round(x - w / 2),
    top = Math.round(y) - 16;
  ctx.fillStyle = "#171813e8";
  ctx.beginPath();
  ctx.roundRect(left, top, w, 24, 4);
  ctx.fill();
  ctx.fillStyle = "#445059";
  ctx.fillRect(left + 5, top + 20, w - 10, 2);
  ctx.fillStyle = n.color;
  ctx.fillRect(
    left + 5,
    top + 20,
    (w - 10) * Math.min(1, n.stock / n.capacity),
    2,
  );
  ctx.font = "bold 12px Microsoft YaHei";
  ctx.textAlign = "left";
  ctx.fillText(resource, left + 6, top + 15);
  ctx.textAlign = "right";
  ctx.fillStyle = n.boost > t ? "#b1efaf" : "#f0f6fa";
  ctx.fillText(
    Math.floor(n.stock + 1e-6) + (n.boost > t ? "↑" : ""),
    left + part - 7,
    top + 15,
  );
  if (status) {
    ctx.fillStyle = "#536170";
    ctx.fillRect(left + part - 1, top + 5, 1, 11);
    ctx.fillStyle = n.growth ? "#93f0b1" : "#c1cbd1";
    ctx.font = "11px Microsoft YaHei";
    ctx.textAlign = "center";
    ctx.fillText(status, left + part + extra / 2, top + 15);
  }
  ctx.restore();
  return { left, top, width: w, height: 24 };
}
export function nearestCell(field, p, available = () => true) {
  let best = Infinity,
    result = null;
  for (let c of field.cells) {
    if (!available(c)) continue;
    const d = c.pos.distanceToSquared(p);
    if (d < best) {
      best = d;
      result = c;
    }
  }
  return result;
}
