import { translate } from "./language.js";
import { landSampler, tints } from "./ground.js";
import { archipelago } from "./archipelago.js";
import { layoutEditor } from "./maps/editor.js";
import { theaterAtlas, markLandmark, landmarkNote } from "./maps/atlas.js";
import { colors } from "./faction-menu.js";
import * as T from "three";
import records from "./maps/catalog.js";
import { validate, edgeAt } from "./maps/format.mjs";
records.forEach(validate);
const builtIns = records.length;
export const maps = records;
const W = 577,
  H = 353,
  X = 288,
  Z = 176;
const clamp = (a, max) => Math.min(max, Math.max(0, a));
const mix = (a, b, t) => a + (b - a) * t;
let cache = null;
export function battlefield(index) {
  const map = records[index];
  if (map.size[0] === 108) return null;
  if (cache?.map === map) return cache;
  if (map.size[0] === 4608) return (cache = archipelago(map));
  const env = landSampler(map);
  const { theme: id, relief, meters, spawns, mines: nodes } = map;
  const edge = Array.from({ length: W }, (_, i) => edgeAt(map, i - X));
  const bytes = relief ? atob(relief) : null,
    h = new Float32Array(W * H),
    mesh = new Float32Array(W * H);
  function coast(x) {
    let i = clamp(x + X, W - 1),
      a = Math.min(W - 2, Math.floor(i));
    return mix(edge[a], edge[a + 1], i - a);
  }

  for (let i = 0; i < h.length; i++) {
    let x = (i % W) - X,
      z = Math.floor(i / W) - Z;
    h[i] = bytes
      ? (bytes.charCodeAt(i * 2) + 256 * bytes.charCodeAt(i * 2 + 1)) * 0.25
      : 0;
    if (!bytes) {
      for (let [a, b, r, m] of map.hills || [])
        h[i] += m * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * r * r));
      h[i] +=
        (1 + Math.cos(0.1 * x + 0.05 * z + map.seed)) *
        (3 + 3 * Math.sin(0.16 * z));
      h[i] *= clamp((coast(x) - z) / 10, 1);
    }
    // Scale down steep terrain for an orthographic view. Grade level base pads.
    let dist = 31;
    for (let [a, b] of spawns) dist = Math.min(dist, Math.hypot(x - a, z - b));
    let t = clamp((dist - 13) / 18, 1);
    mesh[i] =
      Math.log1p(h[i] / 65) *
      5.24 *
      clamp((coast(x) - z) / 6, 1) *
      t *
      t *
      (3 - 2 * t);
  }
  function elevation(x, z) {
    let a = clamp(x + X, W - 1),
      b = clamp(z + Z, H - 1);
    let l = Math.min(W - 2, Math.floor(a)),
      r = Math.min(H - 2, Math.floor(b)),
      i = r * W + l;
    return mix(
      mix(mesh[i], mesh[i + 1], a - l),
      mix(mesh[i + W], mesh[i + W + 1], a - l),
      b - r,
    );
  }
  // Hillshade and hypsometric tint for both menu chart and terrain.
  function chart(ctx, preview) {
    const pixels = ctx.createImageData(W, H);
    for (let i = 0; i < h.length; i++) {
      const x = i % W,
        z = Math.floor(i / W);
      const depth = edge[x] - z + Z,
        a = h[i];
      const dx = h[i + (x < W - 1 ? 1 : 0)] - h[i - (x ? 1 : 0)],
        dz = h[i + (z < H - 1 ? W : 0)] - h[i - (z ? W : 0)];
      const slope = (dx - 0.72 * dz) / (2 * (meters || 14));
      let low = [
          [104, 117, 76],
          [138, 127, 85],
          [152, 137, 94],
        ][id],
        peak = [112, 95, 73];
      let tint = clamp(Math.log1p(a / 28) / 2, 1),
        light = clamp(slope * (preview ? 2.2 : 1.1) + 1, 1.6) * 0.86 + 0.12;
      if (
        preview &&
        Math.floor(a / 20) !== Math.floor((a + Math.hypot(dx, dz) * 0.39) / 20)
      )
        light *= 0.74;
      const cover =
        map.landCover && depth > 3 && tints[env.natural(x - X, z - Z)];
      const beach = clamp(1 - depth / [8, 3, 4][id], 1);
      for (let c = 0; c < 3; c++) {
        let land = mix(
          mix(low[c], peak[c], tint) * light,
          [198, 175, 128][c],
          beach,
        );
        if (cover)
          land = mix(land, ((cover >> (16 - 8 * c)) & 255) * light, 0.47);
        pixels.data[i * 4 + c] =
          depth >= 0
            ? land
            : mix([71, 137, 145][c], [14, 52, 72][c], clamp(-depth / 45, 1));
      }
      pixels.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return (cache = { map, id, X, Z, meters, nodes, coast, elevation, chart });
}

export function setupMaps(el, lobby, onMapChange) {
  const region = el("region"),
    rivals = el("rivals");
  const append = (m) =>
    region.add(
      new Option(
        m.name +
          "　/　" +
          (m.size[0] === 108
            ? "小型"
            : m.size[0] === 4608
              ? (m.theater?.kind || "群岛") + " · 64×"
              : "巨型"),
        m.id,
      ),
    );
  records.forEach(append);
  region.value = "38-beijing";
  function preview() {
    const map = records[region.selectedIndex],
      field = battlefield(region.selectedIndex);
    const {
      name,
      location,
      date,
      description,
      meters,
      size: [w, h],
    } = map;
    el("place").textContent = name;
    el("tourHint").hidden = !map.city;
    el("tourHint").textContent = map.city
      ? "●  L   " + translate("地标巡览") + "   /   " + map.city.sights.length
      : "";
    el("tourHint").title =
      map.city?.sights.map(([, cn]) => cn).join("  ·  ") || "";
    el("date").textContent = date || "遭遇战";
    el("context").textContent = location || "自定义地图";
    el("feature").textContent = description || "选择对手数量后开始游戏。";
    el("extent").textContent =
      w +
      " × " +
      h +
      (meters
        ? "  /  " +
          ((w * meters) / 1000).toFixed(2) +
          " × " +
          ((h * meters) / 1000).toFixed(2) +
          " km"
        : "");
    el("mapCredit").textContent = map.theater?.landmark
      ? "◆ " +
        landmarkNote(map) +
        "　/　" +
        field.waterways.bridges.length +
        " 座桥"
      : field?.waterways
        ? (map.theater?.kind || "群岛") +
          " · " +
          field.waterways.bridges.length +
          " 座桥 · " +
          map.mines.length +
          " 片矿区"
        : map.relief
          ? "现代高程重建 · Mapzen　/　架空遭遇战"
          : "原创地形　/　" + map.mines.length + " 片矿区";
    const ctx = el("relief").getContext("2d");
    if (field) field.chart(ctx, true);
    else {
      ctx.fillStyle = "#17485b";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ["#7d885b", "#b0bec7", "#b78a5f"][map.theme];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      for (let i = W; i >= 0; i--)
        ctx.lineTo(i, (0.5 + edgeAt(map, (i / W - 0.5) * w) / h) * H);
      ctx.fill();
      ctx.strokeStyle = "#333c3a";
      ctx.lineWidth = 10;
      for (let line of map.roads) {
        ctx.beginPath();
        for (let [x, z] of line)
          ctx.lineTo((x / w + 0.5) * W, (z / h + 0.5) * H);
        ctx.stroke();
      }
      ctx.fillStyle = "#363526ab";
      for (let [x, z] of map.groves) {
        ctx.beginPath();
        ctx.arc((x / w + 0.5) * W, (z / h + 0.5) * H, 14, 0, 7);
        ctx.fill();
      }
    }
    el("plainChart").getContext("2d").drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.strokeStyle = "#f3ebcf40";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      ctx.moveTo(X + i * 64 + 0.5, 0);
      ctx.lineTo(X + i * 64 + 0.5, H);
    }
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(0, Z + i * 64 + 0.5);
      ctx.lineTo(W, Z + i * 64 + 0.5);
    }
    ctx.stroke();
    const seats = lobby.render(map, preview);
    if (map.theater?.landmark) markLandmark(ctx, map);
    // Place crowded labels above/below their pins without changing spawn coordinates.
    const pins = map.spawns.map(([a, b]) => [X + (a * W) / w, Z + (b * H) / h]);
    const labels = pins.map(([x, z], n) => {
      const near = pins.findIndex(
        ([u, v], i) => i !== n && Math.hypot(x - u, z - v) < 36,
      );
      if (near < 0) return [x, z];
      const above = z < pins[near][1] || (z === pins[near][1] && n < near);
      const y = z + (above ? -25 : 25);
      ctx.strokeStyle = "#0e1e27";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = "#f6f2d7";
      ctx.lineWidth = 1.75;
      ctx.stroke();
      ctx.fillStyle = "#f6f2d7";
      ctx.beginPath();
      ctx.arc(x, z, 3, 0, Math.PI * 2);
      ctx.fill();
      return [x, Math.max(17, Math.min(H - 17, y))];
    });
    for (const [n, [x, z]] of labels.entries()) {
      const i = seats.findIndex((p) => p.start === n);
      ctx.fillStyle = i === -1 ? "#14252e88" : colors[i];
      ctx.strokeStyle =
        i === 0
          ? "#ffe9a6"
          : i > 0 && seats[i].group !== -1 && seats[i].group === seats[0].group
            ? "#adffb4"
            : "#101e26";
      ctx.lineWidth = i >= 0 ? 4 : 2;
      ctx.beginPath();
      ctx.arc(x, z, i < 0 ? 11 : 15, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = i === 0 || i === -1 ? "#fff" : "#061422";
      ctx.font = i === -1 ? "bold 15px Arial" : "bold 22px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n + 1, x, z + 1);
    }
    ctx.restore();
    el("startInfo").textContent = "我方在 " + (seats[0].start + 1) + " 号位";
    el("mapNote").textContent =
      region.selectedIndex >= builtIns
        ? "仅本页可用。请导出 JSON，以便下次载入。"
        : "";
  }
  function change() {
    onMapChange(records[region.selectedIndex]);
    let n = records[region.selectedIndex].spawns.length - 1;
    let count = Math.min(n, Number(rivals.value) || 1);
    rivals.replaceChildren();
    for (let i = 1; i <= n; i++) rivals.add(new Option(i + " 个电脑", i));
    rivals.value = count;
    rivals.disabled = n === 1;
    preview();
  }
  region.onchange = change;
  theaterAtlas(el, records.slice(0, builtIns), (index) => {
    region.selectedIndex = index;
    change();
  });
  rivals.onchange = preview;

  function addMap(obj) {
    if (records.length - builtIns >= 50)
      throw Error("本次已载入太多地图，请刷新后重试");
    records.push(obj);
    append(obj);
    region.selectedIndex = records.length - 1;
    change();
  }
  layoutEditor(el, () => records[region.selectedIndex], addMap);
  el("importMap").onclick = () => el("mapFile").click();
  el("mapFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 2100000) throw Error("地图文件大于 2 MB");
      addMap(validate(JSON.parse((await file.text()).replace(/^\uFEFF/, ""))));
    } catch (err) {
      el("mapNote").textContent = "导入失败 · " + err.message.slice(0, 60);
    }
    e.target.value = "";
  };
  el("exportMap").onclick = () => {
    const map = records[region.selectedIndex];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(map, null, 2)], { type: "application/json" }),
    );
    a.download = map.id + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  change();
}

export function paintField(gc, field, rand) {
  const { coast, chart, id } = field;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  chart(c.getContext("2d"), false);
  gc.translate(1024, 1024);
  gc.scale(3.2, 3.2);
  gc.drawImage(c, -X - 0.5, -Z - 0.5, W, H);
  gc.save();
  gc.beginPath();
  gc.moveTo(-X, -Z);
  gc.lineTo(X, -Z);
  for (let x = X; x >= -X; x--) gc.lineTo(x, coast(x) - 3);
  gc.closePath();
  gc.clip();
  const fields = landSampler(field.map);
  // Patchwork farmland, stubble rows and hedgerows.
  for (let i = 0; i < 2350; i++) {
    const x = rand() * 576 - 288,
      z = rand() * 352 - 176;
    if (z > coast(x) - 6) continue;
    gc.save();
    gc.translate(x, z);
    gc.rotate(0.32 * Math.sin(x / 44) + 0.21 * Math.cos(z / 32));
    let w = rand() * 12 + 4,
      l = rand() * 13 + 4;
    gc.fillStyle = ["#3033182e", "#9e913626", "#e8c87926", "#454b1e38"][i % 4];
    if (field.map.landCover && fields.natural(x, z) !== "crop") {
      gc.restore();
      continue;
    }
    gc.fillRect(0, 0, w, l);
    gc.fillStyle = "#19281226";
    gc.fillRect(0, 0, 0.42, l);
    if (id !== 1) for (let r = 1; r < w; r += 0.95) gc.fillRect(r, 0, 0.17, l);
    gc.restore();
  }
  const road = (points, width) => {
    gc.lineJoin = "round";
    gc.beginPath();
    points.forEach(([x, z], i) => (i ? gc.lineTo(x, z) : gc.moveTo(x, z)));
    for (let [k, col] of [
      [1.48, "#473d2e80"],
      [1, "#b9a480b3"],
      [0.5, "#75695752"],
    ]) {
      gc.lineWidth = width * k;
      gc.strokeStyle = col;
      gc.stroke();
    }
  };
  field.map.roads.forEach((line, i) => road(line, i ? 1.8 : 2.9));
  gc.restore();
  for (let i = 0; i < 26700; i++) {
    let x = rand() * 576 - 288,
      z = coast(x) - rand() ** 2 * (id ? 3 : 7);
    gc.fillStyle = i % 2 ? "#80583a40" : "#f5dea955";
    gc.fillRect(x, z, 0.47, 0.32);
  }
}

export function terrainMesh(field, material, tile) {
  const geo = new T.PlaneGeometry(640, 640, 640, 640);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++)
    pos.setZ(i, field.elevation(pos.getX(i), -pos.getY(i)));
  geo.computeVertexNormals();
  // Reuse the full ground positions, relief normals and texture coordinates.
  // Only the index spacing changes as cells become smaller than a pixel.
  const levels = new Map([[1, geo.index]]);
  geo.userData.updateLod = (span) => {
    const step = span < 195 ? 1 : span < 390 ? 2 : 4;
    if (!levels.has(step)) {
      const idx = new Uint32Array(6 * (640 / step) ** 2);
      let n = 0;
      for (let z = 0; z < 640; z += step)
        for (let x = 0; x < 640; x += step) {
          const a = z * 641 + x,
            b = a + 641 * step;
          idx[n++] = a;
          idx[n++] = b;
          idx[n++] = a + step;
          idx[n++] = b;
          idx[n++] = b + step;
          idx[n++] = a + step;
        }
      levels.set(step, new T.BufferAttribute(idx, 1));
    }
    geo.setIndex(levels.get(step));
  };
  const tex = new T.Texture(tile);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  tex.anisotropy = 4;
  material.onBeforeCompile = (s) => {
    s.uniforms.detail = { value: tex };
    s.fragmentShader =
      "uniform sampler2D detail;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
    vec3 grain=texture2D(detail,vMapUv*6.5).rgb;
    vec3 groundSpecks=texture2D(detail,vMapUv*24.3).rgb;
    diffuseColor.rgb *= clamp(.17+grain*1.4+groundSpecks*.55,.34,1.75);`,
      );
  };
  return geo;
}
