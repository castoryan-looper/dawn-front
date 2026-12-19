import * as T from "three";
import { human, air, naval, building } from "./rules.js";

// One local seed keeps the decoration independent of the match RNG.
function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function foliageCard(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext("2d"),
    rand = random(1222);
  function branch(x, y, u, v, w, c) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  if (kind === "palm") {
    for (let i = 0; i < 29; i++) {
      const x = 128 + 18 * Math.sin(i / 15);
      branch(
        x,
        387 - i * 10,
        x + 1,
        376 - i * 10,
        11 - i * 0.21,
        i % 3 ? "#67513a" : "#453e30",
      );
    }
    for (let i = 0; i < 24; i++) {
      const dx = (36 + rand() * 102) * (i % 2 ? -1 : 1),
        dy = rand() * 178 - 140;
      const c = ["#425729", "#243e26", "#748236", "#516b2a"][i % 4];
      for (let j = 0; j < 38; j++) {
        const t = j / 38,
          x = 145 + dx * t,
          y = 99 + dy * t + 92 * t * t;
        branch(x, y, x + dx * 0.14, y + 26 * Math.sin(t * 3) + 6, 3.8, c);
      }
    }
  } else {
    const shrub = kind === "scrub";
    branch(128, 384, 120, 121, shrub ? 6 : 16, "#473b2f");
    const colors = shrub
      ? ["#544c28", "#696633", "#89804a", "#aea05d"]
      : ["#1e3021", "#30482a", "#435e31", "#697e40"];
    const crowns = [];
    for (let i = 0; i < 55; i++) {
      const x = 128 + (rand() - 0.5) * 170,
        y = 56 + rand() * 175 + Math.abs(x - 125) * 0.5 + (shrub ? 54 : 0);
      branch(126, shrub ? 380 : 290, x, y, 3 + rand() * 4, "#4a412e");
      crowns.push({ x, y });
    }
    for (const { x, y } of crowns.sort((a, b) => b.y - a.y)) {
      for (let j = 0; j < 160; j++) {
        const a = rand() * Math.PI * 2,
          r = Math.sqrt(rand()),
          v = r * Math.sin(a);
        ctx.fillStyle =
          colors[
            Math.max(0, Math.min(3, Math.floor(1.6 - v * 1.7 + rand() - 0.6)))
          ];
        ctx.beginPath();
        ctx.ellipse(
          x + Math.cos(a) * r * 36,
          y + v * 42,
          3 + rand() * 6,
          3 + rand() * 5,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({
    map,
    emissive: 0x101806,
    alphaTest: 0.49,
    side: T.DoubleSide,
  });
}
export function flora(env, conifer) {
  return {
    woods: env.cold ? conifer : foliageCard("canopy"),
    palm: env.tropical ? foliageCard("palm") : null,
    brush: foliageCard("scrub"),
  };
}

// Stable jittered samples, culled in 40-cell sectors. Cluster interiors
// reflect the same land classes used for combat, including off camera.
export function wildlands(scene, field, cards, plane, cliffs, land, district) {
  const { map, waterways: w, elevation } = field;
  const batches = {};
  function add(id, geometry, material, cap) {
    if (!material) return;
    const m = new T.InstancedMesh(geometry, material, cap);
    m.count = 0;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    batches[id] = m;
  }
  add("woods", plane, cards.woods, 14000);
  add("brush", plane, cards.brush, 5500);
  add("palm", plane, cards.palm, 6000);
  add("rock", cliffs[0].geometry, cliffs[0].material, 2200);
  // Most of the cliff field is sub-pixel rubble by the second zoom band.
  // Share a low-poly outcrop instead of drawing the close model everywhere.
  const outcrop = new T.IcosahedronGeometry(0.714, 0).scale(1, 0.82, 1.09);
  add("outcrop", outcrop, cliffs[0].material, 2200);
  const dummy = new T.Object3D(),
    tint = new T.Color();
  let last = "";
  return (cx, cz, span) => {
    const X = Math.floor(cx / 40),
      Z = Math.floor(cz / 40),
      R = span < 128 ? 3 : span < 270 ? 6 : 0;
    const id = X + "/" + Z + "/" + R;
    if (id === last) return;
    last = id;
    for (const m of Object.values(batches)) {
      m.visible = R > 0;
      m.count = 0;
    }
    if (!R) return;
    const density = R === 3 ? 12 : 8;
    for (let sx = X - R; sx <= X + R; sx++)
      for (let sz = Z - R; sz <= Z + R; sz++) {
        const rand = random(
          Math.imul(sx, 73856093) ^ Math.imul(sz, 19349663) ^ map.seed,
        );
        for (let i = 0; i < density * density; i++) {
          const x = (sx + ((i % density) + rand()) / density) * 40;
          const z = (sz + (Math.floor(i / density) + rand()) / density) * 40;
          if (Math.abs(x) > field.X || Math.abs(z) > field.Z) continue;
          const d = w ? w.depth(x, z) : field.coast(x) - z;
          if (d < 2.8) continue;
          let c = land.at(x, z, 14);
          const draw = rand();
          if (w?.cliff(x, z)) c = "rock";
          const chance = {
            woods: 0.74,
            brush: 0.4,
            rock: 0.25,
            sand: 0.024,
            wet: 0.26,
            crop: 0.023,
            plain: 0.028,
            snow: 0.02,
            town: map.city ? 0.129 : 0.007,
          }[c];
          if (
            !chance ||
            draw >= chance ||
            district?.overlaps(x, z, 2.2) ||
            (w &&
              w.bridges.some(
                (b) =>
                  Math.abs(x - b.x) <
                    (b.vertical ? b.width / 2 + 1.5 : b.half + 12) &&
                  Math.abs(z - b.z) <
                    (b.vertical ? b.half + 12 : b.width / 2 + 1.5),
              ))
          )
            continue;
          if (
            map.facilities?.some(
              ([, a, b]) => (a - x) ** 2 + (b - z) ** 2 < 36,
            ) ||
            map.mines.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 60)
          )
            continue;
          if (c === "woods" && land.tropical && rand() < (d < 25 ? 0.77 : 0.21))
            c = "palm";
          if (c === "sand" || c === "snow") c = "rock";
          if (c === "town" && map.city)
            c =
              land.arid && cards.palm
                ? "palm"
                : draw < 0.082
                  ? "woods"
                  : "brush";
          if (!batches[c]) c = "brush";
          const distantRock =
            c === "rock" &&
            (R > 3 || Math.abs(sx - X) > 1 || Math.abs(sz - Z) > 1);
          const m = distantRock ? batches.outcrop : batches[c],
            r = 0.68 + rand() * 0.56;
          const h = r * { woods: 3.56, palm: 4.27, brush: 0.96, rock: 0.72 }[c];
          const width =
            h *
            (c === "rock"
              ? 1.32
              : c === "brush"
                ? 1.44
                : land.cold
                  ? 0.56
                  : 0.77);
          const angle =
            c === "rock" ? rand() * Math.PI : 0.45 + (rand() - 0.5) * 0.64;
          const shade = 0.72 + 0.44 * Math.sin(31 * x + z * 41);
          if (land.cold && c === "woods")
            tint.setRGB(shade * 0.74, shade, shade * 0.84);
          else tint.setScalar(shade + 0.14);
          dummy.position.set(
            x,
            elevation(x, z) + (c === "rock" ? -0.13 : h * 0.48),
            z,
          );
          dummy.scale.set(width, h, c === "rock" ? h : 1);
          for (let side = 0; side < (c === "rock" ? 1 : 2); side++) {
            if (m.count >= m.instanceMatrix.count) break;
            dummy.rotation.set(
              side === 0 && c !== "rock" ? -0.32 : 0,
              angle + side * 1.13,
              0,
              "YXZ",
            );
            dummy.updateMatrix();
            m.setColorAt(m.count, tint);
            m.setMatrixAt(m.count++, dummy.matrix);
          }
        }
      }
    for (const m of Object.values(batches)) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
  };
}

// A soft screen-space mask thins leaves in front of visible ground units.
// Depth and combat are unchanged. Hidden contacts must never reveal a position.
export function canopyMask(cards) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  const disk = document.createElement("canvas");
  disk.width = disk.height = 48;
  const pen = disk.getContext("2d");
  const wash = pen.createRadialGradient(24, 24, 0, 24, 24, 24);
  wash.addColorStop(0, "#fff");
  wash.addColorStop(0.55, "#ffffffed");
  wash.addColorStop(1, "#fff0");
  pen.fillStyle = wash;
  pen.fillRect(0, 0, 48, 48);
  const mask = new T.CanvasTexture(canvas);
  mask.generateMipmaps = false;
  mask.minFilter = T.LinearFilter;
  const size = new T.Vector2();
  for (const mat of Object.values(cards)) {
    if (!mat) continue;
    mat.onBeforeCompile = (s) => {
      s.uniforms.canopyMap = { value: mask };
      s.uniforms.bufferSize = { value: size };
      s.fragmentShader =
        "uniform sampler2D canopyMap; uniform vec2 bufferSize;\n" +
        s.fragmentShader.replace(
          "#include <alphatest_fragment>",
          `#include <alphatest_fragment>
        float clearing=texture2D(canopyMap,gl_FragCoord.xy/bufferSize).r;
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        if(grain<clearing*.96)discard;`,
        );
    };
  }
  // In mass battles stamp the tiny occlusion texture directly. Thousands
  // of separate alpha-blended draws over the same pixels can stall Canvas.
  const field = ctx.createImageData(256, 160);
  const pixels = new Uint32Array(field.data.buffer);
  return (units, screen, w, h, zoom, renderer) => {
    const dense = units.length >= 512 && zoom >= 55;
    if (dense) pixels.fill(0xff000000);
    renderer.getDrawingBufferSize(size);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const u of units) {
      if (
        !u.mount.visible ||
        !u.g.visible ||
        u.inside ||
        building(u.k) ||
        air(u.k) ||
        naval(u.k)
      )
        continue;
      const [x, y] = screen(u);
      const r = Math.max(7, ((human(u.k) ? 0.85 : 2.15) * w) / zoom);
      if (x < -r || x > w + r || y < -r || y > h + r) continue;
      if (dense) {
        const cx = (x * 256) / w,
          cy = ((y + 0.14 * r) * 160) / h,
          rx = (r * 256) / w,
          ry = (0.95 * r * 160) / h;
        const right = Math.min(255, Math.ceil(cx + rx)),
          bottom = Math.min(159, Math.ceil(cy + ry));
        for (let j = Math.max(0, Math.floor(cy - ry)); j <= bottom; j++) {
          const dz = ((j + 0.5 - cy) / ry) ** 2;
          for (let i = Math.max(0, Math.floor(cx - rx)); i <= right; i++) {
            const d = dz + ((i + 0.5 - cx) / rx) ** 2;
            if (d >= 1) continue;
            const k = i + 256 * j;
            const opacity = Math.min(255, Math.floor((1 - d) * 366));
            if (opacity > (pixels[k] & 255))
              pixels[k] = 0xff000000 + opacity * 65793;
          }
        }
        continue;
      }
      ctx.drawImage(
        disk,
        ((x - r) * 256) / w,
        ((y - r * 0.81) * 160) / h,
        (2 * r * 256) / w,
        (1.9 * r * 160) / h,
      );
    }
    if (dense) ctx.putImageData(field, 0, 0);
    mask.needsUpdate = true;
  };
}

// A reusable tuft with bent blades. Populate small, world-anchored cells only
// while the camera is low enough to see them. No collision or simulation RNG.
export function groundCover(scene, map, land, dry, elev) {
  const r = random(27181),
    verts = [],
    tones = [],
    index = [];
  for (let i = 0; i < 17; i++) {
    const a = r() * Math.PI * 2,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const len = 0.34 + r() * 0.62,
      lean = 0.13 + r() * 0.52;
    const x = dx * r() * 0.46,
      z = dz * r() * 0.46,
      j = verts.length / 3;
    const twist = r() * 6.28,
      w = 0.025 + r() * 0.035;
    const px = w * Math.cos(twist),
      pz = w * Math.sin(twist);
    const midX = x + dx * lean * 0.27,
      midZ = z + dz * lean * 0.27;
    verts.push(
      x - px,
      -0.06,
      z - pz,
      x + px,
      -0.06,
      z + pz,
      midX - px * 0.68,
      len * 0.67,
      midZ - pz * 0.68,
      midX + px * 0.68,
      len * 0.67,
      midZ + pz * 0.68,
      x + dx * lean + 0.13,
      len,
      z + dz * lean,
    );
    const dryTip = r() > 0.67;
    tones.push(
      0.22,
      0.18,
      0.12,
      0.22,
      0.18,
      0.12,
      0.78,
      0.78,
      0.65,
      0.78,
      0.78,
      0.65,
      1,
      dryTip ? 0.76 : 1,
      0.94,
    );
    index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2, j + 2, j + 3, j + 4);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const patch = new T.InstancedMesh(geo, material, 3200);
  const item = new T.Object3D(),
    color = new T.Color();
  scene.add(patch);
  patch.receiveShadow = true;
  let previous;
  return (cx, cz, span) => {
    patch.visible = span <= 52;
    if (!patch.visible) return;
    const a = Math.floor(cx / 9),
      b = Math.floor(cz / 9),
      radius = span < 23 ? 2 : 4;
    const key = a + "/" + b + "/" + radius;
    if (previous === key) return;
    previous = key;
    patch.count = 0;
    for (let i = a - radius; i <= a + radius; i++)
      for (let j = b - radius; j <= b + radius; j++) {
        const rng = random(
          (Math.imul(i, 378509) | 0) ^ Math.imul(j, 23427) ^ map.seed ^ 0x1feb,
        );
        for (let q = 0; q < 12; q++) {
          const sx = (i + rng()) * 9,
            sz = (j + rng()) * 9;
          const type = land.at(sx, sz, 14);
          const density =
            {
              plain: 0.69,
              woods: 0.85,
              wet: 0.88,
              brush: 1,
              crop: 0.72,
              rock: 0.14,
              sand: 0.09,
              snow: 0.08,
              town: 0.08,
            }[type] || 0;
          if (rng() >= density) continue;
          const lush = type === "woods" || type === "wet",
            straw = type === "sand" || type === "crop" || type === "snow";
          const tint = straw
            ? 0xaf9053
            : !lush && rng() < 0.33
              ? 0x9b8b55
              : land.cold
                ? 0x696738
                : lush
                  ? 0x566939
                  : 0x71763a;
          const count = 1 + Math.floor(rng() * 6);
          for (let t = 0; t < count; t++) {
            const x = sx + (rng() - 0.5) * 1.43,
              z = sz + (rng() - 0.5) * 1.12;
            if (
              !dry(x, z, 0.48) ||
              land.road(x, z) ||
              patch.count >= patch.instanceMatrix.count
            )
              continue;
            const h = (0.068 + rng() * 0.143) * (lush ? 1.56 : 1);
            item.scale.set(h * 1.69, h, h * 1.32);
            item.position.set(x, elev(x, z) - 0.009, z);
            item.rotation.y = rng() * 6.28;
            item.updateMatrix();
            patch.setColorAt(
              patch.count,
              color.set(tint).multiplyScalar(0.73 + rng() * 0.61),
            );
            patch.setMatrixAt(patch.count++, item.matrix);
          }
        }
      }
    patch.instanceMatrix.needsUpdate = true;
    if (patch.instanceColor) patch.instanceColor.needsUpdate = true;
    patch.computeBoundingSphere();
  };
}
