"""Build the 240 m preview layers that the Forest Map page shows when it is zoomed out.

The full-resolution maps (15 m) stay on Zenodo and the page reads them from there. They have no
built-in overviews, so a zoomed-out view cannot be drawn from them without downloading whole files.
This script reads every map once and writes a small 2-band GeoTIFF per map into
assets/Maine_Previews/:

    band 1  mean of the valid 15 m pixels inside each 240 m cell (same units as the source file)
    band 2  number of valid 15 m pixels inside the cell (0-256)

Run it again whenever the Zenodo record changes (set RECORD_ID in pages/forest-map.html to match):

    python build_map_previews.py                      read the maps from Zenodo (about 14.5 GB of traffic)
    python build_map_previews.py --source D:/maps     read the same GeoTIFFs from a local folder instead
    python build_map_previews.py --only 2024_AGB      build a single map
    python build_map_previews.py --force              rebuild maps that already have a preview

Needs numpy and rasterio. Existing previews are skipped, so an interrupted run can simply be restarted.
The page looks for <map name>_240m.tif; if you build with another --factor, change PREVIEW.file in
pages/forest-map.html (and the "240 m" in its dataset note) to match.
"""
import argparse
import hashlib
import json
import math
import os
import re
import struct
import sys
import threading
import time
import urllib.error
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor

import numpy as np

RECORD_ID = "24757286"
FILE_PATTERN = re.compile(r"^(\d{4})_(AGB|Vol)_Maine\.tif$", re.I)
HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.join(HERE, "assets", "Maine_Previews")

CHUNK = 16 * 1024 * 1024        # bytes per range request
CONNECTIONS = 6                 # parallel downloads
MAX_REQUESTS_PER_MIN = 100      # Zenodo allows 133 per minute


def log(*args):
    print(time.strftime("%H:%M:%S"), *args, flush=True)


# ----------------------------------------------------------------------------- download
class RateLimit:
    def __init__(self, per_minute):
        self.per_minute = per_minute
        self.stamps = []
        self.lock = threading.Lock()

    def wait(self):
        while True:
            with self.lock:
                now = time.time()
                self.stamps = [s for s in self.stamps if now - s < 60]
                if len(self.stamps) < self.per_minute:
                    self.stamps.append(now)
                    return
                pause = 60 - (now - self.stamps[0]) + 0.1
            time.sleep(pause)


LIMIT = RateLimit(MAX_REQUESTS_PER_MIN)


def fetch_into(url, view, start, end, progress):
    """Fill view[start:end+1] from the URL, resuming after errors."""
    pos = start
    tries = 0
    while pos <= end:
        LIMIT.wait()
        try:
            req = urllib.request.Request(url, headers={"Range": "bytes=%d-%d" % (pos, end)})
            with urllib.request.urlopen(req, timeout=90) as resp:
                if resp.status != 206:
                    raise IOError("expected HTTP 206, got %s" % resp.status)
                while pos <= end:
                    got = resp.readinto(view[pos:end + 1])
                    if not got:
                        break
                    pos += got
                    progress(got)
            if pos <= end:
                raise IOError("connection closed early")
            tries = 0
        except urllib.error.HTTPError as err:
            tries += 1
            if err.code == 429:
                reset = err.headers.get("x-ratelimit-reset")
                pause = max(5.0, float(reset) - time.time() + 1) if reset else 60.0
                log("  Zenodo asked to slow down; waiting %.0f s" % pause)
                time.sleep(min(pause, 900))
            elif tries > 10:
                raise
            else:
                time.sleep(min(60, 2 ** tries))
        except Exception:
            tries += 1
            if tries > 10:
                raise
            time.sleep(min(60, 2 ** tries))


def download(url, size, md5=None):
    buf = bytearray(size)
    view = memoryview(buf)
    done = [0]
    lock = threading.Lock()
    t0 = time.time()
    last = [t0]

    def progress(n):
        with lock:
            done[0] += n
            now = time.time()
            if now - last[0] > 20:
                last[0] = now
                log("  %5.1f%%  %.1f MB/s" % (100.0 * done[0] / size, done[0] / (now - t0) / 1e6))

    ranges = [(s, min(s + CHUNK, size) - 1) for s in range(0, size, CHUNK)]
    with ThreadPoolExecutor(CONNECTIONS) as pool:
        for fut in [pool.submit(fetch_into, url, view, s, e, progress) for s, e in ranges]:
            fut.result()
    secs = time.time() - t0
    log("  downloaded %.0f MB in %.0f s (%.1f MB/s)" % (size / 1e6, secs, size / secs / 1e6))
    if md5:
        if hashlib.md5(buf).hexdigest() != md5:
            raise IOError("checksum mismatch")
        log("  checksum OK")
    return buf


# ----------------------------------------------------------------------------- GeoTIFF reading
TYPES = {1: ("B", 1), 2: ("c", 1), 3: ("H", 2), 4: ("I", 4), 6: ("b", 1), 8: ("h", 2), 9: ("i", 4), 11: ("f", 4), 12: ("d", 8), 16: ("Q", 8)}


def parse_tiff(buf):
    """Read the directory of a tiled, single-band, 16-bit, deflate-compressed GeoTIFF held in memory."""
    if bytes(buf[:4]) != b"II*\x00":
        raise ValueError("not a little-endian classic TIFF")
    ifd = struct.unpack_from("<I", buf, 4)[0]
    count = struct.unpack_from("<H", buf, ifd)[0]
    tags = {}
    for i in range(count):
        tag, typ, n = struct.unpack_from("<HHI", buf, ifd + 2 + i * 12)
        fmt, size = TYPES[typ]
        at = ifd + 2 + i * 12 + 8
        if size * n > 4:
            at = struct.unpack_from("<I", buf, at)[0]
        if typ == 2:
            tags[tag] = bytes(buf[at:at + n]).rstrip(b"\x00").decode("latin1")
        elif n > 64:
            tags[tag] = np.frombuffer(buf, dtype="<" + {"H": "u2", "I": "u4", "Q": "u8", "d": "f8"}[fmt], count=n, offset=at).copy()
        else:
            tags[tag] = struct.unpack_from("<%d%s" % (n, fmt), buf, at)
    t = dict(width=tags[256][0], height=tags[257][0], bits=tags[258][0], compression=tags[259][0],
             samples=tags.get(277, (1,))[0], predictor=tags.get(317, (1,))[0], tile_w=tags[322][0], tile_h=tags[323][0],
             fmt=tags.get(339, (1,))[0], offsets=tags[324], counts=tags[325], px=tags[33550][0], py=tags[33550][1],
             x0=tags[33922][3] - tags[33922][0] * tags[33550][0], y0=tags[33922][4] + tags[33922][1] * tags[33550][1],
             nodata=int(float(tags[42113])), epsg=None)
    keys = tags.get(34735, ())
    for i in range(4, len(keys) - 3, 4):
        if keys[i] == 3072:
            t["epsg"] = int(keys[i + 3])
    if (t["bits"], t["fmt"], t["samples"], t["compression"], t["predictor"]) != (16, 2, 1, 8, 2):
        raise ValueError("unexpected file layout: %r" % ((t["bits"], t["fmt"], t["samples"], t["compression"], t["predictor"]),))
    return t


def build_preview(buf, factor):
    """Block-average the map by `factor`. Returns (mean, count, info); the exact sum and pixel count are in info."""
    t = parse_tiff(buf)
    W, H, TW, TH, nodata = t["width"], t["height"], t["tile_w"], t["tile_h"], t["nodata"]
    if TW % factor or TH % factor:
        raise ValueError("the tile size must be a multiple of the factor")
    nx, ny = -(-W // TW), -(-H // TH)
    bw, bh = TW // factor, TH // factor
    mean = np.full((ny * bh, nx * bw), nodata, dtype=np.int16)
    count = np.zeros((ny * bh, nx * bw), dtype=np.int16)
    view = memoryview(buf)
    total = [0, 0]                                   # sum of values, number of valid pixels

    def work(ti):
        off, cnt = int(t["offsets"][ti]), int(t["counts"][ti])
        if cnt == 0:
            return None
        raw = zlib.decompress(view[off:off + cnt])
        arr = np.frombuffer(raw, dtype="<i2").reshape(TH, TW)
        arr = np.cumsum(arr, axis=1, dtype=np.int16)              # undo the horizontal predictor
        valid = arr != nodata
        ty, tx = divmod(ti, nx)
        if (tx + 1) * TW > W:
            valid[:, W - tx * TW:] = False                        # padding beyond the right edge
        if (ty + 1) * TH > H:
            valid[H - ty * TH:, :] = False                        # padding beyond the bottom edge
        if not valid.any():
            return None
        c = valid.reshape(bh, factor, bw, factor).sum(axis=(1, 3))
        s = np.where(valid, arr, 0).reshape(bh, factor, bw, factor).sum(axis=(1, 3), dtype=np.int64)
        m = np.where(c > 0, np.rint(s / np.maximum(c, 1)), nodata).astype(np.int16)
        return ty, tx, m, c.astype(np.int16), int(s.sum()), int(c.sum())

    with ThreadPoolExecutor(min(16, os.cpu_count() or 4)) as pool:
        for res in pool.map(work, range(nx * ny)):
            if res is None:
                continue
            ty, tx, m, c, s_sum, c_sum = res
            mean[ty * bh:(ty + 1) * bh, tx * bw:(tx + 1) * bw] = m
            count[ty * bh:(ty + 1) * bh, tx * bw:(tx + 1) * bw] = c
            total[0] += s_sum
            total[1] += c_sum
    out_w, out_h = math.ceil(W / factor), math.ceil(H / factor)
    t["sum"], t["valid"] = total
    return mean[:out_h, :out_w], count[:out_h, :out_w], t


def write_preview(path, mean, count, t, factor):
    import rasterio
    from rasterio.transform import Affine

    profile = dict(driver="GTiff", width=mean.shape[1], height=mean.shape[0], count=2, dtype="int16",
                   crs="EPSG:%d" % t["epsg"], transform=Affine(t["px"] * factor, 0, t["x0"], 0, -t["py"] * factor, t["y0"]),
                   nodata=t["nodata"], tiled=True, blockxsize=256, blockysize=256,
                   compress="deflate", predictor=2, zlevel=9, interleave="band")
    part = path + ".part"
    with rasterio.open(part, "w", **profile) as dst:
        dst.write(mean, 1)
        dst.write(count, 2)
        dst.set_band_description(1, "mean of the valid %g m pixels in the cell (same units as the source)" % t["px"])
        dst.set_band_description(2, "number of valid %g m pixels in the cell" % t["px"])
    os.replace(part, path)


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description="Build the 240 m preview layers for the Forest Map page.")
    ap.add_argument("--record", default=RECORD_ID, help="Zenodo record id (default %s)" % RECORD_ID)
    ap.add_argument("--source", help="folder holding the full-resolution GeoTIFFs (default: read them from Zenodo)")
    ap.add_argument("--out", default=DEFAULT_OUT, help="output folder (default assets/Maine_Previews)")
    ap.add_argument("--factor", type=int, default=16, help="block size in pixels (default 16 = 240 m)")
    ap.add_argument("--only", nargs="*", help="build only these maps, e.g. 2024_AGB 2024_Vol")
    ap.add_argument("--force", action="store_true", help="rebuild previews that already exist")
    args = ap.parse_args()

    if args.source:
        files = [dict(key=f, path=os.path.join(args.source, f)) for f in sorted(os.listdir(args.source))]
    else:
        with urllib.request.urlopen("https://zenodo.org/api/records/%s" % args.record, timeout=60) as resp:
            record = json.load(resp)
        files = [dict(key=f["key"], size=f["size"], url=f["links"]["self"],
                      md5=(f.get("checksum") or "").replace("md5:", "") or None) for f in record["files"]]
    files = [f for f in files if FILE_PATTERN.match(f["key"])]
    # newest year first, so the layers the page opens with are ready first
    files.sort(key=lambda f: (-int(FILE_PATTERN.match(f["key"]).group(1)), f["key"]))
    if args.only:
        wanted = set(x.lower() for x in args.only)
        files = [f for f in files if f["key"].lower().replace("_maine.tif", "") in wanted]
    os.makedirs(args.out, exist_ok=True)
    cell = None
    summary = []
    for i, f in enumerate(files):
        name = f["key"][:-4]
        buf = None
        t0 = time.time()
        log("[%d/%d] %s" % (i + 1, len(files), f["key"]))
        # the output name carries the cell size, which is only known once the file is open
        existing = [x for x in os.listdir(args.out) if x.startswith(name + "_") and x.endswith("m.tif")]
        if existing and not args.force:
            log("  already built (%s)" % existing[0])
            continue
        if args.source:
            with open(f["path"], "rb") as fh:
                buf = bytearray(fh.read())
        else:
            buf = download(f["url"], f["size"], f["md5"])
        mean, count, t = build_preview(buf, args.factor)
        del buf
        cell = int(round(t["px"] * args.factor))
        out = os.path.join(args.out, "%s_%dm.tif" % (name, cell))
        write_preview(out, mean, count, t, args.factor)
        stats = dict(file=f["key"], valid_pixels=t["valid"], mean_raw=t["sum"] / max(1, t["valid"]), sum_raw=t["sum"],
                     preview=os.path.basename(out), preview_bytes=os.path.getsize(out))
        summary.append(stats)
        log("  -> %s  %d x %d cells, %.2f MB | valid pixels %d, mean (file units) %.3f | %.0f s"
            % (os.path.basename(out), mean.shape[1], mean.shape[0], stats["preview_bytes"] / 1e6, t["valid"], stats["mean_raw"],
               time.time() - t0))
    log("done: %d preview(s) written to %s" % (len(summary), args.out))
    if summary:
        print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    sys.exit(main())
