import { landSampler, tints } from "../ground.js";
import { basin } from "./waterways.mjs";

export function theaterColors(map) {
  const ground = map.theater.tint.match(/../g).map((v) => parseInt(v, 16));
  const cold = map.theme === 1;
  const sand = map.theme === 2;
  return {
    ground,
    summit: cold ? [226, 234, 232] : sand ? [147, 95, 57] : [151, 133, 87],
    cliff: cold ? [90, 104, 114] : [89, 62, 46],
    deep: cold ? [32, 65, 82] : [14, 61, 79],
    shelf: cold ? [109, 157, 172] : [50, 148, 144],
  };
}

// Generate thumbnails directly at atlas size. No WebGL context or full-size
// texture is created until this field is selected for play.
export function paintSurvey(ctx, map, survey = basin(map)) {
  const { depth, altitude, bridges } = survey;
  const { width, height } = ctx.canvas;
  const pixels = ctx.createImageData(width, height);
  const rgba = pixels.data;
  const { ground, summit, cliff, shelf, deep } = theaterColors(map);
  const land = landSampler(map);
  const beach = [204, 186, 132];
  const sx = 4608 / width,
    sz = 2816 / height;
  for (let j = 0; j < height; j++) {
    const z = (j + 0.5) * sz - 1408;
    for (let i = 0; i < width; i++) {
      const x = (i + 0.5) * sx - 2304;
      const d = depth(x, z),
        index = (i + j * width) * 4;
      let a = shelf,
        b = deep,
        weight = d < 0 ? Math.min(1, -d / 119) ** 0.6 : 0;
      let light =
        0.96 + (0.06 * (((i * 97) ^ (j * 271) ^ (i * j * 11)) % 71)) / 71;
      if (d > 0) {
        const h = altitude(x, z);
        a = d < 13 ? beach : ground;
        b = d < 13 ? ground : summit;
        weight = d < 13 ? d / 13 : Math.min(1, h / 200);
        const slope = (altitude(x + 14, z + 9) - altitude(x - 14, z - 9)) / 94;
        light *= Math.max(
          0.58,
          Math.min(map.theme === 1 ? 1.18 : 1.42, 0.95 + slope),
        );
        if (h >= 200) {
          a = cliff;
          b = summit;
          weight = (h - 200) / 75;
        } else if (h > 22 && h % 34 < 2.3) light *= 0.89;
      } else if (d > -6) light *= 1.22;
      const color = d > 5 && a !== cliff ? tints[land.natural(x, z)] : null;
      for (let k = 0; k < 3; k++) {
        let v = a[k] + (b[k] - a[k]) * weight;
        if (color) v = v * 0.67 + ((color >> ((2 - k) * 8)) & 255) * 0.33;
        rgba[index + k] = v * light;
      }
      rgba[index + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(1 / sx, 1 / sz);
  if (map.city) {
    for (let r = 2; r >= 0; r--) {
      ctx.beginPath();
      for (let i = 0; i < map.roads.length; i++) {
        if (map.city.ranks[i] !== r) continue;
        const line = map.roads[i];
        ctx.moveTo(...line[0]);
        for (let j = 1; j < line.length; j++) ctx.lineTo(...line[j]);
      }
      ctx.lineWidth = Math.max(4, sx * (r === 0 ? 1.12 : 0.74));
      ctx.strokeStyle = ["#f6e8bba8", "#e7dbc87a", "#53473685"][r];
      ctx.stroke();
    }
  }
  for (const { x, z, vertical, half } of bridges) {
    const u = vertical ? 0 : half + 8,
      v = vertical ? half + 8 : 0;
    ctx.beginPath();
    ctx.moveTo(x - u, z - v);
    ctx.lineTo(x + u, z + v);
    ctx.strokeStyle = "#24251c";
    ctx.lineWidth = Math.max(20, sx * 2.6);
    ctx.stroke();
    ctx.strokeStyle = "#ffce74";
    ctx.lineWidth = Math.max(10, sx * 1.35);
    ctx.stroke();
  }
  if (map.city)
    for (const [, , , x, z] of map.city.sights) {
      ctx.beginPath();
      ctx.arc(x, z, sx * 3.5, 0, Math.PI * 2);
      ctx.lineWidth = sx * 1.6;
      ctx.strokeStyle = "#203639";
      ctx.fillStyle = "#9dffff";
      ctx.fill();
      ctx.stroke();
    }
  ctx.restore();
}
