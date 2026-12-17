// All three loops are original renders from audio/score.py. Keep the two
// field stems on one audio clock even when the percussion is inaudible.
export function soundtrack(ctx, output, assets) {
  if (!assets) return { mix() {}, scene() {}, contact() {} };
  const fader = ctx.createGain(),
    room = ctx.createGain();
  fader.connect(room).connect(output);
  fader.gain.value = 0;
  let mode = "menu",
    target,
    playing,
    drum,
    lastHit = -100,
    heat = 0;
  const show = () =>
    room.gain.setTargetAtTime(
      document.hidden ? 0 : mode === "pause" ? 0.37 : mode === "end" ? 0.19 : 1,
      ctx.currentTime,
      0.13,
    );
  document.addEventListener("visibilitychange", show);
  show();

  async function decode(name) {
    const raw = assets[name];
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(raw)
      : Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
    return ctx.decodeAudioData(bytes.buffer);
  }
  async function switchTo(next) {
    if (target === next) return;
    target = next;
    const menu = next === "menu";
    try {
      const buffers = await Promise.all(
        menu ? [decode("overture")] : [decode("march"), decode("surge")],
      );
      if (target !== next) return;
      const at = ctx.currentTime + 0.04;
      if (playing) {
        playing.bus.gain.cancelScheduledValues(at);
        playing.bus.gain.setTargetAtTime(0, at, 0.32);
        for (const s of playing.sources) s.stop(at + 2.5);
      }
      const bus = ctx.createGain();
      bus.connect(fader);
      bus.gain.value = 0;
      bus.gain.setTargetAtTime(menu ? 0.86 : 0.62, at, menu ? 0.15 : 0.47);
      const sources = buffers.map((buffer, i) => {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        // Compensate for codec padding / output-device sample-rate rounding.
        source.playbackRate.value =
          buffer.duration / (menu ? 96 : i ? 64 : 128);
        if (i) {
          drum = ctx.createGain();
          drum.gain.value = 0;
          source.connect(drum).connect(bus);
        } else source.connect(bus);
        source.start(at);
        return source;
      });
      playing = { bus, sources };
    } catch (e) {
      // An unsupported audio codec must not block gameplay or voice playback.
      console.warn("Could not load the Dawn Front score", e);
    }
  }
  return {
    mix(percent) {
      fader.gain.setTargetAtTime(percent / 100, ctx.currentTime, 0.035);
      if (percent) switchTo(mode === "menu" ? "menu" : "field");
    },
    scene(name) {
      if (name === mode) return;
      mode = name;
      show();
      if (target) switchTo("field");
      if (name === "end" && drum) {
        drum.gain.cancelScheduledValues(ctx.currentTime);
        drum.gain.setTargetAtTime(0, ctx.currentTime, 0.36);
      }
    },
    contact(weight) {
      if (!drum || mode !== "battle") return;
      const t = ctx.currentTime;
      if (t - lastHit < 0.18) return;
      heat = Math.min(1, heat * Math.exp((lastHit - t) / 4.5) + weight);
      lastHit = t;
      // Brief skirmishes add a pulse. Sustained fire brings up the full kit.
      drum.gain.cancelScheduledValues(t);
      drum.gain.setTargetAtTime(0.86 * heat, t, 0.65);
      drum.gain.setTargetAtTime(0, t + 5, 2.6);
    },
  };
}
