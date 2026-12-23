/**
 * The metronome: a tempo, and two independent switches, the click and the flash of the screen. Also the sound of the
 * click, the beats of a bar, a subdivision and whether the first beat of the bar is accented. The ticks come from the
 * audio clock (`startMetronome`); the page only shows them (the dots of the bar, the flash). Settings are saved.
 */
import { MAX_BEATS_PER_BAR, tapTempo, METRONOME_VOICES, MIN_BEATS_PER_BAR, SUBDIVISIONS, clampBeatsPerBar, type MetronomeSettings } from '../../core';
import { isMetronomeRunning, previewClick, startMetronome, stopPlayback, type MetronomeTick } from '../audio';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { pageButtons } from '../pageButtons';
import { it } from '../strings.it';
import { tempoControl } from '../tempoControl';

/**
 * The flash layer and the ticks outlive the screen: with "keep playing" the metronome goes on when the page is left, and the
 * flash must still be seen (it is on the body, not inside the page), and a page opened again shows the beat at once.
 */
let flashLayer: HTMLElement | undefined;
let sink: ((tick: MetronomeTick) => void) | undefined;

function heard(tick: MetronomeTick): void {
  if (tick.flash) {
    flashLayer ??= document.body.appendChild(h('div', { class: 'metronome-flash', 'aria-hidden': 'true' }));
    flashLayer.animate([{ opacity: tick.kind === 'bar' ? 0.75 : 0.45 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' });
  }
  sink?.(tick);
}

export const metronomeScreen: Screen = (context) => {
  const text = it.metronome;
  const settings = () => context.settings().metronome;
  const change = (part: Partial<MetronomeSettings>) => context.update({ metronome: { ...settings(), ...part } });
  let running = isMetronomeRunning();
  const taps: number[] = [];

  const dots = h('div', { class: 'metronome-dots', 'aria-hidden': 'true' });

  function drawDots(active = -1): void {
    const beats = settings().beatsPerBar;
    if (dots.children.length !== beats) {
      dots.replaceChildren(...Array.from({ length: beats }, (_, index) => h('span', { class: index === 0 && settings().accentFirst ? 'dot first' : 'dot' })));
    }
    Array.from(dots.children).forEach((dot, index) => {
      dot.classList.toggle('on', index === active);
      dot.classList.toggle('first', index === 0 && settings().accentFirst);
    });
  }

  sink = (tick) => {
    if (running && tick.sub === 0) drawDots(tick.beat);
  };

  const startButton = h('button', { class: 'primary big', onclick: () => (running ? stop() : void start()) });
  function label(): void {
    startButton.textContent = running ? text.stop : text.start;
  }
  async function start(): Promise<void> {
    running = true;
    label();
    drawDots(-1);
    await startMetronome(settings, heard);
  }
  function stop(): void {
    running = false;
    stopPlayback();
    label();
    drawDots(-1);
  }
  /** The bar changed: the metronome starts again so the count begins on the first beat. */
  function restartIfRunning(): void {
    if (running) void start();
    else drawDots(-1);
  }

  const checkbox = (labelText: string, get: () => boolean, set: (value: boolean) => void) => {
    const box = h('input', { type: 'checkbox', onchange: () => set(box.checked) });
    box.checked = get();
    return h('label', { class: 'row check' }, box, h('span', {}, labelText));
  };
  const select = (labelText: string, values: readonly string[], name: (value: string) => string, get: () => string, set: (value: string) => void) => {
    const element = h('select', { onchange: () => set(element.value) }, ...values.map((value) => h('option', { value }, name(value))));
    element.value = get();
    return h('label', { class: 'row' }, h('span', {}, `${labelText}:`), element);
  };

  const beatsInput = h('input', { type: 'number', min: String(MIN_BEATS_PER_BAR), max: String(MAX_BEATS_PER_BAR), step: '1', inputmode: 'numeric', class: 'tempo-input', 'aria-label': text.beats });
  beatsInput.value = String(settings().beatsPerBar);
  beatsInput.addEventListener('change', () => {
    const beats = clampBeatsPerBar(Number(beatsInput.value));
    beatsInput.value = String(beats);
    change({ beatsPerBar: beats });
    restartIfRunning();
  });

  /** A big pad to tap the tempo on (the pointer-down time, not the click, so it answers at once). */
  const tapPad = h('button', {
    class: 'metro-tap',
    onpointerdown: () => {
      taps.push(performance.now() / 1000);
      if (taps.length > 12) taps.shift();
      const bpm = tapTempo(taps);
      if (bpm !== undefined && bpm !== settings().bpm) change({ bpm });
    },
  }, text.tap);
  tapPad.append(h('small', {}, text.tapHint));

  label();
  drawDots(-1);

  return h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { if (!settings().keepPlaying) stop(); context.back(); } }, icon('arrowLeft')),
      h('h1', {}, text.title),
      pageButtons(context, { help: () => ({ id: 'metronome', title: text.title }), settings: false }),
    ),
    h('section', { class: 'card metronome-main' }, tempoControl(context, { get: () => settings().bpm, set: (bpm) => change({ bpm }) }), dots, h('div', { class: 'actions' }, startButton)),
    tapPad,
    h(
      'section',
      { class: 'card' },
      checkbox(text.sound, () => settings().sound, (sound) => change({ sound })),
      checkbox(text.flash, () => settings().flash, (flash) => change({ flash })),
      h('p', { class: 'muted small' }, text.flashHint),
      checkbox(text.keepPlaying, () => settings().keepPlaying, (keepPlaying) => change({ keepPlaying })),
    ),
    h(
      'section',
      { class: 'card' },
      h('label', { class: 'row' }, h('span', {}, `${text.beats}:`), beatsInput),
      select(text.subdivision, SUBDIVISIONS.map(String), (value) => text.subdivisions[Number(value)] ?? value, () => String(settings().subdivision), (value) => {
        change({ subdivision: Number(value) as MetronomeSettings['subdivision'] });
        restartIfRunning();
      }),
      checkbox(text.accent, () => settings().accentFirst, (accentFirst) => {
        change({ accentFirst });
        drawDots(-1);
      }),
      h('p', { class: 'muted small' }, text.restartHint),
    ),
    h(
      'section',
      { class: 'card' },
      select(text.voice, METRONOME_VOICES, (value) => text.voices[value] ?? value, () => settings().voice, (voice) => {
        change({ voice: voice as MetronomeSettings['voice'] });
        void previewClick(voice as MetronomeSettings['voice']);
      }),
    ),
  );
};
