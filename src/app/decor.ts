/**
 * The decoration behind the content, one per theme: clouds for the dreamy theme,
 * stars for the dark one, old-paper marks for the light one. It is one fixed layer
 * that never receives taps and is never animated except for a few twinkling stars
 * (opacity only, and not at all when the user asks for less motion), so it does not
 * slow the app or hide the notation. The positions come from the pure layouts
 * (`clouds.ts`, `stars.ts`, `paper.ts`).
 */

/** The cloud pictures (`cloud1.webp`, `cloud2.webp`...), in order of their number. */
const CLOUD_IMAGES: readonly string[] = Object.entries(import.meta.glob('./assets/cloud[0-9]*.webp', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]))
  .map(([, url]) => url as string);
import { cloudLayout } from './clouds';
import { paperLayout } from './paper';
import { brightStarLayout, starLayout } from './stars';
import { tieDyeColor, tieDyeParams } from './tiedye';
import { woodColor, woodParams } from './wood';
import type { ThemeId } from './theme';

const LAYER_ID = 'decor';

function div(className: string, style: string): HTMLDivElement {
  const element = document.createElement('div');
  element.className = className;
  element.style.cssText = style;
  return element;
}

function clouds(layer: HTMLElement, seed: number): void {
  for (const cloud of cloudLayout({ seed })) {
    const image = document.createElement('img');
    image.src = CLOUD_IMAGES[cloud.variant % CLOUD_IMAGES.length] as string;
    image.alt = '';
    image.className = cloud.flipped ? 'flipped' : '';
    image.style.left = `${cloud.left}%`;
    image.style.top = `${cloud.top}%`;
    image.style.width = `min(${cloud.widthVw}vw, ${cloud.widthVh}vh)`;
    layer.append(image);
  }
}

function stars(layer: HTMLElement, seed: number): void {
  for (const star of starLayout({ seed })) {
    const glow = star.size > 2.4 ? `box-shadow:0 0 ${Math.round(star.size * 3)}px rgba(190,215,255,0.55);` : '';
    const twinkle = star.twinkle ? `--period:${star.period.toFixed(1)}s;--delay:${star.delay.toFixed(1)}s;` : '';
    layer.append(
      div(
        star.twinkle ? 'star twinkle' : 'star',
        `left:${star.x}%;top:${star.y}%;width:${star.size}px;height:${star.size}px;--o:${star.opacity.toFixed(2)};opacity:${star.opacity.toFixed(2)};${glow}${twinkle}`,
      ),
    );
  }
  // a few bright ones on top: a halo, and a very faint hue (blue, red, yellow or pink)
  for (const star of brightStarLayout({ seed })) {
    const [r, g, b] = star.tint;
    // only a very small, faint glow (the owner found the first halo too big)
    const halo = `box-shadow:0 0 ${(star.size * 1.4).toFixed(1)}px ${(star.size * 0.25).toFixed(1)}px rgba(${r},${g},${b},0.16);`;
    const twinkle = star.twinkle ? `--period:${star.period.toFixed(1)}s;--delay:${star.delay.toFixed(1)}s;` : '';
    layer.append(
      div(
        star.twinkle ? 'star twinkle' : 'star',
        `left:${star.x}%;top:${star.y}%;width:${star.size.toFixed(1)}px;height:${star.size.toFixed(1)}px;--o:0.95;opacity:0.95;background:rgb(${r},${g},${b});${halo}${twinkle}`,
      ),
    );
  }
}

/** Tan to dark brown. */
function brown(tone: number): string {
  const channel = (light: number, dark: number) => Math.round(light + (dark - light) * tone);
  return `${channel(170, 95)},${channel(130, 62)},${channel(80, 30)}`;
}

function paper(layer: HTMLElement, seed: number): void {
  const { specks, stains } = paperLayout({ seed });
  for (const stain of stains) {
    layer.append(div('stain', `left:${stain.x}%;top:${stain.y}%;width:${stain.size}px;height:${stain.size}px;--o:${stain.opacity.toFixed(3)}`));
  }
  for (const speck of specks) {
    layer.append(
      div('speck', `left:${speck.x}%;top:${speck.y}%;width:${speck.size.toFixed(1)}px;height:${speck.size.toFixed(1)}px;background:rgba(${brown(speck.tone)},${speck.opacity.toFixed(2)})`),
    );
  }
}

/** Frames per second of the processor fallback: slower, because every frame costs the processor. */
const TIE_DYE_FPS = 12;
let stopTieDye: (() => void) | undefined;

/**
 * The tie-dye, moving slowly like a liquid rainbow: a small canvas (80 x 136) painted with the pure colour function and
 * stretched by CSS, which keeps it soft; a dozen times a second, only while the page is visible, and one still picture when the
 * user asks for less motion. (A shader at 360 x 612 was tried: sharper but laggy, and the squares stayed where spirals meet.)
 */
function tieDye(layer: HTMLElement, seed: number): void {
  const canvas = document.createElement('canvas');
  layer.append(canvas);
  paintTieDye(canvas, seed, !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function paintTieDye(canvas: HTMLCanvasElement, seed: number, animate: boolean): void {
  const width = 80;
  const height = 136;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return;
  const params = tieDyeParams(seed, height / width);
  const image = context.createImageData(width, height);
  const paint = (seconds: number) => {
    const data = image.data;
    for (let row = 0; row < height; row++) {
      const y = (row / height) * params.aspect;
      for (let column = 0; column < width; column++) {
        const [r, g, b] = tieDyeColor(params, column / width, y, seconds);
        const at = (row * width + column) * 4;
        data[at] = r;
        data[at + 1] = g;
        data[at + 2] = b;
        data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  };
  paint(0);
  if (!animate) return;
  const started = performance.now();
  const timer = window.setInterval(() => {
    if (!document.hidden) paint((performance.now() - started) / 1000);
  }, 1000 / TIE_DYE_FPS);
  stopTieDye = () => window.clearInterval(timer);
}

/** The wood: painted once, at the size of the screen (at most 1000 x 2000 pixels), and stretched to cover the page. */
function wood(layer: HTMLElement, seed: number): void {
  const canvas = document.createElement('canvas');
  const width = Math.min(1000, Math.max(window.innerWidth, window.screen?.width ?? 0));
  const height = Math.min(2000, Math.max(window.innerHeight, window.screen?.height ?? 0));
  canvas.width = width;
  canvas.height = height;
  layer.append(canvas);
  const context = canvas.getContext('2d');
  if (!context) return;
  const params = woodParams(seed % 1000);
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = woodColor(params, x, y);
      const at = (y * width + x) * 4;
      image.data[at] = r;
      image.data[at + 1] = g;
      image.data[at + 2] = b;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}

const BUILDERS: Readonly<Record<ThemeId, (layer: HTMLElement, seed: number) => void>> = {
  light: paper,
  dark: stars,
  dreamy: clouds,
  trippy: tieDye,
  wood,
  dracula: () => undefined, // only the vignette of the stylesheet
};

/**
 * Puts the decoration of a theme behind the page. The same theme again changes
 * nothing, so the sky does not shuffle every time a setting changes.
 */
export function renderDecor(theme: ThemeId, seed: number): void {
  const existing = document.getElementById(LAYER_ID);
  if (existing?.dataset.theme === theme) return;
  existing?.remove();
  stopTieDye?.();
  stopTieDye = undefined;
  const layer = document.createElement('div');
  layer.id = LAYER_ID;
  layer.className = theme;
  layer.dataset.theme = theme;
  layer.setAttribute('aria-hidden', 'true');
  BUILDERS[theme](layer, seed);
  document.body.prepend(layer);
}
