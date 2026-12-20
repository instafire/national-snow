"""Extract the National Snow wordmark and snowflake from Logo.jpg.

Run from tools/ with numpy and Pillow installed. The source is in the untracked
media-archive/brand-source folder. Set BRAND_EXTRAS=1 for the dark colourways.
Credential logos are independent issuer assets. See README.md for their sources.
"""
import os

import numpy as np
from PIL import Image

# EXTRAS writes the colourways nothing currently references. Off by default: unreferenced files
# in public/ still get copied into dist, and this repo has already had one round of dead exports
# to clean up. Flip it on when a placement needs them.
EXTRAS = bool(os.environ.get("BRAND_EXTRAS"))

UP = "../media-archive/brand-source"
OUT = "../public/images/brand"


def alpha_from_grey_checkerboard(rgb, lum_knee, lum_full):
    """Recover white artwork from the grey checkerboard in the supplied logo."""
    lum = rgb.astype(np.float32).mean(axis=2)
    return np.clip((lum - lum_knee) / (lum_full - lum_knee), 0, 1)


def save(path, rgb, alpha, trim_pad=10, max_w=None, lossless=False):
    """Write WebP with alpha, trimmed to the artwork's own bounds plus breathing room.

    `max_w` downsamples on the way out. The sources are 3000-5500px wide and nothing here is
    displayed above ~120px tall, so shipping them at source size would cost the page several
    hundred KB for detail no screen can show. Sized for roughly 3x the largest on-page use.

    A single flat colour plus a mask compresses well in lossless WebP.
    """
    h, w = alpha.shape
    ys, xs = np.where(alpha > 0.06)
    if len(ys):
        y0, y1 = max(0, ys.min() - trim_pad), min(h, ys.max() + 1 + trim_pad)
        x0, x1 = max(0, xs.min() - trim_pad), min(w, xs.max() + 1 + trim_pad)
    else:
        y0, y1, x0, x1 = 0, h, 0, w
    px = np.dstack([rgb[y0:y1, x0:x1], (alpha[y0:y1, x0:x1] * 255).round()]).astype(np.uint8)
    im = Image.fromarray(px, "RGBA")
    if max_w and im.width > max_w:
        im = im.resize((max_w, max(1, round(im.height * max_w / im.width))), Image.LANCZOS)
    if lossless:
        im.save(path, "WEBP", lossless=True, quality=100, method=6, exact=True)
    else:
        im.save(path, "WEBP", quality=90, method=6, alpha_quality=100)
    kb = os.path.getsize(path) / 1024
    print(f"  {path.split('/')[-1]:28s} {im.width}x{im.height}  {kb:6.1f} KB")
    return im


def recolour(rgb, alpha, colour):
    """Flat-fill the artwork, keeping only its alpha. The logo is a single flat white, so its
    colour carries no information — only the mask does. That makes a dark colourway for light
    backgrounds free, instead of a second asset to keep in sync."""
    flat = np.zeros_like(rgb, dtype=np.float32)
    flat[..., 0], flat[..., 1], flat[..., 2] = colour
    return flat


print("logo")
logo_rgb = np.asarray(Image.open(f"{UP}/Logo.jpg").convert("RGB"))
# Squares are 63 and 90, so a knee at 108 clears the lighter one with room for JPEG overshoot.
logo_a = alpha_from_grey_checkerboard(logo_rgb, lum_knee=108, lum_full=246)
# A flat mark keys cleanly enough that a small gamma on the alpha removes the JPEG's grey
# fringe without eating the thin strokes.
logo_a = np.clip(logo_a, 0, 1) ** 1.25
save(f"{OUT}/logo-white.webp", recolour(logo_rgb, logo_a, (255, 255, 255)), logo_a, max_w=900, lossless=True)
if EXTRAS:
    # INK is #1a2740 from src/lib/brand.ts, so a dark colourway matches the body copy it would
    # sit beside rather than being a fourth almost-black of its own. Not shipped: every current
    # placement is on navy or on the ice-blue nav chip. Needed the day the portal pages
    # (auth/dashboard/admin, all still drawing lucide's snowflake) get the real lockup.
    save(f"{OUT}/logo-ink.webp", recolour(logo_rgb, logo_a, (26, 39, 64)), logo_a, max_w=900, lossless=True)

# Snowflake alone. Measured, not guessed: the artwork has an empty column run at x 1232-1267,
# so the glyph ends at 1232 and the N begins at 1267. Cutting at 1210 as a guess sliced 22px
# off the glyph's right-hand spur, which the corner-alpha check caught.
mark_a = logo_a[:, :1249]
save(f"{OUT}/logo-mark.webp", recolour(logo_rgb[:, :1249], mark_a, (255, 255, 255)), mark_a, max_w=256, lossless=True)
if EXTRAS:
    save(f"{OUT}/logo-mark-ink.webp", recolour(logo_rgb[:, :1249], mark_a, (26, 39, 64)), mark_a, max_w=256, lossless=True)
