/**
 * Solfeggio (rhythm reading): a rhythm with no pitches is written on one line. After a count-in of four beats the user
 * taps it on a big pad; the taps are drawn on a second line, in another colour. The rhythm goes round again, pass after
 * pass, until the user taps it right or stops. The page scrolls sideways with the playing position (sight reading), with
 * at least two bars ahead in view. The counting of the taps is `ear/rhythm.ts` (pure); here are only the clock and the page.
 */
import {
  BEATS_PER_BAR,
  DEFAULT_RHYTHM_BARS,
  MAX_RHYTHM_BARS,
  MIN_RHYTHM_BARS,
  expectedTaps,
  generateRhythm,
  graceSeconds,
  matchTaps,
  rhythmUnits,
  shortestGap,
  unitSeconds,
  type Rhythm,
  type TapMatch,
} from '../../ear';
import { playRhythm, stopPlayback } from '../audio';
import { recordAnswer } from '../progressStore';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { notationReady } from '../notation/render';
import { renderRhythm, type RhythmGeometry } from '../notation/rhythmRender';
import { THEME_CHANGED } from '../notation/view';
import { it } from '../strings.it';
import { tempoControl } from '../tempoControl';
import { settingsScreen } from './settings';

const COUNT_IN_BEATS = BEATS_PER_BAR;
/** The bars seen at once: the one being played and two ahead. */
const BARS_IN_VIEW = 3;
const MIN_BAR_WIDTH = 120;
/** Where the playing position stays in the view, as a share of its width. */
const LOOK_BEHIND = 0.05;
const SVG_NS = 'http://www.w3.org/2000/svg';

export const solfeggioScreen: Screen = (context) => {
  const text = it.solfeggio;
  let bars = DEFAULT_RHYTHM_BARS;
  let guide = false;
  let rhythm: Rhythm;
  let geometry: RhythmGeometry | undefined;
  /** The clock of a run: `performance.now()` at second 0 of the playback, the tempo it was started at, and the grace time. */
  let run: { startedAt: number; tempo: number; grace: number; passSeconds: number; pass: number; taps: number[]; shown: boolean } | undefined;
  let frame = 0;
  let attempts = 0;
  /** The first pass of the rhythm on the page has been recorded in the progress log (pressing "Suona" again does not count). */
  let recorded = false;
  let lastMatch: { match: TapMatch; taps: number[]; expected: number[] } | undefined;

  const scroller = h('div', { class: 'rhythm-scroll' });
  const sheet = h('div', { class: 'rhythm-sheet' });
  const playhead = h('div', { class: 'playhead', hidden: '' });
  const status = h('p', { class: 'solfeggio-status' });
  const result = h('p', {});
  scroller.append(sheet);
  sheet.append(playhead);
  const svgHost = h('div', {});
  sheet.prepend(svgHost);

  // ---- making a rhythm and drawing it
  function barWidthPx(): number {
    return Math.max(MIN_BAR_WIDTH, Math.floor((scroller.clientWidth || 360) / BARS_IN_VIEW));
  }

  async function draw(): Promise<void> {
    await notationReady();
    const ink = getComputedStyle(scroller).color;
    geometry = renderRhythm(svgHost, rhythm, barWidthPx(), ink);
    sheet.style.width = `${geometry.width}px`;
    sheet.style.height = `${geometry.height}px`;
    drawTaps();
  }

  function newRhythm(): void {
    stop();
    rhythm = generateRhythm({ bars, seed: Math.floor(Math.random() * 1_000_000) });
    attempts = 0;
    recorded = false;
    lastMatch = undefined;
    scroller.scrollLeft = 0;
    result.textContent = '';
    status.textContent = text.ready;
    void draw();
  }

  /** The taps of the last pass and what they matched, on the second line. */
  function drawTaps(live: readonly number[] = []): void {
    const svg = svgHost.querySelector('svg');
    if (!svg || !geometry) return;
    svg.querySelectorAll('.tap-mark').forEach((element) => element.remove());
    const style = getComputedStyle(document.documentElement);
    const accent = style.getPropertyValue('--accent').trim() || 'currentColor';
    const error = style.getPropertyValue('--error').trim() || 'red';
    const tempo = run?.tempo ?? context.settings().tempo;
    const toX = (seconds: number) => geometry!.xOf(seconds / unitSeconds(tempo));
    const mark = (x: number, color: string, filled: boolean) => {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('class', 'tap-mark');
      circle.setAttribute('cx', String(x));
      circle.setAttribute('cy', String(geometry!.tapsY));
      circle.setAttribute('r', '6');
      circle.setAttribute('fill', filled ? color : 'none');
      circle.setAttribute('stroke', color);
      circle.setAttribute('stroke-width', '2');
      svg.append(circle);
    };
    if (live.length > 0) {
      for (const tap of live) mark(toX(tap), accent, true);
      return;
    }
    if (!lastMatch) return;
    const { match, taps, expected } = lastMatch;
    match.answers.forEach((answer, index) => {
      if (answer === undefined) mark(toX(expected[index] as number), error, false); // a missed note
      else mark(toX(taps[answer.tap] as number), accent, true);
    });
    for (const index of match.extra) mark(toX(taps[index] as number), error, true); // a tap that was not asked for
  }

  // ---- running
  function stop(): void {
    stopPlayback();
    cancelAnimationFrame(frame);
    run = undefined;
    playhead.hidden = true;
    startButton.disabled = false;
    stopButton.disabled = true;
    listenButton.disabled = false;
  }

  async function start(): Promise<void> {
    stop();
    const tempo = context.settings().tempo;
    const beatSeconds = 60 / tempo;
    const passSeconds = rhythmUnits(rhythm) * unitSeconds(tempo);
    const grace = graceSeconds(shortestGap(rhythm, tempo));
    attempts = 0;
    lastMatch = undefined;
    result.textContent = '';
    startButton.disabled = true;
    stopButton.disabled = false;
    listenButton.disabled = true;
    const { startedAt } = await playRhythm(
      {
        beatSeconds,
        countInBeats: COUNT_IN_BEATS,
        passSeconds,
        beatsPerBar: BEATS_PER_BAR,
        metronome: true,
        guideTimes: guide ? expectedTaps(rhythm, tempo) : [],
        loop: true,
      },
      context.settings().sound,
    );
    run = { startedAt, tempo, grace, passSeconds, pass: 0, taps: [], shown: false };
    playhead.hidden = false;
    drawTaps();
    frame = requestAnimationFrame(tick);
  }

  async function listen(): Promise<void> {
    stop();
    const tempo = context.settings().tempo;
    startButton.disabled = true;
    stopButton.disabled = false;
    listenButton.disabled = true;
    status.textContent = text.listening;
    await playRhythm(
      {
        beatSeconds: 60 / tempo,
        countInBeats: COUNT_IN_BEATS,
        passSeconds: rhythmUnits(rhythm) * unitSeconds(tempo),
        beatsPerBar: BEATS_PER_BAR,
        metronome: true,
        guideTimes: expectedTaps(rhythm, tempo),
        loop: false,
      },
      context.settings().sound,
      () => {
        stop();
        status.textContent = text.ready;
      },
    );
  }

  /** The seconds from the start of the current pass to now (negative during the count-in), and the taps of the pass. */
  function tick(): void {
    if (!run || !geometry) return;
    const now = (performance.now() - run.startedAt) / 1000;
    const countIn = (COUNT_IN_BEATS * 60) / run.tempo;
    const inPass = now - countIn;
    // the pass a time belongs to: the first note's early taps belong to the pass they lead into
    const pass = Math.floor((inPass + run.grace) / run.passSeconds);
    if (inPass + run.grace < 0) {
      const beat = Math.min(COUNT_IN_BEATS, Math.floor(now / (60 / run.tempo)) + 1);
      status.textContent = `${text.countIn} ${Math.max(1, beat)}`;
      scroller.scrollLeft = 0;
      placePlayhead(0);
    } else {
      if (pass > run.pass) endPass();
      if (!run) return;
      status.textContent = `${text.attempt} ${run.pass + 1}`;
      const seconds = inPass - run.pass * run.passSeconds;
      const x = placePlayhead(seconds / unitSeconds(run.tempo));
      scroller.scrollLeft = Math.max(0, x - LOOK_BEHIND * scroller.clientWidth);
    }
    frame = requestAnimationFrame(tick);
  }

  function placePlayhead(units: number): number {
    const x = geometry!.xOf(Math.max(0, Math.min(units, rhythmUnits(rhythm))));
    playhead.style.left = `${x}px`;
    return x;
  }

  /** Called when a pass is over: judges its taps; stops if they were right. */
  function endPass(): void {
    if (!run) return;
    const expected = expectedTaps(rhythm, run.tempo);
    const match = matchTaps(expected, run.taps, run.grace);
    attempts++;
    lastMatch = { match, taps: run.taps, expected };
    const done = match.right;
    if (!recorded) {
      // only the first pass of a rhythm counts
      recorded = true;
      const missedTaps = match.answers.filter((answer) => answer === undefined).length;
      const hit = expected.length - missedTaps;
      const score = expected.length === 0 ? 0 : Math.max(0, Math.round((100 * (hit - match.extra.length)) / expected.length));
      recordAnswer({ skill: 'solfeggio', score, passed: done, errors: [...(missedTaps > 0 ? ['missed'] : []), ...(match.extra.length > 0 ? ['extra'] : [])] });
    }
    run.pass += 1;
    run.taps = [];
    drawTaps();
    if (done) {
      result.textContent = `${text.right} (${text.attempt} ${attempts})`;
      result.className = 'passed';
      stop();
      status.textContent = text.ready;
      return;
    }
    const missed = match.answers.filter((answer) => answer === undefined).length;
    result.className = 'failed';
    result.textContent = `${text.again}: ${text.missed} ${missed}, ${text.extra} ${match.extra.length}`;
  }

  // ---- the pad
  function tapped(event: PointerEvent): void {
    event.preventDefault();
    if (!run) return;
    const now = (event.timeStamp - run.startedAt - context.settings().tapOffset) / 1000;
    const countIn = (COUNT_IN_BEATS * 60) / run.tempo;
    const inPass = now - countIn;
    if (inPass + run.grace < 0) return; // during the count-in
    const pass = Math.floor((inPass + run.grace) / run.passSeconds);
    if (pass < run.pass) return;
    if (pass > run.pass) endPass();
    if (!run) return;
    if (run.taps.length === 0) lastMatch = undefined; // the first tap of a new pass clears the marks of the last one
    run.taps.push(inPass - run.pass * run.passSeconds);
    drawTaps(run.taps);
  }

  const pad = h('button', { class: 'tap-pad', type: 'button' }, text.pad);
  pad.addEventListener('pointerdown', tapped);
  // the colour follows the finger exactly: `:active` lingers for a moment after the finger is lifted
  pad.addEventListener('pointerdown', () => pad.classList.add('down'));
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(type, () => pad.classList.remove('down'));

  // ---- controls
  const startButton = h('button', { class: 'primary', onclick: () => void start() }, `▶ ${text.start}`);
  const stopButton = h('button', { class: 'chip', onclick: () => { stop(); status.textContent = text.ready; }, disabled: '' }, `■ ${it.exercise.stop}`);
  const listenButton = h('button', { class: 'chip', onclick: () => void listen() }, `♪ ${text.listen}`);
  const newButton = h('button', { class: 'chip', onclick: newRhythm }, text.newRhythm);

  const barsSelect = h(
    'select',
    {
      onchange: (event) => {
        bars = Number((event.target as HTMLSelectElement).value);
        newRhythm();
      },
    },
    ...Array.from({ length: MAX_RHYTHM_BARS - MIN_RHYTHM_BARS + 1 }, (_, i) => {
      const value = MIN_RHYTHM_BARS + i;
      return h('option', { value: String(value) }, `${value} ${text.bars}`);
    }),
  );
  barsSelect.value = String(bars);
  const guideBox = h('input', { type: 'checkbox', onchange: (event) => { guide = (event.target as HTMLInputElement).checked; } });
  const row = (label: string, control: HTMLElement) => h('label', { class: 'row wide' }, h('span', {}, label), control);

  // redraw when the width or the theme changes
  new ResizeObserver(() => {
    if (geometry && barWidthPx() !== geometry.barWidth) void draw();
  }).observe(scroller);
  document.addEventListener(THEME_CHANGED, () => void draw());

  newRhythm();
  return h(
    'main',
    { class: 'screen solfeggio' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stop(); context.back(); } }, icon('arrowLeft')),
      h('h1', {}, text.title),
      h('button', { class: 'back gear', 'aria-label': it.exercise.openSettings, onclick: () => context.open(settingsScreen) }, icon('gear')),
    ),
    h('details', { class: 'card' }, h('summary', {}, text.setup), row(text.barsLabel, barsSelect), row(text.guide, guideBox)),
    h('div', { class: 'actions' }, newButton),
    h('section', { class: 'card' }, scroller, status, result),
    h('div', { class: 'chips play' }, startButton, stopButton, listenButton),
    tempoControl(context),
    h('p', { class: 'muted small' }, text.hint),
    pad,
  );
};

