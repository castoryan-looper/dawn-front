export const letters = "ABCDEFGH";
export function teamLabel(n) {
  return n === -1 ? "独立" : letters[n] + " 队";
}
export const alliesOf = (players) => (a, b) =>
  a === b || (players[a].group !== -1 && players[a].group === players[b].group);
export function summary(players) {
  const friends = alliesOf(players),
    sizes = [];
  for (let i = 0; i < players.length; i++) {
    if (players.slice(0, i).some((_, j) => friends(i, j))) continue;
    sizes.push(players.filter((_, j) => friends(i, j)).length);
  }
  return sizes.length === 1
    ? "至少需要两队"
    : sizes.every((n) => n === 1) && players.length > 2
      ? players.length + " 人混战"
      : sizes.join("v");
}
export function preset(slots, n, mode) {
  for (let i = 0; i < slots.length; i++) {
    if (mode === "custom") return;
    slots[i].group =
      mode === "free"
        ? -1
        : mode === "balanced"
          ? i % 2
          : mode === "pairs" && n > 2
            ? Math.floor(i / 2)
            : i === 0
              ? 0
              : 1;
  }
}
export function setupRoster(
  el,
  players,
  factions,
  bases,
  flag,
  focus,
  report,
  remaining,
) {
  const board = el("squads"),
    friends = alliesOf(players);
  const order = players
    .map((_, i) => i)
    .sort((a, b) => Number(friends(0, b)) - Number(friends(0, a)));
  function render() {
    board.replaceChildren();
    for (const i of order) {
      const item = document.createElement("button");
      item.className = friends(i, 0) ? "friendly" : "rival";
      const me = i === 0,
        alive = remaining ? remaining[i] > 0 : bases[i].h > 0;
      item.textContent =
        (me ? "我方" : friends(0, i) ? "盟友" : "对手") +
        "　" +
        teamLabel(players[i].group) +
        "　" +
        factions[players[i].side].name;
      if (players[i].human) {
        const nick = document.createElement("bdi");
        nick.translate = false;
        nick.textContent = players[i].name;
        item.append(" · ", nick);
      }
      item.prepend(flag(players[i].side));
      const state = document.createElement("small");
      state.textContent = !alive
        ? "已退出"
        : report?.(i) || (friends(i, 0) ? "定位 ›" : "在场");
      item.append(state);
      if (!alive || !friends(i, 0)) item.disabled = true;
      else item.onclick = () => focus(bases[i].pos);
      board.append(item);
    }
  }
  el("teamToggle").onclick = () => {
    board.hidden = !board.hidden;
    render();
  };
  return () => {
    if (!board.hidden) render();
  };
}
