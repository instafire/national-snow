"""Measure the two uploaded brand JPGs before touching them.

Both arrived as JPEG with the transparency checkerboard baked in as real pixels, so
extracting them means keying out a known grey pattern rather than reading an alpha
channel. Print what the background actually is, and where the artwork sits, so the
keying thresholds are measured rather than guessed.
"""
import sys
import numpy as np
from PIL import Image

UP = "../media-archive/brand-source"


def stats(path):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    mx = a.max(axis=2)
    mn = a.min(axis=2)
    lum = a.mean(axis=2)
    # saturation as max-min: the checkerboard is neutral grey, so this separates
    # coloured artwork from background regardless of how bright it is.
    chroma = mx - mn
    print(f"\n=== {path.split('/')[-1]}  {w}x{h} ===")
    print("  luminance percentiles:", {p: round(float(np.percentile(lum, p)), 1)
                                       for p in (1, 5, 25, 50, 75, 95, 99)})
    print("  chroma percentiles:   ", {p: round(float(np.percentile(chroma, p)), 1)
                                       for p in (50, 90, 99, 99.9)})
    # the two checkerboard greys, taken from a corner block that holds no artwork
    corner = lum[0:120, 0:120].ravel()
    print("  corner grey range:", round(float(corner.min()), 1), "-", round(float(corner.max()), 1),
          " mean", round(float(corner.mean()), 1))
    return a, lum, chroma


def columns(lum, chroma, label):
    """Find the horizontal gaps between marks: columns holding no artwork at all."""
    art = (lum > 170) | (chroma > 22)
    per_col = art.sum(axis=0)
    w = len(per_col)
    runs, start = [], None
    for x in range(w):
        empty = per_col[x] < 3
        if empty and start is None:
            start = x
        elif not empty and start is not None:
            if x - start > 40:
                runs.append((start, x))
            start = None
    if start is not None and w - start > 40:
        runs.append((start, w))
    print(f"  {label}: empty column runs (>40px):", runs)
    # derive mark bounding boxes from the inverse of those runs
    boxes, prev = [], 0
    for s, e in runs:
        if s - prev > 40:
            boxes.append((prev, s))
        prev = e
    if w - prev > 40:
        boxes.append((prev, w))
    print(f"  {label}: mark x-spans:", boxes)
    for i, (s, e) in enumerate(boxes):
        band = art[:, s:e]
        rows = np.where(band.sum(axis=1) > 2)[0]
        if len(rows):
            print(f"    mark {i}: x {s}-{e} (w {e-s})  y {rows[0]}-{rows[-1]} (h {rows[-1]-rows[0]})")
    return boxes


for name in ("Logo", "Certification"):
    a, lum, chroma = stats(f"{UP}/{name}.jpg")
    columns(lum, chroma, name)
