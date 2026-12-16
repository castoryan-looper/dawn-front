const fs = require("node:fs"),
  path = require("node:path");
const { validate } = require("./format.mjs");
const ids = new Set();
module.exports = JSON.stringify(
  fs
    .readdirSync(__dirname)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      try {
        const m = validate(
          JSON.parse(
            fs
              .readFileSync(path.join(__dirname, f), "utf8")
              .replace(/^\uFEFF/, ""),
          ),
        );
        if (ids.has(m.id)) throw Error("地图 ID 重复 " + m.id);
        ids.add(m.id);
        return m;
      } catch (e) {
        throw Error(f + " · " + e.message);
      }
    }),
);
