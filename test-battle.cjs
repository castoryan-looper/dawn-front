// Run real game logic with a manual clock. These hooks are never bundled into play.html.
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const source = fs
  .readFileSync("game.js", "utf8")
  .replaceAll("requestAnimationFrame(frame);", "")
  .replace(
    /const realtime\s*=[^;]*;/,
    process.env.LIVE ? "$&" : "const realtime=(dt)=>simulate(dt);",
  )
  .replace(
    "let last = performance.now()",
    `
  window.battle = {
    liveFrame:frame,weaponDamage,
    threadWarm:async()=>{
      combat.warm();
      while(!combat.ready&&!combat.disabled)await new Promise(r=>setTimeout(r,5));
      if(combat.disabled)throw new Error("Worker failed to start");
    },
    threadClock:(dt,publish)=>simulate(dt,true,publish),
    threadBusy:()=>combat.busy,
    threadInfo:()=>({...combat.info}),threadStep:async()=>{
    if(!combat.ready)await window.battle.threadWarm();
    return new Promise(resolve=>{
      const start=performance.now();
      let sent;
      tick(.05,()=>resolve({main:sent-start+performance.now()-combat.info.returned,worker:combat.info.worker}));
      sent=performance.now();
    });
  },execute,credits:()=>money,command,speak,aviation,issueMove,mining,scene:S,above,animation,sound,scramble,updateWing,aimBatteries,salvo,posts,opponents,bases,starts,spawn,expand,canExpand,free,civic,shorePoint,pathTo,
    renderer:R,simulate,screen,selected,district,waterways,delivered,nodes,units:()=>units,clock:()=>t,stats,missing,
    select,deploy,produce,order,queues,remaining,land,coverFor,V,fx,fog,project,mini,move,tech:researched,
    focus(x,z,w=42){cx=x;cz=z;zoom=w;frame(last+50)},
    render(){frame(last+40)},end:()=>end,
    advance(seconds) { for(let i=0;i<20*seconds && !end;i++)tick(.05) }
  };
  let last = performance.now()`,
  )
  .replace(
    "terrain.png",
    "data:image/png;base64," +
      fs.readFileSync("terrain.png").toString("base64"),
  );
const maps = require("./maps/read.cjs");
const bundle = require("esbuild").buildSync({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  define: {
    __BATTLE_WORKER__: require("./worker-source.cjs"),
    __SURFACES__: require("./surfaces/read.cjs"),
    __MAPS__: maps,
    __AUDIO__: "{}",
  },
}).outputFiles[0].text;
const template = require("./template.cjs").replace("/*GAME*/", () => bundle);
exports.maps = JSON.parse(maps);
exports.withBrowser = async (test) => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const errors = [];
    await test(async (deviceScaleFactor = 1) => {
      const p = await b.newPage({
        deviceScaleFactor,
        viewport: { width: 1366, height: 768 },
        reducedMotion: "reduce",
        offline: true,
      });
      p.on("pageerror", (e) => {
        console.error(e.message);
        errors.push(e.message);
      });
      await p.setContent(template);
      await p.selectOption("#hubLanguage", "zh-CN");
      await p.click("#skirmish");
      return p;
    });
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
};
exports.template = template;
