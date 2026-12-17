const { serve } = require("./lan.cjs");
const { version } = require("./package.json");
const { WebSocket } = require("ws");
const assert = require("node:assert/strict");
const { once } = require("node:events");
async function verify() {
  const server = serve(0, true);
  await once(server, "listening");
  const sockets = [];
  const origin = "http://127.0.0.1:" + server.address().port;
  const connect = async () => {
    const sock = new WebSocket(origin.replace("http", "ws") + "/lan", {
      origin,
    });
    sockets.push(sock);
    await once(sock, "open");
    return sock;
  };
  const send = (s, type, options = {}) =>
    s.send(JSON.stringify({ type, version, ...options }));
  function receive(s, type) {
    return new Promise((resolve, reject) => {
      function listener(data) {
        const m = JSON.parse(data);
        if (type === m.type) {
          s.off("message", listener);
          clearTimeout(timer);
          resolve(m);
        }
      }
      const timer = setTimeout(() => reject(Error("timeout " + type)), 4000);
      s.on("message", listener);
    });
  }
  try {
    assert.equal((await fetch(origin + "/lan.cjs")).status, 404);
    const h = await connect();
    send(h, "create");
    const { code } = await receive(h, "room");
    send(h, "setup", { map: 6, cpu: 0 });
    await receive(h, "room");
    for (let i = 1; i < 8; i++) {
      const s = await connect();
      send(s, "join", { code });
      const roster = await receive(s, "room");
      assert.equal(roster.me, i);
      assert.equal(roster.people.length, i + 1);
    }
    const extra = await connect();
    send(extra, "join", { code });
    assert.match((await receive(extra, "error")).error, /已满/);
    send(h, "setup", { map: 0, cpu: 0 });
    assert.match((await receive(h, "error")).error, /不足/);
    send(h, "start");
    assert.match((await receive(h, "error")).error, /准备/);
    const players = sockets.slice(0, 8);
    for (const s of players.slice(1)) {
      send(s, "ready");
      await receive(h, "room");
    }
    const seats = players.map((s) => receive(s, "begin"));
    send(h, "start");
    const matches = await Promise.all(seats);
    assert.equal(new Set(matches[0].players.map((p) => p.start)).size, 8);
    assert.deepEqual(
      matches.map((m) => m.seat),
      [0, 1, 2, 3, 4, 5, 6, 7],
    );
    assert.equal(matches[0].players.filter((p) => p.group === 0).length, 4);
    const loaded = players.map((s) => receive(s, "go"));
    players.forEach((s) => send(s, "loaded"));
    await Promise.all(loaded);
    send(players[5], "action", {
      seat: 1,
      action: { kind: "move", ids: [15] },
    });
    assert.equal((await receive(h, "action")).seat, 5);
    send(h, "frame", { seat: 5, t: 6 });
    assert.equal((await receive(players[5], "frame")).t, 6);
    players[2].close();
    assert.equal((await receive(h, "bot")).seat, 2);
    console.log(
      "8 live sockets, 4v4, capacity, ready, identity, relay and AI handover OK",
    );
  } finally {
    for (const sock of sockets) sock.terminate();
    server.close();
  }
}
verify().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
