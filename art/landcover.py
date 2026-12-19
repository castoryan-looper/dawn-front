"""Bake ESA WorldCover 2021 v200 land cover. Requires numpy, tifffile and requests.
See NOTICE for attribution. Only compressed COG blocks covering the survey are read.
"""

import base64
import io
import math
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import requests
import tifffile
from surveys import COASTS, SURVEYS

MAPS = Path(__file__).resolve().parents[1] / "maps"
BASE = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
cache = Path(sys.argv[1]) if len(sys.argv) > 1 else None


def read(name, start, end):
    if cache:
        path = cache / f"{name}-{start}-{end}"
        if path.exists():
            return path.read_bytes()
    for i in range(4):
        try:
            with requests.get(
                BASE + name,
                headers={"Range": f"bytes={start}-{end}"},
                timeout=22,
                stream=True,
            ) as res:
                res.raise_for_status()
                if not res.headers.get("Content-Range", "").startswith(
                    f"bytes {start}-"
                ):
                    raise ValueError("Invalid HTTP range")
                block = res.content
                if cache:
                    path.write_bytes(block)
                return block
        except (requests.RequestException, ValueError):
            if i == 3:
                raise
            time.sleep(0.6 * (i + 1))


def coords(idx, x, z):
    if idx in COASTS:
        lat, lon, theta, meters, offset = COASTS[idx]
        a = math.radians(theta)
        x, z = x * 2, z * 2 - offset
        scale = meters / 6378137
        return (
            lat + np.degrees((-x * math.sin(a) + z * math.cos(a)) * scale),
            lon
            + np.degrees(
                (-x * math.cos(a) - z * math.sin(a))
                * scale
                / math.cos(math.radians(lat))
            ),
        )
    lat, lon, km = SURVEYS[idx]
    scale = km / (40075 * math.cos(math.radians(lat))) / 288
    return (
        np.degrees(
            np.arctan(
                np.sinh(math.asinh(math.tan(math.radians(lat))) - z * scale * math.tau)
            )
        ),
        lon + 360 * x * scale,
    )


def sample(name, lat, lon, level):
    with tifffile.TiffFile(io.BytesIO(read(name, 0, 32767))) as tif:
        p = tif.pages[level]
        n = p.tilewidth
        x = np.clip((lon * p.imagewidth / 3).astype(int), 0, p.imagewidth - 1)
        y = np.clip((lat * p.imagelength / 3).astype(int), 0, p.imagelength - 1)
        block = (y // n) * math.ceil(p.imagewidth / n) + x // n
        out = np.zeros(x.shape, np.uint8)
        keys = np.unique(block)
        # Neighbouring COG blocks are contiguous. Combine small range requests.
        lo, hi = keys[0], keys[-1]
        offset = p.dataoffsets[lo]
        raw = read(name, offset, p.dataoffsets[hi] + p.databytecounts[hi] - 1)
        for i in keys:
            start = p.dataoffsets[i] - offset
            data = p.decode(raw[start : start + p.databytecounts[i]], int(i))[0]
            mask = block == i
            out[mask] = data[0, y[mask] % n, x[mask] % n, 0]
        return out


def grid(idx):
    z, x = np.mgrid[-88:89, -144:145]
    spacing = COASTS[idx][3] * 2 if idx in COASTS else SURVEYS[idx][2] * 1000 / 288
    level = max(0, min(5, round(math.log2(spacing / 22))))
    lat, lon = coords(idx, x, z)
    pixels = np.zeros(z.shape, np.uint8)
    tiles = np.floor(lat / 3).astype(int) * 3, np.floor(lon / 3).astype(int) * 3
    for a in np.unique(tiles[0]):
        for b in np.unique(tiles[1]):
            mask = (tiles[0] == a) & (tiles[1] == b)
            if not mask.any():
                continue
            key = f"{'N' if a >= 0 else 'S'}{abs(a):02}{'E' if b >= 0 else 'W'}{abs(b):03}"
            name = f"ESA_WorldCover_10m_2021_v200_{key}_Map.tif"
            try:
                pixels[mask] = sample(name, a + 3 - lat[mask], lon[mask] - b, level)
            except requests.HTTPError as ex:
                if ex.response.status_code != 404:
                    raise
                print(idx, key, "no coverage", flush=True)
    if not pixels.any() and idx == 37:
        print("Iwo Jima is outside published tile coverage. Using the volcanic preset.")
        return
    assert pixels.any()
    assert np.isin(pixels, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100]).all()
    return pixels


def bake(idx):
    pixels = grid(idx)
    if pixels is None:
        return
    path = next(MAPS.glob(f"{idx:02}-*.json"))
    text = re.sub('  "landCover": "[^"]+",\n', "", path.read_text(encoding="utf-8"))
    data = base64.b64encode(pixels.tobytes()).decode()
    text = text.replace('  "spawns":', f'  "landCover": "{data}",\n  "spawns":')
    assert data in text
    path.write_text(text, encoding="utf-8")
    print(
        idx, "tree", round(100 * (pixels == 10).mean()), "%", "level", level, flush=True
    )


if __name__ == "__main__":
    if cache:
        cache.mkdir(parents=True, exist_ok=True)

    def job(idx):
        try:
            bake(idx)
        except Exception as exc:
            print(idx, repr(exc), flush=True)
            return idx

    with ThreadPoolExecutor(6) as pool:
        failed = list(filter(None, pool.map(job, list(COASTS) + list(SURVEYS))))
    if failed:
        raise RuntimeError(failed)
