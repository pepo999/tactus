/**
 * "Tastiera": an on-screen piano keyboard that plays with the global sound and the temperament. A key sounds while the finger is
 * down and is released on lift (own voices, `keyboardOn` / `keyDown` / `keyUp` in `audio.ts`). Placement and hit testing are pure
 * (`keyboard/layout.ts`), the fingers are a small state machine (`keyboard/gestures.ts`): a touch sounds at once, several fingers
 * play chords, a sliding finger a glissando. Nothing scrolls by touch: only the range bar moves the visible part. The normal view
 * has a fixed key width, full screen its own saved width changed with "-" / "+".
 */
import { DEFAULT_TUNING, KEY_COLORS, KEY_WIDTH_STEP, MAX_KEY_WIDTH, MIN_KEY_WIDTH, isBlackKey, keyDeviations, temperedFrequency, type KeyboardSettings } from '../../core';
import { allKeysUp, isMetronomeRunning, keyDown, keyUp, keyboardOff, keyboardOn, stopPlayback } from '../audio';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { createGestures, type GestureAction } from '../keyboard/gestures';
import { WHITE_KEY_COUNT, keyHeight, barWindow, clampFirst, firstFromBar, keyAt, layoutKeys, whiteIndex, whiteMidi, type KeyBox } from '../keyboard/layout';
import { noteLabel } from '../noteLabel';
import { presetPicker, soundControls } from '../soundControls';
import { temperamentControl } from '../temperamentControl';
import { pageButtons } from '../pageButtons';
import { it } from '../strings.it';

const SVG_NS = 'http://www.w3.org/2000/svg';

export const keyboardScreen: Screen = (context: AppContext) => {
  const text = it.keyboard;
  const options = (): KeyboardSettings => context.settings().keyboard;
  const change = (next: Partial<KeyboardSettings>): void => context.update({ keyboard: { ...options(), ...next } });

  // a long-lived note must not be cut by something else: stop the other music, but let a running metronome go on under the keys
  if (!isMetronomeRunning()) stopPlayback();
  let started: Promise<void> | undefined;
  const ensureSound = (): Promise<void> => (started ??= keyboardOn(context.settings().sound));
  void ensureSound();

  // ---- the keys
  let keys: KeyBox[] = [];
  /** The width of a white key: the saved one (the keyboard is always shown full screen). */
  const keyWidth = (): number => options().fullKeyWidth;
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
        // coloured first: a key must look pressed even if the sound fails
        mark(action.midi, true);
        keyDown(action.midi, frequencyOf(action.midi));
      } else if (action.type === 'release') {
        mark(action.midi, false);
        keyUp(action.midi);
      }
    }
  }

  const gestures = createGestures((x, y) => keyAt(x, y, keys));
  /** The phone held upright: the keyboard is drawn turned a quarter turn clockwise (see `.kb-rot`), so its x runs down the screen. */
  const turned = (): boolean => window.innerHeight > window.innerWidth;
  const local = (event: PointerEvent): [number, number] => {
    const box = keysEl.getBoundingClientRect();
    return turned() ? [event.clientY - box.top, box.right - event.clientX] : [event.clientX - box.left, event.clientY - box.top];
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
    const share = turned() ? (event.clientY - box.top) / box.height : (event.clientX - box.left) / box.width;
    change({ first: firstFromBar(share, keyWidth(), viewWidth()) });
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
  const sounds = soundControls(context);
  const closeButton = h('button', { class: 'chip', type: 'button', onclick: () => toggleSheet(false) }, text.close);
  const footer = h('div', { class: 'kb-sheet-foot' }, closeButton);
  const sheet = h(
    'div',
    { class: 'kb-sheet', hidden: '' },
    h('div', { class: 'bar kb-sheet-title' }, h('h2', {}, text.options), pageButtons(context, { help: () => ({ id: 'keyboard', title: text.title }), settings: false })),
    h('label', { class: 'row' }, h('span', {}, `${text.colors}:`), colorSelect),
    h('label', { class: 'row check' }, namesSwitch, h('span', {}, text.names)),
    h('section', { class: 'kb-sound' }, temperamentControl(context, () => { refreshControls(); render(); })),
    h('section', { class: 'kb-sound' }, ...sounds.volume),
    h('section', { class: 'kb-sound' }, ...sounds.synth),
    // the close button stays at the bottom of the sheet, in view while the sheet scrolls
    footer,
  );
  function toggleSheet(open = sheet.hidden): void {
    if (open) releaseAll();
    sheet.hidden = !open;
    refreshControls();
  }

  // ---- the buttons, over the keys at the top
  const iconButton = (name: Parameters<typeof icon>[0], label: string, onclick: () => void): HTMLButtonElement =>
    h('button', { class: 'tool kb-button', 'aria-label': label, title: label, onclick }, icon(name));
  const gearButton = iconButton('gear', text.options, () => toggleSheet());
  const textButton = (label: string, aria: string, onclick: () => void): HTMLButtonElement =>
    h('button', { class: 'tool kb-button kb-size', 'aria-label': aria, title: aria, onclick }, label);
  const narrower = textButton('−', text.narrower, () => setFullWidth(options().fullKeyWidth - KEY_WIDTH_STEP));
  const wider = textButton('+', text.wider, () => setFullWidth(options().fullKeyWidth + KEY_WIDTH_STEP));

  // the sound in use between two arrows that go round all of them; a tap on the name opens the list
  const picker = presetPicker(context, () => {
    releaseAll();
    refreshControls();
  });
  const preset = h('div', { class: 'kb-preset' }, iconButton('chevronLeft', text.previousSound, () => picker.step(-1)), picker.select, iconButton('chevronRight', text.nextSound, () => picker.step(1)));

  // ---- the screen: the page covers the viewport (no browser full screen, so the system back button is the app's own back).
  // Held upright the keyboard is drawn turned sideways inside `.kb-rot`, held sideways it is drawn as it is; the options sheet is never turned.
  const root = h('main', { class: 'screen kb-screen kb-full' });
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

  /** Gives back the screen lock. */
  async function endFull(): Promise<void> {
    const lock = wake;
    wake = undefined;
    if (lock) await lock.release();
  }

  function afterResize(): void {
    const first = clampFirst(options().first, keyWidth(), viewWidth());
    if (first !== options().first) change({ first });
    render();
  }

  function refreshControls(): void {
    const o = options();
    narrower.toggleAttribute('disabled', o.fullKeyWidth <= MIN_KEY_WIDTH);
    wider.toggleAttribute('disabled', o.fullKeyWidth >= MAX_KEY_WIDTH);
    colorSelect.value = o.colors;
    (namesSwitch as HTMLInputElement).checked = o.names;
    sounds.refresh();
    picker.show();
    gearButton.setAttribute('aria-expanded', String(!sheet.hidden));
  }

  // ---- leaving: nothing may keep sounding
  const onHidden = (): void => {
    if (document.hidden) releaseAll();
    else void holdScreenOn();
  };
  const onResize = (): void => afterResize();
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('blur', releaseAll);
  window.addEventListener('resize', onResize);
  // the way out, at the top left as on every other page; the system back button clicks it too (a phone with only a swipe would sound a key)
  const back = h('button', {
    class: 'tool kb-button back',
    type: 'button',
    'aria-label': text.back,
    title: text.back,
    onclick: () => {
      releaseAll();
      keyboardOff();
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('resize', onResize);
      void endFull();
      context.back();
    },
  }, icon('arrowLeft'));

  root.append(
    h(
      'div',
      { class: 'kb-rot' },
      rangeEl,
      h('div', { class: 'kb-stage' }, keysEl),
    ),
    // the buttons are never turned: they sit at the top right of the real screen, as on every other page
    h('header', { class: 'kb-fs-buttons' }, back, h('div', { class: 'kb-fs-right' }, preset, narrower, wider, gearButton)),
    sheet,
  );
  refreshControls();
  // the first drawing waits for the page to lay the element out
  requestAnimationFrame(() => {
    change({ first: clampFirst(options().first, keyWidth(), viewWidth()) });
    render();
    void holdScreenOn();
  });
  render();
  return root;
};
