"""Makes the TV's small preview of an artwork four times larger with Real-ESRGAN.

The model is realesr-general-x4v3 (SRVGGNetCompact, 64 features, 32 layers) by
Xintao Wang, BSD 3-Clause licence (see models/LICENSE-Real-ESRGAN.txt). Its
weights are in models/realesr-general-x4v3.npz. It runs with numpy alone, in
strips, so it needs no GPU and little memory; on a small ARM box it takes a few
minutes, once per artwork.

    python3 upscale.py in.jpg out.jpg [--box 2420x1960]

With --box, only the part of the picture that the box shows (cropped to fill,
like the drawing does) is enlarged, which saves time.

Prints one JSON line: {"ok": true, "in": [w, h], "out": [w, h], "seconds": ...}.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
WEIGHTS = HERE / "models" / "realesr-general-x4v3.npz"
SCALE = 4
HALO = 36  # every 3x3 layer sees one pixel further: 34 layers, plus a little
STRIP = 96  # rows of the input per strip


def load_model() -> list:
    w = np.load(WEIGHTS)
    layers = []
    i = 0
    while f"body.{i}.weight" in w:
        conv_w = w[f"body.{i}.weight"].astype(np.float32)  # (out, in, 3, 3)
        conv_b = w[f"body.{i}.bias"].astype(np.float32)
        prelu = w[f"body.{i + 1}.weight"].astype(np.float32) if f"body.{i + 1}.weight" in w and w[f"body.{i + 1}.weight"].ndim == 1 else None
        # 9 taps, each (out, in)
        taps = [np.ascontiguousarray(conv_w[:, :, ky, kx]) for ky in range(3) for kx in range(3)]
        layers.append((taps, conv_b, prelu))
        i += 2 if prelu is not None else 1
    return layers


def conv3(x: np.ndarray, taps: list, bias: np.ndarray) -> np.ndarray:
    """3x3 convolution with zero padding. x: (C, H, W)."""
    c, h, w = x.shape
    xp = np.zeros((c, h + 2, w + 2), dtype=np.float32)
    xp[:, 1:-1, 1:-1] = x
    out = np.empty((taps[0].shape[0], h * w), dtype=np.float32)
    out[:] = bias[:, None]
    k = 0
    for ky in range(3):
        for kx in range(3):
            out += taps[k] @ xp[:, ky:ky + h, kx:kx + w].reshape(c, -1)
            k += 1
    return out.reshape(-1, h, w)


def run(layers: list, x: np.ndarray) -> np.ndarray:
    """x: (3, H, W) in 0..1. Returns (3, 4H, 4W)."""
    y = x
    for taps, bias, prelu in layers:
        y = conv3(y, taps, bias)
        if prelu is not None:
            if (prelu >= 0).all() and (prelu <= 1).all():
                np.maximum(y, y * prelu[:, None, None], out=y)
            else:
                _prelu(y, prelu)
    c, h, w = y.shape  # (3*16, H, W)
    r = SCALE
    y = y.reshape(3, r, r, h, w).transpose(0, 3, 1, 4, 2).reshape(3, h * r, w * r)
    return y + np.repeat(np.repeat(x, r, axis=1), r, axis=2)


def _prelu(y: np.ndarray, a: np.ndarray) -> None:
    neg = y < 0
    y[neg] = (y * a[:, None, None])[neg]


def upscale(img: np.ndarray, layers: list) -> np.ndarray:
    """img: (H, W, 3) uint8. Returns (4H, 4W, 3) uint8, worked in strips of rows."""
    x = img.astype(np.float32).transpose(2, 0, 1) / 255.0
    _, h, w = x.shape
    out = np.empty((3, h * SCALE, w * SCALE), dtype=np.float32)
    for top in range(0, h, STRIP):
        bot = min(h, top + STRIP)
        a, b = max(0, top - HALO), min(h, bot + HALO)
        y = run(layers, x[:, a:b])
        out[:, top * SCALE:bot * SCALE] = y[:, (top - a) * SCALE:(top - a + bot - top) * SCALE]
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 2, 0)


def main() -> None:
    from PIL import Image

    args = sys.argv[1:]
    box = None
    if "--box" in args:
        i = args.index("--box")
        bw, bh = (int(v) for v in args[i + 1].split("x"))
        box = (bw, bh)
        del args[i:i + 2]
    src, dest = args
    t0 = time.time()
    with Image.open(src) as im:
        im = im.convert("RGB")
        size_in = [im.width, im.height]
        if box:
            # The part the drawing shows when it crops to fill the box.
            want = box[0] / box[1]
            if im.width / im.height > want:
                cw = round(im.height * want)
                left = (im.width - cw) // 2
                im = im.crop((left, 0, left + cw, im.height))
            else:
                ch = round(im.width / want)
                top = (im.height - ch) // 2
                im = im.crop((0, top, im.width, top + ch))
        arr = np.asarray(im)
    layers = load_model()
    big = upscale(arr, layers)
    passes = 1
    # A very small preview needs a second pass to reach the size it's drawn at.
    if box and big.shape[1] < box[0] * 0.8:
        big = upscale(big, layers)
        passes = 2
    if box and big.shape[1] > box[0]:
        big = np.asarray(Image.fromarray(big).resize(box, Image.Resampling.LANCZOS))
    Image.fromarray(big).save(dest + ".tmp.jpg", "JPEG", quality=93)
    Path(dest + ".tmp.jpg").replace(dest)
    print(json.dumps({"ok": True, "in": size_in, "out": [big.shape[1], big.shape[0]], "passes": passes, "seconds": round(time.time() - t0, 1)}))


if __name__ == "__main__":
    try:
        main()
    except Exception as err:  # noqa: BLE001
        print(json.dumps({"ok": False, "error": f"{type(err).__name__}: {err}"[:300]}))
        sys.exit(1)
