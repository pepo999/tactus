/**
 * Transcription, step 4: tempo, metre and rhythm. Times in seconds become positions on a grid of steps (a crotchet is `perBeat`
 * steps: 1 crotchet, 2 quavers, 4 semiquavers). The beat grid starts at `origin`: the first note, or, when a click with a
 * count-in was used, the first downbeat. A setting the user fixed is never guessed (`bpm`, `beats`); the others are. Pure.
 */
import type { TunedNote } from './tune';

export type PerBeat = 1 | 2 | 4;

export interface RhythmChoice {
  /** Quarter notes per minute; undefined = guess. */
  readonly bpm?: number;
  /** Beats in a bar; undefined = guess (3 or 4). */
  readonly beats?: number;
  /** The lower number of the time signature (4 when absent). */
  readonly unit?: 2 | 4 | 8;
  /** The grid: steps per crotchet. */
  readonly perBeat: PerBeat;
  /** Seconds of the first downbeat when a click was used; undefined = the first note. */
  readonly origin?: number;
}

export const MIN_BPM = 40;
export const MAX_BPM = 200;
/** The tempo the guess prefers when the notes fit several (an octave in tempo cannot be told by the onsets alone). */
export const PREFERRED_BPM = 90;

const BAR_NOTES = [3, 4] as const;

interface Onset {
  readonly time: number;
  readonly weight: number;
}

const onsetsOf = (notes: readonly Pick<TunedNote, 'start' | 'end'>[]): Onset[] =>
  notes.map((note) => ({ time: note.start, weight: Math.min(1, (note.end - note.start) / 0.3) + 0.2 }));

/** How well the onsets sit on the grid at this tempo, 0..1 (before the prior). */
function fit(onsets: readonly Onset[], origin: number, bpm: number, perBeat: PerBeat): number {
  const stepSeconds = 60 / bpm / perBeat;
  // the tolerance is in time (a sung onset is within about 45 ms of where it belongs), not in steps: a fast grid must not accept everything
  const sigma = 0.06 / stepSeconds;
  let total = 0;
  let weights = 0;
  for (const onset of onsets) {
    const x = (onset.time - origin) / stepSeconds;
    const error = Math.abs(x - Math.round(x));
    total += onset.weight * Math.exp(-((error / sigma) ** 2));
    weights += onset.weight;
  }
  return weights === 0 ? 0 : total / weights;
}

/**
 * The tempo from the gaps between onsets, not from where the onsets sit on a clock: a played or sung onset is late or early by
 * 50-130 ms (a piano note takes a moment to be heard as a pitch), but the gap over two notes is much steadier. For each tempo the
 * gaps between neighbouring onsets and between onsets two apart are compared with whole numbers of quavers; the fit is corrected
 * for what a random tempo would score (a fast grid fits anything) and a mild prior prefers 90 bpm. 40-200 quarter notes a minute.
 */
export function guessTempo(notes: readonly Pick<TunedNote, 'start' | 'end'>[], _perBeat: PerBeat, _origin?: number): number {
  const starts = notes.map((note) => note.start);
  if (starts.length < 3) return PREFERRED_BPM;
  const score = (bpm: number): number => {
    const quaver = 30 / bpm;
    let total = 0;
    for (const [lag, sigma, weight] of [[1, 0.08, 0.3], [2, 0.06, 0.7]] as const) {
      const chance = Math.min(0.95, (Math.sqrt(Math.PI) * sigma) / quaver);
      let fit = 0;
      let count = 0;
      for (let i = 0; i + lag < starts.length; i++) {
        const gap = (starts[i + lag] as number) - (starts[i] as number);
        if (gap > 2.5) continue;
        const k = Math.max(1, Math.round(gap / quaver));
        fit += Math.exp(-(((gap - k * quaver) / sigma) ** 2));
        count++;
      }
      if (count > 0) total += weight * Math.max(0, (fit / count - chance) / (1 - chance));
    }
    return total - 0.15 * (Math.log2(bpm / PREFERRED_BPM) / 0.5) ** 2;
  };
  let best = PREFERRED_BPM;
  let bestScore = -Infinity;
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.5) {
    const s = score(bpm);
    if (s > bestScore) {
      best = bpm;
      bestScore = s;
    }
  }
  return Math.round(best);
}

/**
 * The grid to write on: quavers, unless a clear share of the notes follow each other closer than about a semiquaver at the tempo
 * (then semiquavers). Singers' timing is off by 0.05-0.1 s, so a finer grid is only used when the tune asks for it.
 */
export function guessGrid(notes: readonly Pick<TunedNote, 'start' | 'end'>[], bpm?: number): PerBeat {
  if (notes.length < 4) return 2;
  const tempo = bpm ?? guessTempo(notes, 2);
  const quaver = 30 / tempo;
  let quick = 0;
  for (let i = 1; i < notes.length; i++) if (((notes[i] as { start: number }).start - (notes[i - 1] as { start: number }).start) < 0.7 * quaver) quick++;
  return quick / (notes.length - 1) >= 0.15 ? 4 : 2;
}

/** 3 or 4 beats to the bar: where the long notes and the end of the piece fall against the downbeats. */
export function guessBeats(notes: readonly Pick<TunedNote, 'start' | 'end' | 'midi'>[], bpm: number, origin?: number): 3 | 4 {
  if (notes.length < 3) return 4;
  const t0 = origin ?? (notes[0] as TunedNote).start;
  const beat = 60 / bpm;
  const scores = BAR_NOTES.map((beats) => {
    let total = 0;
    let weights = 0;
    for (const note of notes) {
      const b = (note.start - t0) / beat;
      const lengthBeats = Math.min(4, (note.end - note.start) / beat);
      weights += lengthBeats;
      if (Math.abs(b - Math.round(b)) < 0.2 && Math.round(b) % beats === 0) total += lengthBeats;
    }
    const last = notes[notes.length - 1] as Pick<TunedNote, 'end'>;
    const span = (last.end - t0) / beat;
    const endFit = Math.abs(span / beats - Math.round(span / beats)) < 0.12 ? 0.15 : 0;
    return (weights === 0 ? 0 : total / weights) + endFit + 0.6 * repetition(notes, t0, beat, beats);
  });
  return (scores[0] as number) > (scores[1] as number) + 0.08 ? 3 : 4;
}

/**
 * How much of the melody comes again after exactly one bar (same pitch, same place within 0.2 beat): tunes repeat their phrases at
 * the bar or at whole bars, so the bar length that makes more notes come back is the likelier one. 0..1.
 */
function repetition(notes: readonly Pick<TunedNote, 'start' | 'end' | 'midi'>[], t0: number, beat: number, beats: number): number {
  let found = 0;
  let counted = 0;
  for (const note of notes) {
    const b = (note.start - t0) / beat + beats;
    counted++;
    if (notes.some((other) => (other as TunedNote).midi === (note as TunedNote).midi && Math.abs((other.start - t0) / beat - b) < 0.2)) found++;
  }
  return counted === 0 ? 0 : found / counted;
}

export interface GridItem {
  /** Position in grid steps from the origin. */
  readonly start: number;
  readonly length: number;
  /** MIDI number; undefined = a rest. */
  readonly midi?: number;
  readonly uncertain?: boolean;
}

export interface Rhythm {
  readonly bpm: number;
  readonly beats: number;
  readonly unit: 2 | 4 | 8;
  readonly perBeat: PerBeat;
  readonly guessed: { readonly bpm: boolean; readonly beats: boolean };
  /** Notes and rests, without gaps, from step 0 (the first note starts at step 0). */
  readonly items: GridItem[];
}

/** Whole steps: the steps of a bar. */
export const stepsPerBar = (beats: number, perBeat: PerBeat, unit: 2 | 4 | 8 = 4): number => (beats * perBeat * 4) / unit;

/** After a note of at least a beat, a silence heard before the next note shorter than this many beats is not written as a rest: the note holds on (a clarinet's long note stops early at the end of a phrase). */
const HELD_GAP_BEATS = 1;

/** A gap of at least this many beats, heard in every place where the same two notes follow each other (two or more times), is a rest. */
const FIGURE_GAP_BEATS = 0.4;

/**
 * Short rests cannot be told from a legato gap by their length alone (see CLAUDE.md), but a tune repeats its figures: when the same
 * pair of pitches is followed by a clear silence EVERY time it occurs (at least twice), that silence is written. Gives the indices of
 * the notes followed by such a rest.
 */
export function repeatedGaps(notes: readonly TunedNote[], beatSeconds: number): Set<number> {
  const byPair = new Map<string, number[]>();
  for (let i = 0; i + 1 < notes.length; i++) {
    const key = `${(notes[i] as TunedNote).midi}>${(notes[i + 1] as TunedNote).midi}`;
    byPair.set(key, [...(byPair.get(key) ?? []), i]);
  }
  const result = new Set<number>();
  for (const indices of byPair.values()) {
    if (indices.length < 2) continue;
    const gaps = indices.map((i) => ((notes[i + 1] as TunedNote).start - (notes[i] as TunedNote).end) / beatSeconds);
    if (gaps.every((gap) => gap >= FIGURE_GAP_BEATS)) for (const i of indices) result.add(i);
  }
  return result;
}

/**
 * Notes and rests on the grid. A gap shorter than a step is absorbed by the note before; a note is at least one step. Overlaps are
 * cut so a note ends where the next one starts.
 */
export function quantise(notes: readonly TunedNote[], bpm: number, perBeat: PerBeat, origin?: number): GridItem[] {
  if (notes.length === 0) return [];
  const t0 = origin ?? (notes[0] as TunedNote).start;
  let stepSeconds = 60 / bpm / perBeat;
  // a singer drifts in tempo: the step length follows the mean pace so far (after a few notes), so a slow drift does not pile up
  const starts = notes.map((note) => {
    const position = Math.max(0, Math.round((note.start - t0) / stepSeconds));
    if (position >= 8) stepSeconds = 0.85 * stepSeconds + 0.15 * ((note.start - t0) / position);
    return position;
  });
  const items: GridItem[] = [];
  const figureRests = repeatedGaps(notes, 60 / bpm);
  notes.forEach((note, index) => {
    const start = starts[index] as number;
    const nextStart = starts[index + 1];
    // a note after another at the same step moves on (the notes are in time order)
    const from = Math.max(start, (items[items.length - 1] ? (items[items.length - 1] as GridItem).start + (items[items.length - 1] as GridItem).length : 0));
    if (nextStart !== undefined && nextStart <= from) return; // swallowed by the next onset
    let end = Math.max(from + 1, Math.round((note.end - t0) / stepSeconds));
    end = Math.min(end, from + Math.max(1, Math.round((note.end - note.start) / stepSeconds + 0.35)));
    if (nextStart !== undefined) {
      // a gap shorter than about half a beat is not a rest (a note is heard to stop a little before the next one, a piano's most of all): the note holds on
      const next = notes[index + 1] as TunedNote;
      const heardGap = (next.start - note.end) / (stepSeconds * perBeat); // in beats, as heard
      if (figureRests.has(index) && nextStart - end >= 1) {
        // a short rest the tune repeats: written as a rest
      } else if (nextStart - end < Math.max(1, 0.6 * perBeat) || (heardGap < HELD_GAP_BEATS && (note.end - note.start) / (stepSeconds * perBeat) >= 0.9)) end = nextStart;
      end = Math.min(end, nextStart);
    }
    const last = items[items.length - 1];
    const previousEnd = last ? last.start + last.length : 0;
    if (from > previousEnd) items.push({ start: previousEnd, length: from - previousEnd });
    items.push({ start: from, length: Math.max(1, end - from), midi: note.midi, ...(note.uncertain ? { uncertain: true } : {}) });
  });
  return items;
}

/** Tempo, metre (the ones not fixed are guessed) and the notes and rests on the grid. */
export function transcribeRhythm(notes: readonly TunedNote[], choice: RhythmChoice): Rhythm {
  const bpm = choice.bpm ?? guessTempo(notes, choice.perBeat, choice.origin);
  const beats = choice.beats ?? guessBeats(notes, bpm, choice.origin);
  return {
    bpm,
    beats,
    unit: choice.unit ?? 4,
    perBeat: choice.perBeat,
    guessed: { bpm: choice.bpm === undefined, beats: choice.beats === undefined },
    items: quantise(notes, bpm, choice.perBeat, choice.origin),
  };
}

/**
 * Moves the melody against the bar lines by `steps` (positive = later). The first note may not go before step 0 and may go up to
 * the last step of the second bar. Gives the same items if the move is not allowed in full: it stops at the limit.
 */
export function shiftItems(items: readonly GridItem[], steps: number, beats: number, perBeat: PerBeat, unit: 2 | 4 | 8 = 4): GridItem[] {
  const first = items.find((item) => item.midi !== undefined);
  if (!first) return [...items];
  const limit = 2 * stepsPerBar(beats, perBeat, unit) - 1;
  const lead = items[0] && items[0].midi === undefined ? items[0].length : 0;
  const target = Math.max(0, Math.min(limit, lead + steps));
  const delta = target - lead;
  if (delta === 0) return [...items];
  const body = lead > 0 ? items.slice(1) : [...items];
  const rebuilt: GridItem[] = target > 0 ? [{ start: 0, length: target }] : [];
  let at = target;
  for (const item of body) {
    rebuilt.push({ ...item, start: at });
    at += item.length;
  }
  return rebuilt;
}
