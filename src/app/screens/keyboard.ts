/**
 * "Tastiera": an on-screen piano keyboard that plays with the global sound and the temperament. A key sounds while the finger is
 * down and is released on lift (own voices, `keyboardOn` / `keyDown` / `keyUp` in `audio.ts`). Placement and hit testing are pure
 * (`keyboard/layout.ts`), the fingers are a small state machine (`keyboard/gestures.ts`): a touch sounds at once, several fingers
 * play chords, a sliding finger a glissando. Nothing scrolls by touch: only the range bar moves the visible part. The normal view
 * has a fixed key width, full screen its own saved width changed with "-" / "+".
 */
import { DEFAULT_TUNING, KEY_COLORS, DEFAULT_KEY_WIDTH, KEY_WIDTH_STEP, MAX_KEY_WIDTH, MIN_KEY_WIDTH, anchorOf, isBlackKey, keyDeviations, temperedFrequency, type KeyboardSettings } from '../../core';
import { allKeysUp, isMetronomeRunning, keyDown, keyUp, keyboardOn, stopPlayback } from '../audio';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { createGestures, type GestureAction } from '../keyboard/gestures';
import { enterFullscreen, exitFullscreen } from '../keyboard/fullscreen';
import { WHITE_KEY_COUNT, keyHeight, barWindow, clampFirst, firstFromBar, keyAt, layoutKeys, whiteIndex, whiteMidi, type KeyBox } from '../keyboard/layout';
import { noteLabel, tonicName } from '../noteLabel';
import { soundControls } from '../soundControls';
import { it } from '../strings.it';

const SVG_NS = 'http://www.w3.org/2000/svg';

export const keyboardScreen: Screen = (context: AppContext) => {
  const text = it.keyboard;
  const options = (): KeyboardSettings => context.settings().keyboard;
  const change = (next: Partial<KeyboardSettings>): void => context.update({ keyboard: { ...options(), ...next } });

  // a long-lived note must not be cut by something else: stop the other music, but let a running metronome go on under the keys
  if (!isMetronomeRunning()) stopPlayback();
  let started: Promise<void> | undefined;
  const ensureSound = (): Promise<void> => (started ??= keyboardOn(context.settings().sound, options().fast));
  void ensureSound();

  // ---- the keys
  let keys: KeyBox[] = [];
  /** The width of a white key now: fixed in the normal view, the saved one in full screen. */
  const keyWidth = (): number => (root.classList.contains('kb-full') ? options().fullKeyWidth : DEFAULT_KEY_WIDTH);
  const down = new Map<number, number>();
  const elements = new Map<number, HTMLElement>();
  const keysEl = h('div', { class: 'kb-keys', 'aria-label': text.title });
  const viewWidth = (): number => keysEl.clientWidth || window.innerWidth;
  
  const frequencyOf = (midi: number): number => {
    const { id, tonic } = context.settings().temperament;
    return temperedFrequency(midi, context.settings().tuning || DEFAULT_TUNING, keyDeviations(id, tonic)[midi % 12] ?? 0);
  };

  function render(): void {
    const { first, names, colors } = options();
    keysEl.dataset.colors = colors;
    const height = keyHeight(keyWidth());
    keysEl.style.height = `${height}px`;
    keys = layoutKeys(first, keyWidth(), viewWidth(), height);
    elements.clear();
    keysEl.replaceChildren(
      ...keys.map((key) => {
        const label = names || key.midi % 12 === 0 ? `${noteLabel(key.midi % 12, context.settings().temperament)}${key.midi % 12 === 0 ? Math.floor(key.midi / 12) - 1 : ''}` : '';
        const element = h(
          'div',
          { class: `kb-key ${key.black ? 'black' : 'white'}${down.has(key.midi) ? ' down' : ''}`, style: `left:${key.x}px;top:${key.y}px;width:${key.w}px;height:${key.h}px` },
          h('span', { class: 'kb-name' }, label),
        );
        elements.set(key.midi, element);
        return element;
      }),
    );
    drawFrame();
  }

  const mark = (midi: number, on: boolean): void => {
    if (on) down.set(midi, (down.get(midi) ?? 0) + 1);
    else if ((down.get(midi) ?? 0) <= 1) down.delete(midi);
    else down.set(midi, (down.get(midi) as number) - 1);
    elements.get(midi)?.classList.toggle('down', down.has(midi));
  };

  function apply(actions: readonly GestureAction[]): void {
    for (const action of actions) {
      if (action.type === 'press') {
        keyDown(action.midi, frequencyOf(action.midi));
        mark(action.midi, true);
      } else if (action.type === 'release') {
        keyUp(action.midi);
        mark(action.midi, false);
      }
    }
  }

  const gestures = createGestures((x, y) => keyAt(x, y, keys));
  const local = (event: PointerEvent): [number, number] => {
    const box = keysEl.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  keysEl.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    keysEl.setPointerCapture(event.pointerId);
    void ensureSound();
    apply(gestures.down(event.pointerId, ...local(event)));
  });
  keysEl.addEventListener('pointermove', (event) => {
    apply(gestures.move(event.pointerId, ...local(event)));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    keysEl.addEventListener(type, (event) => {
      apply(type === 'pointerup' ? gestures.up(event.pointerId) : gestures.cancel(event.pointerId));
    });
  }

  /** Every way a finger can disappear ends here, so no note can hang. */
  const releaseAll = (): void => {
    apply(gestures.allUp());
    allKeysUp();
    down.clear();
    for (const element of elements.values()) element.classList.remove('down');
  };

  // ---- the range bar: the whole keyboard, small, with a frame on the part in view
  const rangeSvg = document.createElementNS(SVG_NS, 'svg');
  rangeSvg.setAttribute('viewBox', `0 0 ${WHITE_KEY_COUNT} 10`);
  rangeSvg.setAttribute('preserveAspectRatio', 'none');
  rangeSvg.classList.add('kb-range-svg');
  const addRect = (x: number, width: number, height: number, className: string): SVGRectElement => {
    const rect = document.createElementNS(SVG_NS, 'rect');
    for (const [name, value] of Object.entries({ x, y: 0, width, height })) rect.setAttribute(name, String(value));
    rect.setAttribute('class', className);
    rangeSvg.append(rect);
    return rect;
  };
  for (let midi = 21; midi <= 108; midi++) {
    const index = whiteIndex(midi);
    if (isBlackKey(midi)) addRect(index + 0.65, 0.7, 6, 'rk-black');
    else addRect(index, 1, 10, 'rk-white');
  }
  const frame = addRect(0, 8, 10, 'rk-frame');
  const rangeEl = h('div', { class: 'kb-range', role: 'slider', 'aria-label': text.range }, rangeSvg as unknown as Node);

  function drawFrame(): void {
    const { start, width } = barWindow(options().first, keyWidth(), viewWidth());
    frame.setAttribute('x', String(start * WHITE_KEY_COUNT));
    frame.setAttribute('width', String(width * WHITE_KEY_COUNT));
  }
  const fromBar = (event: PointerEvent): void => {
    const box = rangeEl.getBoundingClientRect();
    change({ first: firstFromBar((event.clientX - box.left) / box.width, keyWidth(), viewWidth()) });
    render();
  };
  rangeEl.addEventListener('pointerdown', (event) => {
    rangeEl.setPointerCapture(event.pointerId);
    fromBar(event);
  });
  rangeEl.addEventListener('pointermove', (event) => {
    if (rangeEl.hasPointerCapture(event.pointerId)) fromBar(event);
  });

  // ---- the options sheet
  const colorSelect = h(
    'select',
    { onchange: (event) => { change({ colors: (event.target as HTMLSelectElement).value as KeyboardSettings['colors'] }); render(); } },
    ...KEY_COLORS.map((id) => h('option', { value: id }, text.colorChoices[id])),
  );
  const namesSwitch = h('input', { type: 'checkbox', onchange: (event) => { change({ names: (event.target as HTMLInputElement).checked }); render(); } });
  const fastSwitch = h('input', {
    type: 'checkbox',
    onchange: (event) => {
      change({ fast: (event.target as HTMLInputElement).checked });
      releaseAll();
      started = undefined;
      void ensureSound();
    },
  });
  const sounds = soundControls(context);
  const temperamentLine = h('p', { class: 'muted small' });
  const closeButton = h('button', { class: 'chip', onclick: () => toggleSheet(false) }, text.close);
  const sheet = h(
    'div',
    { class: 'kb-sheet', hidden: '' },
    h('h2', {}, text.options),
    h('label', { class: 'row' }, h('span', {}, `${text.colors}:`), colorSelect),
    h('label', { class: 'row check' }, namesSwitch, h('span', {}, text.names)),
    h('label', { class: 'row check' }, fastSwitch, h('span', {}, text.fast)),
    h('p', { class: 'muted small' }, text.fastHint),
    temperamentLine,
    h('section', { class: 'kb-sound' }, ...sounds.volume),
    h('section', { class: 'kb-sound' }, ...sounds.synth),
    h('div', { class: 'actions' }, closeButton),
  );
  function toggleSheet(open = sheet.hidden): void {
    if (open) releaseAll();
    sheet.hidden = !open;
    refreshControls();
  }

  // ---- the buttons: the header ones, and the two that stay in full screen
  const iconButton = (name: Parameters<typeof icon>[0], label: string, onclick: () => void): HTMLButtonElement =>
    h('button', { class: 'tool kb-button', 'aria-label': label, title: label, onclick }, icon(name));
  const fullButton = iconButton('fullscreen', text.fullscreen, () => void goFull());
  const gearButton = iconButton('gear', text.options, () => toggleSheet());
  const textButton = (label: string, aria: string, onclick: () => void): HTMLButtonElement =>
    h('button', { class: 'tool kb-button kb-size', 'aria-label': aria, title: aria, onclick }, label);
  const narrower = textButton('−', text.narrower, () => setFullWidth(options().fullKeyWidth - KEY_WIDTH_STEP));
  const wider = textButton('+', text.wider, () => setFullWidth(options().fullKeyWidth + KEY_WIDTH_STEP));
  const exitButton = iconButton('fullscreenExit', text.exitFullscreen, () => void leaveFull());
  const fsGear = iconButton('gear', text.options, () => toggleSheet());
  const turnLine = h('p', { class: 'kb-turn muted small', hidden: '' }, text.turn);

  // ---- full screen
  const root = h('main', { class: 'screen kb-screen' });
  let full: Awaited<ReturnType<typeof enterFullscreen>> | undefined;
  let wake: { release(): Promise<void> } | undefined;

  async function holdScreenOn(): Promise<void> {
    const api = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock;
    if (!api || wake) return;
    // the phone may refuse (battery saver): then the screen simply dims as usual
    await api.request('screen').then(
      (lock) => { wake = lock; },
      () => { wake = undefined; },
    );
  }

  /** Full-screen key width: the key in the middle of the view stays in the middle. */
  function setFullWidth(width: number): void {
    const { fullKeyWidth, first } = options();
    const next = Math.min(MAX_KEY_WIDTH, Math.max(MIN_KEY_WIDTH, Math.round(width)));
    if (next === fullKeyWidth) return;
    releaseAll();
    const centre = whiteIndex(first) + viewWidth() / 2 / fullKeyWidth;
    const index = Math.max(0, Math.round(centre - viewWidth() / 2 / next));
    change({ fullKeyWidth: next, first: clampFirst(whiteMidi(index), next, viewWidth()) });
    refreshControls();
    render();
  }

  async function goFull(): Promise<void> {
    releaseAll();
    full = await enterFullscreen(root);
    root.classList.add('kb-full');
    void holdScreenOn();
    afterResize();
  }

  async function leaveFull(): Promise<void> {
    releaseAll();
    full = undefined;
    root.classList.remove('kb-full');
    const lock = wake;
    wake = undefined;
    if (lock) await lock.release();
    await exitFullscreen();
    afterResize();
  }

  const onFullscreenChange = (): void => {
    // the user swiped the browser's full screen away
    if (full?.kind === 'native' && !document.fullscreenElement) void leaveFull();
  };

  function afterResize(): void {
    const first = clampFirst(options().first, keyWidth(), viewWidth());
    if (first !== options().first) change({ first });
    // in full screen, upright: the keys are few, so say that turning the phone gives more
    turnLine.hidden = !(full && window.innerHeight > window.innerWidth);
    render();
  }

  function refreshControls(): void {
    const o = options();
    narrower.toggleAttribute('disabled', o.fullKeyWidth <= MIN_KEY_WIDTH);
    wider.toggleAttribute('disabled', o.fullKeyWidth >= MAX_KEY_WIDTH);
    colorSelect.value = o.colors;
    (namesSwitch as HTMLInputElement).checked = o.names;
    (fastSwitch as HTMLInputElement).checked = o.fast;
    const { id, tonic } = context.settings().temperament;
    temperamentLine.textContent = `${text.temperament}: ${it.temperament.names[id]}${anchorOf(id) === 'tonic' ? `, ${tonicName(tonic)}` : ''}`;
    sounds.refresh();
    gearButton.setAttribute('aria-expanded', String(!sheet.hidden));
  }

  // ---- leaving: nothing may keep sounding
  const onHidden = (): void => {
    if (document.hidden) releaseAll();
    else if (full) void holdScreenOn();
  };
  const onResize = (): void => afterResize();
  document.addEventListener('visibilitychange', onHidden);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  window.addEventListener('blur', releaseAll);
  window.addEventListener('resize', onResize);
  const back = h('button', {
    class: 'back',
    onclick: () => {
      releaseAll();
      document.removeEventListener('visibilitychange', onHidden);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('resize', onResize);
      void leaveFull();
      context.back();
    },
  }, icon('arrowLeft'));

  root.append(
    h('header', { class: 'bar' }, back, h('h1', {}, text.title), h('div', { class: 'kb-actions' }, fullButton, gearButton)),
    rangeEl,
    h('div', { class: 'kb-stage' }, keysEl),
    turnLine,
    sheet,
    h('div', { class: 'kb-fs-buttons' }, exitButton, h('div', { class: 'kb-fs-right' }, narrower, wider, fsGear)),
  );
  refreshControls();
  // the first drawing waits for the page to lay the element out
  requestAnimationFrame(() => {
    change({ first: clampFirst(options().first, keyWidth(), viewWidth()) });
    render();
  });
  render();
  return root;
};
