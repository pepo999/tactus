/**
 * "Accordatore": listens through the microphone, finds the note and shows it with its frequency and a needle (cents off the
 * exact note). The reference A4 is the one of the settings, so every note follows the tuning in use. With "Colori" on the
 * background of the instrument takes the colour the user chose for the note heard. The pitch work is pure (`core/tuner.ts`).
 */
import { createSmoother, detectPitch, IN_TUNE_CENTS, noteOfFrequency, textOn, DEFAULT_NOTE_COLORS, type NoteReading, type TunerSettings } from '../../core';
import { resetAudio, stopPlayback } from '../audio';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { startMicrophone, type Microphone, type MicrophoneError } from '../microphone';
import { it } from '../strings.it';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** The needle turns this far each side for 50 cents. */
const NEEDLE_DEGREES = 60;
/** Readings less clear than this are ignored. */
const MIN_CLARITY = 0.8;
const MAX_RESTARTS = 3;

function svg(name: string, attrs: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  return element;
}

/** A point on the gauge: `cents` -50..50 at `radius` from the pivot (100, 110). */
function gaugePoint(cents: number, radius: number): [number, number] {
  const angle = ((cents / 50) * NEEDLE_DEGREES * Math.PI) / 180;
  return [100 + radius * Math.sin(angle), 110 - radius * Math.cos(angle)];
}

export const tunerScreen: Screen = (context) => {
  const text = it.tuner;
  const settings = (): TunerSettings => context.settings().tuner;
  let microphone: Microphone | undefined;
  let heard: NoteReading | undefined;
  const smoother = createSmoother();

  // ---- the instrument
  const noteName = h('div', { class: 'tuner-note' }, '–');
  const frequencyLine = h('div', { class: 'tuner-hz' }, text.waiting);
  const centsLine = h('div', { class: 'tuner-cents' });
  const needle = svg('line', { x1: 100, y1: 110, x2: 100, y2: 22, class: 'tuner-needle' });
  const gauge = svg('svg', { viewBox: '0 0 200 120', class: 'tuner-gauge', role: 'img', 'aria-hidden': 'true' });
  const [zoneLeft, zoneTop] = gaugePoint(-IN_TUNE_CENTS, 92);
  const [zoneRight, zoneTopRight] = gaugePoint(IN_TUNE_CENTS, 92);
  gauge.append(svg('path', { d: `M ${gaugePoint(-50, 92).join(' ')} A 92 92 0 0 1 ${gaugePoint(50, 92).join(' ')}`, class: 'tuner-arc' }));
  gauge.append(svg('path', { d: `M ${zoneLeft} ${zoneTop} A 92 92 0 0 1 ${zoneRight} ${zoneTopRight}`, class: 'tuner-zone' }));
  for (const mark of [-50, -25, 0, 25, 50]) {
    const [x1, y1] = gaugePoint(mark, 80);
    const [x2, y2] = gaugePoint(mark, 92);
    gauge.append(svg('line', { x1, y1, x2, y2, class: mark === 0 ? 'tuner-tick centre' : 'tuner-tick' }));
  }
  gauge.append(needle, svg('circle', { cx: 100, cy: 110, r: 5, class: 'tuner-pivot' }));
  const meter = h('div', { class: 'tuner-meter' }, noteName, gauge, centsLine, frequencyLine);

  function showNote(reading: NoteReading | undefined, frequency?: number): void {
    heard = reading;
    if (!reading || frequency === undefined) {
      noteName.textContent = '–';
      frequencyLine.textContent = microphone ? text.waiting : '';
      centsLine.textContent = '';
      needle.style.transform = 'rotate(0deg)';
      meter.classList.remove('in-tune');
      colour(undefined);
      return;
    }
    noteName.textContent = `${text.noteNames[reading.pitchClass]}${reading.octave}`;
    frequencyLine.textContent = `${frequency.toFixed(1)} Hz · ${text.target} ${reading.targetHz.toFixed(1)} Hz`;
    const cents = Math.round(reading.cents);
    const inTune = Math.abs(reading.cents) <= IN_TUNE_CENTS;
    centsLine.textContent = inTune ? text.inTune : `${cents > 0 ? '+' : ''}${cents} ${text.cents} · ${cents > 0 ? text.sharp : text.flat}`;
    needle.style.transform = `rotate(${(Math.max(-50, Math.min(50, reading.cents)) / 50) * NEEDLE_DEGREES}deg)`;
    meter.classList.toggle('in-tune', inTune);
    colour(reading.pitchClass);
  }

  /** With "Colori" on the background of the instrument is the colour of the note heard; otherwise the usual card. */
  function colour(pitchClass: number | undefined): void {
    if (!settings().colors || pitchClass === undefined) {
      meter.style.background = '';
      meter.style.color = '';
      return;
    }
    const color = settings().noteColors[pitchClass] ?? DEFAULT_NOTE_COLORS[pitchClass] ?? '#888888';
    meter.style.background = color;
    meter.style.color = textOn(color);
  }

  // ---- listening
  const message = h('p', { class: 'muted small' });
  const startButton = h('button', { class: 'primary big', onclick: () => (microphone ? stop() : void start()) }, text.start);

  /** How many times in a row the input has been opened again because it went dead. */
  let restarts = 0;

  async function start(): Promise<void> {
    stopPlayback(); // the app's own sound would be heard by the microphone
    startButton.disabled = true;
    message.textContent = '';
    try {
      microphone = await startMicrophone((samples, sampleRate) => {
        const reading = detectPitch(samples, sampleRate);
        const frequency = smoother.push(reading && reading.clarity >= MIN_CLARITY ? reading.frequency : undefined);
        if (frequency !== undefined) restarts = 0;
        showNote(frequency === undefined ? undefined : noteOfFrequency(frequency, context.settings().tuning), frequency);
      }, () => {
        // the phone silenced the input: open it again (a few times), then say so
        microphone?.stop();
        microphone = undefined;
        if (restarts < MAX_RESTARTS) {
          restarts++;
          void start();
        } else {
          stop();
          message.textContent = text.stalled;
        }
      });
      startButton.textContent = text.stop;
      showNote(undefined);
    } catch (error) {
      const kind = (typeof error === 'string' ? error : 'failed') as MicrophoneError;
      message.textContent = kind === 'unsupported' ? text.noMicrophone : kind === 'denied' ? text.denied : text.failed;
    } finally {
      startButton.disabled = false;
    }
  }

  /** Set once the microphone has been open: leaving the page then reloads the app (see the back button). */
  let usedMicrophone = false;

  function stop(): void {
    if (microphone) {
      usedMicrophone = true;
      microphone.stop();
      // the microphone puts a phone's audio in a call-like mode that the output keeps afterwards: build the output again
      void resetAudio();
    }
    microphone = undefined;
    startButton.textContent = text.start;
    showNote(undefined);
  }

  // leaving the page (or the app going to the background for good) releases the microphone
  const stopWhenHidden = (): void => {
    if (document.hidden && microphone) stop();
  };
  document.addEventListener('visibilitychange', stopWhenHidden);

  // ---- the colours
  const colorsSwitch = h('input', {
    type: 'checkbox',
    onchange: (event) => {
      context.update({ tuner: { ...settings(), colors: (event.target as HTMLInputElement).checked } });
      refresh();
      colour(heard?.pitchClass);
    },
  });
  const pickers = DEFAULT_NOTE_COLORS.map((_, pitchClass) => {
    const input = h('input', { type: 'color', 'aria-label': text.noteNames[pitchClass] ?? '' });
    // while the colour is being chosen the instrument follows it; it is saved when the choice is made
    input.addEventListener('input', () => {
      if (heard?.pitchClass === pitchClass) {
        meter.style.background = input.value;
        meter.style.color = textOn(input.value);
      }
    });
    input.addEventListener('change', () => {
      context.update({ tuner: { ...settings(), noteColors: settings().noteColors.map((c, i) => (i === pitchClass ? input.value : c)) } });
      colour(heard?.pitchClass);
    });
    return h('label', { class: 'tuner-swatch' }, h('span', { class: 'small' }, text.noteNames[pitchClass] ?? ''), input);
  });
  const palette = h('div', { class: 'tuner-palette' }, ...pickers.map((label) => label));
  const resetColors = h('button', {
    class: 'chip',
    onclick: () => {
      context.update({ tuner: { ...settings(), noteColors: DEFAULT_NOTE_COLORS } });
      refresh();
    },
  }, text.resetColors);
  const colorsBody = h('div', {}, h('p', { class: 'muted small' }, text.colorsHint), palette, h('div', { class: 'actions' }, resetColors));

  function refresh(): void {
    (colorsSwitch as HTMLInputElement).checked = settings().colors;
    colorsBody.hidden = !settings().colors;
    pickers.forEach((label, pitchClass) => ((label.querySelector('input') as HTMLInputElement).value = settings().noteColors[pitchClass] ?? '#888888'));
  }
  refresh();

  const referenceLine = h('p', { class: 'muted small' });
  const showReference = (): void => {
    referenceLine.textContent = `${text.reference} ${context.settings().tuning} Hz. ${text.referenceHint}`;
  };
  showReference();

  return h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => {
        stop();
        document.removeEventListener('visibilitychange', stopWhenHidden);
        // Bluetooth earphones stay in their call mode for the app's sound until the app is restarted (owner's tests: a new audio
        // context, even at a fixed sample rate, did not help), so the app starts again, on the home page.
        if (usedMicrophone) {
          history.replaceState(null, '', location.pathname + location.search);
          location.reload();
          return;
        }
        context.back();
      } }, icon('arrowLeft')),
      h('h1', {}, text.title),
    ),
    h('section', { class: 'card' }, meter, h('div', { class: 'actions' }, startButton), message, referenceLine),
    h('section', { class: 'card' }, h('label', { class: 'row check' }, colorsSwitch, h('span', {}, text.colors)), colorsBody),
  );
};
