"""
Draws the cloud pictures of the Dreamy theme by code (no outside image, so no licence to care about; owner's wish: clouds
that can be used commercially). Run from the project root:
    python -I scripts/makeCloud.py

Each cloud is a density field, not a drawing: metaball puffs make the shape, fractal noise with a warped domain makes the
cauliflower edge, an erosion noise makes thin wispy edges. It is lit like a real cloud: the light comes from the upper left, and
the light that reaches a point is what is left after passing through the cloud between the point and the light (a short ray
march over the density), so the tops are bright, the undersides soft grey-lilac and the thick parts have shadows inside.
A thin edge is more transparent and a little brighter (the silver lining).

Writes src/app/assets/cloud1.webp ... cloudN.webp (RGBA, all on the same 640 x 400 canvas so the layout can treat them alike).
"""
import numpy as np
from PIL import Image

W, H = 640, 400
OUT = 'src/app/assets/cloud{}.webp'
# the light direction in the picture (pointing towards the light): up and to the left
LIGHT = np.array([-0.55, -0.83])


def value_noise(rng, cells_x, octaves, shape, persistence=0.5):
    """Fractal noise in 0..1: random grids of growing detail, smoothly upsampled and added."""
    h, w = shape
    total = np.zeros(shape)
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        nx = cells_x * 2 ** o
        ny = max(2, int(round(nx * h / w)))
        grid = rng.random((ny + 1, nx + 1))
        img = Image.fromarray((grid * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        total += amp * np.asarray(img, dtype=np.float64) / 255
        norm += amp
        amp *= persistence
    return total / norm


def warp(field, dx, dy):
    """Samples a field at shifted positions (nearest, with clamping): bends the picture."""
    h, w = field.shape
    yy, xx = np.mgrid[0:h, 0:w]
    sx = np.clip((xx + dx).round().astype(int), 0, w - 1)
    sy = np.clip((yy + dy).round().astype(int), 0, h - 1)
    return field[sy, sx]


def blur(field, k):
    """A cheap blur: shrink and enlarge."""
    h, w = field.shape
    small = Image.fromarray((np.clip(field, 0, 1) * 255).astype(np.uint8)).resize((max(2, w // k), max(2, h // k)), Image.BICUBIC)
    return np.asarray(small.resize((w, h), Image.BICUBIC), dtype=np.float64) / 255


def shape_field(rng, kind):
    """The rough shape of the cloud as a sum of soft puffs, in 0..1."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
    density = np.zeros((H, W))
    puffs = []
    if kind == 'tall':  # a tall cumulus: wide low body, towers
        base = H * 0.80
        for _ in range(10):
            puffs.append((rng.uniform(0.25, 0.75) * W, base - rng.uniform(0.05, 0.3) * H, rng.uniform(0.11, 0.17) * W))
        for _ in range(12):
            x = rng.uniform(0.3, 0.7) * W
            lift = 1 - abs(x - W / 2) / (W / 2)
            puffs.append((x, base - rng.uniform(0.3, 0.8) * H * (0.4 + 0.6 * lift), rng.uniform(0.07, 0.12) * W))
    elif kind == 'wide':  # a long low cloud: many middle-sized puffs in a row
        base = H * 0.70
        for i in range(16):
            x = (0.1 + 0.8 * i / 15) * W + rng.uniform(-0.02, 0.02) * W
            lift = 1 - abs(x - W / 2) / (W / 2)
            puffs.append((x, base - rng.uniform(0.02, 0.2) * H * (0.5 + lift), rng.uniform(0.07, 0.12) * W))
        for _ in range(8):
            puffs.append((rng.uniform(0.15, 0.85) * W, base - rng.uniform(0.15, 0.3) * H, rng.uniform(0.05, 0.08) * W))
    elif kind == 'pair':  # a big puff cluster with a smaller one beside it
        base = H * 0.78
        for centre, scale in ((0.32, 1.0), (0.75, 0.55)):
            for _ in range(9):
                puffs.append((centre * W + rng.uniform(-0.14, 0.14) * W * scale, base - rng.uniform(0.0, 0.3) * H * scale, rng.uniform(0.07, 0.13) * W * scale))
            for _ in range(6):
                puffs.append((centre * W + rng.uniform(-0.1, 0.1) * W * scale, base - rng.uniform(0.25, 0.6) * H * scale, rng.uniform(0.05, 0.09) * W * scale))
    elif kind == 'wisp':  # a thin streak: small puffs in a loose line, stretched sideways
        base = H * 0.55
        for i in range(22):
            x = (0.05 + 0.9 * i / 21) * W
            puffs.append((x, base + np.sin(i * 0.6 + rng.uniform(0, 1)) * H * 0.06 + rng.uniform(-0.03, 0.03) * H, rng.uniform(0.035, 0.07) * W))
    elif kind == 'round':  # a big round cumulus with a high dome
        base = H * 0.86
        for _ in range(12):
            puffs.append((rng.uniform(0.3, 0.7) * W, base - rng.uniform(0.05, 0.4) * H, rng.uniform(0.1, 0.16) * W))
        for _ in range(14):
            a = rng.uniform(0.15, 0.85) * np.pi
            puffs.append((W / 2 - np.cos(a) * 0.3 * W, base - np.sin(a) * 0.6 * H, rng.uniform(0.07, 0.12) * W))
    elif kind == 'cluster':  # several small separate clouds
        base = H * 0.75
        for centre, y, scale in ((0.2, 0.0, 0.6), (0.52, -0.15, 0.8), (0.82, 0.05, 0.5)):
            for _ in range(6):
                puffs.append((centre * W + rng.uniform(-0.08, 0.08) * W, base + y * H - rng.uniform(0.0, 0.2) * H * scale, rng.uniform(0.04, 0.08) * W * scale * 1.6))
    elif kind == 'layered':  # two flat bands, one above the other
        for band, (y, width) in enumerate(((0.55, 0.8), (0.8, 0.6))):
            for i in range(12):
                x = (0.5 - width / 2 + width * i / 11) * W + rng.uniform(-0.02, 0.02) * W
                puffs.append((x, y * H + rng.uniform(-0.04, 0.04) * H, rng.uniform(0.05, 0.09) * W))
        base = H * 0.95
    else:  # 'small': a modest round cumulus
        base = H * 0.78
        for _ in range(9):
            puffs.append((rng.uniform(0.3, 0.7) * W, base - rng.uniform(0.02, 0.25) * H, rng.uniform(0.1, 0.16) * W))
        for _ in range(9):
            puffs.append((rng.uniform(0.33, 0.67) * W, base - rng.uniform(0.2, 0.55) * H, rng.uniform(0.06, 0.11) * W))
    for cx, cy, r in puffs:
        density += np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (r * r)) * 1.5)
    density /= density.max()
    # a flat-ish base with a soft edge
    density *= 1 / (1 + np.exp((yy - base) / 6.0))
    return density


def make(seed, kind):
    rng = np.random.default_rng(seed)
    density = shape_field(rng, kind)
    # cauliflower edge: bend the shape with noise, then add detail at several sizes
    dx = (value_noise(rng, 3, 3, (H, W)) - 0.5) * 70
    dy = (value_noise(rng, 3, 3, (H, W)) - 0.5) * 70
    density = warp(density, dx, dy)
    billow = value_noise(rng, 6, 5, (H, W))
    density = density * (0.55 + 0.9 * billow)
    # erosion: the thin parts are eaten by fine noise, which leaves wispy, ragged edges
    fine = value_noise(rng, 22, 3, (H, W))
    density = density - 0.30 * (1 - np.clip(density * 1.6, 0, 1)) * fine
    density = np.clip(density, 0, None)

    alpha = np.clip((density - 0.30) / 0.34, 0, 1)
    alpha = alpha * alpha * (3 - 2 * alpha)
    # not so dense: an overall lightness, and patches inside where the cloud is thin and the sky shows through
    patches = value_noise(rng, 4, 3, (H, W))
    thin = np.clip((patches - 0.35) / 0.3, 0, 1)
    thin = thin * thin * (3 - 2 * thin)
    alpha = alpha * (0.50 + 0.50 * thin) * 0.95

    # the surface: density plus puffy bumps of several sizes, seen as a height; the light falls on its slopes from the upper left
    height = density + 0.22 * density * (value_noise(rng, 7, 3, (H, W)) - 0.4) + 0.5 * np.exp(-((1 - np.clip(density, 0, 1)) * 3)) * 0.0
    smooth = blur(np.clip(height, 0, 1.6) / 1.6, 3) * 1.6
    gy, gx = np.gradient(smooth)
    facing = 0.55 * gx + 0.83 * gy  # positive on slopes that face the light
    lambert = np.clip(0.62 + 46 * facing, 0, 1)

    # and the light that gets through the cloud: march from every point towards the light adding up the density on the way
    thick = blur(np.clip(density * 1.2, 0, 1), 3)
    acc = np.zeros((H, W))
    steps = 12
    for k in range(1, steps + 1):
        dist = k * 5.0
        acc += warp(thick, np.full((H, W), LIGHT[0] * dist), np.full((H, W), LIGHT[1] * dist))
    transmit = np.exp(-acc / steps * 0.9)

    shade = np.clip(0.55 * lambert + 0.45 * transmit, 0, 1)
    rim = np.clip(alpha * (1 - alpha) * 4, 0, 1)  # the thin edge catches the light
    shade = np.clip(shade + 0.15 * rim, 0, 1)

    lit = np.array([255.0, 254.0, 253.0])
    dark = np.array([176.0, 174.0, 208.0])  # lilac-grey shadow: sits well on the pink sky
    rgb = dark + (lit - dark) * (shade[..., None] ** 1.1)
    img = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)

    # trim the empty border
    ys, xs = np.where(img[..., 3] > 8)
    return Image.fromarray(img[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')


def fit(picture):
    """Puts a picture on the common canvas, as big as it can be."""
    scale = min(W / picture.width, H / picture.height)
    picture = picture.resize((max(1, int(picture.width * scale)), max(1, int(picture.height * scale))), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    canvas.paste(picture, ((W - picture.width) // 2, H - picture.height - (H - picture.height) // 3))
    return canvas


# the clouds that are put together to make the big, complex ones
PARTS = [(23, 'wide'), (37, 'pair'), (41, 'small'), (71, 'round'), (83, 'tall'), (113, 'round'), (127, 'small'), (131, 'wide'), (149, 'tall'), (163, 'round')]


def complex_cloud(seed):
    """A sum of several of the clouds above: a cloud bank. The small ones go behind, the big ones in front, all on about one base line."""
    rng = np.random.default_rng(seed)
    parts = [make(*PARTS[i]) for i in rng.choice(len(PARTS), size=int(rng.integers(3, 6)), replace=False)]
    canvas = Image.new('RGBA', (W * 2, H * 2), (255, 255, 255, 0))
    base = int(H * 1.75)
    count = len(parts)
    order = sorted(range(count), key=lambda k: rng.random())
    for place, k in enumerate(order):
        part = parts[k]
        width = int(W * rng.uniform(0.7, 1.15) * (0.75 + 0.25 * place / max(1, count - 1)))  # later = in front = bigger
        height = max(1, int(part.height * width / part.width))
        picture = part.resize((width, height), Image.LANCZOS)
        if rng.random() < 0.5:
            picture = picture.transpose(Image.FLIP_LEFT_RIGHT)
        x = int(rng.uniform(0.0, 1.0) * (W * 2 - width))
        y = base - height + int(rng.uniform(-0.06, 0.04) * H) - int((count - 1 - place) * rng.uniform(0.0, 0.05) * H)
        canvas.alpha_composite(picture, (x, max(0, y)))
    bbox = canvas.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return canvas.crop(bbox)


VARIANTS = [(23, 'wide'), (37, 'pair'), (41, 'small'), (71, 'round'), (83, 'tall'), (97, 'layered'), (113, 'round')]
COMPLEX_SEEDS = [143, 157, 173, 181, 197, 211]

if __name__ == '__main__':
    pictures = [(f'{kind}', fit(make(seed, kind))) for seed, kind in VARIANTS]
    pictures += [('complex', fit(complex_cloud(seed))) for seed in COMPLEX_SEEDS]
    for index, (kind, image) in enumerate(pictures, start=1):
        image.save(OUT.format(index), quality=86, method=6)
        print(f'cloud{index}', kind, image.size)
