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
    if name == "rail":
        # Two vibrating strings through a soft-clipped amp and cabinet.
        v = p + 0.017 * sin(31 * t) + 0.11 * (1 - np.exp(-t * 80))
        a = np.zeros_like(t)
        for ratio in (1, 1.4983):
            for h in range(1, 12):
                a += (
                    sin(v * ratio * h + 0.03 * h)
                    * np.exp(-t * (1.1 + 0.21 * h))
                    * sin(0.61 * h)
                    / h**0.91
                )
        a += 0.19 * noise(t, 950, 3700) * np.exp(-43 * t)
        a = np.tanh(4.5 * a)
        hz = np.fft.rfftfreq(len(t), 1 / RATE)
        filt = (0.56 + 0.5 * np.exp(-(((hz - 980) / 700) ** 2))) / np.sqrt(
            1 + (110 / (hz + 1)) ** 6 + (hz / 3750) ** 8
        )
        return np.fft.irfft(np.fft.rfft(a) * filt, len(t)) * shape(t, 0.003, 0.053)
    if name == "grit":
        x = sin(p) + 0.53 * sin(2 * p) + 0.29 * sin(3 * p) + 0.18 * sin(4 * p)
        return np.tanh(1.88 * x) * np.exp(-t * 1.7) * shape(t, 0.006, 0.039)
    if name == "signal":
        q = (
            p
            + 0.004 * f * sin(t * 32) * np.minimum(1, t * 2.3)
            + 0.28 * np.exp(-t * 30)
        )
        y = sum(sin(q * i + 0.2) * np.exp(-(1 + 0.52 * i) * t) / i for i in range(1, 8))
        return np.tanh(y * 1.75) * shape(t, 0.02, 0.16)
    if name == "pulse":
        return (
            (sin(p) + 0.3 * sin(p * 2.003) + 0.33 * sin(3 * p))
            * np.exp(-t * 11)
            * shape(t, 0.005, 0.043)
        )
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
    """Iron Passage. A 28-bar riff, breakdown and return, played twice.
    At 105 bpm the two stems wrap exactly together every 128 seconds.
    """
    global rng
    rng = np.random.default_rng(711)
    tone.cache_clear()
    drum.cache_clear()
    base, surge = Score(56, 105), Score(28, 105)
    roots = [
        28,
        28,
        31,
        26,
        28,
        28,
        24,
        26,
        24,
        24,
        31,
        26,
        28,
        28,
        29,
        26,
        33,
        31,
        24,
        26,
        28,
        28,
        31,
        33,
        24,
        26,
        29,
        26,
    ]
    groove = [
        (0, 0.63),
        (0.75, 0.28),
        (1.5, 0.43),
        (2, 0.36),
        (2.5, 0.28),
        (3.25, 0.54),
    ]
    alt = [(0, 0.48), (0.5, 0.34), (1.25, 0.62), (2, 0.7), (3, 0.35), (3.5, 0.34)]
    hook = [
        (0, 64, 1.33),
        (1.5, 67, 0.75),
        (2.5, 71, 1.75),
        (4.5, 69, 0.6),
        (5.25, 67, 0.75),
        (6.25, 62, 1.1),
        (7.5, 59, 0.35),
    ]
    for i in range(56):
        b = i % 28
        r = roots[b]
        x = i * 4
        breakbeat = 16 <= b < 20
        sparse = breakbeat or (i >= 28 and b < 4)
        riff = groove if b % 4 in (0, 2) else alt
        if b % 4 == 3:
            riff = [(0, 0.64), (0.75, 0.33), (1.5, 0.52), (2.5, 0.34), (3, 0.68)]
        for j, (a, d) in enumerate(riff):
            step = 7 if j == 3 and b % 2 == 0 else 12 if j == 4 else 0
            if not sparse or j in (0, 3):
                base.note(x + a, "grit", r + step, d + 0.13, 0.37, 0, 0.045)
                if b < 8 or b >= 20:
                    base.note(
                        x + a + 0.009, "rail", r + 12, d + 0.09, 0.125, -0.6, 0.075
                    )
            if i < 28:
                for side in (-1, 1):
                    surge.note(
                        x + a + (0.009 if side == 1 else 0),
                        "rail",
                        r + 12 + side * 0.067,
                        d + 0.08,
                        0.26,
                        0.73 * side,
                        0.055,
                    )
        if b in (0, 8, 16, 20):
            base.hit(x, "boom", 0.28)
            base.hit(x, "wash", 0.075, 0.41)
        if b in (7, 15, 19, 27):
            base.hit(x + 4 - 3 / base.beat, "lift", 0.077, -0.32)
        # A slower, widely spaced electric lead answers the muted rhythm guitar.
        if b in (0, 4, 8, 12, 20, 24):
            for j, (a, key, d) in enumerate(hook):
                offset = 0 if b < 8 else -5 if b < 16 else -12
                if i >= 28 and j in (2, 4):
                    offset += 5
                base.note(
                    x + a,
                    "signal",
                    key + offset,
                    d,
                    0.135 if b < 8 else 0.163,
                    0.2,
                    0.42,
                )
        if b in (2, 6, 10, 14, 22, 26):
            for a, n, d in [
                (0, 7, 1.75),
                (2, 12, 0.75),
                (3.5, 7, 1.15),
                (5, 5, 0.7),
                (6, 2, 1.58),
            ]:
                base.note(x + a, "signal", r + 24 + n, d, 0.123, -0.27, 0.43)
        if b in range(8, 20) or i >= 48:
            base.note(x, "rail", r + 12, 3.93, 0.125, 0.47, 0.35)
            for j in range(8):
                base.note(
                    x + j / 2,
                    "pulse",
                    r + 24 + [0, 7, 12, 7, 0, 12, 7, 14][j],
                    0.39,
                    0.115 if j % 2 else 0.082,
                    -0.4,
                    0.23,
                )
        for a in (
            [0, 2.5] if sparse else [0, 0.75, 2, 2.5] if b % 2 == 0 else [0, 1.5, 2.75]
        ):
            base.hit(x + a, "kick", 0.54)
        for a in [2] if sparse else [1, 3]:
            base.hit(x + a, "snare", 0.27)
            base.hit(x + a + 0.013, "iron", 0.056, -0.33)
        for j in range(8):
            base.hit(
                x + j * 0.5 + 0.013 * (j % 2),
                "hat",
                0.034 if j % 2 == 0 else 0.071,
                0.41,
            )
        if b % 4 == 3:
            for j, key in enumerate(["tom", "low", "tom", "low"]):
                base.hit(x + 3 + j * 0.25, key, 0.185 + j * 0.04, -0.55 + j * 0.32)
        if i >= 28:
            continue
        for a in [0, 0.5, 1.5, 2.25, 3.5]:
            surge.hit(x + a, "kick", 0.21)
        for a in [1, 3]:
            surge.hit(x + a, "snare", 0.31)
        for j in (3, 7, 11, 15):
            surge.hit(x + j / 4, "hat", 0.081, -0.6)
        if b % 2 == 1:
            surge.hit(x + 2.5, "tom", 0.2, -0.36)
            surge.hit(x + 3.75, "low", 0.26, 0.39)
        if b % 4 == 0:
            surge.hit(x, "wash", 0.11, 0.5)
    base.export("march")
    surge.export("surge")


if __name__ == "__main__":
    overture()
    field()
