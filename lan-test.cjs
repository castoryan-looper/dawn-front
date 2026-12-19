const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { serve } = require("./lan.cjs");
const { once } = require("node:events");
async function test() {
  const local = process.env.LAN_TEST_URL;
  const server = local ? null : serve(0, true);
  if (server) await once(server, "listening");
  const base = local || "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--no-proxy-server",
    ],
  });
  const errors = [];
  let packet;
  async function peer(url, name) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(65000);
    page.on("pageerror", (e) => {
      if (errors.length < 5) console.log(name, e.message.slice(0, 180));
      errors.push(e.message);
    });
    page.on("websocket", (socket) =>
      socket.on("framereceived", ({ payload }) => {
        const m = JSON.parse(payload);
        if (m.type === "frame") packet = m;
      }),
    );
    await page.addInitScript(() => localStorage.setItem("dawn.language.v1", "zh-CN"));
    await page.goto(url);
    if (name === "北辰") {
      await page.locator("#lanRoom .close").click();
      await page.click("#network");
    }
    await page.fill("#lanName", name);
    return page;
  }
  try {
    const h = await peer(base + "#lan", "北辰");
    const g = await peer((process.env.LAN_GUEST_URL || base) + "#lan", "海风");
    await g.waitForSelector("#lanEmpty");
    await h.click("#lanCreate");
    await g.waitForSelector("#lanList button:enabled");
    assert.match(await g.innerText("#lanList"), /北辰/);
    await h.waitForSelector("#lanWaiting");
    await h.selectOption("#lanMap", "0");
    await h.waitForFunction(
      () => document.getElementById("lanCPU").value === "0",
    );
    await g.waitForFunction(() =>
      document.getElementById("lanList").textContent.includes("松岭前线"),
    );
    await g.click("#lanList button");
    await g.waitForSelector("#lanWaiting");
    assert.equal(await h.innerText("#lanAdvert"), "房间已满");
    await g.click("#lanLeave");
    await h.waitForFunction(() =>
      document.getElementById("lanAdvert").textContent.includes("加入 1 人"),
    );
    await h.selectOption("#lanMap", "6");
    await h.waitForFunction(
      () => !document.querySelector("#lanCPU option[value='1']").disabled,
    );
    await h.selectOption("#lanCPU", "1");
    await h.waitForSelector("#lanRows>div:nth-child(2)");
    await g.waitForFunction(() =>
      document.getElementById("lanList").textContent.includes("1 电脑"),
    );
    await g.click("#lanList button:enabled");
    await g.waitForSelector("#lanRows>div:nth-child(3)");
    const difficulty = '#lanRows select[aria-label*="难度"]';
    await h.locator(difficulty).first().selectOption({ index: 2 });
    await g.waitForFunction(
      (s) => document.querySelector(s)?.selectedIndex === 2,
      difficulty,
    );
    assert(await g.locator(difficulty).first().isDisabled());
    await g.locator("#lanRows .mine select").first().selectOption("6");
    await h.waitForFunction(
      () => document.querySelectorAll("#lanRows select")[2].value === "6",
    );
    await g.click("#lanReady");
    await h.waitForSelector("#lanReady:enabled");
    if (local)
      await h
        .locator("#lanRoom")
        .screenshot({ path: "../../work/lan-room.png" });
    console.log("Coop lobby ready");
    const spectator = await peer(base + "#lan", "候补");
    await spectator.waitForSelector("#lanList button");
    await h.click("#lanReady");
    await spectator.waitForSelector("#lanEmpty");
    await spectator.close();
    for (const page of [h, g])
      await page.waitForSelector("body.networked", { state: "attached" });
    await g.waitForFunction(
      () => document.querySelector("#time").innerText !== "00:00",
    );
    assert(
      packet?.rows.some((row) => row[2] === 0) &&
        packet.rows.some((row) => row[2] === 1),
    );
    assert(!packet.rows.some((row) => row[2] === 2), "unseen enemy leaked");
    console.log(
      "Shared vision",
      packet.rows.length,
      await g.innerText("#name"),
    );
    await g.keyboard.press("d");
    await g.waitForSelector('#build [data-k="12"]:enabled');
    await g.click('#build [data-k="12"]');
    await g.waitForSelector("#job");
    assert.equal(await h.isVisible("#job"), false);
    await h.keyboard.press("d");
    await h.waitForSelector('#build [data-k="12"]:enabled');
    await g.keyboard.press("v");
    await g.click("#map", { position: { x: 100, y: 52 } });
    await g.waitForSelector("#survey:disabled");
    assert(packet.scans.length > 0);
    console.log("MCVs deployed; independent construction and recon", packet.t);
    if (local) await g.screenshot({ path: "../../work/lan-field.png" });
    await g.waitForFunction(() =>
      document.querySelector("#job").textContent.includes("点击部署"),
    );
    await g.click("#job");
    const field = g.locator("body>canvas").first(),
      box = await field.boundingBox();
    let placed;
    for (const [x, y] of [
      [0.55, 0.58],
      [0.56, 0.42],
      [0.42, 0.32],
      [0.34, 0.56],
      [0.51, 0.33],
      [0.36, 0.41],
    ]) {
      placed = [box.x + x * box.width, box.y + y * box.height];
      await g.mouse.click(...placed);
      await g.waitForTimeout(600);
      if (!(await g.isVisible("#job"))) break;
    }
    await g.waitForSelector("#job", { state: "hidden", timeout: 9000 });
    const plant = packet.rows.find((r) => r[2] === 1 && r[1] === 12);
    assert(plant);
    await g.mouse.click(placed[0], placed[1] - 26);
    const sell = g.locator('#inspector [data-command="sell"]');
    await sell.waitFor({ timeout: 8000 });
    assert.match(await sell.innerText(), /\+400/);
    await sell.click();
    const cash = packet.post.money;
    await g.click('#inspector [data-command="confirmSale"]');
    for(let i=0;i<30 && packet.rows.some(r=>r[0]===plant[0]);i++)
      await g.waitForTimeout(100);
    assert(!packet.rows.some(r=>r[0]===plant[0]),"guest sale");
    assert(packet.post.money >= cash + 400,"guest credit");
    assert(!packet.deaths?.includes(plant[0]),"sale was reported as a loss");
    console.log("Guest sale and host refund OK");
    await g.keyboard.press("f");
    await g.click("#map", { button: "right", position: { x: 101, y: 53 } });
    await g.waitForTimeout(1700);
    assert(
      packet.rows.some((r) => r[2] === 1 && r[12] != null),
      "guest movement",
    );
    await h.close();
    await g.waitForSelector('#msg[data-state="disconnected"]');
    assert.deepEqual(errors, []);
    console.log("Guest power plant, movement and disconnect OK");
  } finally {
    await browser.close();
    server?.close();
  }
}
test().catch((e) => {
  console.error(e.message.slice(0, 700));
  process.exitCode = 1;
});
