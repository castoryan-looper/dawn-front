import * as T from "three";

// Greyscale wear and stamped panel height in one tile. Local projection
// keeps the finish attached to independently rotating turrets, props and wheels.
function panelSheet() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d");
  let seed = 7919;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fill = (color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const rivet = (x, y, r) => {
    for (const [dy, col, size] of [
      [0, "#404040", 1],
      [1.5, "#cfcfcf", 0.73],
      [0, "#939393", 0.53],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y + dy, r * size, 0, Math.PI * 2);
      c.fill();
    }
  };
  fill("#484848", 0, 0, 1024, 1024);
  let y = 0;
  for (const h of [144, 240, 122, 250, 166, 102]) {
    let x = 0;
    while (x < 1024) {
      const w = Math.min(1024 - x, 128 * (1 + Math.floor(rand() * 3)));
      const lum = 126 + rand() * 18;
      fill("#cecece", x + 3, y + 3, w - 5, h - 5);
      fill(
        "rgb(" + lum + "," + lum + "," + lum + ")",
        x + 6,
        y + 6,
        w - 9,
        h - 9,
      );
      for (const row of [y + 14, y + h - 14])
        for (let j = x + 15; j < x + w - 8; j += 53) rivet(j, row, 4.7);
      if (rand() > 0.49 && h > 140 && w > 185) {
        const ox = x + w - 98,
          oy = y + 32;
        fill("#545454", ox, oy, 72, 57);
        fill("#ababab", ox + 2, oy + 3, 69, 54);
        fill("#787878", ox + 5, oy + 6, 64, 48);
        rivet(ox + 11, oy + 12, 4);
        rivet(ox + 59, oy + 12, 4);
        fill("#5a5a5a", ox + 18, oy + 38, 36, 4);
      }
      for (let i = 0; i < 40; i++) {
        const a = x + rand() * w,
          b = y + rand() * h;
        fill("rgba(27,27,27,.086)", a, b, 1 + rand() * 4, rand() * 52);
      }
      x += w;
    }
    y += h;
  }
  for (let i = 0; i < 8400; i++) {
    const x = rand() * 1024,
      y = rand() * 1024;
    c.strokeStyle =
      rand() < 0.55 ? "rgba(251,251,251,.31)" : "rgba(39,39,39,.24)";
    c.lineWidth = 0.5 + rand() * 1.7;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rand() * 15, y + rand() * 6 - 3);
    c.stroke();
  }
  const d = c.getImageData(0, 0, 1024, 1024),
    a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    a[i + 1] = a[i];
    a[i + 2] = Math.floor(rand() * 255);
    a[i] += (rand() - 0.5) * 27;
  }
  c.putImageData(d, 0, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
let sheet;
export function weatherFinish(shader) {
  shader.uniforms.finishSheet = { value: (sheet ??= panelSheet()) };
  shader.vertexShader =
    "varying vec3 panelAxis;\n" +
    shader.vertexShader.replace(
      "panel=position;",
      "panel=position;panelAxis=abs(normal);",
    );
  shader.fragmentShader =
    "uniform sampler2D finishSheet;varying vec3 panelAxis;\n" +
    shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `
   #include <roughnessmap_fragment>
   vec2 face=panelAxis.y>max(panelAxis.z,panelAxis.x)?panel.xz:
    panelAxis.z>panelAxis.x?panel.xy:panel.zy;
   float fabric=step(2.5,scheme.x);
   float plates=(1.-fabric)*smoothstep(.012,.044,lum);
   vec3 finish=texture2D(finishSheet,face*(scheme.x<.5?.18:.326)).rgb;
   float wear=(finish.r-.505)*plates;
   float fabricGrain=(finish.b-.5)*.116;
   diffuseColor.rgb*=1.+wear*1.21+fabricGrain;
   diffuseColor.rgb+=vec3(.063,.056,.048)*max(.0,wear);
   roughnessFactor=clamp(roughnessFactor-.094*plates-.21*wear+fabricGrain,.21,.96);
  `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
   #include <normal_fragment_maps>
   vec3 dxPanel=dFdx(-vViewPosition),dyPanel=dFdy(-vViewPosition);
   vec3 gr1=cross(dyPanel,normal),gr2=cross(normal,dxPanel);
   float areaPanel=dot(dxPanel,gr1);
   vec3 slopePanel=gr1*dFdx(finish.g)+gr2*dFdy(finish.g);
   normal=normalize(normal-clamp(slopePanel*sign(areaPanel)*.009/max(1e-7,abs(areaPanel)),vec3(-.22),vec3(.22))*plates);
  `,
      );
}
