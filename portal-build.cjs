// Build a static desktop edition for a host without the LAN WebSocket relay.
// Keep the original offline play.html and its self-contained assets intact.
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { execFileSync } = require("node:child_process");
const bundle = require("./build.cjs");
const out = path.resolve("dist/portal");
const files = new Map();
function include(name, content = fs.readFileSync(name)) {
  const target = path.join(out, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  files.set(name, Buffer.byteLength(content));
  return "./" + name;
}

const surfaces = Object.fromEntries(
  fs
    .readdirSync("surfaces")
    .filter((n) => n.endsWith(".jpg"))
    .map((name) => [name.slice(0, -4), include("surfaces/" + name)]),
);
include("terrain.png");
include(
  "meshes.bin",
  zlib.gzipSync(fs.readFileSync("art/meshes.json"), { level: 9 }),
);
include("maps.bin", zlib.gzipSync(require("./maps/read.cjs"), { level: 9 }));
const game = bundle({
  ogg: (name) => include(name),
  surfaces: JSON.stringify(surfaces),
  maps: "theaterMaps",
});
const boot = `(async function(){
  const loading=document.getElementById("webLoading");
  try {
    async function data(file){
      const response=await fetch("./"+file);
      if(!response.ok)throw Error(file+" "+response.status);
      const stream=response.body.pipeThrough(new DecompressionStream("gzip"));
      return new Response(stream).json();
    }
    const [theaterMaps,webMeshes]=await Promise.all([data("maps.bin"),data("meshes.bin")]);
    ${game}
    loading.remove();
  } catch(error) {
    console.error(error);
    loading.textContent="Could not load Dawn Front. Reload the page to retry.";
  }
})();`;
include("battle.js", boot);
let html = require("./template.cjs");
for (const asset of [
  "cover.png",
  ...fs
    .readdirSync("ui/fonts")
    .map((file) => "ui/fonts/" + file)
    .filter((name) => /\.(?:ttf|woff2)$/.test(name)),
]) {
  const data = fs.readFileSync(asset);
  const raw = data.toString("base64");
  if (html.includes(raw)) {
    const url = include(asset, data);
    html = html.replace(
      /data:[\w./+-]+;base64,([A-Za-z0-9+/=]+)/g,
      (urlData, b64) => (b64 === raw ? url : urlData),
    );
  }
}
html = html
  .replace(
    '<small class="release">',
    '<small class="release"><span>仅限桌面端</span>　·　',
  )
  .replace("<title>", '<link rel="icon" href="data:,"/><title>')
  .replace(
    '<button id="skirmish">',
    '<button id="quickPlay"><i></i>快速开始<small>TRAINING</small></button><button id="skirmish">',
  )
  .replace(/<button id="network">.*?<\/button>/, "")
  .replace(
    "<body>",
    '<body><div id="webLoading" role="status" style="position:fixed;inset:0;z-index:10000;background:#101813;color:#ffd298;display:grid;place-items:center;font:600 20px system-ui">Loading Dawn Front…</div>',
  )
  .replace(
    /<script>\s*\/\*GAME\*\/\s*<\/script>/,
    '<script src="./battle.js"></script>',
  );
if (html.includes("/*GAME*/") || html.includes('id="network"'))
  throw Error("Portal HTML");
include("index.html", html);
const bytes = Array.from(files.values()).reduce((a, b) => a + b, 0);
console.log(
  "Desktop edition",
  files.size,
  "files,",
  bytes,
  "bytes including all voices",
);
if (bytes > 50000000 || files.size > 1500)
  throw Error("Hosting limits exceeded");
const zip = path.resolve("../Dawn-Front-CrazyGames.zip");
execFileSync(
  process.env.PYTHON || "python",
  [
    "-c",
    [
      "import sys,json,zipfile",
      "files=json.load(sys.stdin)",
      "with zipfile.ZipFile(sys.argv[1],'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:",
      " for name in files: z.write(name)",
      "with zipfile.ZipFile(sys.argv[1]) as z:",
      " assert not z.testzip() and {i.filename:i.file_size for i in z.infolist()}==files",
    ].join("\n"),
    zip,
  ],
  { cwd: out, input: JSON.stringify(Object.fromEntries(files)) },
);
console.log(zip);
