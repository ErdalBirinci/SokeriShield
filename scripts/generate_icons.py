"""Render SokeriShield app icons from vector math with Pillow.

Run from the project root:  python scripts/generate_icons.py
Outputs: public/icons/*.png, public/apple-touch-icon.png, public/icon-preview.png
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public"
ICONS = OUT / "icons"
S = 4096  # supersampled working canvas


def bezier(points, steps=90):
    """Sample a cubic bezier chain. points = [p0, c1, c2, p1, c1, c2, p2, ...]"""
    result = [points[0]]
    i = 1
    while i + 2 < len(points):
        p0, c1, c2, p3 = points[i - 1], points[i], points[i + 1], points[i + 2]
        for step in range(1, steps + 1):
            t = step / steps
            mt = 1 - t
            x = mt**3 * p0[0] + 3 * mt**2 * t * c1[0] + 3 * mt * t**2 * c2[0] + t**3 * p3[0]
            y = mt**3 * p0[1] + 3 * mt**2 * t * c1[1] + 3 * mt * t**2 * c2[1] + t**3 * p3[1]
            result.append((x, y))
        i += 3
    return result


def lerp_color(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(4))


def gradient(size, start, end, diagonal=True):
    img = Image.new("RGBA", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(0, size, 8):
            t = ((x / size) * 0.55 + (y / size) * 0.45) if diagonal else (y / size)
            color = lerp_color(start, end, t)
            for dx in range(8):
                if x + dx < size:
                    px[x + dx, y] = color
    return img


def shield_points(cx, cy, scale, s):
    raw = [
        (0.5, 0.205),
        (0.58, 0.222),
        (0.675, 0.252),
        (0.735, 0.285),
        (0.735, 0.49),
        (0.70, 0.625),
        (0.5, 0.78),
        (0.30, 0.625),
        (0.265, 0.49),
        (0.265, 0.285),
        (0.325, 0.252),
        (0.42, 0.222),
        (0.5, 0.205),
    ]
    pts = [(cx + (x - 0.5) * s * scale, cy + (y - 0.5) * s * scale) for x, y in raw]
    return bezier(pts)


def droplet_points(cx, cy, scale, s):
    raw = [
        (0.5, 0.365),
        (0.568, 0.452),
        (0.606, 0.508),
        (0.606, 0.568),
        (0.606, 0.628),
        (0.560, 0.667),
        (0.5, 0.667),
        (0.440, 0.667),
        (0.394, 0.628),
        (0.394, 0.568),
        (0.394, 0.508),
        (0.432, 0.452),
        (0.5, 0.365),
    ]
    pts = [(cx + (x - 0.5) * s * scale, cy + (y - 0.5) * s * scale) for x, y in raw]
    return bezier(pts)


def render(rounded=True, content_scale=1.0, size=1024):
    cx = cy = S / 2
    base = gradient(S, (14, 124, 102, 255), (6, 62, 52, 255))
    if rounded:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.222), fill=255)
        base.putalpha(mask)
    draw = ImageDraw.Draw(base, "RGBA")

    for r, alpha, width in ((0.352, 16, 4), (0.424, 8, 4)):
        draw.ellipse((cx - S * r, cy - S * r, cx + S * r, cy + S * r), outline=(255, 255, 255, alpha), width=width)

    shield = shield_points(cx, cy, content_scale, S)
    draw.polygon(shield, fill=(255, 255, 255, 34))

    # Soft vertical highlight inside the shield.
    highlight = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(highlight)
    hd.polygon(shield, fill=(255, 255, 255, 70))
    fade = Image.linear_gradient("L").resize((S, S))
    fade = fade.point(lambda v: int(v * 0.62))
    highlight.putalpha(Image.composite(highlight.getchannel("A"), Image.new("L", (S, S), 0), fade))
    base = Image.alpha_composite(base, highlight)
    draw = ImageDraw.Draw(base, "RGBA")

    draw.line(shield + [shield[0]], fill=(248, 244, 234, 255), width=int(S * 0.0225), joint="curve")

    drop = droplet_points(cx, cy, content_scale, S)
    draw.polygon(drop, fill=(11, 84, 70, 255))

    dot_r = S * 0.042 * content_scale
    dot_x = cx + 0.152 * S * content_scale
    dot_y = cy + 0.176 * S * content_scale
    draw.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=(233, 163, 60, 255))

    return base.resize((size, size), Image.LANCZOS)


def main():
    ICONS.mkdir(parents=True, exist_ok=True)
    regular = render(rounded=True, content_scale=1.0, size=1024)
    maskable = render(rounded=False, content_scale=0.86, size=1024)

    regular.save(ICONS / "icon-1024.png")
    regular.resize((512, 512), Image.LANCZOS).save(ICONS / "icon-512.png")
    regular.resize((192, 192), Image.LANCZOS).save(ICONS / "icon-192.png")
    regular.resize((180, 180), Image.LANCZOS).save(OUT / "apple-touch-icon.png")
    maskable.resize((512, 512), Image.LANCZOS).save(ICONS / "icon-maskable-512.png")
    regular.resize((256, 256), Image.LANCZOS).save(OUT / "icon-preview.png")
    print("Wrote icons to", ICONS)


if __name__ == "__main__":
    main()
