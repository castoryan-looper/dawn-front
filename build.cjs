const fs = require("fs");
// The offline file carries all assets inline. The web edition can fetch
// binary assets directly and decode only the player's radio pack.
function bundle({ maps, surfaces, ogg } = {}) {
  const recording = ogg ?? ((file) => fs.readFileSync(file).toString("base64"));
  return require("esbuild").buildSync({
    entryPoints: ["game.js"],
    bundle: true,
    minify: true,
    define: {
      __BATTLE_WORKER__: require("./worker-source.cjs"),
      __WEB_EDITION__: String(Boolean(maps)),
      __SURFACES__: surfaces ?? require("./surfaces/read.cjs"),
      __MAPS__: maps ?? require("./maps/read.cjs"),
      __AUDIO__: JSON.stringify({
        radios: Object.fromEntries(
          require("./audio/voices.json").factions.map(({ id }) => [
            id,
            recording("audio/net/" + id + ".ogg"),
          ]),
        ),
        music: Object.fromEntries(
          ["overture", "march", "surge"].map((name) => [
            name,
            recording("audio/" + name + ".ogg"),
          ]),
        ),
        ...Object.fromEntries(
          fs
            .readdirSync("audio")
            .filter((n) => /^[ab][012]\.wav$/.test(n))
            .map((n) => [
              n.slice(0, -4),
              fs.readFileSync("audio/" + n).toString("base64"),
            ]),
        ),
      }),
    },
    write: false,
  }).outputFiles[0].text;
}
module.exports = bundle;
if (require.main === module) {
  const code = bundle();
  fs.writeFileSync(
    "play.html",
    require("./template.cjs").replace("/*GAME*/", () =>
      code
        .replace(
          "terrain.png",
          "data:image/png;base64," +
            fs.readFileSync("terrain.png").toString("base64"),
        )
        .replace(/<\/script/gi, "<\\/script"),
    ),
  );
}
