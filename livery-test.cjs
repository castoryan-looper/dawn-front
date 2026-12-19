const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
const code = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from "three";
import {makeModels} from "./models.js";
import {designation} from "./roster.js";
import {equipment} from "./equipment.js";
import {nations} from "./nations.js";
import {banner,paintName} from "./livery.js";
import {technology} from "./technology.js";
window.compare=()=>{
 const renderer=new T.WebGLRenderer({antialias:true});
 renderer.setSize(1000,630);
 renderer.shadowMap.enabled=true;
 const cam=new T.OrthographicCamera(-6,6,3.78,-3.78,.1,70);
 cam.position.set(8,6.8,13);cam.lookAt(0,1.48,0);
 const list=[0,1,2,3,10,14];
 const models=makeModels();
 const missing=[];
 for(const [i,n] of nations.entries()){
   const checkModel=makeModels();
   for(let k=0;k<60;k++){
   if(k===54&&i!==0)continue;
    const m=checkModel(i,k,0x7f785f);
    if(k===36&&equipment(i,k).battery){
      const expected=equipment(i,k).battery.count;
      for(let j=0;j<=expected;j++){
        const turret=m.getObjectByName("battery"+j);
        if(!!turret!==(j<expected)||(i===9&&turret&&turret.position.x<0))throw Error("gun station "+[i,j]);
      }
    }
    const mark=m.getObjectByName("nationalPatch")||m.getObjectByName("nationalFlag");
    if(k===20 ? !!mark : !mark||mark.material!==banner(i))missing.push([n.name,k]);
   }
   const ctx=banner(i).map.image.getContext("2d");
   if(new Set(new Uint32Array(ctx.getImageData(0,0,192,128).data.buffer)).size<2)throw Error("unloaded insignia "+i);
 }
 for(const f of list){
   const scene=new T.Scene();
   scene.background=new T.Color(0x29302c);
   const sun=new T.DirectionalLight(0xfff4de,2.6);
   sun.position.set(4,9,5);
   Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7});
   sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.015;
   const rim=new T.DirectionalLight(0xc3ddff,1.2);
   rim.position.set(-3,4,-6);
   scene.add(sun,rim,new T.HemisphereLight(0xf5f6ff,0xa1a696,1.46));
   const pad=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x353b38}));
   pad.rotation.x=-Math.PI/2;pad.receiveShadow=true;
   const grid=new T.GridHelper(50,50,0x494f4a,0x414844);grid.position.y=.01;scene.add(pad,grid);
   const bunker=models(f,44,0x7f785f);
   bunker.position.set(-2.48,0,-1.6);
   const tank=models(f,33,0x7f785f);
   tank.position.set(1.68,0,1.25); tank.rotation.y=.08;tank.scale.setScalar(1.19);
   scene.add(tank,bunker);
   renderer.render(scene,cam);
   const div=document.createElement("section");
   const photo=document.createElement("img");photo.src=renderer.domElement.toDataURL();
   const heading=document.createElement("h2");
   heading.textContent=nations[f].name;
   const badge=document.createElement("img");badge.src=banner(f).map.image.toDataURL();
   heading.prepend(badge);
   const palette=document.createElement("span");palette.textContent=paintName(f);
   const name=document.createElement("small");name.textContent=designation(f,33)+"   /   "+designation(f,44);
   div.append(photo,heading,palette,name);document.body.append(div);
 }
 return {missing,colors:new Set(nations.map((_,i)=>paintName(i))).size};
}
`,
  },
  bundle: true,
  write: false,
}).outputFiles[0].text;
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1536, height: 828 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 220));
    });
    const flags = require("./template.cjs").match(
      /<script type="application\/json" id="nationalFlags">.*?<\/script>/,
    )[0];
    await p.setContent(
      "<head>" +
        flags +
        "<style>body{display:grid;grid-template-columns:repeat(3,1fr);background:#121713;margin:0;padding:24px;gap:13px;color:#eef0e8;font-family:Microsoft YaHei,sans-serif}header{grid-column:1/4;font-size:24px;font-weight:700;border-left:5px solid #ffa345;padding-left:14px;line-height:34px}header i{float:right;font:16px/34px Consolas;letter-spacing:3px;color:#adb9b1}section{position:relative;background:#252c26;border:1px solid #464c41}section>img{display:block;width:100%}h2{position:absolute;top:12px;left:14px;margin:0;font-size:19px;display:flex;align-items:center;gap:10px}h2 img{width:36px}span{position:absolute;top:15px;right:14px;color:#ffda9a;font-size:15px}small{padding:0 16px;font-size:16px;line-height:39px;white-space:pre}</style></head><body><header>破晓战线　/　阵营涂装与防御阵地<i>DAWN FRONT　·　" +
        require("./package.json").version +
        "</i></header></body>",
    );
    await p.addScriptTag({ content: code });
    await p.waitForTimeout(350);
    const result = await p.evaluate(() => window.compare());
    console.log("24 factions × 59 models + Type 055", result);
    assert.equal(result.colors, 24);
    assert.deepEqual(errors, []);
    if (process.env.DAWN_CAPTURE)
      await p.screenshot({
        path: process.env.DAWN_CAPTURE + "-preview.png",
        fullPage: true,
      });
    assert.deepEqual(result.missing, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
