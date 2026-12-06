/**
 * Solfeggio (rhythm reading): a rhythm with no pitches is written on one line. After a count-in of four beats the user
 * taps it on a big pad; the taps are drawn on a second line, in another colour. The rhythm is played once: at its end the
 * playback stops and the taps are judged (owner's decision: no repetition). The page scrolls sideways with the playing position (sight reading), with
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
  scoreTaps,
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
/** A tap counts for the average lateness if it is within this of a note; the lateness is only shown from this many ms. */
const MAX_DRIFT_SECONDS = 0.35;
const MIN_DRIFT_MS = 25;
const SVG_NS = 'http://www.w3.org/2000/svg';

export const solfeggioScreen: Screen = (context) => {
  const text = it.solfeggio;
  let bars = DEFAULT_RHYTHM_BARS;
  let guide = false;
  let rhythm: Rhythm;
  let geometry: RhythmGeometry | undefined;
  /** The clock of a run: `performance.now()` at second 0 of the playback, the tempo it was started at, and the grace time. */
  let run: { startedAt: number; tempo: number; grace: number; passSeconds: number; taps: number[] } | undefined;
  let frame = 0;
  /** The first pass of the rhythm on the page has been recorded in the progress log (pressing "Suona" again does not count). */
  let recorded = false;
  let lastMatch: { match: TapMatch; taps: number[]; expected: number[] } | undefined;

  const scroller = h('div', { class: 'rhythm-scroll' });
  const sheet = h('div', { class: 'rhythm-sheet' });
  const playhead = h('div', { class: 'playhead', hidden: '' });
  const status = h('p', { class: 'solfeggio-status' });
  const result = h('p', {});
  const drift = h('p', { class: 'drift' });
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
    recorded = false;
    lastMatch = undefined;
    scroller.scrollLeft = 0;
    result.textContent = '';
    drift.replaceChildren();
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
    lastMatch = undefined;
    result.textContent = '';
    drift.replaceChildren();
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
        loop: false,
      },
      context.settings().sound,
    );
    run = { startedAt, tempo, grace, passSeconds, taps: [] };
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

  /** The clock: the count-in, then the rhythm; at its end (plus the grace time for the last tap) the taps are judged. */
  function tick(): void {
    if (!run || !geometry) return;
    const now = (performance.now() - run.startedAt) / 1000;
    const countIn = (COUNT_IN_BEATS * 60) / run.tempo;
    const inPass = now - countIn;
    if (inPass + run.grace < 0) {
      const beat = Math.min(COUNT_IN_BEATS, Math.floor(now / (60 / run.tempo)) + 1);
      status.textContent = `${text.countIn} ${Math.max(1, beat)}`;
      scroller.scrollLeft = 0;
      placePlayhead(0);
    } else {
      if (inPass >= run.passSeconds + run.grace) {
        finish();
        return;
      }
      status.textContent = text.tapNow;
      const x = placePlayhead(inPass / unitSeconds(run.tempo));
      scroller.scrollLeft = Math.max(0, x - LOOK_BEHIND * scroller.clientWidth);
    }
    frame = requestAnimationFrame(tick);
  }

  function placePlayhead(units: number): number {
    const x = geometry!.xOf(Math.max(0, Math.min(units, rhythmUnits(rhythm))));
    playhead.style.left = `${x}px`;
    return x;
  }

  /** Called when the rhythm is over: judges the taps, shows the result and stops. */
  function finish(): void {
    if (!run) return;
    const expected = expectedTaps(rhythm, run.tempo);
    const match = matchTaps(expected, run.taps, run.grace);
    lastMatch = { match, taps: run.taps, expected };
    const graded = scoreTaps(match, run.grace);
    const missed = match.answers.filter((answer) => answer === undefined).length;
    if (!recorded) {
      // only the first time a rhythm is played counts
      recorded = true;
      recordAnswer({ skill: 'solfeggio', score: graded.score, passed: graded.passed, errorMs: graded.meanErrorMs, shortest: Math.min(...rhythm.bars.flat().map((event) => event.units)), errors: [...(missed > 0 ? ['missed'] : []), ...(match.extra.length > 0 ? ['extra'] : [])] });
    }
    stop();
    drawTaps();
    status.textContent = text.ready;
    result.className = graded.passed ? 'passed' : 'failed';
    const detail = `${graded.score}/100 · ${text.meanError} ${graded.meanErrorMs} ms`;
    result.textContent = graded.passed ? `${text.right} ${detail}` : `${text.again}: ${text.missed} ${missed}, ${text.extra} ${match.extra.length} · ${detail}`;
    showDrift(expected, lastMatch.taps);
  }

  /** The typical lateness of the taps (the median over the notes, each with the tap nearest to it), and a button to take it away with the tap offset. */
  function showDrift(expected: readonly number[], taps: readonly number[]): void {
    drift.replaceChildren();
    const deltas: number[] = [];
    for (const time of expected) {
      const nearest = taps.reduce<number | undefined>((best, tap) => (best === undefined || Math.abs(tap - time) < Math.abs(best - time) ? tap : best), undefined);
      if (nearest !== undefined && Math.abs(nearest - time) <= MAX_DRIFT_SECONDS) deltas.push(nearest - time);
    }
    if (deltas.length < 3) return;
    deltas.sort((a, b) => a - b);
    const median = Math.round((deltas[Math.floor(deltas.length / 2)] as number) * 1000);
    if (Math.abs(median) < MIN_DRIFT_MS) return;
    const apply = h('button', { class: 'chip', onclick: () => {
      context.update({ tapOffset: Math.max(-300, Math.min(300, context.settings().tapOffset + median)) });
      drift.replaceChildren(h('span', { class: 'muted small' }, text.driftApplied));
    } }, text.driftApply);
    drift.append(h('span', { class: 'muted small' }, `${median > 0 ? text.driftLate : text.driftEarly} ${Math.abs(median)} ms. `), apply);
  }

  // ---- the pad
  function tapped(event: PointerEvent): void {
    event.preventDefault();
    if (!run) return;
    const now = (event.timeStamp - run.startedAt - context.settings().tapOffset) / 1000;
    const countIn = (COUNT_IN_BEATS * 60) / run.tempo;
    const inPass = now - countIn;
    if (inPass + run.grace < 0) return; // during the count-in
    if (inPass > run.passSeconds + run.grace) return; // after the end
    if (run.taps.length === 0) lastMatch = undefined; // the first tap clears the marks of the last run
    run.taps.push(inPass);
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
    h('section', { class: 'card' }, scroller, status, result, drift),
    h('div', { class: 'chips play' }, startButton, stopButton, listenButton),
    tempoControl(context),
    pad,
    h('div', { class: 'actions' }, newButton),
  );
};

