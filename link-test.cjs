// Two separate local browser contexts exchange only the codes that users see.
const { chromium } = require("playwright-core"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
async function check() {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
    ],
  });
  try {
    const issues = [];
    async function peer() {
      const page = await b.newPage({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(60000);
      page.on("pageerror", (e) => {
        issues.push(e.message);
        console.log(e.message.slice(0, 158));
      });
      page.on("request", (r) => {
        if (/^https?:/.test(r.url())) issues.push("external request");
      });
      await page.addInitScript(()=>localStorage.setItem("dawn.language.v1","zh-CN"));
      await page.goto(pathToFileURL(path.resolve("play.html")).href);
      await page.click("#network");
      await page.click("#lanDirect");
      return page;
    }
    const h = await peer(),
      g = await peer();
    await h.click("#hostMatch");
    await g.click("#joinMatch");
    async function pair(a, b) {
      await a.waitForSelector("#sendCode");
      const s = await a.inputValue("#sendCode");
      assert.ok(s.startsWith("DF08."));
      await b.fill("#receiveCode", s);
      await b.click("#acceptCode");
    }
    await pair(h, g);
    await pair(g, h);
    for (const p of [h, g]) {
      await p.waitForSelector("body.dueling", { state: "attached" });
      await p.waitForFunction(
        () => document.querySelector("#time").innerText !== "00:00",
      );
      assert.match(await p.innerText("#count"), /^部队 16$/);
      assert.equal(await p.isVisible("#build"), false);
      await p.locator("#detachment button").nth(1).click();
      await p.waitForFunction(() =>
        document.getElementById("sel").innerText.includes("2"),
      );
      console.log(await p.innerText("#name"), await p.innerText("#time"));
    }
    await g.keyboard.press("f");
    await g.keyboard.press("a");
    await g
      .locator("#map")
      .click({ button: "right", position: { x: 24, y: 62 } });
    await h.keyboard.press("f");
    await h.keyboard.press("a");
    await h
      .locator("#map")
      .click({ button: "right", position: { x: 159, y: 62 } });
    for (const p of [h, g])
      await p.waitForFunction(
        () => !document.getElementById("count").textContent.endsWith(" 16"),
        null,
        { timeout: 120000 },
      );
    const live = await h.innerText("#count");
    console.log("Contact", live, await g.innerText("#count"));
    if (process.env.FX_CAPTURE_DIR)
      await h.screenshot({
        path: path.join(process.env.FX_CAPTURE_DIR, "duel.png"),
      });
    await g.close();
    await h.waitForSelector("#msg", { timeout: 16000 });
    assert.match(
      await h.innerText("#signalTitle"),
      /连接中断|行动胜利|基地失守/,
    );
    assert.deepEqual(issues, []);
    console.log("Direct data link, commands, combat, disconnect OK");
  } finally {
    await b.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
