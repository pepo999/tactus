/**
 * "Tastiera": an on-screen piano keyboard that plays with the global sound and the temperament. A key sounds while the finger is
 * down and is released on lift (own voices, `keyboardOn` / `keyDown` / `keyUp` in `audio.ts`). Placement and hit testing are pure
 * (`keyboard/layout.ts`), the fingers are a small state machine (`keyboard/gestures.ts`); the page does the scrolling itself, not the
 * browser, so a held note is never cancelled by a scroll.
 */
import { DEFAULT_TUNING, KEY_COLORS, DEFAULT_KEY_WIDTH, MAX_KEY_WIDTH, MIN_KEY_WIDTH, anchorOf, isBlackKey, keyDeviations, temperedFrequency, type KeyboardSettings } from '../../core';
import { allKeysUp, isMetronomeRunning, keyDown, keyUp, keyboardOn, stopPlayback } from '../audio';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { HOLD_MS, createGestures, type GestureAction } from '../keyboard/gestures';
import { enterFullscreen, exitFullscreen } from '../keyboard/fullscreen';
import { WHITE_KEY_COUNT, keyHeight, barWindow, clampFirst, firstFromBar, keyAt, keysInView, layoutKeys, maxFirstIndex, snapIndex, whiteIndex, whiteMidi, type KeyBox } from '../keyboard/layout';
import { noteLabel, tonicName } from '../noteLabel';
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
  /** Pixels the keys are dragged away from `first` while a finger swipes. */
  let shift = 0;
  const down = new Map<number, number>();
  const elements = new Map<number, HTMLElement>();
  const keysEl = h('div', { class: 'kb-keys', 'aria-label': text.title });
  const viewWidth = (): number => keysEl.clientWidth || window.innerWidth;
  
  const frequencyOf = (midi: number): number => {
    const { id, tonic } = context.settings().temperament;
    return temperedFrequency(midi, context.settings().tuning || DEFAULT_TUNING, keyDeviations(id, tonic)[midi % 12] ?? 0);
  };

  function render(): void {
    const { keyWidth, first, names, colors } = options();
    keysEl.dataset.colors = colors;
    const height = keyHeight(keyWidth);
    keysEl.style.height = `${height}px`;
    keys = layoutKeys(first, keyWidth, viewWidth(), height, shift);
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
    widthNote.textContent = text.inView.replace('{n}', String(keysInView(keyWidth, viewWidth())));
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
      } else if (action.type === 'scrollBy') {
        const limit = maxFirstIndex(options().keyWidth, viewWidth()) * options().keyWidth;
        const position = whiteIndex(options().first) * options().keyWidth;
        shift = Math.min(limit - position, Math.max(-position, shift - action.dx));
        render();
      } else {
        const { keyWidth } = options();
        const index = Math.min(maxFirstIndex(keyWidth, viewWidth()), Math.max(0, snapIndex(whiteIndex(options().first), shift, keyWidth)));
        shift = 0;
        change({ first: whiteMidi(index) });
        render();
      }
    }
  }

  const gestures = createGestures((x, y) => keyAt(x, y, keys), () => options().lock);
  const local = (event: PointerEvent): [number, number] => {
    const box = keysEl.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  // an unlocked touch sounds after HOLD_MS (or on lift), so a swipe stays silent
  const holds = new Map<number, number>();
  const stopHold = (id: number): void => {
    window.clearTimeout(holds.get(id));
    holds.delete(id);
  };
  // pinch (full screen only): two fingers change the key width; the keys do not sound meanwhile
  const pointers = new Map<number, [number, number]>();
  let pinch: { distance: number; width: number } | undefined;
  let pinched = false;
  const spread = (): number => {
    const [a, b] = [...pointers.values()];
    return Math.max(1, Math.hypot(a![0] - b![0], a![1] - b![1]));
  };
  function setWidth(width: number): void {
    const { keyWidth, first } = options();
    const next = Math.min(MAX_KEY_WIDTH, Math.max(MIN_KEY_WIDTH, Math.round(width)));
    if (next === keyWidth) return;
    // the keyboard stays centred: the white key in the middle of the view stays there
    const centre = whiteIndex(first) + viewWidth() / 2 / keyWidth;
    const index = Math.max(0, Math.round(centre - viewWidth() / 2 / next));
    shift = 0;
    change({ keyWidth: next, first: clampFirst(whiteMidi(index), next, viewWidth()) });
    render();
    refreshControls();
  }
  keysEl.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    keysEl.setPointerCapture(event.pointerId);
    void ensureSound();
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (root.classList.contains('kb-full') && pointers.size === 2) {
      releaseAll();
      for (const id of [...holds.keys()]) stopHold(id);
      pinch = { distance: spread(), width: options().keyWidth };
      pinched = true;
      return;
    }
    if (pinched) return;
    apply(gestures.down(event.pointerId, ...local(event)));
    if (!options().lock) holds.set(event.pointerId, window.setTimeout(() => { holds.delete(event.pointerId); apply(gestures.hold(event.pointerId)); }, HOLD_MS));
  });
  keysEl.addEventListener('pointermove', (event) => {
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pinch && pointers.size >= 2) {
      setWidth((pinch.width * spread()) / pinch.distance);
      return;
    }
    if (pinched) return;
    apply(gestures.move(event.pointerId, ...local(event)));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    keysEl.addEventListener(type, (event) => {
      stopHold(event.pointerId);
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = undefined;
      if (pointers.size === 0) pinched = false;
      if (pinched) return;
      apply(type === 'pointerup' ? gestures.up(event.pointerId) : gestures.cancel(event.pointerId));
    });
  }

  /** Every way a finger can disappear ends here, so no note can hang. */
  const releaseAll = (): void => {
    for (const id of [...holds.keys()]) stopHold(id);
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
    const { start, width } = barWindow(options().first, options().keyWidth, viewWidth());
    frame.setAttribute('x', String(start * WHITE_KEY_COUNT));
    frame.setAttribute('width', String(width * WHITE_KEY_COUNT));
  }
  const fromBar = (event: PointerEvent): void => {
    const box = rangeEl.getBoundingClientRect();
    shift = 0;
    change({ first: firstFromBar((event.clientX - box.left) / box.width, options().keyWidth, viewWidth()) });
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
  const widthNote = h('span', { class: 'muted small' });
  const colorSelect = h(
    'select',
    { onchange: (event) => { change({ colors: (event.target as HTMLSelectElement).value as KeyboardSettings['colors'] }); render(); } },
    ...KEY_COLORS.map((id) => h('option', { value: id }, text.colorChoices[id])),
  );
  const namesSwitch = h('input', { type: 'checkbox', onchange: (event) => { change({ names: (event.target as HTMLInputElement).checked }); render(); } });
  const widthSlider = h('input', {
    type: 'range',
    min: String(MIN_KEY_WIDTH),
    max: String(MAX_KEY_WIDTH),
    step: '1',
    'aria-label': text.width,
    oninput: (event) => {
      shift = 0;
      change({ keyWidth: Number((event.target as HTMLInputElement).value) });
      change({ first: clampFirst(options().first, options().keyWidth, viewWidth()) });
      render();
    },
  });
  const widthReset = h('button', {
    class: 'chip',
    onclick: () => {
      shift = 0;
      change({ keyWidth: DEFAULT_KEY_WIDTH });
      change({ first: clampFirst(options().first, options().keyWidth, viewWidth()) });
      refreshControls();
      render();
    },
  }, text.widthReset);
  const lockSwitch = h('input', { type: 'checkbox', onchange: (event) => { change({ lock: (event.target as HTMLInputElement).checked }); refreshControls(); } });
  const fastSwitch = h('input', {
    type: 'checkbox',
    onchange: (event) => {
      change({ fast: (event.target as HTMLInputElement).checked });
      releaseAll();
      started = undefined;
      void ensureSound();
    },
  });
  const temperamentLine = h('p', { class: 'muted small' });
  const closeButton = h('button', { class: 'chip', onclick: () => toggleSheet(false) }, text.close);
  const sheet = h(
    'div',
    { class: 'kb-sheet', hidden: '' },
    h('h2', {}, text.options),
    h('label', { class: 'row' }, h('span', {}, `${text.colors}:`), colorSelect),
    h('label', { class: 'row check' }, namesSwitch, h('span', {}, text.names)),
    h('label', { class: 'row' }, h('span', {}, `${text.width}:`), widthSlider),
    widthNote,
    h('div', { class: 'actions' }, widthReset),
    h('label', { class: 'row check' }, lockSwitch, h('span', {}, text.lockLabel)),
    h('p', { class: 'muted small' }, text.lockHint),
    h('label', { class: 'row check' }, fastSwitch, h('span', {}, text.fast)),
    h('p', { class: 'muted small' }, text.fastHint),
    temperamentLine,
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
  const lockButton = iconButton('lock', text.lock, () => { change({ lock: !options().lock }); refreshControls(); });
  const fullButton = iconButton('fullscreen', text.fullscreen, () => void goFull());
  const gearButton = iconButton('gear', text.options, () => toggleSheet());
  const fsLock = iconButton('lock', text.lock, () => { change({ lock: !options().lock }); refreshControls(); });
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
    shift = 0;
    const first = clampFirst(options().first, options().keyWidth, viewWidth());
    if (first !== options().first) change({ first });
    // in full screen, upright: the keys are few, so say that turning the phone gives more
    turnLine.hidden = !(full && window.innerHeight > window.innerWidth);
    render();
  }

  function refreshControls(): void {
    const o = options();
    for (const button of [lockButton, fsLock]) {
      button.replaceChildren(icon(o.lock ? 'lock' : 'unlock'));
      button.setAttribute('aria-pressed', String(o.lock));
      button.setAttribute('aria-label', o.lock ? text.unlock : text.lock);
      button.title = o.lock ? text.unlock : text.lock;
    }
    colorSelect.value = o.colors;
    (namesSwitch as HTMLInputElement).checked = o.names;
    (widthSlider as HTMLInputElement).value = String(o.keyWidth);
    (lockSwitch as HTMLInputElement).checked = o.lock;
    (fastSwitch as HTMLInputElement).checked = o.fast;
    const { id, tonic } = context.settings().temperament;
    temperamentLine.textContent = `${text.temperament}: ${it.temperament.names[id]}${anchorOf(id) === 'tonic' ? `, ${tonicName(tonic)}` : ''}`;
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
    h('header', { class: 'bar' }, back, h('h1', {}, text.title), h('div', { class: 'kb-actions' }, lockButton, fullButton, gearButton)),
    rangeEl,
    h('div', { class: 'kb-stage' }, keysEl),
    turnLine,
    sheet,
    h('div', { class: 'kb-fs-buttons' }, exitButton, h('div', { class: 'kb-fs-right' }, fsLock, fsGear)),
  );
  refreshControls();
  // the first drawing waits for the page to lay the element out
  requestAnimationFrame(() => {
    change({ first: clampFirst(options().first, options().keyWidth, viewWidth()) });
    render();
  });
  render();
  return root;
};
