/**
 * The progress log (owner's design): one entry for the FIRST check of each exercise (counterpoint, harmony, dictation),
 * for every answer of the interval recognition and for the first pass of each rhythm. Corrections are not recorded.
 * Pure: parsing, appending, the time series for the charts and the weak spots. Where it is stored is `app/progressStore.ts`.
 */

export interface ProgressEntry {
  /** When, in milliseconds since 1970. */
  readonly t: number;
  /** What was practised: `counterpoint:<species>:<voices>`, `harmony`, `dictation`, `intervals:melodic|harmonic`, `solfeggio`. */
  readonly skill: string;
  /** 0-100. */
  readonly score: number;
  readonly passed: boolean;
  /** The things practised that can be got wrong (an interval); the denominators of the weak spots. */
  readonly items: readonly string[];
  /** What went wrong: rule ids with an error, the interval missed, `missed` / `extra` taps. */
  readonly errors: readonly string[];
  /** How many suggestions the check had (not recorded before the badges: then undefined). */
  readonly suggestions?: number;
  /** A fingerprint of the exercise, so that its later checks are not recorded. */
  readonly exercise: string;
  /** Solfeggio only: the mean timing error of the taps, in milliseconds. */
  readonly errorMs?: number;
  /** Solfeggio only: the shortest note of the rhythm, in sixteenths of a semibreve (its difficulty). */
  readonly shortest?: number;
  /** Canon only: it was an infinite one. */
  readonly infinite?: true;
}

export const MAX_ENTRIES = 2000;

export const familyOf = (skill: string): string => skill.split(':')[0] as string;

/** A short stable hash of a text (not for security): the fingerprint of an exercise. */
export function hashText(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

/** Reads a stored log; an entry that is damaged is dropped, the others stay. */
export function parseLog(data: unknown): ProgressEntry[] {
  if (!Array.isArray(data)) return [];
  const entries: ProgressEntry[] = [];
  for (const raw of data) {
    if (typeof raw !== 'object' || raw === null) continue;
    const { t, skill, score, passed, items, errors, exercise, errorMs, shortest, suggestions, infinite } = raw as Record<string, unknown>;
    if (typeof t !== 'number' || !Number.isFinite(t) || typeof skill !== 'string' || skill === '') continue;
    if (typeof score !== 'number' || !Number.isFinite(score) || typeof passed !== 'boolean') continue;
    if (!isStrings(items) || !isStrings(errors) || typeof exercise !== 'string') continue;
    const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
    entries.push({ t, skill, score: Math.min(100, Math.max(0, score)), passed, items, errors, exercise, ...(finite(errorMs) ? { errorMs } : {}), ...(Number.isInteger(suggestions) && (suggestions as number) >= 0 ? { suggestions: suggestions as number } : {}), ...(finite(shortest) ? { shortest } : {}), ...(infinite === true ? { infinite } : {}) });
  }
  return entries.slice(-MAX_ENTRIES);
}

/**
 * Adds an entry. Over the cap, the oldest entry of the family that has the most entries goes first, so a long session of interval
 * answers (one entry each) never pushes out the counterpoint or harmony history.
 */
export function appendEntry(log: readonly ProgressEntry[], entry: ProgressEntry): ProgressEntry[] {
  const result = [...log, entry];
  if (result.length <= MAX_ENTRIES) return result;
  const counts = new Map<string, number>();
  for (const e of result) counts.set(familyOf(e.skill), (counts.get(familyOf(e.skill)) ?? 0) + 1);
  let biggest = '';
  for (const [family, count] of counts) if (count > (counts.get(biggest) ?? 0)) biggest = family;
  let excess = result.length - MAX_ENTRIES;
  return result.filter((e) => {
    if (excess > 0 && familyOf(e.skill) === biggest) {
      excess -= 1;
      return false;
    }
    return true;
  });
}

/** Whether this exercise has been checked before (only the first check counts). An empty fingerprint is never "recorded". */
export function alreadyRecorded(log: readonly ProgressEntry[], skill: string, exercise: string): boolean {
  return exercise !== '' && log.some((entry) => entry.skill === skill && entry.exercise === exercise);
}

// ---------------------------------------------------------------- the charts

export interface DayPoint {
  /** Local midnight of the day, in ms. */
  readonly day: number;
  readonly mean: number;
  readonly count: number;
}

const startOfDay = (t: number): number => {
  const date = new Date(t);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

/** The mean score of each day (days with no entry are left out), oldest first. `value` picks what is averaged (the score by default). */
export function dailyMeans(entries: readonly ProgressEntry[], value: (entry: ProgressEntry) => number = (entry) => entry.score): DayPoint[] {
  const days = new Map<number, { sum: number; count: number }>();
  for (const entry of entries) {
    const day = startOfDay(entry.t);
    const slot = days.get(day) ?? { sum: 0, count: 0 };
    slot.sum += value(entry);
    slot.count += 1;
    days.set(day, slot);
  }
  return [...days.entries()].sort((a, b) => a[0] - b[0]).map(([day, { sum, count }]) => ({ day, mean: sum / count, count }));
}

export const entriesOf = (log: readonly ProgressEntry[], skill: string): ProgressEntry[] => log.filter((entry) => entry.skill === skill);

/** The summary line under a chart: the mean of the last `window` entries and the share that passed. */
export function recentSummary(entries: readonly ProgressEntry[], window = 10): { count: number; mean: number; passed: number } | undefined {
  const last = entries.slice(-window);
  if (last.length === 0) return undefined;
  return {
    count: last.length,
    mean: last.reduce((sum, entry) => sum + entry.score, 0) / last.length,
    passed: last.filter((entry) => entry.passed).length / last.length,
  };
}

// ---------------------------------------------------------------- the weak spots

export interface WeakSpot {
  readonly family: string;
  /** A rule id, `melodic:7` (an interval), `missed` or `extra`. */
  readonly tag: string;
  /** How many times it went wrong, out of `of` (exercises, or times that thing was asked). */
  readonly count: number;
  readonly of: number;
}

export interface WeakSpotOptions {
  /** How many of the latest entries of a family are looked at. */
  readonly window?: number;
  /** A thing must have gone wrong at least this many times... */
  readonly minCount?: number;
  /** ...and in at least this share of the times it counted. */
  readonly minShare?: number;
  readonly perFamily?: number;
}

/**
 * What goes wrong most, by family (counterpoint, harmony, intervals...). A tag that is an item (an interval) is judged by the
 * times it was asked; any other (a rule) by the share of the exercises in the window. Most frequent first.
 */
export function weakSpots(log: readonly ProgressEntry[], options: WeakSpotOptions = {}): WeakSpot[] {
  const { window = 30, minCount = 3, minShare = 0.15, perFamily = 5 } = options;
  const families = [...new Set(log.map((entry) => familyOf(entry.skill)))];
  const result: WeakSpot[] = [];
  for (const family of families) {
    // intervals are one entry per answer: a longer window
    const size = family === 'intervals' ? window * 4 : window;
    const recent = log.filter((entry) => familyOf(entry.skill) === family).slice(-size);
    const wrong = new Map<string, number>();
    const asked = new Map<string, number>();
    for (const entry of recent) {
      for (const tag of new Set(entry.errors)) wrong.set(tag, (wrong.get(tag) ?? 0) + 1);
      for (const tag of new Set(entry.items)) asked.set(tag, (asked.get(tag) ?? 0) + 1);
    }
    const spots: WeakSpot[] = [];
    for (const [tag, count] of wrong) {
      const of = asked.get(tag) ?? recent.length;
      if (count >= minCount && count / of >= minShare) spots.push({ family, tag, count, of });
    }
    spots.sort((a, b) => b.count / b.of - a.count / a.of || b.count - a.count);
    result.push(...spots.slice(0, perFamily));
  }
  return result;
}

// ---------------------------------------------------------------- the dot on the menus

export interface DotRule {
  /** How many of the latest entries are averaged. */
  readonly window: number;
  /** The least number of entries before a dot can show. */
  readonly min: number;
  /** The mean has to be above this. */
  readonly pass: number;
}

/** The rule of the dot for the counterpoint exercises (and, by default, harmony and dictation). */
export const COUNTERPOINT_DOT_RULE: DotRule = { window: 10, min: 3, pass: 60 };

/** Whether the mean of the latest entries of a skill is above the pass mark (a dot of encouragement; there is no sign for the opposite). */
export function doingWell(log: readonly ProgressEntry[], skill: string, rule: DotRule): { readonly mean: number } | undefined {
  const last = log.filter((entry) => entry.skill === skill).slice(-rule.window);
  if (last.length < rule.min) return undefined;
  const mean = last.reduce((sum, entry) => sum + entry.score, 0) / last.length;
  return mean > rule.pass ? { mean } : undefined;
}

// ---------------------------------------------------------------- the counterpoint card of the progress page

/** In place of the species, for mixed species (tonal, three or four voices): the skill `tonal:mixed:<voices>`. It has no badge of its own. */
export const MIXED = 'mixed';

export type ProgressFamily = 'counterpoint' | 'tonal';

/** What the counterpoint card of "I miei progressi" shows: the style (the skill's family), the species and the voices. `t` is when the user chose it. */
export interface CounterpointChoice {
  readonly family: ProgressFamily;
  readonly species: string;
  readonly voices: string;
  readonly t: number;
}

/** Reads a saved choice strictly: anything not exactly of this shape is dropped. */
export function parseCounterpointChoice(data: unknown): CounterpointChoice | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const { family, species, voices, t } = data as Record<string, unknown>;
  if (family !== 'counterpoint' && family !== 'tonal') return undefined;
  if (typeof species !== 'string' || !['1', '2', '3', '4', '5', MIXED].includes(species)) return undefined;
  if (typeof voices !== 'string' || !['2', '3', '4'].includes(voices)) return undefined;
  if (typeof t !== 'number' || !Number.isFinite(t)) return undefined;
  if (species === MIXED && (family !== 'tonal' || voices === '2')) return undefined;
  return { family, species, voices, t };
}

/**
 * What the card shows when the page opens: the combination the user last chose there, unless a counterpoint exercise was
 * recorded after it (the last exercise made wins), else the last exercise of the style in use, else first species in two voices.
 */
export function initialCounterpointChoice(
  log: readonly ProgressEntry[],
  chosen: CounterpointChoice | undefined,
  styleFamily: ProgressFamily,
): { family: ProgressFamily; species: string; voices: string } {
  const lastAny = [...log].reverse().find((entry) => entry.skill.startsWith('counterpoint:') || entry.skill.startsWith('tonal:'));
  if (chosen && (!lastAny || chosen.t >= lastAny.t)) return { family: chosen.family, species: chosen.species, voices: chosen.voices };
  const lastOfStyle = [...log].reverse().find((entry) => entry.skill.startsWith(`${styleFamily}:`));
  const [, species = '1', voices = '2'] = (lastOfStyle?.skill ?? `${styleFamily}:1:2`).split(':');
  return { family: styleFamily, species, voices };
}
