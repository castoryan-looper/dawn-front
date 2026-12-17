// Original mono cues, generated once. The mixer applies on-screen direction,
// distance filtering, ducking and peak limiting when the events actually fire.
const rate = 22050,
  tau = Math.PI * 2;
function resonator(hz, width) {
  const r = Math.exp((-Math.PI * width) / rate),
    a = 2 * r * Math.cos((tau * hz) / rate),
    b = r * r;
  let x = 0,
    y = 0;
  return (input) => {
    const sample = (1 - r) * input + a * x - b * y;
    y = x;
    x = sample;
    return sample;
  };
}
export const cueGap = {
  jet: 0.48,
  whistle: 0.16,
  broadside: 0.083,
  shellHit: 0.091,
  boost: 0.117,
  warhead: 0.122,
  bombHit: 0.12,
  fall: 0.32,
  splash: 0.17,
  hull: 1.15,
  rupture: 0.27,
  cry: 0.31,
};
export function battleSounds(audio, bank) {
  let state = 15473;
  function noise() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 2147483648 - 1;
  }
  function record(key, seconds, fn) {
    const buffer = audio.createBuffer(1, Math.ceil(seconds * rate), rate),
      out = buffer.getChannelData(0);
    let low = 0,
      mid = 0,
      air = 0,
      peak = 0.001;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate,
        n = noise();
      low += 0.028 * (n - low);
      mid += 0.18 * (n - mid);
      air += 0.54 * (n - air);
      const sound = fn(t, t / seconds, low * 7, mid * 3, air - mid, n);
      out[i] = Math.tanh(sound) * Math.min(1, t * 515, (seconds - t) * 23);
      peak = Math.max(peak, Math.abs(out[i]));
    }
    for (let i = 0; i < out.length; i++) out[i] *= 0.9 / peak;
    bank[key] = buffer;
  }
  // Pressure front, decelerating low-frequency report, two reflected cracks.
  for (const [key, seconds, f, crack, ring] of [
    ["broadside", 1.89, 53, 1.65, 138],
    ["bombHit", 2.21, 42, 0.92, 72],
    ["shellHit", 1.32, 73, 1.27, 347],
    ["warhead", 1.09, 88, 1.56, 211],
    ["rupture", 1.42, 96, 0.84, 576],
  ]) {
    const boom = resonator(f, 29),
      ping = resonator(ring, 10),
      metal = resonator(ring * 2.68, 32);
    record(key, seconds, (t, u, lo, mid, hi, n) => {
      const hit =
        Math.exp(-t * 23) +
        0.47 * Math.exp(-Math.abs(t - 0.132) * 71) +
        0.21 * Math.exp(-Math.abs(t - 0.29) * 42);
      const shock = Math.sin(
        tau * (t * f * 0.74 + 2.7 * (1 - Math.exp(-t * 37))),
      );
      const tail = Math.exp(-u * 4.6);
      return (
        (1.06 * shock + 0.58 * lo) * Math.exp(-t * 9) +
        crack * hit * (0.85 * mid + 1.71 * hi) +
        tail * (boom(n) * 0.106 + lo * 0.57 + mid * 0.24) +
        (key === "rupture" ? 0.62 : 0.21) *
          (ping(n) + metal(n) * 2.34) *
          Math.exp(-6 * t)
      );
    });
  }
  record("jet", 1.57, (t, u, lo, m, h) => {
    const fly = 1 / (1 + 39 * (u - 0.41) ** 2);
    const tone =
      Math.sin(tau * (1040 * t - 193 * t * t)) +
      0.43 * Math.sin(tau * (1871 * t - 298 * t * t));
    return fly * (m * 0.55 + lo * 0.49 + h * 1.2 + tone * 0.111);
  });
  record("whistle", 0.608, (t, u, lo, m, h) => {
    const dive = tau * (1567 * t - 763 * t * t + 7 * t * Math.sin(t * 41));
    return (
      Math.sin(Math.PI * u) ** 0.57 *
        (Math.sin(dive) * 0.396 +
          Math.sin(1.071 * dive) * 0.119 +
          m * 0.192 +
          h * 0.4) +
      lo * 0.22 * u
    );
  });
  record("boost", 0.783, (t, u, l, m, h) => {
    const fuel = (1 - u) ** 1.61 * (0.83 + 0.17 * Math.sin(182 * t));
    return (
      (0.5 * l +
        m * 0.68 +
        h * 1.49 +
        Math.sin(tau * (283 * t + 478 * t * t)) * 0.139) *
        fuel +
      l * 1.35 * Math.exp(-24 * t)
    );
  });
  record("fall", 1.32, (t, u, l, m, h) => {
    const shriek = Math.sin(
      tau * (948 * t - 267 * t * t) + 1.31 * Math.sin(t * 34),
    );
    return (
      Math.sin(u * Math.PI) ** 0.54 *
      (0.52 * m + 0.57 * l + 0.36 * shriek + h * 0.75) *
      (0.84 + 0.16 * Math.sin(71 * t))
    );
  });
  const groans = [93, 156, 269, 580, 827].map((f) => resonator(f, 5));
  record("hull", 3.15, (t, u, l, m, h, n) => {
    const pressure = 0.64 + 0.26 * Math.sin(t * 11) + 0.085 * Math.sin(t * 29);
    const snap =
      Math.exp(-Math.abs(t - 0.46) * 49) +
      0.67 * Math.exp(-Math.abs(t - 1.518) * 39);
    const bow = groans.reduce(
      (sum, r, i) => sum + r(n) * (0.31 + i * 0.108),
      0,
    );
    const bend = Math.sin(
      tau * (104 * t - 8 * t * t) + 0.85 * Math.sin(t * 18),
    );
    return (
      snap * (m + 2 * h + l) +
      Math.sin(u * Math.PI) ** 0.63 *
        pressure *
        (0.45 * bow + 0.23 * bend + 0.61 * l + 0.09 * m)
    );
  });
  record("splash", 1.62, (t, u, l, m, h) => {
    const rain = Math.exp(-t * 2.54) * (1 - Math.exp(-t * 16));
    const bubble = Math.sin(tau * t * (218 - 133 * t)) * 0.42;
    return (
      (l + bubble) * Math.exp(-8 * t) +
      rain * (0.76 * m + 1.26 * h + 0.38 * l) * (0.89 + 0.11 * Math.sin(32 * t))
    );
  });
  // A short breathed vowel: unstable glottal pulse excites three vocal formants.
  for (const [i, [pitch, seconds, vowel]] of [
    [211, 0.78, 810],
    [264, 0.56, 845],
    [169, 0.72, 710],
  ].entries()) {
    const f1 = resonator(vowel, 96),
      f2 = resonator(1240 + i * 56, 124),
      f3 = resonator(2590 - i * 93, 144),
      edge = resonator(3650, 301);
    let phase = 0,
      jitter = 0;
    record("cry" + i, seconds, (t, u, l, m, h, n) => {
      jitter += 0.082 * (n - jitter);
      const f =
        pitch *
        (0.89 +
          0.54 * Math.sin(Math.PI * Math.min(1, u * (i === 1 ? 2.4 : 1.69))) -
          0.41 * u +
          0.053 * Math.sin(47 * t) +
          0.32 * jitter);
      phase += f / rate;
      const x = phase % 1;
      const pulse =
        Math.exp(-((x - 0.37) ** 2) * 108) -
        0.86 * Math.exp(-((x - 0.49) ** 2) * 202);
      const vocal =
        pulse * (1 + 0.29 * Math.sin(phase * Math.PI) + jitter) +
        (0.11 + u * 0.25) * n;
      const voice =
        0.61 * f1(vocal) +
        1.08 * f2(vocal) +
        1.73 * f3(vocal) +
        1.24 * edge(vocal);
      const env =
        Math.min(1, u * 15) *
        (1 - u) ** 1.19 *
        (0.88 + 0.12 * Math.sin(33 * t));
      return (
        (voice + 0.084 * m + 0.115 * h) * env +
        0.17 * l * Math.exp(-Math.abs(u - 0.74) * 18)
      );
    });
  }
}
