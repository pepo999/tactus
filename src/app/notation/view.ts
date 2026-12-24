/**
 * The notation as a page element: draws a model when it is shown, redraws it when
 * the width, the theme or the settings change, and tells the owner where things are (for the editor).
 * The sheet is either wrapped to the width of the page or, scrolling, kept on one row that moves sideways.
 */
import { h } from '../dom';
import type { SheetView } from '../settings';
import type { NotationModel } from './model';
import { sheetScroll } from './playhead';
import { notationReady, renderNotation, type NotationGeometry } from './render';

/** Fired on `document` after the theme or any setting changed, so drawings can take the new colours and layout. */
export const THEME_CHANGED = 'counterpoint-theme-changed';

/** Pixels kept free at the sides when a position is scrolled into view. */
const REVEAL_MARGIN = 48;
/** While playing: a jump of the music longer than this (pixels) is glided over, in about this time (seconds, the time constant). */
const JUMP = 80;
const CATCH_UP = 0.15;
/** Without a call for this long (ms) the sheet is not being led any more: a pause, a stop. */
const LED_FOR = 250;

export interface NotationView {
  readonly element: HTMLElement;
  /** The element to put in the page: the view, and what must move with it (the editor's overlay), able to scroll sideways. */
  mount(...overlays: HTMLElement[]): HTMLElement;
  /** Show this music (and colour some notes: "voiceIndex:eventIndex" -> colour). */
  show(model: NotationModel, marks?: ReadonlyMap<string, string>): void;
  /** The geometry of the last drawing, if any. */
  geometry(): NotationGeometry | undefined;
  /** The music shown now (without the marks), if any. */
  model(): NotationModel | undefined;
  /** When the sheet scrolls: moves it, if needed, so that this x (in the drawing) can be seen. */
  reveal(x: number): void;
  /** While playing, at every frame: moves the sheet with the music, the line in the middle (`places`: where it is around now, see `sheetScroll`). */
  follow(places: readonly number[]): void;
  /** A new exercise is on the page: the scrolling sheet goes back to its start (also for the drawing that is still to come). */
  scrollToStart(): void;
}

/** `sheetView` says how to draw (read at every drawing, so a change in the settings applies at once); wrapped when left out. */
export function createNotationView(onDrawn?: (geometry: NotationGeometry) => void, sheetView?: () => SheetView): NotationView {
  const element = h('div', { class: 'notation' });
  let wrap: HTMLElement | undefined;
  let current: { model: NotationModel; marks: ReadonlyMap<string, string> | undefined } | undefined;
  let last: NotationGeometry | undefined;
  let drawnWidth = 0;
  /** A drawing was asked for while the view was hidden (another screen on top): it is made when the view is seen again. */
  let stale = false;
  /** The next drawing starts at the left edge. */
  let toStart = false;
  /** While the music leads the sheet: where it wants it, and how far from there it still is (`off`, on its way to 0). */
  let led: { target: number; off: number; at: number } | undefined;
  /** A finger is on the sheet: it is left alone. */
  let held = false;

  const scrolling = (): boolean => sheetView?.() === 'scroll';

  async function draw(): Promise<void> {
    if (!current) return;
    await notationReady();
    const width = Math.floor(element.clientWidth);
    if (!current || width < 120) {
      stale = true; // hidden or not laid out yet: the observer calls again
      return;
    }
    stale = false;
    const ink = getComputedStyle(element).color;
    const scroll = scrolling();
    wrap?.classList.toggle('scrolling', scroll);
    // drawing again empties the sheet, which would bring the scroll back to the start
    const scrolled = toStart ? 0 : (wrap?.scrollLeft ?? 0);
    toStart = false;
    last = renderNotation(element, current.model, {
      width,
      colors: { ink },
      layout: scroll ? 'scroll' : 'wrapped',
      ...(current.marks ? { marks: current.marks } : {}),
    });
    drawnWidth = width;
    if (wrap && scroll) wrap.scrollLeft = scrolled;
    onDrawn?.(last);
  }

  new ResizeObserver(() => {
    if (stale || Math.floor(element.clientWidth) !== drawnWidth) void draw();
  }).observe(element);
  document.addEventListener(THEME_CHANGED, () => void draw());

  return {
    element,
    mount(...overlays) {
      wrap = h('div', { class: 'notation-wrap' }, element, ...overlays);
      wrap.classList.toggle('scrolling', scrolling());
      wrap.addEventListener('touchstart', () => { held = true; }, { passive: true });
      for (const end of ['touchend', 'touchcancel']) wrap.addEventListener(end, (event) => { held = (event as TouchEvent).touches.length > 0; }, { passive: true });
      return wrap;
    },
    show(model, marks) {
      current = { model, marks };
      void draw();
    },
    geometry: () => last,
    model: () => current?.model,
    scrollToStart() {
      toStart = true;
      led = undefined;
      if (wrap) wrap.scrollLeft = 0;
    },
    follow(places) {
      if (!wrap || !scrolling()) return;
      if (held) {
        led = undefined;
        return;
      }
      const now = performance.now();
      const target = sheetScroll(places, wrap.clientWidth, wrap.scrollWidth);
      if (!led || now - led.at > LED_FOR) led = { target, off: wrap.scrollLeft - target, at: now };
      const jump = led.target - target;
      const off = (led.off + (Math.abs(jump) > JUMP ? jump : 0)) * Math.exp(-(now - led.at) / 1000 / CATCH_UP);
      led = { target, off, at: now };
      wrap.scrollLeft = target + off;
    },
    reveal(x) {
      if (!wrap || !scrolling()) return;
      const { scrollLeft, clientWidth } = wrap;
      if (x < scrollLeft + REVEAL_MARGIN) wrap.scrollTo({ left: Math.max(0, x - clientWidth / 2), behavior: 'smooth' });
      else if (x > scrollLeft + clientWidth - REVEAL_MARGIN) wrap.scrollTo({ left: x - clientWidth / 2, behavior: 'smooth' });
    },
  };
}
