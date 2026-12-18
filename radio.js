import manifest from "./audio/voices.json" with { type: "json" };

export const radios = manifest.factions;
const actions = {
  select: [0, 1, 2],
  move: [3, 4, 5],
  attack: [6, 7, 8],
  guard: [9, 10],
  contact: [11],
  base: [12],
  ready: [13],
  open: [14],
  victory: [15],
  defeat: [16],
  skill: [17],
  special: [18],
};
const captions = [
  "准备就绪",
  "请讲",
  "等待指令",
  "出发",
  "正在前往",
  "航向确认",
  "交战",
  "锁定目标",
  "开火",
  "停止",
  "保持警戒",
  "发现敌军",
  "基地遭到攻击",
  "生产完成",
  "指挥系统上线",
  "行动胜利",
  "行动失败",
  "正在启动",
  "进入战斗状态",
  "下潜",
  "上浮",
  "声呐开启",
];
export function radioTake(action, kind, turn, unit) {
  const options = actions[action];
  if (!options) return;
  const role = manifest.units.indexOf(kind);
  // A crew-specific order, two short alternatives, then the generic first cue.
  const step = options.length === 3 ? (turn % 4) % 3 : turn % options.length;
  let cue = options[step];
  if (action === "skill" || action === "special") {
    if (kind === 52) cue = unit?.dived ? 19 : 20;
    if (kind === 53 || kind === 54) cue = 21;
  }
  const named = role >= 0 && turn % 4 === 0 && cue < 9;
  return {
    cue,
    cut: named ? 22 + role * 3 + cue / 3 : cue,
    caption: captions[cue],
  };
}
// A commander uses just one bank in combat. A second slot allows previewing
// another faction without re-decoding the active commander's orders.
export function radioLibrary(audio, encoded) {
  const cache = new Map();
  return function load(side) {
    const data = encoded?.[radios[side]?.id];
    if (!data) return;
    if (cache.has(side)) {
      const existing = cache.get(side);
      cache.delete(side);
      cache.set(side, existing);
      return existing;
    }
    if (cache.size >= 2) cache.delete(cache.keys().next().value);
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const ready = audio.decodeAudioData(bytes.buffer).catch(() => {
      cache.delete(side);
      return null;
    });
    cache.set(side, ready);
    return ready;
  };
}
