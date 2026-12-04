"""
Draws the cloud picture of the Dreamy theme by code (no outside image, so no licence to care about): a cumulus made of
many overlapping soft puffs, flat at the bottom, roughened by fractal noise, lit from the upper left (white tops, soft
blue-grey undersides). Writes src/app/assets/cloud1.webp (RGBA). Run from the project root:
    python -I scripts/makeCloud.py [seed]
"""
import sys
import numpy as np
from PIL import Image

W, H = 640, 348
seed = int(sys.argv[1]) if len(sys.argv) > 1 else 7
rng = np.random.default_rng(seed)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)


def fbm(octaves=6, base=4):
    """Smooth fractal noise in 0..1, made of upsampled random grids."""
    total = np.zeros((H, W))
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        n = base * 2 ** o
        grid = rng.random((n + 1, int(n * W / H) + 2))
        img = Image.fromarray((grid * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        total += amp * np.asarray(img, dtype=np.float64) / 255
        norm += amp
        amp *= 0.5
    return total / norm


# the puffs: big ones low in the middle, smaller ones round the top, none below the base line
density = np.zeros((H, W))
base_y = H * 0.74
puffs = []
for _ in range(14):  # body
    puffs.append((rng.uniform(0.2, 0.8) * W, rng.uniform(0.5, 0.72) * H, rng.uniform(0.11, 0.17) * W))
for _ in range(16):  # top and sides
    x = rng.uniform(0.15, 0.85) * W
    lift = 1 - abs(x - W / 2) / (W / 2)
    puffs.append((x, base_y - rng.uniform(0.15, 0.6) * H * (0.4 + lift * 0.6), rng.uniform(0.06, 0.12) * W))
for _ in range(8):  # small bumps on the edge
    x = rng.uniform(0.12, 0.88) * W
    puffs.append((x, base_y - rng.uniform(0.0, 0.35) * H, rng.uniform(0.04, 0.07) * W))
for cx, cy, r in puffs:
    d2 = ((xx - cx) ** 2 + (yy - cy) ** 2) / (r * r)
    density += np.exp(-d2 * 1.6)
density = density / density.max()
# roughen with noise, then cut flat at the bottom with a soft edge
density = density * (0.65 + 0.7 * fbm(6, 5)) + 0.25 * (fbm(5, 9) - 0.5)
density *= 1 / (1 + np.exp((yy - base_y) / 5.0))
alpha = np.clip((density - 0.33) / 0.1, 0, 1)
alpha = alpha * alpha * (3 - 2 * alpha)

# light from the upper left: the slope of a blurred density gives the shading
blur = np.asarray(Image.fromarray((np.clip(density, 0, 1.2) / 1.2 * 255).astype(np.uint8)).resize((W // 4, H // 4), Image.BICUBIC).resize((W, H), Image.BICUBIC), dtype=np.float64) / 255
gy, gx = np.gradient(blur)
light = np.clip(0.55 - 16 * (gx * 0.6 + gy * 0.8), 0, 1)
depth = np.clip(blur * 1.4, 0, 1)  # thick cloud is brighter inside, thin edge is greyer
shade = np.clip(0.7 * light + 0.3 * depth, 0, 1)
top = np.array([255, 255, 255.0])
bottom = np.array([158, 172, 204.0])
rgb = bottom + (top - bottom) * shade[..., None] ** 0.8
out = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)
# trim the empty border
ys, xs = np.where(out[..., 3] > 8)
out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
Image.fromarray(out, 'RGBA').save('src/app/assets/cloud1.webp', quality=88, method=6)
print('cloud', out.shape[1], 'x', out.shape[0])
