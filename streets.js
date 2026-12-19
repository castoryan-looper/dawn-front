import * as T from "three";

// Paint roads into the ground material itself. Even steep or decimated
// terrain then shares every vertex with the asphalt, at all three LODs.
export const roadRadius = [2.6, 1.95, 1.35];
export function streets(mat, field) {
  const {
    map,
    waterways: { bridges },
  } = field;
  if (!map.city && !bridges.length) return;
  const rural = ["farm", "prairie", "highland"].includes(map.city?.style);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.flipY = false;
  const pos = new T.Vector3();
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => "ground-streets-2";
  mat.onBeforeCompile = (s, r) => {
    compile.call(mat, s, r);
    s.uniforms.roads = { value: tex };
    s.uniforms.localBox = { value: pos };
    s.fragmentShader =
      "uniform sampler2D roads;\nuniform vec3 localBox;\n" +
      s.fragmentShader.replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
     vec4 street=texture2D(roads,(vMapUv*73.-localBox.xy)*localBox.z+.5);
     diffuseColor.rgb=mix(diffuseColor.rgb,street.rgb*clamp(.68+mid.r*.52+fine.r*.26,.70,1.22),street.a);
   `,
      );
  };
  const chunks = new Map();
  // Store line segments in 128-cell bins. No global road scan while panning.
  if (map.city)
    map.roads.forEach((line, i) => {
      for (let j = 1; j < line.length; j++) {
        const [x, z] = line[j - 1],
          [a, b] = line[j];
        const seg = [x, z, a, b, map.city.ranks[i]];
        for (
          let v = Math.floor(Math.min(z, b) / 128);
          v <= Math.floor(Math.max(z, b) / 128);
          v++
        )
          for (
            let u = Math.floor(Math.min(x, a) / 128);
            u <= Math.floor(Math.max(x, a) / 128);
            u++
          ) {
            const k = u + v * 128;
            if (!chunks.has(k)) chunks.set(k, []);
            chunks.get(k).push(seg);
          }
      }
    });
  function stroke(path, c, width) {
    ctx.strokeStyle = c;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  function ramp(b, sign) {
    ctx.save();
    ctx.translate(b.x, b.z);
    if (!b.vertical) ctx.rotate(-Math.PI / 2);
    ctx.scale(1, sign);
    ctx.translate(0, b.half);
    const width = b.width * 0.5;
    let end = 72;
    for (let t = 3; t <= 72; t += 2) {
      const v = sign * (b.half + t);
      if (
        field.waterways.depth(
          b.x + (b.vertical ? 0 : v),
          b.z + (b.vertical ? v : 0),
        ) < 1
      ) {
        end = t;
        break;
      }
    }
    const gradient = (c) => {
      const g = ctx.createLinearGradient(0, -2, 0, end);
      g.addColorStop(0, c);
      g.addColorStop(0.66, c);
      g.addColorStop(1, c + "00");
      return g;
    };
    for (const [edge, c] of [
      [0, "#b9af93"],
      [0.28, "#505359"],
    ]) {
      ctx.fillStyle = gradient(c);
      ctx.beginPath();
      const w = width - edge,
        tail = w * 0.39;
      ctx.moveTo(-w, -2);
      ctx.lineTo(w, -2);
      const t = Math.min(end, 18);
      ctx.bezierCurveTo(w, t * 0.43, tail, t * 0.7, tail, t);
      ctx.lineTo(tail, end);
      ctx.lineTo(-tail, end);
      ctx.lineTo(-tail, t);
      ctx.bezierCurveTo(-tail, t * 0.7, -w, t * 0.43, -w, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = gradient("#f0c067");
    for (let t = 0.4; t < end; t += 3.5)
      ctx.fillRect(-0.095, t, 0.19, Math.min(1.9, end - t));
    ctx.restore();
  }
  return (x, z, step) => {
    const radius = 108 * step,
      scale = canvas.width / (2 * radius);
    pos.set(x, z, 1 / (2 * radius));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 512 - x * scale, 512 - z * scale);
    const lane = [new Path2D(), new Path2D(), new Path2D()],
      seen = new Set();
    for (
      let v = Math.floor((z - radius - 5) / 128);
      v <= Math.floor((z + radius + 5) / 128);
      v++
    )
      for (
        let u = Math.floor((x - radius - 5) / 128);
        u <= Math.floor((x + radius + 5) / 128);
        u++
      ) {
        const bin = chunks.get(u + v * 128);
        if (bin)
          for (const seg of bin) {
            if (seen.has(seg)) continue;
            seen.add(seg);
            const [x1, z1, x2, z2, i] = seg;
            lane[i].moveTo(x1, z1);
            lane[i].lineTo(x2, z2);
          }
      }
    ctx.lineCap = "round";
    for (let i = 2; i >= 0; i--)
      stroke(lane[i], rural ? "#9b885f" : "#ada892", 2 * roadRadius[i] + 0.74);
    for (let i = 2; i >= 0; i--)
      stroke(
        lane[i],
        rural ? "#816b4e" : ["#505258", "#605f5d", "#73716b"][i],
        2 * roadRadius[i],
      );
    ctx.lineCap = "butt";
    if (!rural) {
      ctx.setLineDash([1.8, 1.6]);
      stroke(lane[0], "#e2c481", 0.14);
      stroke(lane[1], "#c9c8b3", 0.1);
      ctx.setLineDash([]);
    }
    for (const b of bridges)
      if (
        Math.max(Math.abs(x - b.x), Math.abs(z - b.z)) <=
        radius + b.half + 80
      ) {
        ramp(b, 1);
        ramp(b, -1);
      }
    tex.needsUpdate = true;
  };
}
