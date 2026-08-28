"""Key the baked-in transparency checkerboard out of the two brand JPGs the owner supplied.

Run from this directory: `python3 extract-brand-marks.py` (needs numpy + Pillow). Sources are
`../media-archive/brand-source/{Logo,Certification}.jpg`, which is gitignored like the rest of
media-archive — the built .webp files in ../public/images/brand ARE tracked, the inputs are not.
Keep your own copy of those two JPGs; they cannot be recovered from the repo.

Both files arrived as JPEG, so the "transparent" checkerboard is real pixel data and there is
no alpha channel to recover. What makes it recoverable is that the checkerboard is neutral
grey in a narrow band, while the artwork is either near-white or strongly coloured:

    Logo.jpg          background greys 63 and 90; artwork is pure white
    Certification.jpg background greys ~90 and ~113; artwork is white, blue, orange or green

So the alpha rule is "how far is this pixel from the background band", taken as the larger of
a brightness case and a colour case. Measured thresholds come from analyze-brand-source.py; run
that first if either source file is ever replaced, because none of these numbers are guesses.

Ships six files to public/images/brand/:
    logo-white.webp      full lockup, used in the footer and the menu overlay
    logo-mark.webp       the snowflake alone, for the nav's ice-blue chip
    cert-bbb.webp        the four credential marks, cropped apart from one strip
    cert-landscape-ontario.webp
    cert-sima-ink.webp   re-inked from the source's white knockout — see the note below
    cert-wsib.webp
Set BRAND_EXTRAS=1 for the ink logo colourways and the white SIMA, which nothing references yet.

A caveat worth carrying: the credential strip is a degraded reproduction. "ACCREDITED" in the
BBB mark is smeared past legibility, "landscape ontario" has a blur band through it, SIMA has a
grey artefact over the S, and the source's "ONTARIO" under WSIB is half-drawn. None of that is
fixable here — it needs official files from each of the four organisations. The extraction is
clean; the input is not.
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


def alpha_from_grey_checkerboard(rgb, lum_knee, lum_full, chroma_knee, chroma_full):
    """Alpha for artwork sitting on a neutral checkerboard.

    Two independent cases, combined with max() so a mark only has to satisfy one:
      brightness — ramps 0..1 as luminance climbs from `lum_knee` to `lum_full`. Catches the
                   white artwork.
      chroma     — ramps 0..1 as max-min climbs from `chroma_knee` to `chroma_full`. Catches
                   coloured artwork regardless of brightness, which is what saves the dark
                   BBB blue (luminance 82, well inside the background band).

    Both ramps need a *deadband*, not just a start point, and that was the whole bug in the
    first pass: this JPEG subsamples chroma, so every hard checkerboard edge carries 5-12 units
    of false colour. A chroma ramp starting at 0 turned that ringing into alpha 0.2 and printed
    a ghost of the checkerboard into the output. The real marks sit at chroma 130+, so a knee
    at 20 costs nothing and removes all of it. Same reasoning on luminance: the lighter square
    reaches 119, so the knee has to clear that rather than the 101 average.
    """
    a = rgb.astype(np.float32)
    lum = a.mean(axis=2)
    chroma = a.max(axis=2) - a.min(axis=2)
    by_lum = np.clip((lum - lum_knee) / (lum_full - lum_knee), 0, 1)
    by_chroma = np.clip((chroma - chroma_knee) / (chroma_full - chroma_knee), 0, 1)
    return np.maximum(by_lum, by_chroma)


def unpremultiply(rgb, alpha, grey):
    """Recover the mark's own colour from a pixel composited over grey.

    An edge pixel is (artwork * a) + (grey * (1-a)); leaving the grey in shows up as a dirty
    halo once the PNG is placed on a light background. Solve for the artwork term instead,
    using the checkerboard's mean as the known backdrop.
    """
    a = np.clip(alpha, 1e-3, 1)[..., None]
    out = (rgb.astype(np.float32) - grey * (1 - a)) / a
    return np.clip(out, 0, 255)


def save(path, rgb, alpha, trim_pad=10, max_w=None, lossless=False):
    """Write WebP with alpha, trimmed to the artwork's own bounds plus breathing room.

    `max_w` downsamples on the way out. The sources are 3000-5500px wide and nothing here is
    displayed above ~120px tall, so shipping them at source size would cost the page several
    hundred KB for detail no screen can show. Sized for roughly 3x the largest on-page use.

    WebP rather than PNG, and the choice of mode is not arbitrary. The logo is a single flat
    colour plus a mask, which lossless WebP encodes in a few KB; the credential marks carry the
    source JPEG's noise across large colour fields, where lossless PNG spends 150KB per mark
    describing compression artefacts. The site already serves .webp for its photography.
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
# The chroma case is disabled (knee above any possible value): this file is greyscale, so
# chroma here is nothing but compression noise.
logo_a = alpha_from_grey_checkerboard(logo_rgb, lum_knee=108, lum_full=246,
                                      chroma_knee=999, chroma_full=1000)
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

print("certifications")
cert_rgb = np.asarray(Image.open(f"{UP}/Certification.jpg").convert("RGB"))
cert_a = alpha_from_grey_checkerboard(cert_rgb, lum_knee=126, lum_full=205,
                                      chroma_knee=20, chroma_full=52)
# Gamma below 1 lifts the antialiased midtones so SIMA's small strapline does not come out
# translucent. Safe with a deadband in place, because everything under the knee is exactly 0
# and stays 0.
cert_a = np.clip(cert_a, 0, 1) ** 0.85

# Two pieces of the source strip are damage rather than artwork, and both have to be erased
# before the crops are taken — cropping around them is what kept failing, because a crop line
# through a shape leaves that shape touching the edge of the PNG.
#   - x 3030-3152: a floating grey blob left of the SIMA "S". Excluded simply by not being in
#     the crop list below.
#   - rows above 225 over WSIB: a clipped ~39px-wide bar hanging above the lockup, the bottom
#     edge of something cut off outside the frame. Its row count is a flat 38-48 from y 170 to
#     224, then climbs smoothly through 200 at y 229 to 400 at y 235 as the real letter tops
#     ramp in — so 225 is where the junk stops and the mark starts.
cert_a[:225, 4575:5454] = 0

cert_clean = unpremultiply(cert_rgb, cert_a, grey=101.0)

# x-spans from analyze.py; the two damaged regions are already dealt with above.
for name, (x0, x1, y0, y1) in {
    "bbb": (140, 1432, 116, 702),
    "landscape-ontario": (1660, 2920, 148, 647),
    # SIMA is not here: it ships only as the re-inked variant below, because the credential row
    # sits on the light PAPER background. Add it back with EXTRAS if a dark row is ever wanted.
    "wsib": (4575, 5454, 160, 690),
}.items():
    save(f"{OUT}/cert-{name}.webp", cert_clean[y0:y1, x0:x1], cert_a[y0:y1, x0:x1], max_w=560)

# SIMA ships as a knockout: measured over its own mask the kept pixels have mean chroma 0.7,
# so it is a one-colour mark and re-inking it is legitimate rather than a distortion. It needs
# to be, because the other three credentials are built for white and the row has to sit on one
# background — without this, SIMA would be the only mark that requires a dark tile.
sima_a = cert_a[165:629, 3186:4360]
save(f"{OUT}/cert-sima-ink.webp",
     recolour(cert_clean[165:629, 3186:4360], sima_a, (26, 39, 64)), sima_a, max_w=560)
