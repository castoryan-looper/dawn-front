// Identical inline classic worker for file://, LAN and the portal bundle.
const { buildSync } = require("esbuild");
module.exports = JSON.stringify(
  buildSync({
    entryPoints: ["battle-worker.js"],
    bundle: true,
    minify: true,
    write: false,
  }).outputFiles[0].text,
);
