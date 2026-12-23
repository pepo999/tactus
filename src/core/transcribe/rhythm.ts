/**
 * Transcription, step 4: tempo and rhythm. Free singing has no clock, so nothing is decided note by note: a search over the whole
 * melody follows several hundred readings side by side, each with its own beat, and keeps those that explain the onsets best. A
 * reading pays for every onset away from where its beat expects it and for every unlikely note value (a crotchet on the beat is
 * free, a syncopated semiquaver is dear); its beat bends a little with the singer, who may slow down or hurry. A tempo the user
 * fixed is kept. Pure.
 */
import { guessMetre, SURE_ENOUGH } from './metre';
import type { HeardNote } from './notes';

export type PerBeat = 1 | 2 | 4;

type Timed = Pick<HeardNote, 'start' | 'end' | 'midi'> & { readonly uncertain?: boolean };

export interface RhythmChoice {
  /** Quarter notes per minute; undefined = found from the notes. */
  readonly bpm?: number;
  /** Beats in a bar (undefined = found from the notes, if it is clear) and the lower number of the time signature (4 when absent). */
  readonly beats?: number;
  readonly unit?: 2 | 4 | 8;
}

export const MIN_BPM = 40;
export const MAX_BPM = 200;
/** The tempo preferred when several explain the notes (a tune in quavers at 60 is also one in crotchets at 120). */
export const PREFERRED_BPM = 100;

/** Places in a beat: the search works in semiquavers. */
const FINE = 4;
/** How far (seconds) an onset is usually from its beat. */
const ONSET_SPREAD = 0.06;
const MAX_ONSET_COST = 12;
/** How much of an onset's error moves the beat, and how much of it changes the length of the beat. */
const FOLLOW_PLACE = 0.45;
const FOLLOW_TEMPO = 0.12;
/** The tempo may bend this much from where a reading started. */
const MAX_BEND = 1.3;
const FIXED_BEND = 1.12;
const TEMPO_WEIGHT = 0.1;
const READINGS = 500;

/** What a note value costs, in semiquavers; the others cost `ODD_VALUE`. */
const VALUE_COST: Readonly<Record<number, number>> = { 1: 1.8, 2: 0.35, 3: 1.8, 4: 0, 6: 0.8, 8: 0.45, 12: 1, 16: 0.8, 10: 2, 14: 2, 20: 1.6, 24: 1.4, 28: 2, 32: 1.4 };
const ODD_VALUE = 3;
const PLACE_COST = [0, 1.8, 0.3, 1.8] as const;
/** A note that starts off the beat and sounds over the next one. */
const SYNCOPATION_COST = 1;
/** The melody starts on a half beat (an upbeat of a quaver). */
const UPBEAT_COST = 1.5;

interface Reading {
  readonly cost: number;
  /** Seconds where this reading expects the beat grid to pass near the last onset. */
  readonly place: number;
  /** Seconds of a beat, now and at the start. */
  readonly beat: number;
  readonly first: number;
  /** Semiquavers from the beat before the first note. */
  readonly at: number;
  readonly before?: Reading;
}

/** For every note its place in semiquavers (the first at 0, or 2 for an upbeat), and the mean length of a beat in seconds. */
export function findBeat(notes: readonly Timed[], fixedBpm?: number): { places: number[]; beat: number } {
  const count = notes.length;
  if (count === 0) return { places: [], beat: 60 / (fixedBpm ?? PREFERRED_BPM) };
  const start = (notes[0] as Timed).start;
  let readings: Reading[] = [];
  const tempi: number[] = [];
  if (fixedBpm !== undefined) tempi.push(fixedBpm);
  else for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm *= 1.025) tempi.push(bpm);
  for (const bpm of tempi) {
    const beat = 60 / bpm;
    const prior = fixedBpm !== undefined ? 0 : TEMPO_WEIGHT * count * (Math.log2(bpm / PREFERRED_BPM) / 0.5) ** 2;
    readings.push({ cost: prior, place: start, beat, first: beat, at: 0 }, { cost: prior + UPBEAT_COST, place: start, beat, first: beat, at: 2 });
  }
  const bend = fixedBpm !== undefined ? FIXED_BEND : MAX_BEND;
  for (let i = 1; i < count; i++) {
    const onset = (notes[i] as Timed).start;
    const best = new Map<string, Reading>();
    for (const reading of readings) {
      const step = reading.beat / FINE;
      const middle = (onset - reading.place) / step;
      for (let k = Math.max(1, Math.floor(middle) - 1); k <= Math.max(1, Math.ceil(middle) + 1); k++) {
        const error = onset - (reading.place + k * step);
        const at = reading.at + k;
        const from = reading.at % FINE;
        const crosses = from !== 0 && from + k > FINE;
        const cost =
          reading.cost +
          Math.min(MAX_ONSET_COST, (error / ONSET_SPREAD) ** 2 / 2) +
          (VALUE_COST[k] ?? ODD_VALUE) +
          (PLACE_COST[at % FINE] as number) +
          (crosses ? SYNCOPATION_COST : 0);
        const beat = Math.min(reading.first * bend, Math.max(reading.first / bend, reading.beat + (FOLLOW_TEMPO * error * FINE) / Math.max(k, FINE)));
        const next: Reading = { cost, place: onset - (1 - FOLLOW_PLACE) * error, beat, first: reading.first, at, before: reading };
        // readings that have come to the same beat are one: the cheaper stays
        const name = `${at % FINE} ${Math.round(Math.log(beat) * 60)} ${Math.round(next.place * 50)}`;
        const other = best.get(name);
        if (!other || other.cost > cost) best.set(name, next);
      }
    }
    readings = [...best.values()].sort((a, b) => a.cost - b.cost).slice(0, READINGS);
  }
  let reading: Reading | undefined = readings.reduce((a, b) => (b.cost < a.cost ? b : a));
  const last = reading;
  const places: number[] = [];
  for (; reading; reading = reading.before) places.unshift(reading.at);
  const span = ((places[count - 1] as number) - (places[0] as number)) / FINE;
  const beat = fixedBpm !== undefined ? 60 / fixedBpm : span > 0 ? ((notes[count - 1] as Timed).start - start) / span : last.beat;
  return { places, beat };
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
  readonly guessed: { readonly bpm: boolean; /** The metre was asked for and is clear; when it is not, `beats` is 4 and means nothing. */ readonly metre: boolean };
  /** Notes and rests, without gaps, from step 0. */
  readonly items: GridItem[];
}

/** Whole steps: the steps of a bar. */
export const stepsPerBar = (beats: number, perBeat: PerBeat, unit: 2 | 4 | 8 = 4): number => (beats * perBeat * 4) / unit;

/** A gap of at least this many beats, heard in every place where the same two notes follow each other (two or more times), is a rest. */
const FIGURE_GAP_BEATS = 0.4;

/**
 * Short rests cannot be told from a legato gap by their length alone (see CLAUDE.md), but a tune repeats its figures: when the same
 * pair of pitches is followed by a clear silence EVERY time it occurs (at least twice), that silence is written. Gives the indices of
 * the notes followed by such a rest.
 */
export function repeatedGaps(notes: readonly Timed[], beatSeconds: number): Set<number> {
  const byPair = new Map<string, number[]>();
  for (let i = 0; i + 1 < notes.length; i++) {
    const key = `${(notes[i] as Timed).midi}>${(notes[i + 1] as Timed).midi}`;
    byPair.set(key, [...(byPair.get(key) ?? []), i]);
  }
  const result = new Set<number>();
  for (const indices of byPair.values()) {
    if (indices.length < 2) continue;
    const gaps = indices.map((i) => ((notes[i + 1] as Timed).start - (notes[i] as Timed).end) / beatSeconds);
    if (gaps.every((gap) => gap >= FIGURE_GAP_BEATS)) for (const i of indices) result.add(i);
  }
  return result;
}

/** A silence shorter than this many beats is a breath or a note that stopped early: the note is written up to the next one. */
const BREATH_BEATS = 0.95;
/** The last note has no next one: a sound this much shorter than a whole number of beats still fills it. */
const LAST_NOTE_BEATS = 0.2;

/** Tempo, and the notes and rests on the grid: quavers, or semiquavers when the melody has any. */
export function transcribeRhythm(notes: readonly Timed[], choice: RhythmChoice = {}): Rhythm {
  const { places, beat } = findBeat(notes, choice.bpm);
  const perBeat: PerBeat = places.some((place) => place % 2 !== 0) ? 4 : 2;
  const fine = FINE / perBeat;
  const rests = repeatedGaps(notes, beat);
  const items: GridItem[] = [];
  if ((places[0] ?? 0) > 0) items.push({ start: 0, length: (places[0] as number) / fine });
  notes.forEach((note, index) => {
    const start = (places[index] as number) / fine;
    const sounds = (note.end - note.start) / beat;
    const next = places[index + 1];
    const extra = note.uncertain ? { uncertain: true } : {};
    if (next === undefined) {
      const length = sounds < 0.6 ? 1 : Math.max(1, Math.round(sounds + LAST_NOTE_BEATS)) * perBeat;
      items.push({ start, length, midi: note.midi, ...extra });
      return;
    }
    const room = next / fine - start;
    const gap = ((notes[index + 1] as Timed).start - note.end) / beat;
    let length = room;
    if (gap >= BREATH_BEATS || rests.has(index)) {
      // the note takes the whole half beats it sounds in, the silence the rest
      const half = perBeat / 2;
      const written = Math.max(1, Math.ceil(sounds * 2 - 0.35) * half);
      if (written < room) length = written;
    }
    items.push({ start, length, midi: note.midi, ...extra });
    if (length < room) items.push({ start: start + length, length: room - length });
  });
  const heard: Rhythm = {
    bpm: Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(60 / beat))),
    beats: choice.beats ?? 4,
    unit: choice.unit ?? 4,
    perBeat,
    guessed: { bpm: choice.bpm === undefined, metre: false },
    items,
  };
  if (choice.beats !== undefined) return heard;
  const metre = guessMetre(places, notes.map((note) => note.midi), heard.bpm);
  // (a tempo the user fixed is not halved)
  if (!metre || metre.sure < SURE_ENOUGH || (metre.halved && (choice.bpm !== undefined || perBeat !== 2))) return heard;
  // values written half as long: the same steps, twice as many in a crotchet that is twice as slow (only without semiquavers, so `perBeat` is 2)
  const written: PerBeat = metre.halved ? 4 : perBeat;
  // an upbeat is written as rests before it in a full first bar
  const bar = (metre.beats * 16) / metre.unit;
  const rest = (((bar - metre.upbeat) % bar) * written) / FINE;
  const lead = items[0] && items[0].midi === undefined ? items[0].length : 0;
  return {
    ...heard,
    bpm: metre.halved ? Math.max(MIN_BPM, Math.round(heard.bpm / 2)) : heard.bpm,
    beats: metre.beats,
    unit: metre.unit,
    perBeat: written,
    guessed: { ...heard.guessed, metre: true },
    items: shiftItems(items, rest - lead, metre.beats, written, metre.unit),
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
