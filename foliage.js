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
export function wildlands(scene, field, cards, plane, cliffs, land) {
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
            town: 0.007,
          }[c];
          if (!chance || draw >= chance) continue;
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
          if (!batches[c]) c = "brush";
          const m = batches[c],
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
  return (units, screen, w, h, zoom, renderer) => {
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
      ctx.drawImage(
        disk,
        ((x - r) * 256) / w,
        ((y - r * 0.81) * 160) / h,
        (2 * r * 256) / w,
        (1.9 * r * 160) / h,
      );
    }
    mask.needsUpdate = true;
  };
}
