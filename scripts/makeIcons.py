"""
Draws the icons of the installed app from the logo: public/icon.svg and the PNGs public/icon-192.png, icon-512.png and
apple-touch-icon.png. The logo is a staff of five parallel lines that follow the beat of an electrocardiogram, in cream on
black (the same numbers as src/app/logo.ts: keep them in step). Its box is 40 wide and 40 x 1.618 high. The glyph is kept
inside the central part of the tile (the "safe zone" of maskable icons). Run from the project root:
    python -I scripts/makeIcons.py
"""
import math
from PIL import Image, ImageDraw

BACKGROUND = (0, 0, 0)  # black (the owner's choice: the phone's bars and the splash screen are black too)
CREAM = (0xF6, 0xEE, 0xDC)
SUPER = 4  # the PNGs are drawn at 4x and shrunk, for smooth edges
# the logo, in its own 40 x 64.72 box (src/app/logo.ts)
BOX_W, BOX_H = 40.0, 64.72
MIDDLE, SPACING, PEAK, SHARPNESS = 37.0, 4.2, 22.0, 2.6
STROKE = 1.7  # the icon has its own thickness (the page logo uses LOGO_STROKE)
STEPS = 240
GLYPH_SHARE = 0.62  # height of the glyph as a share of the tile


def bump(x, centre, width):
    return math.exp(-(((x - centre) / width) ** 2) / 2)


def wave(x):
    return -(
        2.6 * bump(x, 8, 2.6)
        - 1.6 * bump(x, 15.2, 1.1)
        + PEAK * bump(x, 18.5, SHARPNESS)
        - 0.55 * PEAK * bump(x, 22.6, SHARPNESS * 1.05)
        + 4.2 * bump(x, 31, 3.2)
    )


def lines():
    """Five polylines, top to bottom, in the logo box."""
    return [
        [(BOX_W * i / STEPS, MIDDLE + line * SPACING + wave(BOX_W * i / STEPS)) for i in range(STEPS + 1)]
        for line in (-2, -1, 0, 1, 2)
    ]


def tile(size):
    big = size * SUPER
    image = Image.new("RGB", (big, big), BACKGROUND)
    draw = ImageDraw.Draw(image)
    scale = GLYPH_SHARE * big / BOX_H
    left = (big - BOX_W * scale) / 2
    top = (big - BOX_H * scale) / 2
    width = max(1, round(STROKE * scale))
    for line in lines():
        pixels = [(left + x * scale, top + y * scale) for x, y in line]
        draw.line(pixels, fill=CREAM, width=width)
        for x, y in pixels:  # a round dot at every point: round ends and smooth joins, no notches
            draw.ellipse((x - width / 2, y - width / 2, x + width / 2, y + width / 2), fill=CREAM)
    return image.resize((size, size), Image.LANCZOS)


def svg():
    scale = GLYPH_SHARE * 64 / BOX_H
    left = (64 - BOX_W * scale) / 2
    top = (64 - BOX_H * scale) / 2
    paths = ''.join(
        '<path d="M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in line[:: 2]) + '"/>' for line in lines()
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#000000"/>'
        f'<g transform="translate({left:.2f} {top:.2f}) scale({scale:.3f})" fill="none" stroke="#f6eedc" stroke-width="{STROKE}" '
        f'stroke-linecap="round" stroke-linejoin="round">{paths}</g></svg>\n'
    )


with open('public/icon.svg', 'w') as out:
    out.write(svg())
print('wrote icon.svg')
for name, size in (('icon-192.png', 192), ('icon-512.png', 512), ('apple-touch-icon.png', 180)):
    tile(size).save(f'public/{name}', optimize=True)
    print('wrote', name)
