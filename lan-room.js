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
  const status = (text) => ($("lanStatus").textContent = text);
  let ws,
    playing = false,
    links = [];
  const send = (m) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(m));
  };
  const close = () => {
    ws?.close();
    ws = null;
  };
  dialog.addEventListener("close", () => {
    if (!playing) close();
  });
  window.addEventListener("pagehide", close);
  const busy = (b) => {
    $("lanJoin").disabled = $("lanCreate").disabled = b;
  };
  function reset() {
    entry.hidden = false;
    waiting.hidden = true;
    busy(false);
    $("lanNumber").textContent = "LAN　/　2–8";
  }
  async function open() {
    $("linkRoom").close();
    dialog.showModal();
    reset();
    status("");
    entry.hidden = help.hidden = true;
    try {
      if (location.protocol !== "http:") throw Error();
      const info = await (
        await fetch("/lan-info", { signal: AbortSignal.timeout(2500) })
      ).json();
      if (info.version !== version) throw Error();
      links = info.addresses;
      entry.hidden = false;
      const code = /^#lan=(\d{6})$/.exec(location.hash)?.[1];
      if (code) {
        $("lanCode").value = code;
        status("已填入邀请房号，请输入代号后加入。");
      }
      $("lanName").focus();
    } catch {
      help.hidden = false;
    }
  }
  $("openLan").onclick = open;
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
    entry.hidden = true;
    waiting.hidden = false;
    const host = m.me === 0,
      self = m.people.find((p) => p.id === m.me);
    $("lanNumber").textContent = "房号　" + m.code;
    const link =
      links.find((u) => u.startsWith(location.origin + "/")) ||
      links[0] ||
      location.origin + "/";
    $("lanUrl").value = link + "#lan=" + m.code;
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
          label = document.createElement("small");
        row.classList.toggle("mine", mine);
        name.textContent = bot
          ? "电脑 " + (i - m.people.length + 1)
          : (mine ? "我 · " : "") + p.name;
        side.ariaLabel = name.textContent + " 阵营";
        team.ariaLabel = name.textContent + " 队伍";
        factions.forEach((f, n) => side.add(new Option(f.name, n)));
        for (let n = 0; n < 8; n++) team.add(new Option(teamLabel(n), n));
        side.value = p.side;
        team.value = p.group;
        side.disabled = team.disabled = !(mine || (bot && host));
        side.onchange = team.onchange = () =>
          send({
            type: "pick",
            side: +side.value,
            group: +team.value,
            bot: bot ? i - m.people.length : undefined,
          });
        label.classList.toggle("ready", !!p.ready);
        label.textContent = bot
          ? "标准"
          : !p.id
            ? "房主"
            : p.ready
              ? "已准备"
              : "待准备";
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
    status(
      !links.length
        ? "未检测到局域网 IPv4 地址，此链接仅限本机使用。"
        : "同队共享视野。调整阵营、队伍或席位后需重新准备。",
    );
  }
  $("lanCopy").onclick = async () => {
    $("lanUrl").select();
    try {
      await navigator.clipboard.writeText($("lanUrl").value);
      status("邀请链接已复制。");
    } catch {
      status(
        document.execCommand("copy")
          ? "邀请链接已复制。"
          : "链接已选中，按 Ctrl + C 复制。",
      );
    }
  };
  function connect(type) {
    close();
    getAudio().resume();
    busy(true);
    status("正在连接…");
    const socket = (ws = new WebSocket("ws://" + location.host + "/lan"));
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          type,
          version,
          name: $("lanName").value,
          code: $("lanCode").value.trim(),
        }),
      );
    socket.onclose = () => {
      if (socket === ws) {
        reset();
        status("房间已解散或连接中断。");
      }
    };
    socket.onmessage = (e) => {
      if (ws !== socket) return;
      const m = JSON.parse(e.data);
      if (m.type === "room") render(m);
      if (m.type === "error") {
        status(m.error);
        if (waiting.hidden) {
          busy(false);
          close();
        }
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
  $("lanJoin").onclick = () => connect("join");
  $("lanCode").onkeydown = (e) => {
    if (e.key === "Enter") $("lanJoin").click();
  };
}
