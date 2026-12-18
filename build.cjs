const fs = require("fs");
const code = require("esbuild").buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  minify: true,
  define: {
    __SURFACES__: require("./surfaces/read.cjs"),
    __MAPS__: require("./maps/read.cjs"),
    __AUDIO__: JSON.stringify({
      radios: Object.fromEntries(
        require("./audio/voices.json").factions.map(({ id }) => [
          id,
          fs.readFileSync("audio/net/" + id + ".ogg").toString("base64"),
        ]),
      ),
      music: Object.fromEntries(
        ["overture", "march", "surge"].map((name) => [
          name,
          fs.readFileSync("audio/" + name + ".ogg").toString("base64"),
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
