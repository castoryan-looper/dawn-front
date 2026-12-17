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
  function relief(x, z, d) {
    if (d < 0) return max(-1.2, d * 0.42);
    let a = min(1, d / 6);
    for (const [px, pz] of map.spawns)
      if (abs(x - px) < 52 && abs(z - pz) < 52)
        d = min(d, max(0, hypot(x - px, z - pz) - 24));
    return (
      0.46 * a +
      (altitude ? min(1, d / 56) * altitude(x, z) * 0.048 : 0) +
      min(1, d / 68) *
        (0.5 + 0.5 * sin(x / 51 + z / 18)) *
        (2.8 + 2.7 * cos(z / 25 - x / 21)) +
      0.15 * a * sin(x / 8) * cos(z / 6) * min(d / 18, 1)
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

// Reuse the close mesh while the view moves. At high altitude the survey chart
// replaces millions of subpixel triangles. No world-sized height buffer is allocated.
export function islandScene(scene, field, tile, chart) {
  const { waterways: w, X, Z } = field;
  const { depth, relief, colors } = w;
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
    s.fragmentShader =
      "uniform sampler2D detail;\n" +
      s.fragmentShader.replace("#include <map_fragment>", "").replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec3 mid=texture2D(detail,vMapUv*1.18).rgb;
      vec3 fine=texture2D(detail,vMapUv*4.8).rgb;
      diffuseColor.rgb*=clamp(.14+mid*1.43+fine*.51,.41,1.67);`,
      );
  };
  mat.map = detail;
  const clock = { value: 0 };
  const seaMat = new T.ShaderMaterial({
    uniforms: { clock },
    vertexShader: `
    attribute float shore;varying vec2 pos;varying float d;
    void main(){pos=position.xz;d=-shore;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,.024,position.z,1.);}`,
    fragmentShader: `uniform float clock;varying vec2 pos;varying float d;
      float hash(vec2 p){return fract(sin(dot(p,vec2(81.57,35.18)))*13578.51);}
      float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        float swell=noise(pos*.55+clock*.18);
        float h=d+.48*swell+.07*sin(pos.x+clock);
        if(h<0.) discard;
        float m=noise(pos*vec2(1.9,5.9)+swell+clock*.79);
        float n=noise(pos*vec2(3.4,12.)-clock*1.3+swell);
        vec3 c=mix(vec3(.155,.485,.443),vec3(.039,.222,.289),smoothstep(0.,11.,h));
        c+=(m+n-1.)*.088+(swell-.48)*.062+pow((m+n)*.5,11.)*.58;
        c+=vec3(.58,.65,.62)*(1.-smoothstep(.05,.83,h))*(.42+.66*m);
        gl_FragColor=vec4(c,1.);}`,
  });
  const geo = new T.PlaneGeometry(1, 1, 216, 216);
  const p = geo.attributes.position,
    uv = geo.attributes.uv;
  const tint = new T.BufferAttribute(new Float32Array(p.count * 3), 3),
    shore = new T.BufferAttribute(new Float32Array(p.count), 1);
  geo.setAttribute("color", tint);
  geo.setAttribute("shore", shore);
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
  bridgeGroup.add(approaches(field));
  for (const b of w.bridges) bridgeGroup.add(makeBridge(b));
  let ox, oz, step;
  function update(x, z, span, t) {
    clock.value = t;
    const size = span < 97 ? 1 : span < 193 ? 2 : 4;
    land.visible = water.visible = bridgeGroup.visible = span < 390;
    if (!land.visible) return;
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
      p.setXYZ(i, x, relief(x, z, d), z);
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
      tint.setXYZ(i, color.r, color.g, color.b);
    }
    for (const a of [p, uv, tint, shore]) a.needsUpdate = true;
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
    box(0, y - 0.29, t, b.width, 0.55, l, 0x77776c, tilt);
    box(0, y - 0.065, t, b.width - 0.65, 0.12, l, 0x424446, tilt);
    if (i % 2 === 0)
      box(0, y + 0.013, t, 0.11, 0.027, l * 0.73, 0xecc162, tilt);
    for (let sign of [-1, 1]) {
      const x = sign * (b.width / 2 - 0.16);
      box(x, y + 0.074, t, 0.39, 0.177, l, 0xa6a38f, tilt);
      box(x, y + 0.42, t, 0.07, 0.76, 0.093, 0x4d5251);
      for (let dy of [0.43, 0.755])
        box(x, y + dy, t, 0.08, 0.069, l, 0x7f8682, tilt);
      box(x - sign * 0.5, y + 0.023, t, 0.061, 0.04, l, 0xe8e3ce, tilt);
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
  mesh.position.set(b.x, 0, b.z);
  mesh.rotation.y = b.vertical ? 0 : Math.PI / 2;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Generate only the visible sectors. Distant vegetation is decorative and has
// no collision. Larger stands around bridgeheads have permanent footprints.
export function wildlands(scene, field, treeMat, plane, cliffs) {
  const { map, waterways: w, elevation } = field;
  const trees = new T.InstancedMesh(plane, treeMat, 10000);
  const rocks = new T.InstancedMesh(
    cliffs[0].geometry,
    cliffs[0].material,
    2000,
  );
  trees.castShadow =
    trees.receiveShadow =
    rocks.castShadow =
    rocks.receiveShadow =
      true;
  const dummy = new T.Object3D();
  scene.add(trees, rocks);
  let lastX, lastZ, lastR;
  return (cx, cz, zoom) => {
    const sx = Math.floor(cx / 40),
      sz = Math.floor(cz / 40),
      R = zoom < 120 ? 4 : zoom < 255 ? 7 : 0;
    if (sx === lastX && sz === lastZ && lastR === R) return;
    lastX = sx;
    lastZ = sz;
    lastR = R;
    trees.visible = rocks.visible = R > 0;
    if (!R) return;
    let i = 0,
      j = 0;
    for (let a = sx - R; a <= sx + R; a++)
      for (let b = sz - R; b <= sz + R; b++) {
        let seed =
          (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ map.seed) >>> 0;
        const rand = () =>
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const originX = (a + rand()) * 40,
          originZ = (b + rand()) * 40;
        const count = rand() < 0.26 ? 4 : 18;
        for (let n = 0; n < count; n++) {
          const x = originX + (rand() + rand() - 1) * 21,
            z = originZ + (rand() + rand() - 1) * 21,
            r = 0.45 + rand() * 0.65;
          if (
            w.depth(x, z) < 1.8 ||
            map.spawns.some(([u, v]) => hypot(x - u, z - v) < 36) ||
            (map.facilities || []).some(
              ([, u, v]) => hypot(x - u, z - v) < 7,
            ) ||
            map.mines.some(([u, v]) => hypot(x - u, z - v) < 8) ||
            w.bridges.some(
              (t) =>
                abs(x - t.x) < (t.vertical ? 7 : t.half + 62) &&
                abs(z - t.z) < (t.vertical ? t.half + 62 : 7),
            )
          )
            continue;
          const y = elevation(x, z);
          if (n % 5 === 1 || map.theme === 2) {
            if (j >= 2000) continue;
            dummy.position.set(x, y - 0.1, z);
            dummy.scale.setScalar(r * 0.87);
            dummy.rotation.y = seed % 15;
            dummy.updateMatrix();
            rocks.setMatrixAt(j++, dummy.matrix);
          } else {
            dummy.position.set(x, y + r * 1.5, z);
            dummy.scale.set(r * 1.73, r * 3.08, 1);
            for (let n = 0; n < 2; n++) {
              dummy.rotation.y = (seed % 8) + n * 1.57;
              dummy.updateMatrix();
              trees.setMatrixAt(i++, dummy.matrix);
            }
          }
        }
      }
    for (const [obj, count] of [
      [trees, i],
      [rocks, j],
    ]) {
      obj.count = count;
      obj.instanceMatrix.needsUpdate = true;
      obj.computeBoundingSphere();
    }
  };
}

function approaches(field) {
  const { waterways: w, elevation } = field;
  const coords = [],
    tints = [];
  for (const b of w.bridges)
    for (const sign of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= 96; i++) {
        const t = i * 0.75,
          r = (b.half + t) * sign;
        const width = b.width * (0.49 - 0.295 * min(1, t / 16));
        const center = sign * max(t - 25, 0) * 0.17;
        const x = b.x + (b.vertical ? center : r),
          z = b.z + (b.vertical ? r : center);
        if (w.depth(x, z) < 2) break;
        const row = [];
        for (const u of [-1, -0.94, -0.91, -0.02, 0.02, 0.91, 0.94, 1]) {
          const px = x + (b.vertical ? u * width : 0),
            pz = z + (b.vertical ? 0 : u * width);
          row.push([px, elevation(px, pz) + 0.071, pz]);
        }
        if (prev)
          for (let j = 0; j < 7; j++) {
            const c = new T.Color(
              j === 1 || j === 5
                ? 0xb2ab95
                : j === 3 && i % 5 > 1
                  ? 0xcc9c44
                  : j === 0 || j === 6
                    ? 0x88816a
                    : 0x4c4a44,
            );
            const opacity = min(1, (96 - i) / 26);
            for (const v of [
              prev[j],
              row[j],
              row[j + 1],
              prev[j],
              row[j + 1],
              prev[j + 1],
            ]) {
              coords.push(...v);
              tints.push(c.r, c.g, c.b, opacity);
            }
          }
        prev = row;
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tints, 4));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.receiveShadow = true;
  return mesh;
}
