const fs = require("node:fs");
const path = require("node:path");
module.exports = JSON.stringify(
  Object.fromEntries(
    fs
      .readdirSync(__dirname)
      .filter((name) => name.endsWith(".jpg"))
      .map((name) => [
        name.slice(0, -4),
        "data:image/jpeg;base64," +
          fs.readFileSync(path.join(__dirname, name)).toString("base64"),
      ]),
  ),
);
