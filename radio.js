import { decodeRecording } from "./recording.js";
import manifest from "./audio/voices.json" with { type: "json" };
import cast from "./audio/cast.json" with { type: "json" };
export const radios = manifest.factions;
const operators = new Map(cast.units.map((k, i) => [k, i]));
const command = { base: 1, ready: 2, open: 3, victory: 4, defeat: 5 };
const named = { select: 0, move: 1, attack: 2 };
const personal = {
  guard: 6,
  contact: 8,
  skill: 9,
  special: 10,
  hit: 11,
  critical: 12,
  evade: 13,
  returnFire: 14,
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
  "遭到攻击！",
  "请求紧急支援！",
  "快，转移！",
  "立即还击！",
];
// Use the faction's existing crew replies on new hulls. Never play
// a named recording that announces a different ship or vehicle.
const crewRoles = { 55: 51, 56: 27, 57: 15, 58: 2 };
export const isOperator = (k) =>
  operators.has(k) || Object.hasOwn(crewRoles, k);

// A named call followed by short replies from that same section. Urgent orders
// have their own recordings, so changing tempo never changes a crew's identity.
export function radioTake(action, kind, turn, unit, side = 0) {
  const bank = radios[side];
  const shared = Object.hasOwn(crewRoles, kind) || (kind === 36 && side === 0);
  const i = operators.get(crewRoles[kind] ?? kind);
  if (shared && Object.hasOwn(named, action) && turn % 3 === 0)
    turn = 1 + ((turn / 3) % 2);
  const station =
    Object.hasOwn(command, action) || (action === "contact" && i === undefined);
  if (!bank || (!station && (i === undefined || (kind === 54 && side !== 0))))
    return;
  let role = station ? 9 : cast.roles[i],
    cut,
    cue;
  if (
    station ||
    ((action === "special" || action === "skill") &&
      (kind >= 52 || (kind === 51 && side !== 0)))
  ) {
    cut = station
      ? (command[action] ?? 0)
      : kind === 52
        ? unit?.dived
          ? 6
          : 7
        : kind === 53
          ? 8
          : 9;
    cue = manifest.network[cut];
  } else if (Object.hasOwn(named, action) && turn % 3 === 0) {
    cut = manifest.network.length + i * 3 + named[action];
    cue = named[action] * 3;
  } else {
    const slot = Object.hasOwn(named, action)
      ? named[action] * 2 + (turn % 3) - 1
      : action === "guard"
        ? 6 + (turn % 2)
        : personal[action];
    if (!Number.isInteger(slot)) return;
    cut = bank.roleStart + role * manifest.personal.length + slot;
    cue = manifest.personal[slot];
  }
  const urgent =
    cue >= 22 || cue === 12 || cue === 11 || (cue >= 6 && cue <= 8);
  return { cut, cue, role, urgent, caption: captions[cue] };
}

// Keep only the local commander's decoded audio. A new match releases the
// previous faction; an old decode cannot take over the new channel.
export function radioLibrary(audio, encoded) {
  let owner = -1,
    ready;
  return (side) => {
    if (owner === side && ready) return ready;
    owner = side;
    const data = encoded?.[radios[side]?.id];
    if (!data) return (ready = undefined);
    ready = decodeRecording(audio, data).catch(() => {
      if (owner === side) ready = null;
      return null;
    });
    return ready;
  };
}

// Handsets sound narrower than command headsets. A carrier opens briefly
// before speech and drops at the end. All noise belongs to the voice bus.
export function transceiver(ctx, bus) {
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
    data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const curve = Float32Array.from(
    { length: 1025 },
    (_, i) => Math.tanh((i / 512 - 1) * 1.32) * 0.87,
  );
  let active;
  function stop() {
    if (!active) return;
    const { gain, source, carrier } = active;
    active = null;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.005);
    source.stop(now + 0.023);
    carrier.stop(now + 0.023);
  }
  function play(buffer, take, offset, duration) {
    stop();
    const now = ctx.currentTime,
      start = now + 0.043,
      end = start + duration;
    const source = ctx.createBufferSource(),
      carrier = ctx.createBufferSource();
    const high = ctx.createBiquadFilter(),
      low = ctx.createBiquadFilter(),
      presence = ctx.createBiquadFilter();
    const limiter = ctx.createWaveShaper(),
      floor = ctx.createGain(),
      gain = ctx.createGain();
    const handset = [0, 2, 5, 7].includes(take.role),
      urgent = take.urgent;
    high.type = "highpass";
    high.frequency.value = handset ? 265 : take.role === 9 ? 140 : 205;
    high.Q.value = 0.69;
    low.type = "lowpass";
    low.frequency.value = handset ? 4050 : take.role === 9 ? 6800 : 5150;
    low.Q.value = 0.65;
    presence.type = "peaking";
    presence.frequency.value = urgent ? 2220 : 1770;
    presence.gain.value = urgent ? 3.4 : 1.9;
    presence.Q.value = 1.18;
    limiter.curve = curve;
    gain.gain.value = urgent ? 1.04 : 0.95;
    source.buffer = buffer;
    source
      .connect(high)
      .connect(presence)
      .connect(limiter)
      .connect(low)
      .connect(gain)
      .connect(bus);
    carrier.buffer = noise;
    carrier.loop = true;
    carrier.connect(floor).connect(high);
    const n = floor.gain;
    n.setValueAtTime(0, now);
    n.linearRampToValueAtTime(handset ? 0.128 : 0.092, now + 0.005);
    n.exponentialRampToValueAtTime(urgent ? 0.024 : 0.013, start);
    n.setValueAtTime(urgent ? 0.018 : 0.009, end);
    n.linearRampToValueAtTime(0.083, end + 0.009);
    n.exponentialRampToValueAtTime(0.0001, end + 0.092);
    carrier.start(now, Math.random() * 0.8);
    source.start(start, offset, duration);
    carrier.stop(end + 0.095);
    active = { source, carrier, gain };
    carrier.onended = () => {
      if (active?.carrier === carrier) active = null;
      gain.disconnect();
    };
  }
  return { play, stop };
}
