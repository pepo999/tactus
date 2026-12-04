/**
 * The decoration behind the content, one per theme: clouds for the dreamy theme,
 * stars for the dark one, old-paper marks for the light one. It is one fixed layer
 * that never receives taps and is never animated except for a few twinkling stars
 * (opacity only, and not at all when the user asks for less motion), so it does not
 * slow the app or hide the notation. The positions come from the pure layouts
 * (`clouds.ts`, `stars.ts`, `paper.ts`).
 */
import cloudImage from './assets/cloud1.webp';
import { cloudLayout } from './clouds';
import { paperLayout } from './paper';
import { starLayout } from './stars';
import { tieDyeColor, tieDyeParams } from './tiedye';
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
    image.src = cloudImage;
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

/** The tie-dye: a small canvas painted with the pure colour function, stretched over the page (so it comes out soft). */
function tieDye(layer: HTMLElement, seed: number): void {
  const width = 120;
  const height = 200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return;
  const params = tieDyeParams(seed, height / width);
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const [r, g, b] = tieDyeColor(params, column / width, (row / height) * params.aspect);
      const at = (row * width + column) * 4;
      image.data.set([r, g, b, 255], at);
    }
  }
  context.putImageData(image, 0, 0);
  layer.style.backgroundImage = `url(${canvas.toDataURL()})`;
}

const BUILDERS: Readonly<Record<ThemeId, (layer: HTMLElement, seed: number) => void>> = {
  light: paper,
  dark: stars,
  dreamy: clouds,
  trippy: tieDye,
};

/**
 * Puts the decoration of a theme behind the page. The same theme again changes
 * nothing, so the sky does not shuffle every time a setting changes.
 */
export function renderDecor(theme: ThemeId, seed: number): void {
  const existing = document.getElementById(LAYER_ID);
  if (existing?.dataset.theme === theme) return;
  existing?.remove();
  const layer = document.createElement('div');
  layer.id = LAYER_ID;
  layer.className = theme;
  layer.dataset.theme = theme;
  layer.setAttribute('aria-hidden', 'true');
  BUILDERS[theme](layer, seed);
  document.body.prepend(layer);
}
