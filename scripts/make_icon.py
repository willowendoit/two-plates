#!/usr/bin/env python3
"""Draw the Two Plates app icon: a hand-drawn, multi-colour plate on white.

Each ring is a wobbly, slightly-off-centre loop that overshoots its start, like
a circle drawn by hand, in the site's colours. Writes public/icons/icon.svg;
rasterise with rsvg-convert (see the commands at the bottom).
"""
import math, random, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

INK = "#2C2E2A"
CORAL = "#FF705D"
GREEN = "#8ED462"
YELLOW = "#F5E211"
BLUE = "#2BA0FF"
LILAC = "#EBC1FF"


def wobbly_loop(cx, cy, r, seed, wobble=0.035, overshoot=0.22, start=0.0, turns=1.0, steps=160):
    """A hand-drawn loop: radius drifts with low-frequency noise, the end overshoots the start."""
    rnd = random.Random(seed)
    harm = [(rnd.uniform(0.4, 1.0), k, rnd.uniform(0, math.tau)) for k in (2, 3, 5)]
    drift_x, drift_y = rnd.uniform(-1, 1) * r * 0.03, rnd.uniform(-1, 1) * r * 0.03
    pts = []
    total = math.tau * turns + overshoot
    for i in range(steps + 1):
        f = i / steps
        a = start + total * f
        rr = r * (1 + wobble * sum(amp * math.sin(k * a + ph) for amp, k, ph in harm) / 2.2)
        rr *= 1 + 0.03 * f            # the pen drifts outward as it comes round
        x = cx + drift_x * f + rr * math.cos(a)
        y = cy + drift_y * f + rr * math.sin(a)
        pts.append((x, y))
    # smooth path via Catmull-Rom -> cubic Bezier
    d = f"M{pts[0][0]:.1f},{pts[0][1]:.1f}"
    for i in range(len(pts) - 1):
        p0 = pts[i - 1] if i > 0 else pts[i]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[i + 2] if i + 2 < len(pts) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}"
    return d


def blob(cx, cy, r, seed, wobble=0.06):
    rnd = random.Random(seed)
    harm = [(rnd.uniform(0.5, 1.0), k, rnd.uniform(0, math.tau)) for k in (2, 3, 4)]
    pts = []
    n = 90
    for i in range(n):
        a = math.tau * i / n
        rr = r * (1 + wobble * sum(amp * math.sin(k * a + ph) for amp, k, ph in harm) / 2.0)
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d = f"M{pts[0][0]:.1f},{pts[0][1]:.1f}"
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f" C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}"
    return d + "Z"


def icon(size=1024, pad_scale=1.12, bg=True):
    c = size / 2
    s = size / 1024 * pad_scale
    parts = []
    if bg:
        parts.append(f'<rect width="{size}" height="{size}" fill="#FFFFFF"/>')
    # soft filled plate behind the lines, slightly off-centre like a misregistered print
    parts.append(f'<path d="{blob(c + 10*s, c + 14*s, 318*s, 11)}" fill="{YELLOW}" opacity=".9"/>')
    parts.append(f'<path d="{blob(c - 8*s, c - 6*s, 300*s, 4, 0.05)}" fill="#FFFFFF"/>')
    # rim: two passes of the pen in different colours
    parts.append(f'<path d="{wobbly_loop(c, c, 330*s, 7, start=-2.2)}" fill="none" stroke="{CORAL}" stroke-width="{46*s:.1f}" stroke-linecap="round"/>')
    parts.append(f'<path d="{wobbly_loop(c + 6*s, c - 4*s, 300*s, 21, start=0.9, overshoot=0.35)}" fill="none" stroke="{INK}" stroke-width="{14*s:.1f}" stroke-linecap="round"/>')
    # well of the plate
    parts.append(f'<path d="{blob(c + 4*s, c + 6*s, 196*s, 31, 0.05)}" fill="{LILAC}" opacity=".55"/>')
    parts.append(f'<path d="{wobbly_loop(c - 4*s, c + 2*s, 206*s, 33, start=1.6, overshoot=0.3)}" fill="none" stroke="{GREEN}" stroke-width="{34*s:.1f}" stroke-linecap="round"/>')
    parts.append(f'<path d="{wobbly_loop(c + 2*s, c + 2*s, 150*s, 45, start=-0.6, overshoot=0.4, wobble=0.05)}" fill="none" stroke="{BLUE}" stroke-width="{22*s:.1f}" stroke-linecap="round"/>')
    # a little highlight dash on the rim
    parts.append(f'<path d="M{c - 228*s:.1f},{c - 168*s:.1f} q{30*s:.1f},{-40*s:.1f} {86*s:.1f},{-62*s:.1f}" fill="none" stroke="#FFFFFF" stroke-width="{12*s:.1f}" stroke-linecap="round"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">' + "".join(parts) + "</svg>"


(OUT / "icon.svg").write_text(icon())
# maskable: same art scaled into the 80% safe zone
(OUT / "icon-maskable.svg").write_text(icon(pad_scale=0.9))
print("wrote", OUT / "icon.svg")
# rsvg-convert -w 512 -h 512 public/icons/icon.svg -o public/icons/icon-512.png  (and 192, 180, 32)
