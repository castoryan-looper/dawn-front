const fs = require("fs");
const code = require("esbuild").buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
fs.writeFileSync(
  "play.html",
  fs
    .readFileSync("index.html", "utf8")
    .replace("/*GAME*/", () => code.replace(/<\/script/gi, "<\\/script")) +
    "\n<!--" +
    fs.readFileSync("NOTICE", "utf8") +
    "-->",
);
