import { localRelief } from "./relief.js";
import { strategicView, landDetails } from "./strategic-view.js";
import { streets } from "./streets.js";
import { groundFinish } from "./surfaces.js";
import { oceanMaterial } from "./ocean.js";
import { tints } from "./ground.js";
import * as T from "three";
import { basin } from "./maps/waterways.mjs";
import { paintSurvey, theaterColors } from "./maps/survey.js";
const { min, max, abs, sin, cos, hypot, round } = Math;
export function archipelago(map) {
  const survey = basin(map);
  const { depth, bridges, deck, altitude } = survey;
  const cliff = (x, z) => altitude?.(x, z) >= 200;
  const X = 2304,
    Z = 1408;
  const palette = map.theater && theaterColors(map);
  const colors =
    palette?.ground ||
    [
      [104, 125, 74],
      [181, 191, 192],
      [186, 137, 81],
    ][map.theme];
  let atlas;
  function chart(ctx) {
    if (!atlas) {
      atlas = document.createElement("canvas");
      atlas.width = 1152;
      atlas.height = 704;
      const c = atlas.getContext("2d");
      if (altitude) paintSurvey(c, map, survey);
      else {
        const image = c.createImageData(atlas.width, atlas.height);
        const rgba = image.data;
        for (let i = 0; i < rgba.length; i += 4) {
          const x = ((i / 4) % 1152) * 4 - X,
            z = Math.floor(i / 4608) * 4 - Z;
          const d = depth(x, z);
          let rgb =
            d > 10
              ? colors
              : d > 0
                ? [195, 183, 134]
                : d > -10
                  ? [64, 140, 148]
                  : d > -33
                    ? [31, 103, 129]
                    : [16, 66, 91];
          const light =
            0.92 +
            0.075 * sin(z / 131 + cos(x / 100)) * cos(x / 93 + sin(z / 61)) +
            0.06 * sin(z / 41 + sin(x / 55)) * cos(x / 37 - z / 11) +
            0.075 * cos(z * x * 0.019);
          for (let j = 0; j < 3; j++) rgba[i + j] = rgb[j] * light;
          rgba[i + 3] = 255;
        }
        c.putImageData(image, 0, 0);
        c.translate(X / 4, Z / 4);
        c.scale(0.25, 0.25);
        for (let b of bridges) {
          c.beginPath();
          const lx = b.vertical ? 0 : b.half + 8,
            lz = b.vertical ? b.half + 8 : 0;
          c.moveTo(b.x - lx, b.z - lz);
          c.lineTo(b.x + lx, b.z + lz);
          c.strokeStyle = "#25353a";
          c.lineWidth = 21;
          c.stroke();
          c.strokeStyle = "#e2c27e";
          c.lineWidth = 10;
          c.stroke();
        }
      }
    }
    ctx.drawImage(atlas, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  // Grade the abutments on both banks, including the four-cell terrain
  // sampling margin. The same surface is used for the wheels of vehicles.
  const ramps = new Map();
  for (const b of bridges)
    for (const sign of [-1, 1]) {
      const x = b.x + (b.vertical ? 0 : sign * b.half),
        z = b.z + (b.vertical ? sign * b.half : 0);
      const pad = Math.max(28, b.width / 2 + 13);
      for (
        let a = Math.floor((x - pad) / 64);
        a <= Math.floor((x + pad) / 64);
        a++
      )
        for (
          let c = Math.floor((z - pad) / 64);
          c <= Math.floor((z + pad) / 64);
          c++
        ) {
          const key = a + 128 * c;
          if (!ramps.has(key)) ramps.set(key, []);
          ramps.get(key).push({ x, z, b, sign });
        }
    }
  const detailHeight = localRelief(map),
    plazas = new Map();
  for (const [, , , x, z] of map.city?.sights || []) {
    const plaza = { x, z, y: naturalHeight(x, z, depth(x, z)) };
    for (let j = Math.floor((z - 26) / 64); j <= Math.floor((z + 26) / 64); j++)
      for (
        let i = Math.floor((x - 26) / 64);
        i <= Math.floor((x + 26) / 64);
        i++
      ) {
        const id = i + 128 * j;
        if (!plazas.has(id)) plazas.set(id, []);
        plazas.get(id).push(plaza);
      }
  }
  function relief(x, z, d) {
    let y = naturalHeight(x, z, d);
    if (d < 0) return y;
    const zone = Math.floor(x / 64) + 128 * Math.floor(z / 64);
    const local = plazas.get(zone);
    if (local)
      for (const p of local) {
        const range = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (range < 26 ** 2) {
          const f = min(1, (26 ** 2 - range) / (26 ** 2 - 10 ** 2));
          y += (p.y - y) * f * f * (3 - 2 * f) * min(1, d / 3);
        }
      }
    const near = ramps.get(zone);
    if (near)
      for (const r of near) {
        const dx = x - r.x,
          dz = z - r.z;
        const side = abs(r.b.vertical ? dx : dz) - r.b.width / 2;
        const along = (r.b.vertical ? dz : dx) * r.sign;
        const amount = max(0, min(1, (11 - side) / 7, (24 - abs(along)) / 14));
        if (amount > 0) y += (min(0.445, max(0.34, d * 0.4)) - y) * amount;
      }
    return y;
  }
  function naturalHeight(x, z, d) {
    if (d < 0) return max(-1.2, d * 0.42);
    let a = min(1, d / 6);
    // The longest relief ramp is 68 cells beyond the 24-cell base clearing.
    // Culling any sooner leaves a square ridge around every spawn.
    for (const [px, pz] of map.spawns)
      if (abs(x - px) < 92 && abs(z - pz) < 92)
        d = min(d, max(0, hypot(x - px, z - pz) - 24));
    const ramp = min(1, d / 56),
      local = min(1, d / 28);
    const grade = altitude
      ? altitude(x, z) * (map.city?.style === "highland" ? 0.09 : 0.061)
      : 0;
    const floor = 0.46 * a;
    const small =
      detailHeight(x, z) +
      0.096 * sin(x * 0.93 + z * 0.12) * cos(z * 0.71 - x * 0.09);
    return max(
      0.16 * a,
      floor +
        grade * ramp * ramp * (3 - 2 * ramp) +
        small * local * local * (3 - 2 * local),
    );
  }
  function ground(x, z) {
    return relief(x, z, depth(x, z));
  }
  function elevation(x, z) {
    const b = deck(x, z);
    if (b) return bridgeHeight(b, b.vertical ? z - b.z : x - b.x);
    return max(0, ground(x, z));
  }
  // The same signed coastline drives rendering, dry building footprints and boat paths.
  function shore(x, z, limit = 90) {
    let a = x,
      b = z;
    for (let n = 0; n < 10; n++) {
      const d = depth(a, b);
      const dx = depth(a + 0.2, b) - depth(a - 0.2, b),
        dz = depth(a, b + 0.2) - depth(a, b - 0.2);
      const l = hypot(dx, dz) || 1;
      if (abs(d) < 0.07)
        return {
          x: a,
          z: b,
          angle: Math.atan2(-dx, -dz),
          distance: hypot(x - a, z - b),
        };
      a -= (dx * d) / l;
      b -= (dz * d) / l;
      if (hypot(a - x, b - z) > limit) break;
    }
    return { x: a, z: b, angle: 0, distance: Infinity };
  }
  return {
    map,
    chart,
    X,
    Z,
    elevation,
    coast: () => Z,
    waterways: {
      depth,
      deck,
      bridges,
      shore,
      ground,
      relief,
      colors,
      altitude,
      palette,
      cliff,
      land: (x, z, r = 0.82) =>
        (depth(x, z) >= r && !cliff(x, z)) || !!deck(x, z),
      sea: (x, z) => depth(x, z) < -1.55,
    },
  };
}
function bridgeHeight(b, t) {
  const u = min(1, max(0, (b.half - abs(t)) / min(13, b.half * 0.55)));
  return 0.47 + 2.65 * u * u * (3 - 2 * u);
}

// The close terrain follows the camera. The strategic shader reads survey
// samples in world coordinates, leaving the small chart for the radar.
export function islandScene(scene, field, tile, chart, env) {
  const { waterways: w, X, Z } = field;
  const { depth, relief, colors } = w;
  const shades = Object.fromEntries(
    Object.entries(tints).map(([k, v]) => [k, new T.Color(v)]),
  );
  const detail = new T.Texture(tile);
  detail.wrapS = detail.wrapT = T.RepeatWrapping;
  detail.anisotropy = 4;
  detail.needsUpdate = true;
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.detail = { value: detail };
    s.vertexShader =
      "attribute vec3 habitat; varying vec3 blendLand; varying float depthToBank; attribute float shore;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nblendLand=habitat; depthToBank=shore;",
      );
    s.fragmentShader =
      "uniform sampler2D detail; varying vec3 blendLand; varying float depthToBank;\n" +
      landDetails +
      s.fragmentShader.replace("#include <map_fragment>", "").replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec3 mid=texture2D(detail,vMapUv*1.18).rgb;
      vec3 fine=texture2D(detail,vMapUv*4.8).rgb;
      diffuseColor.rgb*=clamp(.14+mid*1.43+fine*.51,.41,1.67);`,
      );
  };
  mat.map = detail;
  groundFinish(mat);
  streets(mat, field);
  const clock = { value: 0 };
  const seaMat = oceanMaterial(clock, true);
  const geo = new T.PlaneGeometry(1, 1, 216, 216);
  const p = geo.attributes.position,
    uv = geo.attributes.uv;
  const tint = new T.BufferAttribute(new Float32Array(p.count * 3), 3),
    habitat = new T.BufferAttribute(new Float32Array(p.count * 3), 3),
    shore = new T.BufferAttribute(new Float32Array(p.count), 1);
  geo.setAttribute("color", tint);
  geo.setAttribute("shore", shore);
  geo.setAttribute("habitat", habitat);
  const land = new T.Mesh(geo, mat),
    water = new T.Mesh(geo, seaMat);
  land.receiveShadow = true;
  scene.add(land, water);
  const tex = new T.CanvasTexture(chart);
  tex.colorSpace = T.SRGBColorSpace;
  const far = new T.Mesh(
    new T.PlaneGeometry(X * 2, Z * 2),
    new T.MeshBasicMaterial({ map: tex }),
  );
  far.rotation.x = -Math.PI / 2;
  far.position.y = -1.5;
  scene.add(far);
  const bridgeGroup = new T.Group();
  scene.add(bridgeGroup);

  for (const b of w.bridges) bridgeGroup.add(makeBridge(b));
  let ox, oz, step, strategy;
  function update(x, z, span, t) {
    clock.value = t;
    const size = span < 97 ? 1 : span < 193 ? 2 : 4;
    land.visible = water.visible = bridgeGroup.visible = span < 390;
    far.visible = land.visible;
    if (!land.visible) {
      strategy ??= strategicView(scene, field);
      strategy.visible = true;
      strategy.material.uniforms.clock.value = t;
      return;
    }
    if (strategy) strategy.visible = false;
    if (step === size && abs(ox - x) < step * 23 && abs(oz - z) < step * 23)
      return;
    step = size;
    ox = round(x / step) * step;
    oz = round(z / step) * step;

    const color = new T.Color(),
      soil = new T.Color(0xc1ac81),
      grass = new T.Color(...colors.map((c) => c / 255)).convertSRGBToLinear();
    const tone = (rgb) =>
      new T.Color(...rgb.map((c) => c / 255)).convertSRGBToLinear();
    const peak = w.palette && tone(w.palette.summit);
    const cliff = w.palette && tone(w.palette.cliff);
    for (let i = 0; i < p.count; i++) {
      const x = ox + ((i % 217) - 108) * step,
        z = oz + (Math.floor(i / 217) - 108) * step;
      const d = depth(x, z);
      shore.setX(i, d);
      const height = relief(x, z, d);
      p.setXYZ(i, x, height, z);
      uv.setXY(i, x / 73, z / 73);
      const grain =
        0.87 +
        0.12 * sin(x / 9 + z / 13) +
        0.076 * sin(z * 0.56 - x * 0.21) +
        0.045 * sin(z * 7 + x);
      color
        .copy(soil)
        .lerp(grass, min(1, max(0, (d - 1.1) / 4.5)))
        .multiplyScalar(grain);
      if (w.altitude && d > 5) {
        const h = w.altitude(x, z);
        if (h >= 200)
          color
            .copy(cliff)
            .lerp(peak, (h - 200) / 90)
            .multiplyScalar(grain);
        else color.lerp(peak, h / 272);
      }
      habitat.setXYZ(i, 0, 0, 0);
      if (d > 3 && (!w.altitude || w.altitude(x, z) < 200)) {
        const kind = env.at(x, z, 14),
          mix = shades[kind];
        habitat.setXYZ(
          i,
          Number(kind === "town"),
          Number(kind === "crop"),
          Number(kind === "woods"),
        );
        if (mix)
          color.lerp(
            mix,
            kind === "crop" ? 0.34 + 0.08 * sin(x * 1.31 + z * 0.44) : 0.42,
          );
      }
      tint.setXYZ(i, color.r, color.g, color.b);
    }
    // Shade shallow hollows from neighbouring vertices already sampled.
    if (step <= 2)
      for (let i = 217; i < p.count - 217; i++) {
        if (i % 217 < 1 || i % 217 === 216 || shore.getX(i) <= 6) continue;
        const pit =
          p.getY(i) -
          0.25 *
            (p.getY(i - 1) + p.getY(i + 1) + p.getY(i - 217) + p.getY(i + 217));
        const ao = max(0.46, min(1.21, 1 + pit * (step === 1 ? 2.4 : 1.09)));
        tint.setXYZ(i, tint.getX(i) * ao, tint.getY(i) * ao, tint.getZ(i) * ao);
      }
    for (const a of [p, uv, tint, shore, habitat]) a.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  return update;
}

function makeBridge(b) {
  const boxes = [],
    obj = new T.Object3D();
  const length = 2 * b.half,
    count = Math.ceil(length / 1.72),
    step = length / count;
  function box(x, y, t, width, h, d, c, angle = 0) {
    obj.position.set(x, y, t);
    obj.rotation.x = angle;
    obj.scale.set(width, h, d);
    obj.updateMatrix();
    boxes.push([obj.matrix.clone(), new T.Color(c)]);
  }
  for (let i = 0; i < count; i++) {
    const t = step * (i + 0.5) - b.half,
      y = bridgeHeight(b, t);
    const tilt = -Math.atan(
      (bridgeHeight(b, t + step / 2) - bridgeHeight(b, t - step / 2)) / step,
    );
    const l = step / Math.cos(tilt) + 0.045;

    for (let sign of [-1, 1]) {
      const x = sign * (b.width / 2 - 0.16);
      box(x, y + 0.074, t, 0.39, 0.177, l, 0xa6a38f, tilt);
      box(x, y + 0.42, t, 0.07, 0.76, 0.093, 0x4d5251);
      for (let dy of [0.43, 0.755])
        box(x, y + dy, t, 0.08, 0.069, l, 0x7f8682, tilt);

      if (i % 6 === 2) {
        box(x * 0.74, (y - 0.46) / 2, t, 0.78, y + 0.13, 1.33, 0x7e7969);
        box(x, y + 1.31, t, 0.107, 2.56, 0.114, 0x4a4a40);
        box(x - sign * 0.28, y + 2.49, t, 0.728, 0.119, 0.196, 0x474537);
        box(x - sign * 0.485, y + 2.41, t, 0.295, 0.093, 0.155, 0xffd783);
      }
    }
  }
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.84 }),
    boxes.length,
  );
  boxes.forEach(([m, c], i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c);
  });
  const road = bridgeSurface(b, count);
  mesh.add(road);
  mesh.position.set(b.x, 0, b.z);
  mesh.rotation.y = b.vertical ? 0 : Math.PI / 2;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// A closed, continuous slab. Adjacent sections use identical endpoint
// coordinates. Lane paint is a band of triangles in the same surface.
export function bridgeSurface(b, count) {
  const positions = [],
    colors = [],
    w = b.width / 2;
  const stripe = [
    -w,
    -w + 0.59,
    -w + 0.69,
    -0.082,
    0.082,
    w - 0.69,
    w - 0.59,
    w,
  ];
  const stone = new T.Color(0x77776c),
    tar = new T.Color(0x505359),
    ivory = new T.Color(0xebe5ca),
    yellow = new T.Color(0xf0c067);
  function quad(a, b, c, d, tint) {
    for (const p of [a, b, c, a, c, d]) {
      positions.push(...p);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  let last;
  for (let i = 0; i <= count * 2; i++) {
    const z = b.half * (i / count - 1),
      h = bridgeHeight(b, z);
    const row = stripe.map((x) => [x, h, z]);
    row.push([w, h - 0.62, z], [-w, h - 0.62, z]);
    if (!i) quad(row[0], row[7], row[8], row[9], stone);
    if (last) {
      for (let j = 0; j < 10; j++) {
        const k = (j + 1) % 10;
        const paint =
          j >= 7
            ? stone
            : j === 1 || j === 5
              ? ivory
              : j === 3 && i % 4 < 2
                ? yellow
                : tar;
        quad(last[j], row[j], row[k], last[k], paint);
      }
    }
    last = row;
  }
  quad(last[0], last[9], last[8], last[7], stone);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const slab = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }),
  );
  slab.castShadow = slab.receiveShadow = true;
  return slab;
}
