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
  for (let [name, data] of Object.entries(library)) {
    let buffer = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    audio.decodeAudioData(buffer.buffer).then((b) => (bank[name] = b));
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
    if (!bank[name] || muted || audio.state !== "running" || voices > 50)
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
  return {
    engine(level) {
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
      master.gain.setTargetAtTime(muted ? 0 : 0.67, audio.currentTime, 0.014);
      return muted;
    },
    ui(pitch = 540) {
      play("click", 0.29, 0.5 + pitch / 1150);
      if (pitch > 750) play("click", 0.15, 1.5, 0, 0.074);
    },
    event(type, position, camera, scale = 1) {
      let screen = position.clone().project(camera),
        pan = Math.min(0.93, Math.max(-0.93, screen.x * 0.76));
      let distance = Math.hypot(screen.x, screen.y * 0.65);
      let volume = scale * Math.min(1, 1.25 / (1 + distance * distance));
      if (volume < 0.038) return;
      let rate = 0.91 + Math.random() * 0.16,
        cutoff = 17000 / (1 + 2 * distance * distance);
      const snd = (id, g, r, d = 0) =>
        play(id, g * volume, r * rate, pan, d, cutoff);
      if (type === "destroy") {
        snd("rumble", 0.98, 0.78);
        snd("b1", 0.77, 0.48);
        snd("impact", 0.58, 0.67, 0.15);
      }
      if (type === "impact") snd("impact", 0.41, 1.27);
      if (type === "shot" || type === "heavy") {
        let heavy = type === "heavy";
        snd(
          (heavy ? "b" : "a") + Math.floor(Math.random() * 3),
          heavy ? 0.83 : 0.58,
          heavy ? 0.67 : 1.04,
        );
        snd("tail", heavy ? 0.55 : 0.29, heavy ? 0.84 : 1.22, 0.036);
        if (heavy) snd("impact", 0.51, 0.74);
      }
    },
  };
}
