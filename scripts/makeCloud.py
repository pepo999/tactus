"""
Draws the clouds of the Dreamy theme by code (owner's wish: no outside picture, so the app can be used commercially): a cauliflower cumulus built from spheres, the way a real one is built from billows.
A body of big spheres follows a skyline; every sphere grows smaller spheres on its upper and outer side, and those grow smaller
ones again (four levels), so the edge is billows on billows. Each pixel takes the sphere that is nearest to the viewer, so every
billow has its own round, lit face and a crease where it meets the next. Light comes from the upper left; the creases are darkened
(ambient occlusion), so are the lower parts. Colours as in makeCloud.py (white to lilac-grey).

    python3 -I scripts/makeCloud.py        (about two minutes) replaces src/app/assets/cloud1.webp ... cloud13.webp

Thirteen pictures on one 640 x 400 canvas: eight single clouds, each with a random outline (`random_skyline`: a ragged hill with a main
tower, the same seed always gives the same cloud), and five cloud banks that are sums of three or four of them (small behind, big in front).
`diffuse` (thinner outer billows and see-through patches) and `satellites` (loose pieces) exist but are not used: the owner did not want them.
"""
import numpy as np
from PIL import Image

SW, SH = 1280, 800          # drawn at twice the final size, then shrunk (smooth edges)
W, H = 640, 400
LIGHT = np.array([-0.45, -0.62, 0.64])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def box_blur(a, r):
    """Blur by a box of radius r, three times (close to a gaussian); r in pixels."""
    r = max(1, int(r))
    for _ in range(3):
        for axis in (0, 1):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis)
            a = (np.take(c, range(2 * r + 1, c.shape[axis]), axis=axis) - np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis=axis)) / (2 * r + 1)
    return a


def value_noise(rng, cells_x, octaves, shape, persistence=0.5):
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
    h, w = field.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    sx = np.clip((xx + dx).round().astype(int), 0, w - 1)
    sy = np.clip((yy + dy).round().astype(int), 0, h - 1)
    return field[sy, sx]


def skyline_height(points, x):
    xs, hs = zip(*points)
    return np.interp(x, xs, hs)


def build_puffs(rng, width, height, left, base0, skyline, bumpy):
    """Spheres (x, y, radius, z0, level): a body under the skyline, then billows on billows."""
    puffs = []
    # the underside is not a straight line: it rises and falls (by up to a fifth of the height) from place to place
    knots = rng.uniform(-0.2, 0.12, 9) * height
    base_at = lambda px: base0 + np.interp((px - left) / width, np.linspace(0, 1, 9), knots)
    base = base0
    # the body: big spheres whose tops follow the skyline
    x = 0.0
    while x < 1.0:
        top = skyline_height(skyline, x) * height
        r = max(0.07 * width, min(top * 0.5, 0.16 * width) * rng.uniform(0.8, 1.1))
        px = left + x * width
        b = base_at(px)
        cy = b - top + r
        puffs.append([px, min(cy, b - r * 0.55), r, 0.0, 0])
        low = min(top * 0.45, 0.15 * width) * rng.uniform(0.6, 1.0)
        puffs.append([px, b - low * 0.9, low, -low * 0.4, 0])  # a lower row, so the body reaches the base
        x += r / width * rng.uniform(0.6, 0.95)
    for _ in range(6):  # fill the inside so nothing is hollow
        x = rng.uniform(0.08, 0.92)
        top = skyline_height(skyline, x) * height
        r = rng.uniform(0.06, 0.11) * width
        puffs.append([left + x * width, base_at(left + x * width) - rng.uniform(0.35, 0.8) * top, r, -r * 0.3, 0])
    # a ragged bottom: small spheres hanging a little below the base line
    if bumpy:
        for i in range(10):
            x = rng.uniform(0.05, 0.95)
            puffs.append([left + x * width, base_at(left + x * width) - rng.uniform(0.0, 0.05) * height, rng.uniform(0.03, 0.06) * width, 0.0, 1])
    out = [tuple(p) for p in puffs]
    frontier = list(out)
    for level in (1, 2, 3, 4):
        new = []
        for cx, cy, r, z0, _ in frontier:
            if r < 4:
                continue
            count = {1: 6, 2: 5, 3: 4, 4: 3}[level]
            for _ in range(count):
                # outward and mostly upward: the underside of a cloud stays flat
                a = rng.uniform(-np.pi * 1.05, np.pi * 0.05)
                cr = r * rng.uniform(0.25, 0.6)
                d = r * rng.uniform(0.7, 0.98)
                x, y = cx + np.cos(a) * d, cy + np.sin(a) * d
                if y + cr * 0.6 > base_at(x):
                    continue
                new.append((x, y, cr, z0 + r * 0.35, level))
        out += new
        frontier = new
    return out


def render(puffs, extra_small):
    zbuf = np.full((SH, SW), -1e9)
    normal = np.zeros((SH, SW, 3))
    level = np.zeros((SH, SW))
    for cx, cy, r, z0, lv in sorted(puffs, key=lambda p: p[3]):
        x0, x1 = max(0, int(cx - r)), min(SW, int(cx + r) + 1)
        y0, y1 = max(0, int(cy - r)), min(SH, int(cy + r) + 1)
        if x0 >= x1 or y0 >= y1:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1]
        dx, dy = xx - cx, yy - cy
        d2 = dx * dx + dy * dy
        inside = d2 < r * r
        hgt = np.sqrt(np.clip(r * r - d2, 0, None))
        z = z0 + hgt
        win = inside & (z > zbuf[y0:y1, x0:x1])
        zb = zbuf[y0:y1, x0:x1]
        zb[win] = z[win]
        nv = normal[y0:y1, x0:x1]
        nv[..., 0][win] = (dx / r)[win]
        nv[..., 1][win] = (dy / r)[win]
        nv[..., 2][win] = (hgt / r)[win]
        level[y0:y1, x0:x1][win] = lv
    return zbuf, normal, level


def make(seed, left, width, height, skyline, bumpy=True, satellites=(), diffuse=0.0):
    rng = np.random.default_rng(seed)
    base = SH * 0.88
    puffs = build_puffs(rng, width, height, left, base, skyline, bumpy)
    # small separate bits near the cloud, like the loose pieces beside the real ones: (across 0..1, height above the base 0..1, radius / width)
    for sx, sy, sr in satellites:
        cx, cy, r = left + sx * width, base - sy * height, sr * width
        small = [(cx, cy, r, 0.0, 1)]
        for _ in range(3):
            a = rng.uniform(-np.pi, 0)
            small.append((cx + np.cos(a) * r * 0.8, cy + np.sin(a) * r * 0.7, r * rng.uniform(0.4, 0.6), r * 0.3, 2))
        for cx2, cy2, r2, z2, lv in list(small):
            for _ in range(3):
                a = rng.uniform(-np.pi, np.pi)
                small.append((cx2 + np.cos(a) * r2 * 0.85, cy2 + np.sin(a) * r2 * 0.85, r2 * rng.uniform(0.35, 0.55), z2 + r2 * 0.3, 3))
        puffs += small
    zbuf, normal, level = render(puffs, 0)
    covered = (zbuf > -1e8).astype(np.float64)
    # make it organic: bend the whole picture with noise at three sizes (the round billows become lumps), soften the creases
    dx = sum((value_noise(rng, c, 2, (SH, SW)) - 0.5) * a for c, a in ((3, 60), (9, 26), (28, 9)))
    dy = sum((value_noise(rng, c, 2, (SH, SW)) - 0.5) * a for c, a in ((3, 60), (9, 26), (28, 9)))
    zbuf = warp(zbuf, dx, dy)
    covered = warp(covered, dx, dy)
    normal = warp(normal, dx, dy)
    level = warp(level, dx, dy)
    # the big billows are smooth (their normals are blurred wide), the small ones keep their creases
    wide = np.stack([box_blur(normal[..., k], 16) for k in range(3)], axis=2)
    for k in range(3):
        normal[..., k] = box_blur(normal[..., k], 2)
    sharp = np.clip((level - 1.0) / 2.0, 0, 1)[..., None]
    normal = sharp * normal + (1 - sharp) * wide
    length = np.linalg.norm(normal, axis=2, keepdims=True)
    normal = normal / np.maximum(length, 1e-6)
    # surface roughness: the normal is pushed about a little by fine noise
    for k in range(2):
        normal[..., k] += (value_noise(rng, 40, 2, (SH, SW)) - 0.5) * 0.35
    normal = normal / np.maximum(np.linalg.norm(normal, axis=2, keepdims=True), 1e-6)

    # light: round faces turned to the upper left are bright, the far sides grey
    lam = np.clip(normal @ LIGHT, 0, 1)
    shade = 0.58 + 0.42 * lam ** 0.7
    # creases: where the nearby surface is higher than here, it is in shadow
    z = np.where(covered > 0, zbuf, 0)
    depth = np.clip((box_blur(z, 14) - z) / 40.0, 0, 1)
    depth2 = np.clip((box_blur(z, 5) - z) / 14.0, 0, 1)
    shade *= 1 - 0.42 * depth - 0.22 * depth2
    # the lower part of the cloud is in shade, the top is in full light
    ys = np.mgrid[0:SH, 0:SW][0]
    ys_cov = ys[covered > 0]
    top, bottom = ys_cov.min(), ys_cov.max()
    rel = (ys - top) / max(1, bottom - top)
    shade *= 1 - 0.34 * np.clip((rel - 0.45) / 0.55, 0, 1) ** 1.3
    # thin edges catch the light
    edge = box_blur(covered, 3)
    shade += 0.10 * np.clip(4 * edge * (1 - edge), 0, 1)
    shade *= 0.86 + 0.14 * value_noise(rng, 4, 3, (SH, SW)) / 0.5 * 0.5 + 0.07
    shade = np.clip(shade, 0, 1)

    lit = np.array([255.0, 254.0, 253.0])
    dark = np.array([170.0, 168.0, 206.0])
    rgb = dark + (lit - dark) * (shade[..., None] ** 1.15)
    # alpha: a crisp edge with a faint soft halo, like the picture
    wisps = value_noise(rng, 30, 3, (SH, SW))
    covered = np.clip(covered - 0.55 * np.clip(1 - 6 * box_blur(covered, 6) * 0 - 0, 0, 1) * 0, 0, 1)
    soft = box_blur(covered, 7 + int(4 * diffuse))
    covered = covered * np.clip((soft + (wisps - 0.5) * (1.3 + 1.1 * diffuse)) * (1.8 - 0.3 * diffuse), 0, 1)
    core = box_blur(covered, 2 + int(2 * diffuse))
    halo = box_blur(covered, 9 + int(6 * diffuse))
    alpha = np.clip(core + (0.28 + 0.2 * diffuse) * halo * (1 - core), 0, 1)
    if diffuse > 0:
        # diffuse: the small outer billows are thinner, and patches inside let the sky show through
        alpha *= 1 - 0.10 * diffuse * np.clip(level, 0, 4)
        patches = value_noise(rng, 5, 3, (SH, SW))
        thin = np.clip((patches - 0.3) / 0.4, 0, 1)
        alpha *= 1 - 0.38 * diffuse * (1 - thin * thin * (3 - 2 * thin))
        alpha = np.clip(alpha, 0, 1)
    img = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)
    pic = Image.fromarray(img, 'RGBA').resize((SW // 2, SH // 2), Image.LANCZOS)
    box = pic.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return pic.crop(box)


def fit(picture):
    scale = min(W / picture.width, H / picture.height)
    picture = picture.resize((max(1, int(picture.width * scale)), max(1, int(picture.height * scale))), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    canvas.paste(picture, ((W - picture.width) // 2, H - picture.height - (H - picture.height) // 3))
    return canvas


def random_skyline(rng):
    """A random outline: a ragged hill with one main tower and a few smaller peaks, low at both ends (the shape of cloud B, varied)."""
    count = int(rng.integers(9, 13))
    xs = np.sort(np.concatenate([[0.0, 1.0], rng.uniform(0.06, 0.94, count - 2)]))
    tower = rng.uniform(0.25, 0.75)
    heights = []
    for x in xs:
        hill = 1 - abs(x - 0.5) * rng.uniform(0.9, 1.5)  # a bell over the whole cloud
        peak = np.exp(-((x - tower) / 0.18) ** 2)  # the tower
        heights.append(float(np.clip((0.35 + 0.35 * hill + 0.4 * peak) * rng.uniform(0.7, 1.15), 0.1, 1.0)))
    heights[0], heights[-1] = rng.uniform(0.1, 0.25), rng.uniform(0.1, 0.25)
    top = max(heights)
    return [(float(x), h / top) for x, h in zip(xs, heights)]


def random_cloud(seed, wide=None):
    """One cloud of random outline and proportions; the same seed always gives the same cloud."""
    rng = np.random.default_rng(seed)
    width = rng.uniform(760, 1000) if wide is None else wide
    height = rng.uniform(300, 500) * (width / 960) ** 0.5
    left = (SW - width) / 2 + rng.uniform(-30, 30)
    return make(seed, left, width, height, random_skyline(rng))


def complex_cloud(seed, size=3):
    """A cloud bank: several random clouds on about one base line, the small ones behind and the big ones in front."""
    rng = np.random.default_rng(seed)
    parts = [random_cloud(seed * 7 + k, wide=rng.uniform(640, 900)) for k in range(size)]
    canvas = Image.new('RGBA', (W * 2, H * 2), (255, 255, 255, 0))
    base = int(H * 1.75)
    order = sorted(range(size), key=lambda k: parts[k].width)
    for place, k in enumerate(order):
        part = parts[k]
        width = int(W * rng.uniform(0.6, 0.9) * (0.7 + 0.3 * place / max(1, size - 1)))
        picture = part.resize((width, max(1, int(part.height * width / part.width))), Image.LANCZOS)
        if rng.random() < 0.5:
            picture = picture.transpose(Image.FLIP_LEFT_RIGHT)
        x = int(rng.uniform(0.0, 1.0) * (W * 2 - width))
        y = base - picture.height + int(rng.uniform(-0.05, 0.03) * H) - int((size - 1 - place) * rng.uniform(0.0, 0.06) * H)
        canvas.alpha_composite(picture, (x, max(0, y)))
    return canvas.crop(canvas.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


SIMPLE_SEEDS = [9, 31, 44, 58, 63, 77, 92, 105]
COMPLEX_SEEDS = [(121, 3), (133, 3), (147, 4), (159, 3), (171, 4)]

if __name__ == '__main__':
    import glob
    import os
    for old in glob.glob('src/app/assets/cloud[0-9]*.webp') + glob.glob('src/app/assets/cloudtest_*.webp'):
        os.remove(old)
    pictures = [fit(random_cloud(seed)) for seed in SIMPLE_SEEDS] + [fit(complex_cloud(seed, size)) for seed, size in COMPLEX_SEEDS]
    for index, image in enumerate(pictures, start=1):
        image.save(f'src/app/assets/cloud{index}.webp', quality=88, method=6)
        print(f'cloud{index}', image.size)
