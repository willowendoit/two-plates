#!/usr/bin/env python3
"""Cut the illustrations out of their cream paper so they sit on any background.

Reads scripts/art-src/*.webp, works out how far each pixel is from the paper colour
to make a soft alpha edge, drops stray specks and signatures (anything not touching the
main drawing), crops, and writes public/art/<name>.png. Also builds the app icons.
"""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "art-src"
OUT = ROOT / "public" / "art"
ICONS = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
ICONS.mkdir(parents=True, exist_ok=True)


def cut(path, size=720):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    # paper colour = median of the border
    border = np.concatenate([a[:12].reshape(-1, 3), a[-12:].reshape(-1, 3), a[:, :12].reshape(-1, 3), a[:, -12:].reshape(-1, 3)])
    paper = np.median(border, axis=0)
    dist = np.sqrt(((a - paper) ** 2).sum(axis=2))
    alpha = np.clip((dist - 18) / 70, 0, 1)
    # keep the main drawing: components that are big, or close to the biggest one
    solid = alpha > 0.35
    solid = ndimage.binary_closing(solid, iterations=3)
    lab, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        big = sizes.max()
        keep = np.zeros(n + 1, bool)
        main = (lab == (sizes.argmax() + 1))
        grown = ndimage.binary_dilation(main, iterations=40)
        for i, s in enumerate(sizes, 1):
            comp = lab == i
            if s > big * 0.02 or (s > 60 and (comp & grown).any()):
                keep[i] = True
        mask = keep[lab]
        mask = ndimage.binary_dilation(mask, iterations=4)
        alpha = alpha * mask
    # un-mix the paper from the edge pixels so edges don't look grey on dark backgrounds
    al = alpha[..., None]
    rgb = np.where(al > 0.01, (a - paper * (1 - al)) / np.maximum(al, 0.01), 0)
    rgb = np.clip(rgb, 0, 255)
    rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")
    bbox = img.getbbox()
    img = img.crop(bbox)
    # square it with a little breathing room
    s = int(max(img.size) * 1.08)
    sq = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sq.paste(img, ((s - img.width) // 2, (s - img.height) // 2))
    return sq.resize((size, size), Image.LANCZOS)


for f in sorted(SRC.glob("*.webp")):
    img = cut(f)
    img.save(OUT / f"{f.stem}.webp", quality=86, method=6)
    if f.stem == "tomato":
        tom = img
    print("cut", f.stem)

# App icons: the tomato on warm paper.
PAPER = (245, 238, 223, 255)


def icon(px, scale, bg=PAPER):
    c = Image.new("RGBA", (px, px), bg)
    t = tom.resize((int(px * scale), int(px * scale)), Image.LANCZOS)
    c.alpha_composite(t, ((px - t.width) // 2, (px - t.height) // 2 + int(px * 0.01)))
    return c


icon(512, 0.84).save(ICONS / "icon-512.png", optimize=True)
icon(192, 0.84).save(ICONS / "icon-192.png", optimize=True)
icon(180, 0.84).convert("RGB").save(ICONS / "apple-touch-icon.png", optimize=True)
icon(512, 0.66).save(ICONS / "icon-maskable-512.png", optimize=True)
icon(64, 0.98, (0, 0, 0, 0)).save(ICONS / "favicon-64.png", optimize=True)
icon(1024, 0.84).convert("RGB").save(ROOT / "scripts" / "tom-icon-1024.png", optimize=True)
print("icons done")
