"""Build the storefront's PWA icons + social card from the master artwork.

The master icon is a rounded square on white; for `maskable` (and iOS) we want a
full-bleed green square, so the white corners are dropped by masking out
near-white pixels and painting the brand colour behind them.

    python3 enter_/scripts/pwa-icons.py

Master art: .qoder/vibe_images/jadexpress-app-icon_*.png (1024x1024, brand leaf)
Outputs:    enter_/public/icons/*.png, apple-touch-icon.png, favicon-32x32.png,
            og-image.png (1200x630 — referenced by the metadata, previously 404).
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

MASTER = Path.home() / ".qoder/vibe_images/jadexpress-app-icon_1796069887.png"
OUT = Path(__file__).resolve().parents[1] / "public"
ICONS = OUT / "icons"
ICONS.mkdir(parents=True, exist_ok=True)

BRAND = (31, 77, 56)      # #1F4D38
IVORY = (246, 241, 231)   # #F6F1E7
GOLD = (201, 162, 39)     # #C9A227

master = Image.open(MASTER).convert("RGBA")

# Full-bleed: brand colour behind, master artwork on top wherever it is not white.
flat = Image.new("RGBA", master.size, BRAND + (255,))
grey = master.convert("L")
# White margin outside the rounded square becomes brand green; the leaf survives.
alpha = grey.point(lambda v: 0 if v > 244 else 255).filter(ImageFilter.GaussianBlur(1.2))
flat.alpha_composite(Image.composite(master, flat, alpha))
flat = flat.convert("RGB")

# The master's own rounded edge leaves a hairline ring at the border; trim 3%
# and scale back so an installed icon is pure brand colour to the edge.
inset = int(flat.size[0] * 0.03)
full_bleed = flat.crop((inset, inset, flat.size[0] - inset, flat.size[1] - inset)).resize(
    flat.size, Image.LANCZOS
)


def save(img: Image.Image, name: str, dim: int) -> None:
    img.resize((dim, dim), Image.LANCZOS).save(ICONS / name, "PNG", optimize=True)
    print(f"{name}: {dim}x{dim}")


save(full_bleed, "icon-512.png", 512)
save(full_bleed, "icon-192.png", 192)
save(full_bleed, "icon-384.png", 384)
# The master keeps the mark near 50% width, so it already sits inside the
# maskable 80% safe circle — the same art works for both purposes.
save(full_bleed, "icon-maskable-512.png", 512)
full_bleed.resize((180, 180), Image.LANCZOS).save(OUT / "apple-touch-icon.png", "PNG", optimize=True)
full_bleed.resize((32, 32), Image.LANCZOS).save(OUT / "favicon-32x32.png", "PNG", optimize=True)
print("apple-touch-icon.png: 180x180")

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

mark = flat.resize((150, 150), Image.LANCZOS)
og.paste(mark, (80, 84), Image.new("L", mark.size, 255))

d.text((80, 270), "JadeXpress", font=serif, fill=IVORY)
d.line((84, 396, 264, 396), fill=GOLD, width=6)
d.text((80, 424), "Genuine vitamins, supplements & skincare", font=serif_sm, fill=(226, 220, 205))
d.text((80, 486), "Dzorwulu, Accra  ·  delivered across Ghana & worldwide", font=sans, fill=(178, 196, 185))

og.save(OUT / "og-image.png", "PNG", optimize=True)
print("og-image.png: 1200x630")
