"""Build the storefront's social card, on top of the shared brand master.

The icons themselves are not drawn here any more: `brand/build_brand.py` owns
the mark (traced from the artwork in `brand/`) and writes every app's icons and
favicons from it, so the storefront, the POS and the manager app can never
drift apart again. This script only adds the 1200x630 Open Graph card, which is
storefront-specific.

    python3 enter_/scripts/pwa-icons.py

Outputs: enter_/public/og-image.png
"""

import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parents[1] / "public"
ICON = OUT / "icons/icon-512.png"

BRAND = (31, 77, 56)  # #1F4D38
IVORY = (243, 236, 217)  # #F3ECD9
GOLD = (201, 162, 75)  # #C9A24B

# Regenerate the icons + favicons first, so the card cannot use a stale mark.
subprocess.run(
    [sys.executable, str(ROOT / "brand/build_brand.py"), "--only", "enter"],
    check=True,
)

mark = Image.open(ICON).convert("RGB")

# ── Open Graph / Twitter card ────────────────────────────────────────────────
og = Image.new("RGB", (1200, 630), BRAND)
d = ImageDraw.Draw(og)


def font(path: str, px: int, fallback: str | None = None) -> ImageFont.FreeTypeFont:
    for candidate in (path, fallback, "/System/Library/Fonts/Supplemental/Georgia.ttf"):
        if not candidate:
            continue
        try:
            return ImageFont.truetype(candidate, px)
        except OSError:
            continue
    return ImageFont.load_default()


serif = font("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 96)
serif_sm = font("/System/Library/Fonts/Supplemental/Georgia.ttf", 40)
sans = font("/System/Library/Fonts/Supplemental/Arial.ttf", 30)

# The card's mark is the same tile, rounded the way the app shows it.
tile = mark.resize((150, 150), Image.LANCZOS)
mask = Image.new("L", tile.size, 0)
ImageDraw.Draw(mask).rounded_rectangle(
    (0, 0, tile.size[0] - 1, tile.size[1] - 1), radius=int(150 * 0.22), fill=255
)
og.paste(tile, (80, 84), mask)

d.text((80, 270), "JadeXpress", font=serif, fill=IVORY)
d.line((84, 396, 264, 396), fill=GOLD, width=6)
d.text((80, 424), "Genuine vitamins, supplements & skincare", font=serif_sm, fill=(226, 220, 205))
d.text((80, 486), "Dzorwulu, Accra  ·  delivered across Ghana & worldwide", font=sans, fill=(178, 196, 185))

og.save(OUT / "og-image.png", "PNG", optimize=True)
print("og-image.png: 1200x630")
