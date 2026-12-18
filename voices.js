// Small offline Foley bank. The envelopes are generated once per session.
const foley = {
  cloth: [0.19, 150, 62, 0.21, 0.28, 19, 0.04],
  relay: [0.14, 870, 330, 0.06, 0.45, 41, 0.29],
  metal: [0.33, 618, 412, 0.17, 0.23, 22, 0.21],
  gravel: [0.54, 122, 67, 0.28, 0.82, 64, 0.04],
  whirr: [0.46, 392, 782, 0.29, 0.22, 39, 0.16],
  hiss: [0.42, 645, 112, 0.17, 0.67, 8, 0.03],
  wash: [0.7, 153, 48, 0.82, 0.28, 14, 0.05],
  rotor: [0.64, 124, 105, 0.51, 0.15, 19, 0.18],
  tick: [0.09, 1180, 540, 0.05, 0.25, 17, 0.28],
  clamp: [0.29, 270, 128, 0.55, 0.35, 45, 0.23],
  chime: [0.4, 660, 523, 0.01, 0.01, 3, 0.21],
  deep: [0.79, 120, 36, 1.05, 0.19, 6, 0.39],
  radio: [0.23, 340, 475, 0.12, 0.3, 26, 0.12],
  spring: [0.22, 1020, 331, 0.06, 0.34, 33, 0.14],
  foam: [0.85, 256, 114, 0.65, 0.56, 4, 0.02],
  horn: [0.32, 184, 173, 0.14, 0.06, 5, 0.21],
};
export function foleyBank(audio, bank) {
  for (const [
    id,
    [seconds, from, to, low, high, flutter, tone],
  ] of Object.entries(foley)) {
    const hz = 32000,
      b = audio.createBuffer(1, Math.ceil(hz * seconds), hz);
    const v = b.getChannelData(0);
    let slow = 0,
      mid = 0,
      phase = 0;
    for (let i = 0; i < v.length; i++) {
      const t = i / hz,
        p = t / seconds,
        n = Math.random() * 2 - 1;
      slow += 0.067 * (n - slow);
      mid += 0.56 * (n - mid);
      phase += (2 * Math.PI * (to + (from - to) * Math.exp(-p * 4))) / hz;
      const env =
        Math.min(1, t * 520) *
        Math.exp(-p * (id === "rotor" ? 1.1 : 3.9)) *
        (1 - p ** 5);
      const body =
        Math.sin(phase) +
        0.32 * Math.sin(phase * 2.031) +
        0.16 * Math.sin(phase * 3.96);
      v[i] =
        (tone * body + slow * low + (mid - slow) * high) *
        env *
        (0.69 + 0.31 * Math.cos(t * flutter * 6.28318));
    }
    bank[id] = b;
  }
}
// Each mobile unit has its own two-part acknowledgement.
export const calls = {
  0: ["clamp", "relay", 0.83],
  1: ["whirr", "tick", 1.35],
  2: ["metal", "spring", 0.86],
  4: ["hiss", "whirr", 1.36],
  5: ["deep", "clamp", 0.92],
  6: ["spring", "metal", 0.72],
  7: ["relay", "clamp", 1.25],
  14: ["cloth", "radio", 1.08],
  15: ["cloth", "chime", 1.3],
  16: ["cloth", "metal", 1.18],
  23: ["foam", "horn", 1.5],
  24: ["horn", "wash", 0.78],
  25: ["rotor", "chime", 0.86],
  26: ["whirr", "wash", 0.74],
  51: ["radio", "wash", 0.71],
  52: ["wash", "chime", 0.63],
  53: ["rotor", "chime", 1.08],
  54: ["radio", "wash", 0.78],
  48: ["wash", "whirr", 0.66],
  49: ["whirr", "radio", 0.84],
  50: ["wash", "wash", 0.72],
  27: ["wash", "metal", 0.81],
  28: ["gravel", "clamp", 1.05],
  29: ["gravel", "chime", 1.32],
  30: ["hiss", "relay", 0.95],
  31: ["radio", "tick", 1.18],
};
// Sample family, pitch, body, body pitch, delayed accent, overall level.
export const strikes = {
  0: ["b", 0.98, "clamp", 0.76, "metal", 0.8],
  1: ["a", 1.64, "whirr", 1.32, "tick", 0.4],
  3: ["b", 1.16, "deep", 1.3, "relay", 0.67],
  4: ["a", 0.85, "hiss", 0.76, "whirr", 0.68],
  5: ["b", 0.61, "deep", 0.83, "metal", 1],
  6: ["b", 0.76, "wash", 0.67, "deep", 0.96],
  7: ["a", 1.21, "clamp", 1.65, "spring", 0.53],
  11: ["a", 0.91, "metal", 1.12, "clamp", 0.66],
  14: ["a", 1.42, "cloth", 1.55, "spring", 0.42],
  21: ["b", 1.25, "clamp", 1.1, "tail", 0.66],
  22: ["a", 1.04, "hiss", 1.48, "tick", 0.63],
  23: ["a", 0.78, "foam", 1.2, "clamp", 0.74],
  24: ["b", 0.81, "deep", 0.67, "foam", 0.91],
};
export const assist = {
  2: "spring",
  13: "clamp",
  15: "chime",
  16: "metal",
  25: "rotor",
  27: "wash",
};
export const hitSounds = ["cloth", "metal", "clamp", "gravel", "hiss", "foam"];
