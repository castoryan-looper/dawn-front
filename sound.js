import { radioLibrary, radioTake, radios } from "./radio.js";
import { battleSounds, cueGap } from "./battle-sounds.js";
import { soundtrack } from "./music.js";
import replies from "./audio/replies.json";
import speech from "./audio/command.json";
import offsets from "./audio/offsets.json";
import { calls, strikes, assist, hitSounds, foleyBank } from "./voices.js";
// Effects are mixed locally. The samples are embedded by build.cjs.
const { music, radios: encoded, ...library } = __AUDIO__;
// Share mechanical sounds. Each advanced crew has its own voice lines.
const crew = {
  44: 5,
  45: 22,
  46: 6,
  47: 3,
  33: 5,
  34: 4,
  35: 4,
  36: 24,
  37: 24,
  38: 22,
  39: 22,
  40: 1,
  41: 14,
  42: 14,
  43: 4,
};
export function createAudio(audio = new AudioContext()) {
  let master = audio.createGain(),
    compressor = audio.createDynamicsCompressor();
  master.gain.value = 0.67;
  compressor.threshold.value = -16;
  compressor.knee.value = 12;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.19;
  master.connect(compressor).connect(audio.destination);
  const battleBus = audio.createGain(),
    radioBus = audio.createGain();
  const warmth = audio.createBiquadFilter(),
    rolloff = audio.createBiquadFilter(),
    duck = audio.createGain();
  warmth.type = "highshelf";
  warmth.frequency.value = 1750;
  warmth.gain.value = -7;
  rolloff.type = "lowpass";
  rolloff.frequency.value = 6600;
  rolloff.Q.value = 0.5;
  battleBus.connect(warmth).connect(rolloff).connect(duck).connect(master);
  radioBus.connect(master);
  const musicDuck = audio.createGain();
  musicDuck.connect(master);
  const score = soundtrack(audio, musicDuck, music);
  const loadRadio = radioLibrary(audio, encoded);
  let volume = 0.67;
  const bank = {};
  foleyBank(audio, bank);
  battleSounds(audio, bank);
  let commandReady,
    speechReady,
    request = 0;
  for (let [name, data] of Object.entries(library)) {
    let buffer = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const decoded = audio.decodeAudioData(buffer.buffer);
    if (name === "radio") speechReady = decoded.catch(() => null);
    else if (name === "command") commandReady = decoded.catch(() => null);
    else decoded.then((b) => (bank[name] = b));
  }
  // Short metal rattles, low impacts, UI relays and a diffuse outdoor tail.
  function texture(name, length, kind) {
    let n = Math.ceil(32000 * length),
      b = audio.createBuffer(1, n, 32000),
      v = b.getChannelData(0);
    let low = 0,
      mid = 0,
      slow = 0,
      phase = 0;
    for (let i = 0; i < n; i++) {
      let t = i / 32000,
        p = t / length,
        noise = Math.random() * 2 - 1;
      low += 0.039 * (noise - low);
      slow += 0.012 * (noise - slow);
      mid += 0.37 * (noise - mid);
      phase += (Math.PI * 2 * (40 + 99 * Math.exp(-24 * t))) / 32000;
      let body =
        (low + slow * 1.4) * 1.75 + Math.sin(phase) * Math.exp(-13 * t) * 0.43;
      let snap = (noise - mid) * 0.22 * Math.exp(-95 * t);
      if (kind === 0) v[i] = (body + mid * 0.48 + snap) * Math.exp(-5 * p);
      if (kind === 1)
        v[i] =
          (low * 1.1 + mid * 0.27 + Math.sin(1270 * t) * 0.13) *
          Math.exp(-8 * p);
      if (kind === 2)
        v[i] =
          ((slow * 2.7 + low + 0.17 * mid) * (1 + 0.35 * Math.sin(t * 27)) +
            snap +
            body * 0.43) *
          Math.exp(-4.8 * p);
      if (kind === 3)
        v[i] =
          ((t > 0.04 ? low * 0.72 : 0) + (t > 0.088 ? mid * 0.18 : 0)) *
          Math.exp(-5 * p);
    }
    bank[name] = b;
  }
  texture("impact", 0.49, 0);
  texture("click", 0.082, 1);
  texture("rumble", 2.35, 2);
  texture("tail", 1.12, 3);
  // Blend a single low motor bed based on moving units near the camera.
  const motor = audio.createBufferSource(),
    gain = audio.createGain();
  motor.buffer = audio.createBuffer(1, 96000, 32000);
  const signal = motor.buffer.getChannelData(0);
  let friction = 0;
  for (let i = 0; i < signal.length; i++) {
    let t = i / 32000,
      phase = 2 * Math.PI * t;
    friction += 0.052 * (Math.random() - 0.5 - friction);
    signal[i] =
      0.24 * Math.sin(phase * 62 + 0.6 * Math.sin(phase * 3)) +
      0.16 * Math.sin(phase * 124) +
      friction * (1.8 + Math.sin(phase * 31));
  }
  gain.gain.value = 0;
  motor.loop = true;
  motor.connect(gain).connect(battleBus);
  motor.start();
  let previous = 0;
  let muted = false,
    voices = 0;
  function play(name, volume, rate = 1, pan = 0, delay = 0, cutoff = 18000) {
    if (!bank[name] || muted || audio.state !== "running" || voices >= 48)
      return;
    let src = audio.createBufferSource(),
      vol = audio.createGain(),
      pos = audio.createStereoPanner();
    src.buffer = bank[name];
    src.playbackRate.value = rate;
    pos.pan.value = pan;
    vol.gain.value = volume;
    let filter = audio.createBiquadFilter();
    filter.frequency.value = cutoff;
    filter.Q.value = 0.35;
    src.connect(filter).connect(pos).connect(vol).connect(battleBus);
    voices++;
    src.onended = () => voices--;
    src.start(audio.currentTime + delay);
  }
  let transmission = null,
    turn = 0;
  const previousLine = new Map();
  const next = new Map();
  function admit(key, period) {
    if ((next.get(key) || 0) > audio.currentTime) return false;
    next.set(key, audio.currentTime + period);
    return true;
  }
  return {
    scene: score.scene,
    mix(values) {
      score.mix(values.music);
      volume = values.master * 0.008375;
      master.gain.setTargetAtTime(muted ? 0 : volume, audio.currentTime, 0.014);
      battleBus.gain.setTargetAtTime(
        values.effects / 100,
        audio.currentTime,
        0.014,
      );
      radioBus.gain.setTargetAtTime(
        values.radio / 100,
        audio.currentTime,
        0.014,
      );
    },
    loadRadio,
    acknowledge(group, action = "move", side = 0) {
      const pack = radios[side],
        localized = !!pack?.cuts;
      const kinds = [...new Set(group.map((u) => u.k))].filter(
        (k) =>
          speech[action]?.[k] ||
          (action === "move" && replies[k]) ||
          ((localized || action === "special") && speech.select[k]),
      );
      const global =
        speech[action]?.all ||
        (!localized &&
        action === "special" &&
        !group.some((u) => speech.special[u.k])
          ? speech.skill.all
          : null);
      if (!kinds.length && !global) return;
      kinds.sort((a, b) => a - b);
      const kind = global
        ? (group[0]?.k ?? -1)
        : kinds.length === 1
          ? kinds[0]
          : kinds[turn++ % kinds.length];
      const clips = global || speech[action]?.[kind],
        key = side + "-" + action + "-" + (global ? "all" : kind);
      const turnIndex = (previousLine.get(key) ?? -1) + 1;
      const depth = group.find((u) => u.k === 52)?.dived;
      const index =
        action === "special" && kind === 52 && typeof depth === "boolean"
          ? depth
            ? 0
            : 1
          : turnIndex % (clips?.length ?? 3);
      previousLine.set(key, turnIndex);
      const take = radioTake(
        action,
        kind,
        turnIndex,
        group.find((u) => u.k === kind),
      );
      if (localized && !take) return;
      const [text, offset, seconds] = localized
        ? [take.caption, ...pack.cuts[take.cut]]
        : clips
          ? clips[index]
          : [replies[kind][2 + index], ...offsets[kind][index]];
      const rate =
        localized || clips ? 1 : Math.min(1.08, replies[kind][1] * 1.045);
      const serial = ++request,
        ready = localized
          ? loadRadio(side)
          : clips
            ? commandReady
            : speechReady;
      if (!muted && ready)
        ready.then((clip) => {
          if (!clip || muted || serial !== request) return;
          const now = audio.currentTime;
          if (transmission) {
            transmission.level.gain.setTargetAtTime(0, now, 0.009);
            transmission.source.stop(now + 0.036);
          }
          const source = audio.createBufferSource(),
            level = audio.createGain();
          source.buffer = clip;
          source.playbackRate.value = rate;
          level.gain.value = clips ? 0.97 : 1;
          source.connect(level).connect(radioBus);
          // Leave the melody audible during acknowledgements, while making
          // more room in the effects bus for speech consonants.
          const backing = musicDuck.gain;
          backing.cancelScheduledValues(now);
          backing.setTargetAtTime(
            radioBus.gain.value > 0.001 ? 0.65 : 1,
            now,
            0.027,
          );
          backing.setTargetAtTime(1, now + seconds / rate, 0.14);
          const dip = duck.gain;
          dip.cancelScheduledValues(now);
          dip.setTargetAtTime(
            radioBus.gain.value > 0.001 ? 0.46 : 1,
            now,
            0.026,
          );
          dip.setTargetAtTime(1, now + seconds / rate, 0.17);
          source.start(now + 0.028, offset, seconds);
          transmission = { source, level };
          source.onended = () => {
            if (transmission?.source === source) transmission = null;
          };
        });
      return [kind, text, seconds / rate, take?.caption];
    },
    call(k, action) {
      const [start, end, pitch] = calls[crew[k] ?? k] || ["radio", "click", 1];
      const r = Math.min(1.04, pitch * (0.84 + Math.random() * 0.04));
      if (action === "pay") {
        play("gravel", 0.27, 1.28);
        play("chime", 0.14, 0.55, 0, 0.09);
        play("chime", 0.11, 0.72, 0, 0.144);
        return;
      }
      play(
        action === "order" ? end : start,
        0.245,
        action === "order" ? r * 0.85 : r,
      );
      play(
        action === "order" ? start : end,
        0.155,
        r * 1.07,
        0,
        action === "order" ? 0.048 : 0.081,
      );
      if (action === "skill" && (k === 53 || k === 54)) {
        play("chime", 0.21, 1.44, 0, 0.19);
        play("chime", 0.09, 1.42, 0, 0.57);
        return;
      }
      if (action === "skill") play("chime", 0.15, 0.71 * r, 0, 0.14);
    },
    engine(level, motion) {
      for (const [key, amount] of Object.entries(motion)) {
        if (
          amount > 0.05 &&
          voices < 28 &&
          admit(
            key,
            { cloth: 0.27, rotor: 0.45, foam: 0.54, whirr: 0.43, clamp: 0.31 }[
              key
            ],
          )
        ) {
          play(
            key,
            amount * (key === "cloth" ? 0.16 : 0.18),
            key === "clamp" ? 0.61 : 0.93 + Math.random() * 0.13,
          );
        }
      }
      if (
        (Math.abs(level - previous) < 0.015 && level !== 0) ||
        level === previous
      )
        return;
      gain.gain.setTargetAtTime(0.16 * level, audio.currentTime, 0.12);
      motor.playbackRate.setTargetAtTime(
        0.8 + 0.34 * level,
        audio.currentTime,
        0.16,
      );
      previous = level;
    },
    resume() {
      if (audio.state !== "running") audio.resume();
    },
    toggle() {
      muted = !muted;
      if (muted) {
        request++;
        transmission?.source.stop();
        transmission = null;
      }
      master.gain.setTargetAtTime(muted ? 0 : volume, audio.currentTime, 0.014);
      return muted;
    },
    ui(pitch = 540) {
      play("click", 0.19, 0.48 + pitch / 2400);
      if (pitch > 750) play("clamp", 0.11, 0.73, 0, 0.074);
    },
    event(type, position, camera, scale = 1, k = 0) {
      let screen = position.clone().project(camera),
        pan = Math.min(0.93, Math.max(-0.93, screen.x * 0.76));
      let distance = Math.hypot(screen.x, screen.y * 0.65);
      let volume = scale * Math.min(1, 1.25 / (1 + distance * distance));
      if (volume < 0.038 || muted || voices >= (type === "destroy" ? 42 : 35))
        return;
      if (
        type === "shot" ||
        type === "destroy" ||
        type === "broadside" ||
        type === "bombHit" ||
        type === "boost"
      )
        score.contact(type === "destroy" ? 0.47 : 0.26);
      const delay =
        cueGap[type] ??
        {
          torpedo: 0.14,
          shot: 0.062,
          impact: 0.075,
          destroy: 0.11,
          support: 0.66,
          load: 0.54,
          foundation: 0.26,
          latch: 0.24,
        }[type];
      if (!admit(type + "-" + k + "-" + Math.round(pan), delay)) return;
      let rate = 0.91 + Math.random() * 0.16,
        cutoff = 8600 / (1 + 2 * distance * distance);
      const snd = (id, g, r, d = 0) =>
        play(id, g * volume, r * rate, pan, d, cutoff);
      if (type === "torpedo") {
        snd("deep", 0.41, 1.13);
        snd("wash", 0.49, 1.55, 0.055);
        snd("splash", 0.25, 1.53, 0.12);
        return;
      }
      if (type === "cry") {
        snd("cry" + Math.floor(Math.random() * 3), 0.67, 1);
        snd("gravel", 0.26, 0.66, 0.31);
        return;
      }
      if (type in cueGap) {
        snd(
          type,
          {
            whistle: 0.38,
            jet: 0.56,
            fall: 0.6,
            broadside: 0.84,
            hull: 0.71,
            splash: 0.55,
          }[type] ?? 0.69,
          1,
        );
        return;
      }
      if (type === "destroy") {
        snd("rumble", 0.98, 0.78);
        snd("b1", 0.77, 0.48);
        snd("impact", 0.58, 0.67, 0.15);
      }
      if (type === "impact") {
        snd("impact", 0.29, k === 2 ? 0.79 : 1.31);
        snd(hitSounds[k], 0.37, 0.92, 0.018);
      }
      if (type === "support") snd(assist[k], 0.41, 0.97);
      if (type === "foundation") {
        snd("deep", 0.45, 0.83);
        snd("whirr", 0.37, 0.62, 0.04);
        snd("hiss", 0.28, 0.72, 0.21);
      }
      if (type === "latch") {
        snd("clamp", 0.53, 0.82);
        snd("metal", 0.32, 1.11, 0.075);
      }
      if (type === "load") {
        snd("gravel", 0.63, 0.73);
        snd(k === 2 ? "chime" : "metal", 0.15, 0.83, 0.12);
      }
      if (type === "shot") {
        const [family, pitch, body, bodyRate, accent, g] =
          strikes[crew[k] ?? k];
        snd(family + Math.floor(Math.random() * 3), g * 0.68, pitch * 0.94);
        snd(body, g * 0.63, bodyRate, 0.008);
        snd(accent, g * 0.19, 0.92, k === 6 ? 0.166 : 0.047);
        if (g > 0.72) snd("tail", 0.47, 0.89, 0.03);
      }
    },
  };
}
