const fs = require("fs");
const code = require("esbuild").buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  minify: true,
  define: {
    __MAPS__: require("./maps/read.cjs"),
    __AUDIO__: JSON.stringify(
      Object.fromEntries(
        fs
          .readdirSync("audio")
          .filter((n) => n.endsWith(".wav"))
          .map((n) => [
            n.slice(0, -4),
            fs.readFileSync("audio/" + n).toString("base64"),
          ]),
      ),
    ),
  },
  write: false,
}).outputFiles[0].text;
fs.writeFileSync(
  "play.html",
  fs
    .readFileSync("index.html", "utf8")
    .replace(
      "cover.png",
      "data:image/png;base64," +
        fs.readFileSync("cover.png").toString("base64"),
    )
    .replace("/*GAME*/", () =>
      code
        .replace(
          "terrain.png",
          "data:image/png;base64," +
            fs.readFileSync("terrain.png").toString("base64"),
        )
        .replace(/<\/script/gi, "<\\/script"),
    ) +
    "\n<!--" +
    fs.readFileSync("NOTICE", "utf8") +
    "-->",
);
