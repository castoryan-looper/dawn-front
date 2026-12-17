import replies from "./audio/replies.json";
import offsets from "./audio/offsets.json";
import { calls, strikes, assist, hitSounds, foleyBank } from "./voices.js";
// Effects are mixed locally. The samples are embedded by build.cjs.
const library = __AUDIO__;
export function createAudio() {
  const audio = new AudioContext();
  let master = audio.createGain(),
    compressor = audio.createDynamicsCompressor();
  master.gain.value = 0.67;
  compressor.threshold.value = -16;
  compressor.knee.value = 12;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.19;
  master.connect(compressor).connect(audio.destination);
  const bank = {};
  foleyBank(audio, bank);
  let speechReady,
    request = 0;
  for (let [name, data] of Object.entries(library)) {
    let buffer = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const decoded = audio.decodeAudioData(buffer.buffer);
    if (name === "radio") speechReady = decoded.catch(() => null);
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
      let snap = (noise - mid) * 0.52 * Math.exp(-95 * t);
      if (kind === 0) v[i] = (body + mid * 0.48 + snap) * Math.exp(-5 * p);
      if (kind === 1)
        v[i] =
          (snap + mid * 0.66 + Math.sin(2542 * t) * 0.11) * Math.exp(-8 * p);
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
  motor.connect(gain).connect(master);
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
    src.connect(filter).connect(pos).connect(vol).connect(master);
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
    acknowledge(group) {
      const kinds = [...new Set(group.map((u) => u.k))].filter(
        (k) => replies[k],
      );
      if (!kinds.length) return;
      // Formation order changes as units move. Keep the speaker rotation stable.
      kinds.sort((a, b) => a - b);
      const kind = kinds.length === 1 ? kinds[0] : kinds[turn++ % kinds.length];
      const row = replies[kind],
        index = ((previousLine.get(kind) ?? -1) + 1) % 3;
      previousLine.set(kind, index);
      const serial = ++request;
      if (!muted && speechReady)
        speechReady.then((clip) => {
          // A quick order at startup can arrive before decoding has finished.
          if (!clip || muted || serial !== request) return;
          const [offset, seconds] = offsets[kind][index];
          const now = audio.currentTime;
          if (transmission) {
            transmission.level.gain.setTargetAtTime(0, now, 0.006);
            transmission.source.stop(now + 0.03);
          }
          const source = audio.createBufferSource(),
            level = audio.createGain();
          source.buffer = clip;
          source.playbackRate.value = row[1] * 1.16;
          level.gain.value = 0.91;
          source.connect(level).connect(master);
          source.start(now + 0.04, offset, seconds);
          transmission = { source, level };
          source.onended = () => {
            if (transmission?.source === source) transmission = null;
          };
        });
      return [kind, row[2 + index]];
    },
    call(k, action) {
      const [start, end, pitch] = calls[k] || ["radio", "click", 1];
      const r = pitch * (0.97 + Math.random() * 0.06);
      if (action === "pay") {
        play("gravel", 0.27, 1.28);
        play("chime", 0.29, 0.76, 0, 0.09);
        play("chime", 0.19, 1.15, 0, 0.144);
        return;
      }
      play(
        action === "order" ? end : start,
        0.49,
        action === "order" ? r * 0.85 : r,
      );
      play(
        action === "order" ? start : end,
        0.33,
        r * 1.07,
        0,
        action === "order" ? 0.048 : 0.081,
      );
      if (action === "skill") play("chime", 0.32, 1.4 * r, 0, 0.14);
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
      master.gain.setTargetAtTime(muted ? 0 : 0.67, audio.currentTime, 0.014);
      return muted;
    },
    ui(pitch = 540) {
      play("click", 0.29, 0.5 + pitch / 1150);
      if (pitch > 750) play("click", 0.15, 1.5, 0, 0.074);
    },
    event(type, position, camera, scale = 1, k = 0) {
      let screen = position.clone().project(camera),
        pan = Math.min(0.93, Math.max(-0.93, screen.x * 0.76));
      let distance = Math.hypot(screen.x, screen.y * 0.65);
      let volume = scale * Math.min(1, 1.25 / (1 + distance * distance));
      if (volume < 0.038 || muted || voices >= (type === "destroy" ? 42 : 35))
        return;
      const delay = {
        shot: 0.062,
        impact: 0.075,
        destroy: 0.11,
        support: 0.66,
        load: 0.54,
      }[type];
      if (!admit(type + "-" + k + "-" + Math.round(pan), delay)) return;
      let rate = 0.91 + Math.random() * 0.16,
        cutoff = 17000 / (1 + 2 * distance * distance);
      const snd = (id, g, r, d = 0) =>
        play(id, g * volume, r * rate, pan, d, cutoff);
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
      if (type === "load") {
        snd("gravel", 0.63, 0.73);
        snd(k === 2 ? "chime" : "metal", 0.27, 1.56, 0.12);
      }
      if (type === "shot") {
        const [family, pitch, body, bodyRate, accent, g] = strikes[k];
        snd(family + Math.floor(Math.random() * 3), g * 0.87, pitch);
        snd(body, g * 0.63, bodyRate, 0.008);
        snd(accent, g * 0.35, 1.1, k === 6 ? 0.166 : 0.047);
        if (g > 0.72) snd("tail", 0.47, 0.89, 0.03);
      }
    },
  };
}
