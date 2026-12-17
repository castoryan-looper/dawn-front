// Only the local Node service speaks multicast. Browsers never have to
// probe neighbouring addresses or open WebSockets to untrusted URLs.
const dgram = require("node:dgram");
const { randomBytes } = require("node:crypto");
const { WebSocket } = require("ws");
const { version } = require("./package.json");
const group = "239.255.42.74";
const period = 1600;
const ttl = period * 4;
const number = (ip) => ip.split(".").reduce((n, b) => (n << 8) | Number(b), 0);
const sameSubnet = (ip, { address, netmask }) =>
  ((number(ip) ^ number(address)) & number(netmask)) === 0;

function directory({
  interfaces,
  port,
  local,
  mapSeats,
  udpPort = 4175,
  testLoopback = false,
}) {
  const id = randomBytes(12).toString("hex");
  const peers = new Map();
  let udp,
    timer,
    ready = false,
    active = [],
    last = new Set(),
    pending;
  function expire() {
    const now = Date.now();
    for (const [key, v] of peers) if (v.until <= now) peers.delete(key);
  }
  function receive(data, from) {
    if (
      data.length > 512 ||
      from.port !== udpPort ||
      !interfaces.some((n) => sameSubnet(from.address, n))
    )
      return;
    if (
      testLoopback
        ? from.address !== "127.0.0.1"
        : !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(from.address)
    )
      return;
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (
      !m ||
      m.game !== "dawn-front" ||
      m.version !== version ||
      m.source === id ||
      typeof m.source !== "string" ||
      !/^[a-f0-9]{24}$/.test(m.source) ||
      typeof m.code !== "string" ||
      !/^\d{6}$/.test(m.code)
    )
      return;
    // Only accept the game port and the actual source IP of a datagram.
    // Ephemeral ports are used by the loopback integration tests only.
    if (
      testLoopback
        ? !Number.isInteger(m.port) || m.port < 1024 || m.port > 65535
        : m.port !== port()
    )
      return;
    const key = m.source + ":" + m.code;
    if (m.gone) {
      peers.delete(key);
      return;
    }
    const capacity = mapSeats.get(m.map);
    if (
      !capacity ||
      typeof m.owner !== "string" ||
      !m.owner ||
      m.owner.length > 12 ||
      !Number.isInteger(m.people) ||
      m.people < 1 ||
      !Number.isInteger(m.cpu) ||
      m.cpu < 0 ||
      m.people + m.cpu > capacity ||
      (!peers.has(key) && peers.size >= 128)
    )
      return;
    peers.set(key, {
      until: Date.now() + ttl,
      address: from.address,
      port: m.port,
      room: {
        source: m.source,
        code: m.code,
        owner: m.owner,
        map: m.map,
        people: m.people,
        cpu: m.cpu,
        capacity,
      },
    });
  }
  function announce() {
    expire();
    if (!ready) return;
    const rows = local(),
      now = new Set(rows.map((r) => r.code));
    for (const code of last)
      if (!now.has(code)) rows.push({ code, gone: true });
    last = now;
    if (!rows.length) return;
    const packets = rows.map((row) =>
      Buffer.from(
        JSON.stringify({
          ...row,
          game: "dawn-front",
          version,
          source: id,
          port: port(),
        }),
      ),
    );
    for (const nic of active) {
      try {
        udp.setMulticastInterface(nic.address);
        for (const packet of packets)
          udp.send(packet, udpPort, group, () => {});
      } catch {
        /* A disconnected adapter should not affect the local lobby. */
      }
    }
  }
  function changed() {
    if (!pending && ready)
      pending = setTimeout(() => {
        pending = null;
        announce();
      }, 75);
  }
  function stop() {
    ready = false;
    clearInterval(timer);
    clearTimeout(pending);
    if (udp) {
      try {
        udp.close();
      } catch {}
      udp = null;
    }
  }
  if (interfaces.length) {
    udp = dgram.createSocket({ type: "udp4", reuseAddr: true });
    udp.on("error", (e) => {
      console.warn("局域网发现不可用，仍可使用同一大厅", e.code);
      stop();
    });
    udp.on("message", receive);
    udp.bind(udpPort, "0.0.0.0", () => {
      if (!udp) return;
      for (const nic of interfaces) {
        try {
          udp.addMembership(group, nic.address);
          active.push(nic);
        } catch {}
      }
      if (!active.length) return stop();
      udp.setMulticastTTL(1);
      udp.setMulticastLoopback(testLoopback);
      ready = true;
      announce();
      timer = setInterval(announce, period);
    });
  }
  function list() {
    expire();
    return {
      version,
      discovery: ready,
      rooms: [...local(), ...Array.from(peers.values(), (v) => v.room)],
    };
  }
  function join(client, m) {
    expire();
    if (typeof m.source !== "string" || typeof m.code !== "string") return;
    const found = peers.get(m.source + ":" + m.code);
    if (!found) return;
    const host = found.address + ":" + found.port;
    const upstream = new WebSocket("ws://" + host + "/lan", {
      headers: { "x-dawn-lobby": found.room.source },
      handshakeTimeout: 3500,
      perMessageDeflate: false,
      maxPayload: 2 * 1024 * 1024,
    });
    upstream.on("open", () => {
      if (client.readyState !== 1) return upstream.close();
      upstream.send(
        JSON.stringify({
          type: "join",
          version,
          code: found.room.code,
          name: m.name,
        }),
      );
    });
    upstream.on("message", (data, binary) => {
      if (!binary && client.readyState === 1) {
        if (client.bufferedAmount > 2 * 1024 * 1024) return client.close(4002);
        client.send(data, { binary: false });
      }
    });
    upstream.on("error", () => {
      peers.delete(m.source + ":" + m.code);
      client.close(4001);
    });
    upstream.on("close", () => client.close(4001));
    return upstream;
  }
  return { id, list, join, changed, stop };
}
module.exports = { directory };
