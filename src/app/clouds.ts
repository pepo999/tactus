/**
 * Where the clouds of the dreamy (pink) theme go: scattered at random over the
 * screen, each one with its own size and orientation, and never touching another.
 * A random position is tried and thrown away if the cloud would come too close
 * to one already placed. Some clouds float over the edge of the screen and are
 * cut off by it. Pure: same seed, same sky.
 */
import { seededRandom } from '../core';

/** Width / height of the cloud image. */
export const CLOUD_ASPECT = 640 / 346;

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
}

export interface CloudOptions {
  readonly seed: number;
  /** How many clouds to try to place (fewer if the screen is full). */
  readonly count?: number;
}

/** Width of a cloud, in percent of the screen width. */
const MIN_WIDTH = 21;
const MAX_WIDTH = 38;
/** Some clouds are bigger than the usual range: this chance, and by this factor. */
const BIG_CHANCE = 0.2;
const BIG_FACTOR = 1.5;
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

export function cloudLayout({ seed, count = 17 }: CloudOptions): CloudPlacement[] {
  const random = seededRandom(seed);
  const placements: CloudPlacement[] = [];
  const boxes: Box[] = [];
  for (let n = 0; n < count; n++) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_CLOUD; attempt++) {
      // Smaller clouds are more common than big ones.
      const usual = MIN_WIDTH + Math.pow(random.next(), 1.4) * (MAX_WIDTH - MIN_WIDTH);
      const width = random.next() < BIG_CHANCE ? usual * BIG_FACTOR : usual;
      const height = (width * REFERENCE_SCREEN_RATIO) / CLOUD_ASPECT; // in percent of the screen height
      // An ordinary cloud lies inside the screen; an edge cloud may stick out of it by a part of its size.
      const spill = random.next() < EDGE_CHANCE ? MAX_HIDDEN : 0;
      const left = -spill * width + random.next() * (100 - width + 2 * spill * width);
      // the planned height is the tallest the cloud can be (see REFERENCE_SCREEN_RATIO): on a taller
      // phone it is smaller, so the vertical spill is kept lower to stay within MAX_HIDDEN there too
      const spillY = spill * 0.55;
      const top = -spillY * height + random.next() * (100 - height + 2 * spillY * height);
      const flipped = random.next() < 0.5;
      const box = { left: left - GAP_X, top: top - GAP_Y, right: left + width + GAP_X, bottom: top + height + GAP_Y };
      if (boxes.some((other) => overlaps(box, other))) continue;
      boxes.push(box);
      placements.push({ left, top, widthVw: width, widthVh: width * REFERENCE_SCREEN_RATIO, flipped });
      break;
    }
  }
  return placements;
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}
