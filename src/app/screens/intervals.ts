/**
 * Interval recognition (melodic, up or down, and harmonic): the app plays two notes and the user picks the interval.
 * The weak intervals (wrongly answered in this session) are asked more often. Progress is not saved yet.
 */
import { intervalDeviation, intervalStreak, toSeconds } from '../../core';
import {
  INTERVAL_SIZES,
  checkInterval,
  generateInterval,
  intervalEvents,
  type IntervalKind,
  type IntervalQuestion,
} from '../../ear';
import { playNotes, stopPlayback } from '../audio';
import { loadProgress, recordAnswer } from '../progressStore';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { it } from '../strings.it';
import { settingsScreen } from './settings';
import { tempoControl } from '../tempoControl';

type Family = 'melodic' | 'harmonic';

/** The intervals in rows, by semitones: seconds, thirds, fourth and tritone, fifth, sixths, sevenths, octave. */
const ROWS: readonly (readonly number[])[] = [[1, 2], [3, 4], [5, 6], [7], [8, 9], [10, 11], [12]];

export const intervalsScreen = (family: Family): Screen => (context) => {
  const text = it.intervals;
  let question: IntervalQuestion;
  let answered: number | undefined;
  let right = 0;
  let asked = 0;
  const misses: Record<number, number> = {};

  const kindFor = (seed: number): IntervalKind =>
    family === 'harmonic' ? 'harmonic' : seed % 2 === 0 ? 'ascending' : 'descending';

  const questionLine = h('p', { class: 'muted' });
  const feedback = h('p', {});
  const score = h('p', { class: 'muted small' });
  const answers = h('div', { class: 'answers' });
  const replay = h('button', { class: 'chip big', onclick: () => play() }, `▶ ${text.listenAgain}`);
  const next = h('button', { class: 'primary big', onclick: () => newQuestion(true) }, text.next);

  function play(): void {
    stopPlayback();
    // tuned from the lower note (tonic temperaments) or by the table of the temperament (fixed ones)
    const lower = Math.min(question.first, question.second);
    const cents = intervalDeviation(context.settings().temperament.id, lower, question.semitones);
    const notes = toSeconds(intervalEvents(question), context.settings().intervalTempo).map((note) => ({ ...note, cents: note.midi === lower ? cents.lower : cents.upper }));
    void playNotes(notes, context.settings().sound);
  }

  /** The first question of the page is silent: sound only starts after a tap ("Ascolta"); "Prossimo" plays the next one. */
  function newQuestion(autoplay = true): void {
    const seed = Math.floor(Math.random() * 1_000_000);
    const weights = Object.fromEntries(Object.entries(misses).map(([size, count]) => [size, 1 + 2 * count]));
    question = generateInterval({ kind: kindFor(seed), seed, weights });
    answered = undefined;
    redraw();
    if (autoplay) play();
  }

  function answer(semitones: number): void {
    if (answered !== undefined) return;
    answered = semitones;
    asked++;
    const correct = checkInterval(question, semitones);
    const item = `${family}:${question.semitones}`;
    recordAnswer({ skill: `intervals:${family}`, score: correct ? 100 : 0, passed: correct, items: [item], errors: correct ? [] : [item] });
    if (correct) right++;
    else misses[question.semitones] = (misses[question.semitones] ?? 0) + 1;
    redraw();
  }

  function redraw(): void {
    questionLine.textContent =
      family === 'harmonic' ? text.questionHarmonic : question.kind === 'ascending' ? text.questionUp : text.questionDown;
    const button = (size: number) => {
      const state = answered === undefined ? '' : size === question.semitones ? ' right' : size === answered ? ' wrong' : '';
      return h('button', { class: `chip${state}`, onclick: () => answer(size), ...(answered !== undefined ? { disabled: '' } : {}) }, text.names[size] ?? String(size));
    };
    // one row for each kind of interval: seconds, thirds, fourth and tritone, fifth, sixths, sevenths, octave
    answers.replaceChildren(...ROWS.map((row) => h('div', { class: 'interval-row' }, ...row.map(button))));
    feedback.textContent =
      answered === undefined ? '' : checkInterval(question, answered) ? text.right : `${text.wrong}: ${text.names[question.semitones]}`;
    next.hidden = answered === undefined;
    // the streak is read from the progress log (the one the badge counts), so it survives leaving the page and switching between melodic and harmonic
    score.textContent = `${text.score}: ${right}/${asked} · ${text.streak}: ${intervalStreak(loadProgress(), family)}`;
  }


  newQuestion(false);
  return h(
    'main',
    { class: 'screen has-bottom-bar' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stopPlayback(); context.back(); } }, icon('arrowLeft')),
      h('h1', {}, family === 'harmonic' ? it.ear.harmonicIntervals.title : it.ear.melodicIntervals.title),
      h('button', { class: 'back gear', 'aria-label': it.exercise.openSettings, onclick: () => context.open(settingsScreen) }, icon('gear')),
    ),
    h('section', { class: 'card' }, questionLine, answers, feedback),
    h('div', { class: 'play-row' }, tempoControl(context, 'intervalTempo', false)),
    score,
    // at the bottom of the screen, where the thumb reaches
    h('div', { class: 'bottom-bar' }, replay, next),
  );
};
