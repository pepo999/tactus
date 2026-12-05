/**
 * Where the clouds of the dreamy (pink) theme go: scattered at random over the
 * screen, each one with its own size and orientation, and never touching another.
 * A random position is tried and thrown away if the cloud would come too close
 * to one already placed. Some clouds float over the edge of the screen and are
 * cut off by it. Pure: same seed, same sky.
 */
import { seededRandom } from '../core';

/** Width / height of the cloud images (all drawn on the same canvas by `scripts/makeCloud.py`). */
export const CLOUD_ASPECT = 640 / 400;
/** How many different cloud pictures there are (`cloud1.webp` ...). */
export const CLOUD_VARIANTS = 13;

/**
 * Widest portrait screen the layout is guaranteed for, as width / height (a
 * phone is about 0.45, a tablet 0.75 is not a target). On narrower screens clouds
 * are even further apart; on wide screens they shrink (see `widthVh`).
 */
export const REFERENCE_SCREEN_RATIO = 0.67;

export interface CloudPlacement {
  /** Left and top of the image, in percent of the viewport. */
  readonly left: number;
  readonly top: number;
  /** The width is the smaller of `widthVw` vw and `widthVh` vh, so a cloud never grows taller than planned. */
  readonly widthVw: number;
  readonly widthVh: number;
  readonly flipped: boolean;
  /** Which picture: 0 to `CLOUD_VARIANTS` - 1. */
  readonly variant: number;
}

export interface CloudOptions {
  readonly seed: number;
  /** How many clouds to try to place (fewer if the screen is full). */
  readonly count?: number;
}

/**
 * The screen is cut into horizontal sections (owner's idea): the clouds high in the sky are a little bigger on average and
 * those near the bottom a little smaller. Three sections, with ranges that are not far apart (owner's request after the first
 * try: the clouds were too small). Each section's mean is drawn at random for every sky; a cloud's width is the mean of the
 * section it is in (as a percent of the screen width) within the spread. A section may well have no cloud at all: each cloud
 * picks its section at random.
 */
const SECTIONS = 3;
const TOP_WIDTH = 46;
const BOTTOM_WIDTH = 34;
/** Each section's mean is the stepped one times a random factor in this range, and a cloud is within this share of it. */
const SECTION_JITTER: readonly [number, number] = [0.9, 1.1];
const WIDTH_SPREAD = 0.2;
/** Free space kept around each cloud, in percent of the screen width / height. */
const GAP_X = 2;
const GAP_Y = 1.5;
const ATTEMPTS_PER_CLOUD = 60;
/** Chance that a cloud is one that crosses an edge of the screen. */
const EDGE_CHANCE = 0.3;
/** How much of such a cloud may be outside the screen (the rest is always visible). */
const MAX_HIDDEN = 0.4;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export function cloudLayout({ seed, count = 22 }: CloudOptions): CloudPlacement[] {
  const random = seededRandom(seed);
  const placements: CloudPlacement[] = [];
  const boxes: Box[] = [];
  const meanWidth = Array.from({ length: SECTIONS }, (_, section) => {
    const stepped = TOP_WIDTH + ((BOTTOM_WIDTH - TOP_WIDTH) * section) / (SECTIONS - 1);
    return stepped * (SECTION_JITTER[0] + random.next() * (SECTION_JITTER[1] - SECTION_JITTER[0]));
  });
  // every cloud picks a section; the high ones (big) are placed first, so they find room
  const sections = Array.from({ length: count }, () => random.int(SECTIONS)).sort((a, b) => a - b);
  for (const section of sections) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_CLOUD; attempt++) {
      const width = (meanWidth[section] as number) * (1 - WIDTH_SPREAD + random.next() * 2 * WIDTH_SPREAD);
      const height = (width * REFERENCE_SCREEN_RATIO) / CLOUD_ASPECT; // in percent of the screen height
      // An ordinary cloud lies inside the screen; an edge cloud may stick out of it by a part of its size.
      const spill = random.next() < EDGE_CHANCE ? MAX_HIDDEN : 0;
      const left = -spill * width + random.next() * (100 - width + 2 * spill * width);
      // the planned height is the tallest the cloud can be (see REFERENCE_SCREEN_RATIO): on a taller
      // phone it is smaller, so the vertical spill is kept lower to stay within MAX_HIDDEN there too
      const spillY = spill * 0.55;
      const lowest = -spillY * height;
      const highest = 100 - height + spillY * height;
      // the middle of the cloud is in its section (clamped to what fits on the screen)
      const middle = ((section + random.next()) / SECTIONS) * 100;
      const top = Math.min(highest, Math.max(lowest, middle - height / 2));
      const flipped = random.next() < 0.5;
      const variant = random.int(CLOUD_VARIANTS);
      const box = { left: left - GAP_X, top: top - GAP_Y, right: left + width + GAP_X, bottom: top + height + GAP_Y };
      if (boxes.some((other) => overlaps(box, other))) continue;
      boxes.push(box);
      placements.push({ left, top, widthVw: width, widthVh: width * REFERENCE_SCREEN_RATIO, flipped, variant });
      break;
    }
  }
  return placements;
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}
