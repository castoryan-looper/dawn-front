import { flag } from "./faction-menu.js";
import { teamLabel, summary } from "./teams.js";
import { version } from "./package.json";
export function lanRoom($, maps, factions, launch, getAudio) {
  const dialog = $("lanRoom"),
    entry = $("lanEntry"),
    waiting = $("lanWaiting"),
    help = $("lanHelp");
  const map = $("lanMap"),
    cpu = $("lanCPU"),
    ready = $("lanReady");
  const list = $("lanList"),
    name = $("lanName"),
    refresh = $("lanRefresh");
  function nickname(value) {
    const node = document.createElement("bdi");
    node.translate = false;
    node.textContent = value;
    return node;
  }
  const status = (text) => ($("lanStatus").textContent = text);
  const alias = "dawn.commander";
  try {
    name.value = localStorage.getItem(alias) || "";
  } catch {}
  if (!name.value)
    name.value = "指挥官 " + (100 + Math.floor(Math.random() * 900));
  let ws,
    playing = false,
    timer,
    request,
    previous;
  const send = (m) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(m));
  };
  function close() {
    stopUpdates();
    const current = ws;
    ws = null;
    current?.close();
  }
  function stopUpdates() {
    clearTimeout(timer);
    request?.abort();
    request = null;
  }
  dialog.addEventListener("close", () => {
    if (!playing) close();
  });
  window.addEventListener("pagehide", close);
  function display(panel) {
    for (const section of [entry, help, waiting])
      section.hidden = panel !== section;
    $("lanFoot").hidden = panel === waiting;
    $("lanTitle").textContent = "局域网大厅";
    $("lanNumber").textContent = "LAN　/　2–8";
    $("lanRoom").querySelector(".close").ariaLabel =
      panel === waiting ? "离开房间" : "关闭大厅";
  }
  const busy = (b) => {
    $("lanCreate").disabled = refresh.disabled = b;
    name.disabled = b;
    list.inert = b;
  };
  function drawRooms(rooms) {
    const key = JSON.stringify(rooms);
    if (previous === key) return;
    previous = key;
    const available = (r) => r.capacity - r.people - r.cpu;
    const free = rooms.filter((r) => available(r) > 0).length;
    $("lanTotal").textContent =
      free + " 个可加入　/　共 " + rooms.length + " 个";
    $("lanEmpty").hidden = !!rooms.length;
    const active = document.activeElement?.dataset.room;
    const rows = rooms
      .sort((a, b) => Number(!available(a)) - Number(!available(b)))
      .map((room) => {
        const map = maps.find((m) => m.id === room.map);
        const row = document.createElement("button");
        row.dataset.room = (room.source || "local") + ":" + room.code;
        row.disabled = !available(room) || !map;
        const title = room.owner + " 的房间";
        const action = row.disabled ? "已满" : "加入　›";
        row.ariaLabel = title + " · " + map?.name + " · " + action;
        const make = (tag, text) => {
          const node = document.createElement(tag);
          node.textContent = text;
          return node;
        };
        const leader = document.createElement("div");
        const heading = make("strong", "");
        heading.append(nickname(room.owner), " 的房间");
        leader.append(heading, make("small", map?.name || "未知战场"));
        const count = document.createElement("div");
        count.className = "lanCount";
        count.append(
          make("span", room.people + " 玩家　" + room.cpu + " 电脑"),
        );
        const seats = document.createElement("div");
        seats.className = "lanSeats";
        for (let i = 0; i < room.capacity; i++) {
          const cell = document.createElement("i");
          if (i < room.people) cell.className = "person";
          else if (i < room.people + room.cpu) cell.className = "bot";
          seats.append(cell);
        }
        count.append(seats);
        row.append(
          leader,
          count,
          make("span", available(room) + " 空位"),
          make("b", action),
        );
        row.onclick = () => connect("join", room);
        return row;
      });
    list.replaceChildren(...rows);
    if (active)
      rows
        .find((b) => b.dataset.room === active)
        ?.focus({ preventScroll: true });
  }
  async function update() {
    stopUpdates();
    if (!dialog.open || playing || ws) return;
    const controller = (request = new AbortController());
    const deadline = setTimeout(() => controller.abort(), 3000);
    refresh.disabled = true;
    try {
      if (location.protocol !== "http:") throw Error();
      const response = await fetch("/lan-rooms", {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (request !== controller) return;
      if (data.version !== version) {
        display(help);
        status("服务与游戏版本不同，请重启大厅并刷新网页。");
        return;
      }
      display(entry);
      drawRooms(data.rooms);
      $("lanScope").textContent = data.discovery
        ? "局域网自动发现　·　列表自动更新"
        : "当前大厅　·　列表自动更新";
      timer = setTimeout(update, 1500);
    } catch {
      if (request !== controller) return;
      display(help);
      $("lanScope").textContent = "仅玩双人固定编队";
      if (location.protocol === "http:") timer = setTimeout(update, 4000);
    } finally {
      clearTimeout(deadline);
      if (request === controller) {
        request = null;
        refresh.disabled = false;
      }
    }
  }
  function browse(message = "") {
    close();
    busy(false);
    status(message);
    previous = null;
    list.replaceChildren();
    $("lanEmpty").hidden = true;
    $("lanTotal").textContent = "正在查找房间…";
    $("lanScope").textContent = "";
    display(entry);
    update();
  }
  function open() {
    $("linkRoom").close();
    dialog.showModal();
    browse();
  }
  $("network").onclick = $("openLan").onclick = open;
  $("lanLeave").onclick = () => browse();
  refresh.onclick = () => {
    status("");
    update();
  };
  name.onfocus = () => name.select();
  if (location.hash.startsWith("#lan")) open();
  maps.forEach((m, i) =>
    map.add(
      new Option(
        m.name +
          " · " +
          m.spawns.length +
          " 席 · " +
          (m.size[0] > 600 ? "巨型" : m.size[0] > 110 ? "中型" : "紧凑"),
        i,
      ),
    ),
  );
  for (let i = 0; i <= 6; i++) cpu.add(new Option(i ? i + " 名" : "无", i));
  function render(m) {
    display(waiting);
    const host = m.me === 0,
      self = m.people.find((p) => p.id === m.me);
    const capacity = maps[m.map].spawns.length,
      empty = capacity - m.people.length - m.bots.length;
    $("lanTitle").replaceChildren(nickname(m.people[0].name), " 的房间");
    $("lanNumber").textContent = capacity - empty + " / " + capacity + " 席";
    $("lanLeave").textContent = host ? "解散房间" : "退出房间";
    $("lanAdvert").textContent = empty
      ? "大厅可见　·　还可加入 " + empty + " 人"
      : "房间已满";
    map.disabled = cpu.disabled = !host;
    map.value = m.map;
    cpu.value = m.bots.length;
    const reserved = Math.max(2, m.people.length);
    const seats = (i) => maps[i].spawns.length - reserved;
    for (const opt of cpu.options) opt.disabled = +opt.value > seats(m.map);
    for (const opt of map.options) opt.disabled = seats(+opt.value) < 0;
    cpu.onchange = map.onchange = () =>
      send({
        type: "setup",
        map: +map.value,
        cpu: Math.min(+cpu.value, seats(+map.value)),
      });
    const roster = [...m.people, ...m.bots];
    $("lanRows").replaceChildren(
      ...roster.map((p, i) => {
        const mine = p.id === m.me,
          bot = i >= m.people.length,
          row = document.createElement("div");
        const name = document.createElement("span"),
          side = document.createElement("select"),
          team = document.createElement("select"),
          label = document.createElement(bot ? "select" : "small");
        row.classList.toggle("mine", mine);
        if (bot) name.textContent = "电脑 " + (i - m.people.length + 1);
        else name.append(mine ? "我 · " : "", nickname(p.name));
        side.ariaLabel = name.textContent + " 阵营";
        team.ariaLabel = name.textContent + " 队伍";
        factions.forEach((f, n) => side.add(new Option(f.name, n)));
        for (let n = 0; n < 8; n++) team.add(new Option(teamLabel(n), n));
        side.value = p.side;
        team.value = p.group;
        side.disabled = team.disabled = !(mine || (bot && host));
        if (bot) {
          label.ariaLabel = name.textContent + " 难度";
          for (const n of ["简单", "中等", "困难"]) label.add(new Option(n));
          label.selectedIndex = p.difficulty;
          label.disabled = !host;
        }
        side.onchange =
          team.onchange =
          label.onchange =
            () =>
              send({
                type: "pick",
                side: +side.value,
                group: +team.value,
                difficulty: bot ? label.selectedIndex : undefined,
                bot: bot ? i - m.people.length : undefined,
              });
        label.classList.toggle("ready", !!p.ready);
        if (!bot)
          label.textContent = !p.id ? "房主" : p.ready ? "已准备" : "待准备";
        row.append(name, flag(p.side), side, team, label);
        return row;
      }),
    );
    const two = new Set(roster.map((p) => p.group)).size >= 2;
    const reason =
      m.people.length < 2
        ? "等待其他玩家加入"
        : !two
          ? "请分成至少两队"
          : m.people.some((p) => !p.ready)
            ? "等待玩家准备"
            : "全员就绪";
    $("lanRules").textContent =
      m.people.length + " 名玩家　·　" + summary(roster) + "　·　" + reason;
    ready.disabled = host && reason !== "全员就绪";
    ready.textContent = host ? "开始战斗" : self.ready ? "取消准备" : "准备";
    ready.onclick = () => send({ type: host ? "start" : "ready" });
    status("同队共享视野。调整阵营、队伍或席位后需重新准备。");
  }
  function connect(type, room) {
    if (ws) return;
    stopUpdates();
    getAudio().resume();
    busy(true);
    status("正在连接…");
    try {
      localStorage.setItem(alias, name.value.trim());
    } catch {}
    const socket = (ws = new WebSocket("ws://" + location.host + "/lan"));
    const timeout = setTimeout(() => {
      if (ws === socket && waiting.hidden) browse("连接超时，请重新选择房间。");
    }, 6500);
    socket.onopen = () => {
      if (socket === ws)
        send({
          type,
          version,
          name: name.value,
          code: room?.code,
          source: room?.source,
        });
    };
    socket.onclose = () => {
      clearTimeout(timeout);
      if (socket === ws && !playing) browse("房间已解散或连接中断。");
    };
    socket.onmessage = (e) => {
      if (socket !== ws) return;
      const m = JSON.parse(e.data);
      if (m.type === "room") {
        clearTimeout(timeout);
        render(m);
      }
      if (m.type === "error") {
        if (waiting.hidden) browse(m.error);
        else status(m.error);
      }
      if (m.type === "begin") {
        playing = true;
        dialog.close();
        const players = m.players.slice();
        players.unshift(...players.splice(m.seat, 1));
        history.replaceState(null, "", location.pathname);
        launch(m.map, players, null, null, {
          socket,
          send,
          host: m.seat === 0,
        });
      }
    };
  }
  $("lanCreate").onclick = () => connect("create");
}
