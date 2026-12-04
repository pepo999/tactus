/**
 * The notation as a page element: draws a model when it is shown, redraws it when
 * the width or the theme changes, and tells the owner where things are (for the editor).
 */
import { h } from '../dom';
import type { NotationModel } from './model';
import { notationReady, renderNotation, type NotationGeometry } from './render';

/** Fired on `document` after the theme changed, so drawings can take the new colours. */
export const THEME_CHANGED = 'counterpoint-theme-changed';

export interface NotationView {
  readonly element: HTMLElement;
  /** Show this music (and colour some notes: "voiceIndex:eventIndex" -> colour). */
  show(model: NotationModel, marks?: ReadonlyMap<string, string>): void;
  /** The geometry of the last drawing, if any. */
  geometry(): NotationGeometry | undefined;
}

export function createNotationView(onDrawn?: (geometry: NotationGeometry) => void): NotationView {
  const element = h('div', { class: 'notation' });
  let current: { model: NotationModel; marks: ReadonlyMap<string, string> | undefined } | undefined;
  let last: NotationGeometry | undefined;
  let drawnWidth = 0;

  async function draw(): Promise<void> {
    if (!current) return;
    await notationReady();
    const width = Math.floor(element.clientWidth);
    if (!current || width < 120) return; // hidden or not laid out yet: the observer calls again
    const ink = getComputedStyle(element).color;
    last = renderNotation(element, current.model, { width, colors: { ink }, ...(current.marks ? { marks: current.marks } : {}) });
    drawnWidth = width;
    onDrawn?.(last);
  }

  new ResizeObserver(() => {
    if (Math.floor(element.clientWidth) !== drawnWidth) void draw();
  }).observe(element);
  document.addEventListener(THEME_CHANGED, () => void draw());

  return {
    element,
    show(model, marks) {
      current = { model, marks };
      void draw();
    },
    geometry: () => last,
  };
}
