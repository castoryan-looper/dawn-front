"""Acquire a small Web Mercator cutout for each battlefield, only at build time.
OSM processing and licences are documented in maps/CITIES.md.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import math
import os
import tempfile
import time

import numpy as np
import requests

import landcover
import theaters
from surveys import SURVEYS

# name, latitude and longitude of centre, map width in km. North is up.
AREAS = {
    38: ("beijing", 39.906, 116.416, 18),
    39: ("new-york", 40.748, -73.979, 25),
    40: ("paris", 48.862, 2.329, 14),
    41: ("berlin", 52.518, 13.387, 17),
    42: ("london", 51.510, -.112, 17),
    43: ("jinggangshan", 26.636, 114.135, 35),
    44: ("baghdad", 33.318, 44.398, 23),
    45: ("cairo", 30.013, 31.189, 24),
    46: ("mosul", 36.353, 43.141, 16),
    47: ("kuwait", 29.37, 47.992, 27),
    48: ("shanghai", 31.243, 121.492, 20),
    49: ("nanjing", 32.058, 118.788, 23),
    50: ("tokyo", 35.667, 139.786, 20),
    51: ("seoul", 37.550, 126.975, 20),
    52: ("rome", 41.898, 12.479, 14),
    53: ("istanbul", 41.026, 28.99, 18),
    54: ("san-francisco", 37.805, -122.445, 21),
    55: ("moscow", 55.752, 37.619, 17),
    56: ("waterloo", 50.677, 4.417, 10),
    57: ("gettysburg", 39.804, -77.234, 11),
}
SURVEYS.update({i: area[1:] for i, area in AREAS.items()})
CACHE = Path(os.environ.get("DAWN_GEO_CACHE", Path(tempfile.gettempdir()) / "dawn-atlas-24"))
CACHE.mkdir(exist_ok=True, parents=True)
landcover.cache = CACHE
VERSION = os.environ.get("DAWN_OSM_VERSION","20261214_190122_pt")


def project(i, lon, lat):
    y, x, width = SURVEYS[i]
    factor = 40075 * math.cos(math.radians(y)) / width
    return (.5 + (lon-x) * factor / 360,
            .5 + (math.asinh(math.tan(math.radians(y))) -
                  math.asinh(math.tan(math.radians(lat)))) * factor / math.tau * 18/11)


def tiles(i):
    lat, lon, width = SURVEYS[i]
    level = 12 if i not in (43, 47) else 11
    n = 2**level
    span = n * width / (40075 * math.cos(math.radians(lat)))
    x = (.5 + lon / 360) * n - span/2
    y = (.5 - math.asinh(math.tan(math.radians(lat))) / math.tau) * n - span*11/36
    for u in range(math.floor(x),math.ceil(x+span)):
        for v in range(math.floor(y),math.ceil(y+span*11/18)):
            yield (level,u,v), ((u-x)*4608/span-2304,(v-y)*4608/span-1408,4608/span)


def vector_path(key):
    return CACHE / ("osm-%s-%s-%s.pbf" % key)


def source(key):
    path = vector_path(key)
    if path.exists():
        return
    for attempt in range(3):
        try:
            url = "https://tiles.openfreemap.org/planet/"+VERSION+"/%d/%d/%d.pbf" % key
            res = requests.get(url, timeout=22, headers={"User-Agent":"DawnFront/0.24 (https://github.com/castoryan-looper/dawn-front)"})
            res.raise_for_status()
            assert len(res.content)>50 and not res.content.startswith(b"<")
            path.write_bytes(res.content)
            return
        except Exception as e:
            if attempt==2:
                print(key, e,flush=True)
                return
            time.sleep(attempt+1)


def fetch(i):
    for name, fn in [("cover",landcover.grid),("dem",theaters.survey)]:
        dest=CACHE / f"{name}-{i}.npy"
        if not dest.exists():
            try:
                np.save(dest,fn(i))
            except Exception as e:
                print(i,name,str(e)[:220],flush=True)
    print("survey",i,flush=True)


if __name__ == "__main__":
    keys = {k for i in AREAS for k,_ in tiles(i)}
    print(len(keys),"vector tiles",flush=True)
    with ThreadPoolExecutor(3) as pool:
        jobs = [pool.submit(fetch,i) for i in AREAS]
        with ThreadPoolExecutor(4) as server:
            list(server.map(source,sorted(keys)))
        for j in jobs:
            j.result()
    assert all(vector_path(k).exists() for k in keys)
    assert all((CACHE/f"{k}-{i}.npy").exists() for k in ("cover","dem") for i in AREAS)
