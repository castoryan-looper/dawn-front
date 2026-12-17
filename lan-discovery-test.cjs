const { serve } = require("./lan.cjs");
const { version } = require("./package.json");
const { WebSocket } = require("ws");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const assert = require("node:assert/strict");
const dgram = require("node:dgram");
async function run() {
  const probe = dgram.createSocket("udp4");
  probe.bind(0, "127.0.0.1");
  await once(probe, "listening");
  const udp = probe.address().port;
  probe.close();
  await once(probe, "close");
  const servers = [],
    sockets = [];
  async function start() {
    const service = serve(0, true, udp);
    servers.push(service);
    await once(service, "listening");
    return "http://127.0.0.1:" + service.address().port;
  }
  async function connect(origin) {
    const s = new WebSocket(origin.replace("http", "ws") + "/lan", { origin });
    sockets.push(s);
    await once(s, "open");
    return s;
  }
  function send(s, type, options = {}) {
    s.send(JSON.stringify({ type, version, ...options }));
  }
  async function next(s, type) {
    const abort = AbortSignal.timeout(6000);
    for (;;) {
      const [data] = await once(s, "message", { signal: abort });
      const m = JSON.parse(data);
      if (m.type === type) return m;
    }
  }
  async function waitFor(origin, check) {
    let response;
    for (let i = 0; i < 70; i++) {
      response = await (await fetch(origin + "/lan-rooms")).json();
      if (check(response.rooms)) return response.rooms;
      await delay(100);
    }
    throw Error("Lobby update timeout " + JSON.stringify(response));
  }
  try {
    const [a, b] = await Promise.all([start(), start()]);
    const h = await connect(a),
      g = await connect(b);
    send(h, "create", { name: "北辰" });
    const { code } = await next(h, "room");
    const [remote] = await waitFor(b, (rows) => rows.length === 1);
    assert(remote.source && remote.code === code && remote.owner === "北辰");
    assert.equal(remote.people, 1);
    assert.equal(remote.cpu, 1);
    send(h, "setup", { map: 0, cpu: 0 });
    await next(h, "room");
    await waitFor(b, (rows) => rows[0]?.capacity === 2);
    send(g, "join", { source: "unlisted", code });
    assert.match((await next(g, "error")).error, /关闭/);
    send(g, "join", { source: remote.source, code, name: "海风" });
    const joined = await next(g, "room");
    assert.equal(joined.people[1].name, "海风");
    await waitFor(b, (rows) => rows[0]?.people === 2);
    send(g, "ready");
    assert((await next(g, "room")).people[1].ready);
    send(h, "start");
    assert.equal((await next(g, "begin")).seat, 1);
    await waitFor(b, (rows) => rows.length === 0);
    await waitFor(a, (rows) => rows.length === 0);
    send(h, "loaded");
    send(g, "loaded");
    await next(g, "go");
    send(g, "action", { action: { kind: "move" } });
    assert.equal((await next(h, "action")).seat, 1);
    send(h, "frame", { seat: 1, t: 3 });
    assert.equal((await next(g, "frame")).t, 3);
    const other = await connect(b);
    send(other, "create");
    await next(other, "room");
    await waitFor(a, (rows) => rows.length === 1);
    other.close();
    await waitFor(a, (rows) => rows.length === 0);
    console.log(
      "Two independent servers: multicast discovery, lobby changes, remote join, game traffic and removal OK",
    );
  } finally {
    sockets.forEach((s) => s.terminate());
    servers.forEach((s) => s.close());
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
