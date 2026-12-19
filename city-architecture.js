import * as T from "three";
import { surfaceMaps } from "./surfaces.js";
import { kitFor } from "./city-kits.js";

// Actual wall and roof dimensions drive the texture repeats. Corner faces
// share the same floor heights, independent of footprint or street bearing.
function envelope(roof = false) {
  const mat = new T.MeshStandardMaterial({ roughness: roof ? 0.84 : 0.76 });
  mat.customProgramCacheKey = () =>
    roof ? "regional-roofs" : "regional-walls";
  mat.onBeforeCompile = (s) => {
    if (
      !surfaceMaps(s, {
        brickMap: "red_brick_03-Diffuse",
        plasterMap: "plastered_wall_02-Diffuse",
        tileMap: "roof_tiles_14-Diffuse",
        slabMap: "brushed_concrete-Diffuse",
      })
    )
      return;
    const defs =
      "varying vec3 facadePos;varying vec3 facet;varying vec3 extent;varying vec2 finish;\n";
    s.vertexShader =
      defs +
      "attribute vec2 recipe;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
     extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
     facadePos=(position+.5)*extent;
     facet=normal;finish=recipe;`,
      );
    s.fragmentShader =
      defs +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        roof
          ? `#include <color_fragment>
     vec2 st=facadePos.xz;
     vec2 uv=(abs(facet.x)>abs(facet.z)?st.yx:st)*vec2(.37,.55);
     vec3 slate=texture2D(tileMap,uv).rgb;
     float coating=texture2D(slabMap,st*.32).g;
     vec2 edge=min(st,extent.xz-st);
     float ridge=1.-smoothstep(.03,.13,min(edge.x,edge.y));
     float fluting=smoothstep(.66,.97,fract(st.x*6.));
     float roofFactor=finish.x<.5?.66+coating*.7:finish.x<1.5?.43+dot(slate,vec3(.48,.59,.33)):.71+coating*.5+.19*fluting;
     diffuseColor.rgb*=roofFactor*(1.-.27*ridge)*(.7+.3*max(facet.y,0.));`
          : `#include <color_fragment>
     if(abs(facet.y)<.5){
       float type=finish.x;
       float un=finish.y;
       float width=abs(facet.x)>.5?extent.z:extent.x;
       float z=extent.y-facadePos.y;
       float x=abs(facet.x)>.5?facadePos.z:facadePos.x;
       bool glass=type==2., brick=type==1., stone=type==0.;
       bool timber=type==3.||type==7., factory=type==6.;
       float c=glass?1.52:timber?1.02:factory?.81:1.1+un*.24;
       float n=max(2.,floor(width*c));
       vec2 q=vec2(x*n/width,z*(factory?.66:glass?1.2:timber?.79:1.0));
       vec2 f=fract(q),b=abs(f-.5);
       vec2 aa=max(.007+fwidth(q)*.47,vec2(.008));
       float fade=1.-smoothstep(.21,.83,max(aa.x,aa.y));
       float hue=fract(sin(dot(floor(q),vec2(127.132,43.54))+un*21.)*13544.5);
       float bay=step(.73,fract(floor(q.x)*.763+un));
       vec2 tex=vec2(x,-z);
       vec3 red=texture2D(brickMap,tex*.55).rgb;
       float dust=texture2D(plasterMap,tex*.44).r;
       float grey=texture2D(slabMap,tex*.48).g;
       vec3 wall=diffuseColor.rgb;
       if(brick)wall*=clamp(vec3(.14)+red*vec3(1.92,2.78,3.12),vec3(.32),vec3(1.63));
       else if(timber)wall*=.63+.51*dust+.17*step(.87,fract(z*8.));
       else wall*=.36+.59*dust+.38*grey;
       if(stone||type==4.){
         vec2 seams=fract(vec2(x*1.53+floor(z*3.)*.5,z*3.));
         wall*=1.-.19*(1.-smoothstep(.0,.079,min(seams.x,seams.y)));
       }
       if(factory)wall*=.88+.17*step(.71,fract(x*7.5));
       float corner=1.-smoothstep(.09,.21,min(x,width-x));
       wall*=1.+corner*(timber?-.5:.22);
       float u=glass?.45:factory?.394:timber?.324:type==4.?.19:stone?.248:.263;
       float v=glass?.382:factory?.221:timber?.297:type==4.?.25:.322;
       if(type==4.&&f.y<.4)u*=smoothstep(.14,.39,f.y);
       vec2 frame=1.-smoothstep(vec2(u,v)-aa,vec2(u,v)+aa,b);
       vec2 rim=1.-smoothstep(vec2(u+.046,v+.056)-aa,vec2(u+.046,v+.056)+aa,b);
       float pane=frame.x*frame.y;
       float blinds=step(.705,hue)*step(f.y,.28+hue*.28);
       vec3 sky=vec3(.18,.30,.395)*(.6+.59*sin(z*1.69+x*.29+un*16.));
       vec3 reflected=mix(vec3(.044,.068,.084),sky,.4+.21*facet.x+.19*facet.z);
       vec3 glassTint=mix(vec3(.021,.042,.058),reflected,(glass?.93:.41)*(.65+hue*.56));
       glassTint*=.65+.48*f.y;
       if(glass){
         wall=mix(vec3(.039,.062,.08),wall,.58);
         glassTint=mix(glassTint,vec3(.31,.402,.48),.23*step(.91,fract(x*.33+z*.113+un)));
       }
       if(!timber)glassTint=mix(glassTint,vec3(.235,.262,.265),blinds*(glass?.15:.41));
       glassTint=mix(glassTint,vec3(.82,.52,.24)*(.63+.37*f.y),smoothstep(.969,.993,hue)*.7);
       float mullion=max(1.-smoothstep(.005,.029+aa.x,b.x),1.-smoothstep(.0,.029+aa.y,abs(f.y-.42)));
       if(timber)mullion=max(mullion,step(.82,fract(f.x*5.)));
       glassTint=mix(glassTint,timber?vec3(.18,.062,.025):wall*.75,mullion*(1.-smoothstep(.01,.17,aa.x)));
       float trim=rim.x*rim.y-pane;
       wall=mix(wall,timber?vec3(.168,.044,.019):mix(wall*1.4,vec3(.57,.48,.38),.4),trim*.95);
       float cornice=1.-smoothstep(.018,.05+aa.y,abs(f.y-.91));
       if(glass||stone||factory)wall*=1.-.37*cornice;
       if(type==3.)wall*=.48+.52*smoothstep(.005,.072,f.x);
       if(brick||stone)wall*=1.-.41*step(b.x,.32)*step(.884,f.y);
       if(type==5.&&bay>.5)wall*=.77;
       vec3 finishColor=mix(wall,glassTint,pane);
       float shade=mix(.72,1.,smoothstep(1.58,3.62,facadePos.y))*(.71+.29*smoothstep(.0,.35,z));
       diffuseColor.rgb=mix(mix(wall,glassTint,glass?.67:.27),finishColor,fade)*shade;
     }`,
      );
  };
  return mat;
}
const { sin, cos } = Math;
function roofShape(top, depth) {
  const g = new T.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4).rotateY(
    Math.PI / 4,
  );
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * top);
      p.setZ(i, p.getZ(i) * depth);
    }
  g.computeVertexNormals();
  return g;
}
export function architecture(root, style) {
  const scratch = new T.Object3D(),
    tint = new T.Color(),
    batches = [];
  const metal = new T.MeshStandardMaterial({ roughness: 0.76 });
  const roofMat = envelope(true);
  function batch(geometry, material, limit, options = false) {
    const mesh = new T.InstancedMesh(geometry, material, limit);
    const recipe = options
      ? new T.InstancedBufferAttribute(new Float32Array(limit * 2), 2)
      : null;
    if (recipe) geometry.setAttribute("recipe", recipe);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    root.add(mesh);
    batches.push(mesh);
    return (u, y, v, w, h, d, color, k = 0, brightness = 1) => {
      if (mesh.count >= limit) return;
      scratch.position.set(a.x + cs * u + sn * v, y, a.z - sn * u + cs * v);
      scratch.rotation.y = a.angle;
      scratch.scale.set(w, h, d);
      scratch.updateMatrix();
      const i = mesh.count++;
      mesh.setMatrixAt(i, scratch.matrix);
      mesh.setColorAt(i, tint.setHex(color).multiplyScalar(light * brightness));
      recipe?.setXY(i, k, rand);
    };
  }
  let a, cs, sn, rand, light;
  const walls = batch(new T.BoxGeometry(), envelope(), 7300, true);
  const trim = batch(new T.BoxGeometry(), metal, 12800);
  const drum = batch(new T.CylinderGeometry(0.5, 0.5, 1, 10), metal, 880);
  const flat = batch(new T.BoxGeometry(), roofMat, 5100, true);
  const hip = batch(roofShape(0.55, 0.107), roofMat, 5000, true);
  const gable = batch(roofShape(1, 0.012), roofMat, 5000, true);
  const slope = batch(roofShape(0.84, 0.71), roofMat, 5000, true);
  function clear(r) {
    for (const m of batches) {
      m.count = 0;
      m.castShadow = r <= 220;
    }
  }
  function draw(lot, y, r) {
    a = lot;
    cs = cos(a.angle);
    sn = sin(a.angle);
    const [type, stone, roof, band, kind] = kitFor(a, style);
    const { width: w, depth: d, h } = a,
      top = y + h;
    const near = r === 120,
      mid = r <= 220;
    rand = (a.variant * 35) % 1;
    light = 0.83 + rand * 0.31;
    const glass = type === 2,
      stepped = kind === "step" || kind === "glass";
    const extra = stepped && h > 6;
    const setback = extra ? Math.max(1, Math.floor(h * 0.24)) : 0;
    const cap = top - setback;
    const W = extra ? w * (kind === "step" ? 0.72 : 0.88) : w,
      D = extra ? d * 0.76 : d;
    walls(0, (y - 3 + cap) * 0.5, 0, w, cap - y + 3, d, stone, type);
    if (extra) {
      flat(0, cap + 0.028, 0, w + 0.09, 0.096, d + 0.09, roof);
      walls(
        -w * 0.036,
        cap + setback * 0.5,
        0,
        W,
        setback + 0.026,
        D,
        stone,
        type,
      );
    }
    const shift = extra ? -w * 0.036 : 0;
    if (near) {
      trim(0, y + 0.13, 0, w + 0.24, 0.37, d + 0.26, 0x665f55);
      trim(0, cap - 0.128, 0, w + 0.126, 0.16, d + 0.148, band);
      // Recessed shop doors and projecting hoods on the street frontage.
      const v = d * 0.5 + 0.042,
        u = (rand - 0.5) * w * 0.47;
      trim(u, y + 0.584, v, glass ? 1.5 : 0.97, 1.08, 0.115, 0x203039);
      trim(
        u,
        y + 1.21,
        v + 0.14,
        1.75,
        0.13,
        0.49,
        type === 1 ? 0x503e35 : band,
      );
      if (h > 3.55 && type !== 6) {
        trim(0, y + 1.41, 0, w + 0.15, 0.097, d + 0.16, band);
        if (type === 5 || type === 4 || kind === "mansard") {
          for (let i = 0; i < Math.min(3, Math.floor(h - 1.5)); i++) {
            const level = cap - i - 0.93;
            trim(0, level, v + 0.12, w * 0.79, 0.085, 0.36, band);
            trim(0, level + 0.25, v + 0.26, w * 0.79, 0.044, 0.045, 0x403b39);
            for (const sign of [-1, 1])
              trim(
                sign * w * 0.38,
                level + 0.14,
                v + 0.26,
                0.04,
                0.25,
                0.04,
                0x3c3734,
              );
          }
        } else if (glass || type === 0 || type === 1) {
          const count = type === 1 ? 3 : 5;
          for (let i = 0; i <= count; i++)
            trim(
              (i / count - 0.5) * (w - 0.19),
              (cap + y) / 2,
              v - 0.006,
              0.1,
              cap - y,
              0.133,
              band,
              0,
              0.88,
            );
        }
      }
    }
    if (
      kind === "hip" ||
      kind === "court" ||
      kind === "gable" ||
      kind === "mansard" ||
      kind === "shed"
    ) {
      const height =
        kind === "mansard"
          ? 0.89
          : kind === "shed"
            ? 0.63
            : kind === "court"
              ? 0.87
              : 1.19;
      const shape =
        kind === "mansard"
          ? slope
          : kind === "shed" || kind === "gable"
            ? gable
            : hip;
      shape(
        0,
        top + height * 0.5 - 0.036,
        0,
        w + 0.42,
        height,
        d + 0.42,
        roof,
        kind === "shed" ? 2 : 1,
      );
      if (mid) {
        if (kind === "court" || kind === "hip")
          trim(0, top + height, 0, w * 0.64, 0.14, 0.19, roof, 0, 1.18);
        if (kind === "court") {
          trim(0, top - 0.24, 0, w + 0.22, 0.14, d + 0.25, 0x59352a);
          for (let s of [-1, 1])
            trim(w * 0.31 * s, top + height + 0.13, 0, 0.21, 0.35, 0.18, roof);
        } else if (kind !== "shed") {
          trim(w * 0.31, top + 0.79, -d * 0.11, 0.44, 1.49, 0.48, stone);
          trim(w * 0.31, top + 1.54, -d * 0.11, 0.55, 0.16, 0.56, band);
        }
        if (near && kind === "mansard")
          for (let j = -1; j < 2; j++) {
            trim(j * w * 0.29, top + 0.39, d * 0.464, 0.66, 0.66, 0.47, band);
            trim(
              j * w * 0.29,
              top + 0.41,
              d * 0.464 + 0.244,
              0.398,
              0.416,
              0.06,
              0x223543,
            );
            trim(j * w * 0.29, top + 0.76, d * 0.464, 0.81, 0.12, 0.61, roof);
          }
        if (near && kind === "shed")
          for (let j = -1; j < 2; j++)
            trim(
              j * w * 0.27,
              top + 0.46,
              0.066,
              0.81,
              0.32,
              d * 0.65,
              0x708488,
            );
      }
    } else {
      flat(shift, top + 0.039, 0, W + 0.13, 0.125, D + 0.15, roof, 0);
      if (!mid) return;
      if (near) {
        for (let s of [-1, 1]) {
          trim(shift, top + 0.167, s * D * 0.49, W, 0.196, 0.109, band);
          trim(shift + s * W * 0.49, top + 0.16, 0, 0.103, 0.181, D, band);
        }
      }
      if (kind === "tank" || (kind === "terrace" && rand > 0.48)) {
        const u = -W * 0.24;
        if (near)
          for (let sign of [-1, 1])
            trim(
              u + sign * 0.383,
              top + 0.47,
              -D * 0.11,
              0.094,
              0.819,
              0.73,
              0x434041,
            );
        const wood = kind === "tank";
        drum(
          u,
          top + 1.208,
          -D * 0.11,
          1.14,
          1.024,
          1.14,
          wood ? 0x77523a : 0xdad4bc,
        );
        drum(u, top + 1.714, -D * 0.11, 1.22, 0.116, 1.22, 0x4b5153);
        if (near) drum(u, top + 0.89, -D * 0.11, 1.18, 0.083, 1.18, 0x3a4247);
      }
      const u = shift + W * (0.11 + 0.13 * rand);
      const lift = glass ? 0.78 : 0.55;
      trim(
        u,
        top + lift * 0.5 + 0.09,
        -D * 0.09,
        W * 0.313,
        lift,
        D * 0.35,
        glass ? 0x495862 : stone,
      );
      trim(
        u,
        top + lift + 0.132,
        -D * 0.09,
        W * 0.34,
        0.106,
        D * 0.38,
        0x9b988a,
      );
      if (near) {
        for (let i = 0; i < 2; i++) {
          trim(
            shift + (i - 1) * 0.76,
            top + 0.298,
            D * 0.28,
            0.67,
            0.4,
            0.76,
            0x888f8d,
          );
          drum(
            shift + (i - 1) * 0.76,
            top + 0.509,
            D * 0.28,
            0.488,
            0.039,
            0.488,
            0x383e40,
          );
        }
        if (rand > 0.59 && stepped)
          trim(u, top + lift + 0.92, 0, 0.056, 1.81, 0.056, 0x606975);
      }
    }
  }
  function flush() {
    for (const m of batches)
      if (m.count)
        for (const attr of [
          m.instanceMatrix,
          m.instanceColor,
          m.geometry.attributes.recipe,
        ]) {
          if (!attr) continue;
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, m.count * attr.itemSize);
          attr.needsUpdate = true;
        }
  }
  return { clear, draw, flush };
}
