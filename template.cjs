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
  "LICENSE",
  "NOTICE",
  "ui/fonts/OFL-Smiley-Sans.txt",
  "ui/fonts/OFL-BlackOpsOne.txt",
  "ui/icons/LICENSE",
  "ui/flags/LICENSE",
]
  .map((file) => fs.readFileSync(file, "utf8"))
  .join("\n\n");
const nationalFlags = Object.fromEntries(
  fs
    .readdirSync("ui/flags")
    .filter((n) => n.endsWith(".svg"))
    .map((n) => [
      n.slice(0, -4),
      "data:image/svg+xml;base64," +
        fs.readFileSync("ui/flags/" + n).toString("base64"),
    ]),
);
module.exports = fs
  .readFileSync("index.html", "utf8")
  .replace(
    "</head>",
    () =>
      '<script type="application/json" id="nationalFlags">' +
      JSON.stringify(nationalFlags) +
      "</script></head>",
  )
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
