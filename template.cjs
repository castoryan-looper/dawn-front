// Bundle the same fonts, icon masks and cover in both file:// games and test pages.
// Chromium blocks separate SVG masks on local pages with an opaque origin.
const fs = require("node:fs");
const css = require("esbuild").buildSync({
  entryPoints: ["ui.css"],
  bundle: true,
  minify: true,
  loader: {
    ".png": "dataurl",
    ".woff2": "dataurl",
    ".ttf": "dataurl",
    ".svg": "dataurl",
  },
  write: false,
}).outputFiles[0].text;
const notices = [
  "NOTICE",
  "ui/fonts/OFL-Smiley-Sans.txt",
  "ui/fonts/OFL-BlackOpsOne.txt",
  "ui/icons/LICENSE",
  "ui/flags/LICENSE",
]
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n\n");
module.exports = fs
  .readFileSync("index.html", "utf8")
  .replace(
    '<link rel="stylesheet" href="ui.css" />',
    () => "<style>" + css + "</style>",
  )
  .replace(
    "</body>",
    () =>
      '<script type="text/plain" id="licenses">' +
      notices +
      "</script>\n</body>",
  );
