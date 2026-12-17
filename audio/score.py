"""Render the original Dawn Front score with NumPy and FFmpeg (libopus).
The game and npm build only need the rendered Ogg files. No sample libraries.
"""

import shutil
import subprocess
from functools import cache, lru_cache
from pathlib import Path

import numpy as np

RATE = 32000
TAU = np.pi * 2
rng = np.random.default_rng(711)
sin = np.sin


def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def noise(t, low, high):
    f = np.fft.rfftfreq(len(t), 1 / RATE)
    filt = 1 / np.sqrt((1 + (low / (f + 1)) ** 6) * (1 + (f / high) ** 6))
    a = np.fft.irfft(np.fft.rfft(rng.normal(size=len(t))) * filt, len(t))
    return a / a.std()


def shape(t, attack, release):
    return np.clip(t / attack, 0, 1) * np.clip((t[-1] - t) / release, 0, 1)


@lru_cache(maxsize=280)
def tone(name, note, length):
    t = clock(length)
    f = 440 * 2 ** ((note - 69) / 12)
    p = TAU * f * t
    if name in ("keys", "glass"):
        # Soft felt hammer and two slightly inharmonic unison strings.
        a = np.zeros_like(t)
        for n, weight in enumerate([1, 0.53, 0.22, 0.14, 0.043, 0.065, 0.022], 1):
            h = p * n * (1 + 0.000135 * n * n)
            y = sin(h) + 0.65 * sin(h * 1.0018)
            a += weight * y * np.exp(-t * (0.71 + n * 0.71 + f / 660))
        if name == "glass":
            a = sin(p + 1.7 * sin(2.005 * p) * np.exp(-t * 8)) * np.exp(-t * 2.7)
            a += 0.3 * sin(p * 3.01) * np.exp(-t * 6)
        return (a + 0.06 * noise(t, 480, 2800) * np.exp(-78 * t)) * shape(
            t, 0.004, 0.22
        )
    if name in ("strings", "horn", "bow"):
        brass = name == "horn"
        a = np.zeros_like(t)
        for i, cents in enumerate((-8, -2, 5, 10)):
            v = 1 + cents * 0.000577
            u = p * v + 0.0011 * f * sin((28 + i) * t + i) + rng.random() * TAU
            if brass:
                u += 0.0032 * f * np.exp(-t * 24)
                a += sin(u + (0.82 + 0.21 * sin(3 * t)) * sin(u)) + 0.45 * sin(u * 2)
            else:
                for h in range(1, min(14, int(13000 / f))):
                    a += sin(h * u) / h**1.19
        a = a * 0.44 + 0.021 * noise(t, 640, 3200)
        if name == "bow":
            return a * shape(t, 0.027, 0.095) * np.exp(-t * 6)
        return (
            a
            * shape(t, 0.12 if brass else 0.41, 0.35 if brass else 0.7)
            * (0.87 + 0.13 * sin(t * 3))
        )
    if name == "bass":
        a = (
            sin(p + 0.5 * sin(p) * np.exp(-t * 4))
            + 0.48 * sin(2 * p)
            + 0.14 * sin(3 * p)
        )
        return (
            np.tanh(a * 1.34) * shape(t, 0.011, 0.08) * (0.66 + 0.34 * np.exp(-t * 6))
        )
    if name == "drive":
        a = sin(p) + 0.74 * sin(p * 1.501) + 0.42 * sin(p * 2.003)
        y = np.tanh(3.4 * a + 0.33 * sin(p * 4.99))
        return y * np.exp(-t * 4) * shape(t, 0.005, 0.083)
    raise ValueError(name)


@cache
def drum(name):
    t = clock(3 if name in ("wash", "lift", "boom") else 1.3)
    if name in ("hat", "wash", "lift"):
        a = noise(t, 5200 if name == "hat" else 3300, 9800)
        a *= np.exp(-t * (31 if name == "hat" else 1.64)) * shape(t, 0.002, 0.18)
        return a[::-1] if name == "lift" else a
    if name == "snare":
        a = 0.72 * noise(t, 900, 6500) * np.exp(-t * 16)
        a += (
            sin(TAU * 184 * t + 1.8 * (1 - np.exp(-t * 51))) + 0.44 * sin(TAU * 323 * t)
        ) * np.exp(-t * 23)
        return a * shape(t, 0.001, 0.04)
    if name == "iron":
        return (
            sum(sin(TAU * n * t) for n in (593, 873, 1401, 2510))
            * 0.34
            * np.exp(-t * 19)
            * shape(t, 0.001, 0.04)
        )
    f, tail, punch = {
        "boom": (42, 1.94, 1.6),
        "low": (73, 5.2, 0.91),
        "tom": (108, 7.5, 0.74),
        "kick": (53, 10.4, 1.53),
    }[name]
    p = TAU * f * t + punch * 6.2 * (1 - np.exp(-t * 49))
    a = (sin(p) + 0.28 * sin(1.56 * p) + 0.18 * sin(p * 2.14)) * np.exp(-tail * t)
    a += noise(t, 110, 670) * 0.33 * np.exp(-t * tail * 2.6)
    a += noise(t, 1100, 4800) * 0.24 * np.exp(-t * 73)
    return np.tanh(1.45 * a) * shape(t, 0.0015, 0.08)


class Score:
    def __init__(self, bars, tempo):
        self.beat = 60 / tempo
        self.n = round(bars * 4 * self.beat * RATE)
        self.mix = np.zeros((self.n, 2))
        self.send = np.zeros(self.n)

    def play(self, at, audio, level, pan, wet):
        left = np.sqrt((1 - pan) * 0.5)
        right = np.sqrt((1 + pan) * 0.5)
        i = round(at * self.beat * RATE) % self.n
        # Wrap releases and pre-roll across the seam.
        n = min(self.n - i, len(audio))
        for j, chunk in ((i, audio[:n]), (0, audio[n:])):
            if not len(chunk):
                continue
            y = chunk * level
            self.mix[j : j + len(y), 0] += y * left
            self.mix[j : j + len(y), 1] += y * right
            self.send[j : j + len(y)] += y * wet

    def note(self, at, voice, midi, beats, vol, pan=0, wet=0.25):
        self.play(at, tone(voice, midi, round(beats * self.beat, 4)), vol, pan, wet)

    def hit(self, at, name, vol, pan=0):
        self.play(at, drum(name), vol, pan, 0.05 if name in ("kick", "hat") else 0.26)

    def export(self, name):
        # Circular convolution keeps the room and the dotted echo continuous.
        send = np.fft.rfft(self.send)
        t = clock(3.5)
        for k in range(2):
            impulse = noise(t, 210, 5500) * np.exp(-t * 2.1) * shape(t, 0.039, 0.21)
            impulse /= np.linalg.norm(impulse)
            impulse[int(RATE * (0.059 + 0.032 * k))] += 0.36
            for j in [1, 2, 3]:
                impulse[round(RATE * self.beat * (0.75 * j + k * 0.25))] += 0.4**j
            self.mix[:, k] += np.fft.irfft(send * np.fft.rfft(impulse, self.n), self.n)
        f = np.fft.rfftfreq(self.n, 1 / RATE)
        eq = (1 - 0.19 * np.exp(-(((f - 2000) / 1220) ** 2))) / np.sqrt(
            1 + (34 / (f + 1)) ** 8 + (f / 12000) ** 8
        )
        for k in range(2):
            self.mix[:, k] = np.fft.irfft(np.fft.rfft(self.mix[:, k]) * eq, self.n)
        y = 0.94 * np.tanh(self.mix * (0.17 / self.mix.std()))
        print(
            name,
            self.n / RATE,
            "s, dB RMS",
            round(20 * np.log10(y.std()), 1),
            "peak",
            round(abs(y).max(), 3),
            flush=True,
        )
        encoder = shutil.which("ffmpeg")
        if not encoder:
            from imageio_ffmpeg import get_ffmpeg_exe

            encoder = get_ffmpeg_exe()
        subprocess.run(
            [
                encoder,
                "-loglevel",
                "error",
                "-y",
                "-f",
                "f32le",
                "-ac",
                "2",
                "-ar",
                str(RATE),
                "-i",
                "pipe:0",
                "-c:a",
                "libopus",
                "-b:a",
                "96k",
                "-vbr",
                "on",
                str(Path(__file__).with_name(name + ".ogg")),
            ],
            input=y.astype("<f4").tobytes(),
            check=True,
        )


# Bass + four inner voices. Smooth voice leading under the recurring D-A-G-F answer.
CHORDS = {
    "d": (38, 45, 53, 57, 64),
    "b": (34, 46, 53, 57, 62),
    "g": (31, 46, 53, 58, 62),
    "c": (36, 43, 52, 55, 62),
    "f": (41, 45, 53, 60, 64),
    "a": (33, 45, 52, 55, 61),
    "s": (33, 45, 52, 57, 62),
    "e": (40, 43, 52, 55, 60),
}


def overture():
    score = Score(32, 80)
    note, hit = score.note, score.hit
    phrase = [
        [(0, 69, 1.5), (1.5, 74, 0.5), (2, 76, 1), (3, 77, 2)],
        [(1.5, 76, 0.5), (2, 74, 1.7)],
        [(0, 70, 0.75), (1, 69, 1), (2, 67, 1.5)],
        [(0, 64, 2.5), (3, 67, 0.5), (3.5, 69, 0.5)],
        [(0, 72, 2), (2, 69, 1.5)],
        [(0, 67, 1.5), (1.5, 69, 0.5), (2, 70, 1.5)],
        [(0, 69, 1), (1, 65, 1), (2, 62, 2)],
        [(1, 64, 1), (2, 61, 1.65)],
    ]
    for bar, chord in enumerate(
        "dbgc" + "fgda" + "dbgc" + "fgda" + "bfcd" + "gbsa" + "dbgc" + "fgsa"
    ):
        x = bar * 4
        r, u, v, w, z = CHORDS[chord]
        section = bar // 8
        note(x - 0.2, "bass", r, 4.32, 0.33)
        for k, n in enumerate((u, v, w, z)):
            note(
                x - 0.41 + 0.031 * k,
                "strings",
                n,
                5.25,
                0.135 if k else 0.195,
                (-0.31, 0.52, -0.64, 0.28)[k],
                0.49,
            )
        for j, n in enumerate((r + 12, v, w, z, w, v)):
            note(
                x + [0, 0.75, 1, 1.5, 2.5, 3.5][j],
                "keys",
                n,
                3.3,
                (0.24 if not j else 0.105) * (0.72 if section == 2 else 1),
                -0.24,
                0.39,
            )
        if section != 2:
            for a, n, d in phrase[bar % 8]:
                note(x + a, "keys", n, d + 1.6, 0.246, 0.17, 0.42)
                if section == 1 or (section == 3 and bar < 30):
                    note(x + a - 0.043, "horn", n - 12, d + 0.24, 0.207, 0.08, 0.34)
        else:
            for k, n in enumerate([74, 72, 67, 69, 70, 65, 64, 61]):
                if k == bar % 8:
                    note(x - 0.15, "horn", n - 12, 3.88, 0.295, -0.04, 0.52)
                    note(x + 0.12, "strings", n, 4.3, 0.16, 0.22, 0.6)
        if bar % 4 == 0:
            hit(x, "boom", 0.78)
            hit(x, "wash", 0.064, 0.27)
        if bar % 8 == 7:
            hit(x, "lift", 0.085, -0.26)
        if 4 <= bar < 30:
            for j in [0, 1.5, 2.5, 3, 3.75] if bar % 4 == 3 else [0, 1.5, 3]:
                hit(
                    x + j,
                    "low" if j in (0, 3) else "tom",
                    0.37 if j == 0 else 0.22,
                    0.14 if j else -0.09,
                )
            if section >= 1:
                hit(x + 2, "snare", 0.18)
                for j in range(8):
                    note(
                        x + j * 0.5,
                        "bow",
                        (u, v, u, w, u, v, u, z)[j],
                        0.53,
                        0.183 if j % 2 == 0 else 0.105,
                        -0.16,
                        0.21,
                    )
                    hit(x + j * 0.5, "hat", 0.036 if j % 2 else 0.023, 0.33)
    score.export("overture")


def field():
    # Two 32-bar movements over the same changes. The half-length combat
    # percussion and bass loop stays phase-locked to either movement.
    base, surge = Score(64, 120), Score(32, 120)
    changes = "ddbc" + "ddgs" + "bbfc" + "ggsa" + "ddgc" + "bbcs" + "fdbe" + "ggsa"
    for bar, chord in enumerate(changes * 2):
        x = bar * 4
        r, u, v, w, z = CHORDS[chord]
        part = bar // 8
        b = bar % 8
        note, hit = base.note, base.hit
        for k, n in enumerate((v, w, z)):
            note(
                x - 0.53 + 0.027 * k,
                "strings",
                n,
                5.92,
                0.093 if k != 1 else 0.122,
                (0.41, -0.56, 0.19)[k],
                0.47,
            )
        note(x, "bass", r, 3.9, 0.255)
        if part in (0, 2, 4, 7):
            seq = [u, u + 12, v, w, u, v, u + 12, w]
        else:
            seq = [u, w, z, w, v, w, u, v]
        for j in range(8):
            if part in (3, 6) and b < 4 and j % 3 != 0:
                continue
            a = x + j * 0.5
            note(a, "bow", seq[j], 0.62, 0.19 if j % 3 == 0 else 0.123, -0.34, 0.2)
            if j in ([1, 4, 7] if bar % 2 == 0 else [2, 5]):
                note(
                    a + 0.012,
                    "glass",
                    seq[j] + 12,
                    1.72,
                    0.094 if part < 4 else 0.068,
                    0.37,
                    0.51,
                )
            if part not in (3, 6) or b > 3:
                hit(a + 0.012, "hat", 0.048 if j % 2 else 0.021, 0.23)
        if part in (1, 3, 5, 7) and b in (0, 2, 3, 5, 6):
            note(x + 0.22, "horn", w, 3.8, 0.166, 0.11, 0.45)
        if part in (1, 2, 4, 6):
            for j, k in enumerate((z, w, v)):
                note(
                    x + [0, 1.5, 3][j],
                    "keys",
                    k + (12 if part < 4 else 0),
                    2.5,
                    0.125,
                    0.02,
                    0.44,
                )
        if part >= 4:
            note(x - 0.23, "strings", z + 12, 4.91, 0.061, -0.29, 0.48)
            if part != 6:
                for j in (0, 1.5, 2, 3.25):
                    note(x + j, "bass", r + 12, 0.52, 0.164, 0.01, 0.12)
        if bar % 4 == 0:
            hit(x, "boom", 0.47)
            hit(x, "wash", 0.052, -0.46)
        if b == 7:
            hit(x - 2, "lift", 0.055, 0.35)
        if part not in (3, 6) or b >= 4:
            hit(x, "low", 0.295)
            hit(x + 2, "iron", 0.097, -0.23)
            hit(x + (3.5 if b % 2 else 2.75), "tom", 0.156, 0.29)
        if bar >= 32:
            continue
        # Syncopated muted fifths, deep kick, two marching snares, wide toms.
        note, hit = surge.note, surge.hit
        pattern = (
            [0, 0.75, 1.5, 2, 2.5, 3.25]
            if b % 2 == 0
            else [0, 0.5, 1.5, 1.75, 2.5, 3, 3.75]
        )
        for j in pattern:
            accent = j in (0, 1.5, 2.5, 3)
            for delta, pan in ((0, -0.66), (0.018, 0.66)):
                note(
                    x + j + delta,
                    "drive",
                    r + 12,
                    0.69 if accent else 0.48,
                    0.174 if accent else 0.102,
                    pan,
                    0.07,
                )
            if accent:
                hit(x + j, "kick", 0.82 if j == 0 else 0.59)
        for j in (1, 3):
            hit(x + j - 0.035, "snare", 0.238, -0.35)
            hit(x + j, "snare", 0.54, 0.15)
            hit(x + j, "low", 0.29, 0.33)
        for j in range(16):
            hit(
                x + j * 0.25,
                "hat",
                (0.05, 0.037, 0.099, 0.028)[j % 4],
                0.34 if j % 2 else -0.13,
            )
        if b % 2 == 1:
            for j in (2.75, 3.5, 3.75):
                hit(x + j, "tom", 0.29, 0.28 if j == 3.5 else -0.34)
        if b % 4 == 0:
            hit(x, "boom", 0.75)
            hit(x, "wash", 0.143, 0.43)
        if b in (2, 3, 6, 7):
            for j in (0, 1.5, 2.5):
                note(x + j - 0.07, "horn", u, 1.31, 0.249, -0.2, 0.21)
                note(x + j, "horn", v, 1.27, 0.164, 0.17, 0.24)
        if b == 7:
            for i in range(6):
                hit(x + 3 + i / 6, "snare", 0.13 + 0.05 * i, -0.31 + 0.1 * i)
    base.export("march")
    surge.export("surge")


if __name__ == "__main__":
    overture()
    field()
