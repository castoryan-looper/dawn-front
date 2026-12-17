// These panels only present the current scenario. Map and seat edits stay in setupMaps.
export function briefing(el) {
  const tools = el("mapActions"),
    trigger = el("mapTools");
  trigger.onclick = () => {
    const box = trigger.getBoundingClientRect();
    tools.style.left =
      Math.max(8, Math.min(innerWidth - 190, box.right - 180)) + "px";
    tools.style.top =
      (box.bottom + 162 < innerHeight ? box.bottom + 5 : box.top - 154) + "px";
  };
  tools.addEventListener(
    "click",
    (e) => {
      if (e.target.closest("button") && tools.matches(":popover-open"))
        tools.hidePopover();
    },
    true,
  );
  el("guide").onclick = () => el("manual").showModal();
  el("zoomMap").onclick = () => {
    el("zoneName").textContent = el("place").textContent;
    el("zoneNotes").textContent = ["extent", "startInfo", "mapCredit"]
      .map((key) => el(key).textContent)
      .join("　 /　");
    el("zoneChart").getContext("2d").drawImage(el("relief"), 0, 0);
    el("overviewMap").showModal();
  };
  for (const button of document.querySelectorAll("dialog .close"))
    button.onclick = () => button.closest("dialog").close();
}

// A single transition per state change, even while the simulation is paused.
export function showSignal(el, end, paused) {
  const panel = el("msg");
  const state = end
    ? end === "连接中断"
      ? "disconnected"
      : end === "行动胜利"
        ? "victory"
        : "defeat"
    : paused
      ? "pause"
      : "";
  if ((panel.dataset.state || "") === state) return;
  panel.dataset.state = state;
  panel.hidden = !state;
  for (const id of ["system", "production", "bar", "squads"])
    el(id).inert = !!state;
  if (!state) return;
  el("cardHint").hidden = true;
  el("signalType").textContent = {
    victory: "VICTORY",
    disconnected: "LINK LOST",
    defeat: "DEFEAT",
    pause: document.body.matches(".dueling, .networked") ? "LIVE" : "PAUSED",
  }[state];
  el("signalTitle").textContent =
    end ||
    (document.body.matches(".dueling, .networked") ? "对战进行中" : "战斗暂停");
  el("signalBrief").textContent =
    el("name").textContent + "　 ·　" + el("time").textContent;
  el("signalAction").textContent = end ? "返回主菜单" : "继续战斗　P";
  el("leaveMatch").hidden = !!end;
  el("signalAction").onclick = () => el(end ? "leaveMatch" : "pause").click();
  el("pause").disabled = !!end;
  el("signalAction").focus({ preventScroll: true });
}
