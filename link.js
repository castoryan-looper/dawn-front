// Manual signalling keeps the single-file edition self-contained. Only a data
// channel is negotiated: the game never asks for microphones, cameras or files.
const prefix = "DF08.";
export function linkRoom(el, launch, getAudio) {
  const dialog = el("linkRoom"),
    input = el("receiveCode"),
    output = el("sendCode"),
    accept = el("acceptCode");
  const status = (t) => (el("peerStatus").textContent = t);
  let pc = null,
    started = false;
  function stop() {
    if (pc && !started) pc.close();
    pc = null;
  }
  dialog.addEventListener("close", stop);
  el("lanDirect").onclick = () => {
    el("lanRoom").close();
    dialog.showModal();
    el("signalForm").hidden = true;
    for (const id of ["hostMatch", "joinMatch"])
      el(id).classList.remove("active");
    status(
      "同一局域网，双方打开相同版本。连接码可能含本机网络地址，仅与信任的朋友交换。",
    );
  };
  el("copyCode").onclick = async () => {
    output.select();
    try {
      await navigator.clipboard.writeText(output.value);
      status("已复制。把连接码交给另一位指挥官。");
    } catch {
      status("已选中连接码，按 Ctrl + C 复制。");
    }
  };
  async function choose(host) {
    stop();
    getAudio().resume();
    el("signalForm").hidden = false;
    input.value = output.value = "";
    el("sendLabel").hidden = el("copyCode").hidden = true;
    el("inputLabel").hidden = accept.hidden = false;
    el("hostMatch").classList.toggle("active", host);
    el("joinMatch").classList.toggle("active", !host);
    el("inputLabel").firstElementChild.textContent = host
      ? "② 粘贴对方的应答码"
      : "① 粘贴房主的邀请连接码";
    accept.textContent = host ? "开始连接" : "生成应答码";
    accept.disabled = host;
    if (typeof RTCPeerConnection === "undefined") {
      status("当前浏览器不支持直连，请使用桌面版 Chrome 或 Edge。");
      accept.disabled = true;
      return;
    }
    const peer = (pc = new RTCPeerConnection({ iceServers: [] }));
    status(host ? "正在创建房间…" : "向房主索取邀请连接码。");
    peer.onconnectionstatechange = () => {
      if (pc === peer && peer.connectionState === "failed")
        status("直连失败。请检查是否在同一网络、能否互访，再重新创建房间。");
    };
    function wire(channel) {
      channel.onopen = () => {
        if (peer !== pc || started) return;
        started = true;
        dialog.close();
        const players = [
          { side: 0, start: 0, group: 0, difficulty: 1 },
          { side: 1, start: 1, group: 1, difficulty: 1 },
        ];
        launch("01-forest", host ? players : players.reverse(), null, {
          peer,
          channel,
          host,
        });
      };
    }
    async function share(description) {
      await peer.setLocalDescription(description);
      if (peer.iceGatheringState !== "complete")
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 3500);
          peer.onicegatheringstatechange = () => {
            if (peer.iceGatheringState === "complete") {
              clearTimeout(timer);
              resolve();
            }
          };
        });
      if (peer !== pc) return;
      if (!peer.localDescription.sdp.includes("a=candidate:"))
        throw Error("no lan");
      output.value = prefix + btoa(peer.localDescription.sdp);
      el("sendLabel").firstElementChild.textContent = host
        ? "① 发送邀请连接码"
        : "② 把应答码发回房主";
      el("sendLabel").hidden = el("copyCode").hidden = false;
      el("sendLabel").style.gridRow = el("copyCode").style.gridRow = host
        ? "1"
        : "2";
      accept.disabled = !host;
      status(
        host
          ? "复制邀请连接码发给好友。收到应答码后粘贴到下方。"
          : "等待房主确认连接，成功后双方自动进场。",
      );
    }
    const error = () => {
      if (pc === peer) {
        accept.disabled = false;
        status("未能连接。请确认版本与连接码完整有效，或重新创建房间。");
      }
    };
    accept.onclick = async () => {
      try {
        const code = input.value.trim().replace(/\s/g, "");
        if (!code.startsWith(prefix) || code.length > 16000)
          throw Error("code");
        const sdp = atob(code.slice(prefix.length));
        if (
          !sdp.includes("m=application") ||
          /m=(audio|video)/.test(sdp) ||
          !sdp.includes("a=candidate:")
        )
          throw Error("session");
        accept.disabled = true;
        await peer.setRemoteDescription({
          type: host ? "answer" : "offer",
          sdp,
        });
        if (!host) await share(await peer.createAnswer());
        else if (pc === peer) status("正在连接… 双方准备好后自动进入战场。");
      } catch {
        error();
      }
    };
    if (host) {
      wire(peer.createDataChannel("dawn-08"));
      try {
        await share(await peer.createOffer());
      } catch {
        error();
      }
    } else peer.ondatachannel = (e) => wire(e.channel);
  }
  el("hostMatch").onclick = () => choose(true);
  el("joinMatch").onclick = () => choose(false);
}
