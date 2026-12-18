// Local relay only. The host browser owns the simulation and validates commands.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { networkInterfaces } = require("node:os");
const { randomInt } = require("node:crypto");
const { WebSocketServer } = require("ws");
const { directory } = require("./lan-discovery.cjs");
const { version } = require("./package.json");
const maps = JSON.parse(require("./maps/read.cjs"));
const factions = require("./nations.js").nations.length;
const privateIP = (ip) =>
  /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const adapters = () =>
  Object.values(networkInterfaces())
    .flat()
    .filter((n) => n.family === "IPv4" && !n.internal && privateIP(n.address));
const valid = (n, limit) => Number.isInteger(n) && n >= 0 && n < limit;
const send = (ws, data) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(data));
};
const reject = (ws, error) => send(ws, { type: "error", error });
function place(seats, map) {
  // Keep teammates near one another and start rival teams far apart.
  const free = map.spawns.map((_, i) => i),
    used = [];
  const distance = (a, b) =>
    Math.hypot(...map.spawns[a].map((v, i) => v - map.spawns[b][i]));
  // Restrict giant maps to a nearby cluster of pads in smaller matches.
  if (map.size[0] > 600) {
    free.sort((a, b) => distance(a, 0) - distance(b, 0));
    free.length = seats.length;
  }
  for (const p of seats) {
    const friends = used.filter((a) => a.group === p.group);
    const score = (i) =>
      friends.length
        ? -Math.min(...friends.map((a) => distance(i, a.start)))
        : Math.min(...used.map((a) => distance(i, a.start)));
    if (used.length) free.sort((a, b) => score(b) - score(a));
    p.start = free.shift();
    used.push(p);
  }
}
function serve(port = 4174, localOnly = false, testUdpPort = null) {
  const interfaces = localOnly ? [] : adapters();
  const hosts = interfaces.map((n) => n.address),
    rooms = new Map();
  const allowed = (req) =>
    privateIP(req.socket.remoteAddress) &&
    ["127.0.0.1", "localhost", ...hosts].includes(
      req.headers.host?.split(":")[0],
    );
  const server = http.createServer((req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    if (!allowed(req) || req.method !== "GET") return res.writeHead(403).end();
    if (req.url === "/favicon.ico") return res.writeHead(204).end();
    if (req.url === "/lan-rooms") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(JSON.stringify(lobby.list()));
    }
    if (!["/", "/play.html"].includes(req.url)) return res.writeHead(404).end();
    const file = path.join(__dirname, "play.html");
    const stat = fs.statSync(file),
      tag = '"' + stat.mtimeMs + '"';
    res.setHeader("ETag", tag);
    res.setHeader("Cache-Control", "no-cache");
    if (req.headers["if-none-match"] === tag) return res.writeHead(304).end();
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": stat.size,
    });
    fs.createReadStream(file)
      .on("error", () => res.destroy())
      .pipe(res);
  });
  const lobby = directory({
    interfaces:
      localOnly && testUdpPort
        ? [{ address: "127.0.0.1", netmask: "255.0.0.0" }]
        : interfaces,
    testLoopback: localOnly && !!testUdpPort,
    udpPort: (localOnly && testUdpPort) || 4175,
    port: () => server.address()?.port,
    mapSeats: new Map(maps.map((m) => [m.id, Math.min(8, m.spawns.length)])),
    local: () =>
      [...rooms.values()]
        .filter((r) => !r.started && r.users.has(r.owner))
        .map((r) => ({
          code: r.code,
          owner: r.users.get(r.owner).name,
          map: maps[r.map].id,
          people: r.users.size,
          cpu: r.bots.length,
          capacity: Math.min(8, maps[r.map].spawns.length),
        })),
  });
  server.on("close", lobby.stop);
  server.once("error", lobby.stop);
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: 2 * 1024 * 1024,
  });
  server.on("upgrade", (req, socket, head) => {
    if (
      req.url !== "/lan" ||
      !allowed(req) ||
      !(
        req.headers.origin === "http://" + req.headers.host ||
        (req.headers.origin === undefined &&
          req.headers["x-dawn-lobby"] === lobby.id)
      ) ||
      sockets.clients.size >= 64
    )
      return socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) =>
      sockets.emit("connection", ws),
    );
  });
  const heartbeat = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.live) ws.terminate();
      else {
        ws.live = false;
        ws.ping();
      }
    }
  }, 12000);
  server.on("close", () => clearInterval(heartbeat));
  server.once("error", () => clearInterval(heartbeat));
  const broadcast = (r, m) => r.users.forEach((_, s) => send(s, m));
  function show(r, reset = true) {
    lobby.changed();
    if (reset) for (const [s, p] of r.users) p.ready = s === r.owner;
    for (const [s, p] of r.users)
      send(s, {
        type: "room",
        code: r.code,
        me: p.id,
        map: r.map,
        people: [...r.users.values()],
        bots: r.bots,
      });
  }
  sockets.on("connection", (ws) => {
    let r,
      upstream,
      me,
      count = 0,
      next = 0;
    ws.live = true;
    ws.on("pong", () => (ws.live = true));
    ws.on("close", () => {
      if (upstream) upstream.close();
      if (!r) return;
      r.users.delete(ws);
      if (ws === r.owner) {
        rooms.delete(r.code);
        lobby.changed();
        for (const peer of r.users.keys()) peer.close(4001, "host left");
      } else if (!r.started) show(r);
      else {
        broadcast(r, { type: "bot", seat: me.seat });
        checkLoaded();
      }
    });
    function checkLoaded() {
      if (!r.running && [...r.users.values()].every((p) => p.loaded)) {
        r.running = true;
        broadcast(r, { type: "go" });
      }
    }
    ws.on("message", (data, binary) => {
      if (Date.now() > next) {
        next = Date.now() + 1000;
        count = 0;
      }
      if (binary || ++count > 220 || (ws !== r?.owner && data.length > 32768))
        return ws.close(4002);
      if (upstream) {
        if (upstream.readyState === 1) upstream.send(data, { binary: false });
        return;
      }
      let m;
      try {
        m = JSON.parse(data);
      } catch {
        return ws.close(4002);
      }
      if (!m || typeof m !== "object") return;
      if (!r) {
        if (m.version !== version) return reject(ws, "版本不同，请刷新游戏");
        if (m.type === "create") {
          let code;
          do {
            code = String(randomInt(100000, 1000000));
          } while (rooms.has(code));
          r = {
            code,
            owner: ws,
            map: maps.findIndex((a) => a.id === "07-fjords"),
            users: new Map(),
            bots: [{ side: 2, group: 1, difficulty: 1 }],
            serial: 0,
          };
          rooms.set(code, r);
        } else if (m.type === "join") {
          if (m.source !== undefined) {
            upstream = lobby.join(ws, m);
            if (!upstream) reject(ws, "房间已关闭，请从列表重新选择");
            return;
          }
          const found = rooms.get(m.code);
          if (!found || found.started) return reject(ws, "房间不存在或已开战");
          if (
            found.users.size + found.bots.length >=
            Math.min(8, maps[found.map].spawns.length)
          )
            return reject(ws, "席位已满，请房主减少电脑或更换地图");
          r = found;
        } else return;
        const id = r.serial++;
        const name = String(typeof m.name === "string" ? m.name : "")
          .replace(/[\x00-\x1f<>\u202a-\u202e]/g, "")
          .trim()
          .slice(0, 12);
        me = {
          id,
          name: name || "指挥官 " + (id + 1),
          side: id % factions,
          group: r.bots.length ? 0 : id % 2,
          difficulty: 1,
        };
        r.users.set(ws, me);
        return show(r);
      }
      const host = ws === r.owner;
      if (r.started) {
        if (m.type === "loaded") {
          me.loaded = true;
          checkLoaded();
        }
        if (!r.running) return;
        if (
          m.type === "action" &&
          !host &&
          m.action &&
          typeof m.action === "object"
        )
          send(r.owner, { type: "action", seat: me.seat, action: m.action });
        if (m.type === "frame" && host) {
          for (const [peer, p] of r.users) {
            if (
              p.seat === m.seat &&
              peer !== ws &&
              (peer.bufferedAmount < 300000 || m.result)
            )
              send(peer, m);
          }
        }
        return;
      }
      if (m.type === "ready" && !host) {
        me.ready = !me.ready;
        return show(r, false);
      }
      if (m.type === "pick" && valid(m.side, factions) && valid(m.group, 8)) {
        const target =
          m.bot === undefined
            ? me
            : host && valid(m.bot, r.bots.length) && r.bots[m.bot];
        if (target) {
          target.side = m.side;
          target.group = m.group;
          if (m.bot !== undefined && valid(m.difficulty, 3))
            target.difficulty = m.difficulty;
          show(r);
        }
        return;
      }
      if (!host) return;
      if (m.type === "setup" && valid(m.map, maps.length) && valid(m.cpu, 8)) {
        if (
          Math.max(2, r.users.size) + m.cpu >
          Math.min(8, maps[m.map].spawns.length)
        )
          return reject(ws, "地图席位不足，请先减少电脑");
        r.map = m.map;
        r.bots = r.bots.slice(0, m.cpu);
        while (r.bots.length < m.cpu)
          r.bots.push({
            side: (2 + r.bots.length) % factions,
            group: 1,
            difficulty: 1,
          });
        return show(r);
      }
      if (m.type === "start") {
        const people = [...r.users.values()];
        const players = [...people, ...r.bots];
        if (
          people.length < 2 ||
          !people.every((p) => p.ready) ||
          new Set(players.map((p) => p.group)).size < 2
        )
          return reject(ws, "至少两名真人、两支队伍，且所有人已准备");
        r.started = true;
        lobby.changed();
        // Release a loading barrier even if a browser fails to initialise WebGL.
        const timeout = setTimeout(() => {
          if (!r.running)
            for (const [peer, p] of r.users)
              if (!p.loaded) peer.close(4003, "load timeout");
        }, 90000);
        timeout.unref();
        place(players, maps[r.map]);
        players.forEach((p, seat) => {
          p.seat = seat;
          p.human = seat < people.length;
        });
        for (const [peer, p] of r.users)
          send(peer, {
            type: "begin",
            players,
            seat: p.seat,
            map: maps[r.map].id,
          });
      }
    });
  });
  return server.listen(port, localOnly ? "127.0.0.1" : "0.0.0.0", () => {
    if (localOnly) return;
    console.log("本机大厅 http://127.0.0.1:" + port + "/#lan");
    for (const ip of hosts)
      console.log("局域网加入 http://" + ip + ":" + port + "/#lan");
    console.log("仅用于信任的局域网。保持本窗口开启，Ctrl+C 关闭。");
  });
}
module.exports = { serve };
if (require.main === module) {
  const port = Number(process.env.PORT || 4174);
  const service = serve(port);
  if (process.platform !== "win32" || !process.argv.includes("--open")) {
    service.once("error", (e) => {
      console.error("大厅启动失败", e.message);
      process.exitCode = 1;
    });
  } else {
    const open = () => {
      const url = "http://127.0.0.1:" + port + "/#lan";
      const browser = require("node:child_process").spawn(
        "explorer.exe",
        [url],
        { windowsHide: true, stdio: "ignore" },
      );
      browser.on("error", () => console.log("请在浏览器打开 " + url));
    };
    service.once("listening", open);
    service.once("error", async (e) => {
      if (e.code === "EADDRINUSE") {
        try {
          const response = await fetch(
            "http://127.0.0.1:" + port + "/lan-rooms",
            { signal: AbortSignal.timeout(1500), redirect: "error" },
          );
          if ((await response.json()).version === version) {
            open();
            return;
          }
        } catch {}
      }
      console.error("无法启动大厅，请检查端口或关闭旧版服务。", e.code);
      process.exitCode = 1;
    });
  }
}
