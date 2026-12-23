/**
 * "I miei progressi": a time series for each skill (the score of the first check of each exercise, with the mean of each day),
 * and, at the end, the weak spots. The data is the log of `core/progress.ts`; here is only the drawing.
 */
import { MIXED, HARMONY_ORNAMENTS_SKILL, dailyMeans, entriesOf, initialCounterpointChoice, recentSummary, weakSpots, type ProgressEntry, type WeakSpot } from '../../core';
import { SOLFEGGIO_PASS_SCORE } from '../../ear';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { clearProgress, loadProgress } from '../progressStore';
import { it, language } from '../strings.it';

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 320;
const H = 150;
const PAD = { left: 30, right: 10, top: 10, bottom: 22 };
const PASS_MARK = 60;

function svg(name: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  if (text !== undefined) element.textContent = text;
  return element;
}

const dateLabel = (t: number): string => new Date(t).toLocaleDateString(language === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'short' });

/** The chart of some entries: dots for each one (optional) and a line through the mean of each day. */
export function chart(entries: readonly ProgressEntry[], dots: boolean, scale: { value: (entry: ProgressEntry) => number; ceiling: number; passLine: boolean; passMark?: number } = { value: (entry) => entry.score, ceiling: 100, passLine: true }): SVGElement {
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img' });
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const y = (score: number): number => PAD.top + plotH * (1 - score / scale.ceiling);
  for (const mark of [0, scale.ceiling / 2, scale.ceiling]) {
    root.append(svg('line', { x1: PAD.left, x2: W - PAD.right, y1: y(mark), y2: y(mark), class: 'chart-grid' }));
    root.append(svg('text', { x: PAD.left - 5, y: y(mark) + 3, class: 'chart-label', 'text-anchor': 'end' }, String(mark)));
  }
  if (dots && scale.passLine) root.append(svg('line', { x1: PAD.left, x2: W - PAD.right, y1: y(scale.passMark ?? PASS_MARK), y2: y(scale.passMark ?? PASS_MARK), class: 'chart-pass' }));
  if (entries.length === 0) return root;
  const first = entries[0]!.t;
  const last = entries[entries.length - 1]!.t;
  const x = (t: number): number => (last === first ? PAD.left + plotW / 2 : PAD.left + (plotW * (t - first)) / (last - first));
  if (dots) for (const entry of entries) root.append(svg('circle', { cx: x(entry.t), cy: y(scale.value(entry)), r: 3, class: 'chart-dot' }));
  const days = dailyMeans(entries, scale.value);
  // a day is placed at the time of its last entry in the range, so the line stays inside the plot
  const dayX = (day: number): number => x(Math.min(last, Math.max(first, day + 12 * 3600_000)));
  if (days.length > 1) {
    root.append(svg('polyline', { points: days.map((d) => `${dayX(d.day)},${y(d.mean)}`).join(' '), class: 'chart-line' }));
  }
  for (const d of days) root.append(svg('circle', { cx: dayX(d.day), cy: y(d.mean), r: 3.5, class: 'chart-mean' }));
  root.append(svg('text', { x: PAD.left, y: H - 5, class: 'chart-label', 'text-anchor': 'start' }, dateLabel(first)));
  if (last !== first) root.append(svg('text', { x: W - PAD.right, y: H - 5, class: 'chart-label', 'text-anchor': 'end' }, dateLabel(last)));
  return root;
}

const text = it.progress;
const FAMILY_LABEL: Readonly<Record<string, string>> = {
  counterpoint: text.counterpoint,
  tonal: text.tonalCounterpoint,
  harmony: text.harmony,
  canon: text.canon,
  dictation: text.dictation,
  intervals: `${text.intervalsMelodic} / ${text.intervalsHarmonic}`,
  solfeggio: text.solfeggio,
};

/** A readable name for what went wrong: a rule, an interval or a kind of tap. */
export function weakLabel(spot: WeakSpot): string {
  const [kind, size] = spot.tag.split(':');
  if ((kind === 'melodic' || kind === 'harmonic') && size !== undefined) {
    return `${text.interval}: ${it.intervals.names[Number(size)] ?? size} (${kind === 'melodic' ? text.melodic : text.harmonic})`;
  }
  if (spot.tag === 'missed') return text.missed;
  if (spot.tag === 'extra') return text.extra;
  return text.rules[spot.tag] ?? spot.tag.replace(/([A-Z0-9])/g, ' $1').toLowerCase();
}

export const progressScreen: Screen = (context) => {
  let log = loadProgress();

  const summaryLine = (entries: readonly ProgressEntry[], window: number): HTMLElement => {
    const summary = recentSummary(entries, window);
    return h(
      'p',
      { class: 'muted small' },
      summary
        ? `${text.last} ${summary.count}: ${text.average} ${Math.round(summary.mean)} · ${Math.round(summary.passed * 100)}% ${text.passedShare}`
        : text.noData,
    );
  };

  const card = (title: string, ...content: (HTMLElement | SVGElement)[]) => h('section', { class: 'card' }, h('h2', {}, title), ...content);

  function plotCard(title: string, skill: string, dots: boolean, window: number): HTMLElement {
    const entries = entriesOf(log, skill);
    return card(title, ...(entries.length > 0 ? [chart(entries, dots)] : []), summaryLine(entries, window));
  }

  // counterpoint: the species and the number of voices are chosen
  // modal and tonal entries live in the same log, under the skills `counterpoint:s:v` and `tonal:s:v`; the card shows one style at a time
  // the combination last chosen here is shown again, unless an exercise was made after it
  const start = initialCounterpointChoice(log, context.settings().progressChoice, context.settings().counterpointStyle === 'tonal' ? 'tonal' : 'counterpoint');
  let family = start.family;
  let species = start.species;
  let voices = start.voices;
  const remember = (): void => context.update({ progressChoice: { family, species, voices, t: Date.now() } });
  const counterpointBox = h('div', {});
  const select = (label: string, values: readonly string[], names: (value: string) => string, current: string, change: (value: string) => void) => {
    const element = h('select', {}, ...values.map((value) => h('option', { value, ...(value === current ? { selected: '' } : {}) }, names(value))));
    element.addEventListener('change', () => change(element.value));
    return h('label', { class: 'progress-select' }, h('span', { class: 'muted small' }, label), element);
  };
  function drawCounterpoint(): void {
    // mixed species exist only in the tonal style, with three or four voices
    const withMixed = family === 'tonal' && voices !== '2';
    if (species === MIXED && !withMixed) species = '1';
    const entries = entriesOf(log, `${family}:${species}:${voices}`);
    counterpointBox.replaceChildren(
      h(
        'div',
        { class: 'progress-selects' },
        select(it.settings.style.label, ['counterpoint', 'tonal'], (value) => (value === 'tonal' ? it.settings.style.tonal : it.settings.style.modal), family, (value) => { family = value as 'counterpoint' | 'tonal'; remember(); drawCounterpoint(); }),
        select(text.voices, ['2', '3', '4'], (value) => it.menu.shortVoices[Number(value) as 2 | 3 | 4], voices, (value) => { voices = value; remember(); drawCounterpoint(); }),
        select(text.species, ['1', '2', '3', '4', '5', ...(withMixed ? [MIXED] : [])], (value) => (value === MIXED ? text.mixed : it.menu.shortSpecies[Number(value) as 1 | 2 | 3 | 4 | 5]), species, (value) => { species = value; remember(); drawCounterpoint(); }),
      ),
      ...(entries.length > 0 ? [chart(entries, true)] : []),
      summaryLine(entries, 10),
    );
  }
  drawCounterpoint();

  // harmony: both levels together, or the plain one, or the one with decorations ("Fioriture", its own skill `harmony:ornaments`)
  const HARMONY_LEVELS = ['all', 'plain', 'ornaments'] as const;
  let harmonyLevel: (typeof HARMONY_LEVELS)[number] = 'all';
  const harmonyBox = h('div', {});
  function drawHarmony(): void {
    const entries = log.filter((entry) => (harmonyLevel !== 'ornaments' && entry.skill === 'harmony') || (harmonyLevel !== 'plain' && entry.skill === HARMONY_ORNAMENTS_SKILL));
    harmonyBox.replaceChildren(
      h('div', { class: 'progress-selects' }, select(text.harmonyLevel, [...HARMONY_LEVELS], (value) => text.harmonyLevels[value as keyof typeof text.harmonyLevels], harmonyLevel, (value) => { harmonyLevel = value as typeof harmonyLevel; drawHarmony(); })),
      ...(entries.length > 0 ? [chart(entries, true)] : []),
      summaryLine(entries, 10),
    );
  }
  drawHarmony();

  // canon: all kinds together, or one
  const CANON_KINDS = ['all', 'simple', 'inversion', 'retrograde', 'augmentation', 'diminution', 'countertime'] as const;
  let canonKind: (typeof CANON_KINDS)[number] = 'all';
  const CANON_VOICES = ['all', '2', '3', '4'] as const;
  /** The number of voices of a canon skill: `canon:<kind>` is two voices, `canon:<kind>:3` and `:4` more. */
  const canonVoicesOf = (skill: string): string => (/:[34]$/.test(skill) ? skill.slice(-1) : '2');
  let canonVoices: (typeof CANON_VOICES)[number] = 'all';
  const canonBox = h('div', {});
  function drawCanon(): void {
    const entries = log.filter((entry) => entry.skill.startsWith('canon:') && (canonKind === 'all' || entry.skill === `canon:${canonKind}` || entry.skill === `canon:${canonKind}:3` || entry.skill === `canon:${canonKind}:4`) && (canonVoices === 'all' || canonVoicesOf(entry.skill) === canonVoices));
    canonBox.replaceChildren(
      h('div', { class: 'progress-selects' }, select(text.kind, [...CANON_KINDS], (value) => (value === 'all' ? text.levels.all : text.canonKinds[value as keyof typeof text.canonKinds]), canonKind, (value) => { canonKind = value as typeof canonKind; drawCanon(); }), select(text.canonVoicesLabel, [...CANON_VOICES], (value) => (value === 'all' ? text.levels.all : text.canonVoiceNames[value as '2' | '3' | '4']), canonVoices, (value) => { canonVoices = value as typeof canonVoices; drawCanon(); })),
      ...(entries.length > 0 ? [chart(entries, true)] : []),
      summaryLine(entries, 10),
    );
  }
  drawCanon();

  // solfeggio: the score, the timing error and a filter by the difficulty of the rhythm (its shortest note)
  const LEVELS = ['all', 'semiquavers', 'quavers', 'crotchets'] as const;
  type Level = (typeof LEVELS)[number];
  const inLevel = (entry: ProgressEntry, level: Level): boolean =>
    level === 'all' ||
    (entry.shortest !== undefined && (level === 'semiquavers' ? entry.shortest <= 1 : level === 'quavers' ? entry.shortest >= 2 && entry.shortest < 4 : entry.shortest >= 4));
  let level: Level = 'all';
  const solfeggioBox = h('div', {});
  function drawSolfeggio(): void {
    const entries = entriesOf(log, 'solfeggio').filter((entry) => inLevel(entry, level));
    const timed = entries.filter((entry) => entry.errorMs !== undefined);
    const ceiling = Math.max(100, Math.ceil(Math.max(0, ...timed.map((entry) => entry.errorMs as number)) / 50) * 50);
    solfeggioBox.replaceChildren(
      h('div', { class: 'progress-selects' }, select(text.difficulty, [...LEVELS], (value) => text.levels[value as Level], level, (value) => { level = value as Level; drawSolfeggio(); })),
      ...(entries.length > 0 ? [chart(entries, true, { value: (entry) => entry.score, ceiling: 100, passLine: true, passMark: SOLFEGGIO_PASS_SCORE })] : []),
      summaryLine(entries, 10),
      ...(timed.length > 0
        ? [h('h3', {}, text.errorMs), chart(timed, true, { value: (entry) => entry.errorMs as number, ceiling, passLine: false }), h('p', { class: 'muted small' }, text.errorHint)]
        : []),
    );
  }
  drawSolfeggio();
  const solfeggioCard = h('section', { class: 'card' }, h('h2', {}, text.solfeggio), solfeggioBox);

  const weakCard = h('section', { class: 'card' });
  const resetButton = h('button', { class: 'chip' }, text.reset);
  let armed = false;
  resetButton.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      resetButton.textContent = text.resetSure;
      return;
    }
    clearProgress();
    log = [];
    context.back();
  });

  function drawWeak(): void {
    const spots = weakSpots(log);
    weakCard.replaceChildren(h('h2', {}, text.weakTitle), h('p', { class: 'muted small' }, text.weakHint));
    if (spots.length === 0) {
      weakCard.append(h('p', {}, text.noWeak));
      return;
    }
    for (const family of [...new Set(spots.map((spot) => spot.family))]) {
      weakCard.append(
        h('h3', {}, FAMILY_LABEL[family] ?? family),
        h(
          'ul',
          { class: 'findings' },
          ...spots
            .filter((spot) => spot.family === family)
            .map((spot) => h('li', { class: 'finding' }, h('strong', {}, weakLabel(spot)), h('span', {}, ` — ${spot.count} ${text.timesOf} ${spot.of} ${family === 'intervals' ? text.asked : text.exercises}`))),
        ),
      );
    }
  }
  drawWeak();

  return h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, text.title)),
    h('p', { class: 'muted' }, text.hint),
    h('section', { class: 'card' }, h('h2', {}, text.counterpoint), counterpointBox),
    h('section', { class: 'card' }, h('h2', {}, text.harmony), harmonyBox),
    h('section', { class: 'card' }, h('h2', {}, text.canon), canonBox),
    plotCard(text.dictation, 'dictation', true, 10),
    plotCard(text.intervalsMelodic, 'intervals:melodic', false, 50),
    plotCard(text.intervalsHarmonic, 'intervals:harmonic', false, 50),
    solfeggioCard,
    weakCard,
    h('div', { class: 'actions' }, resetButton),
  );
};
