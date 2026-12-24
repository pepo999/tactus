/**
 * Bach's four-part chorales, whole, for the section "Corali di Bach": reading the compact data that `scripts/extractBachChorales.py`
 * writes (the format is described there) and finding a chorale in the list. Pure; the data itself is loaded by `loadChorales`.
 */
import { duration, note, rest, type Alter, type Duration, type PitchClass, type Tonality, type VoiceEvent } from '../core';
import type { NotationNumeral, RepeatedPart } from './notation/model';

/** One chorale as it is in the file. */
export interface ChoraleData {
  readonly n: number;
  readonly title: string;
  readonly bwv: string;
  readonly key: string;
  readonly sig: number;
  readonly metre: string;
  readonly bars: string;
  readonly voices: readonly string[];
  readonly chords: string;
}

export interface Chorale {
  /** The four voices, from the soprano. */
  readonly voices: readonly { readonly events: readonly VoiceEvent[] }[];
  /** Notes with a pause sign, "voice:event". */
  readonly fermatas: ReadonlySet<string>;
  /** Where the phrases end and singers breathe, in whole notes from the beginning. */
  readonly breaths: readonly number[];
  readonly barLengths: readonly Duration[];
  /** `null`: an upbeat, or the second part of a bar cut by a repeat. */
  readonly barNumbers: readonly (number | null)[];
  readonly repeats: readonly RepeatedPart[];
  readonly timeChanges: ReadonlyMap<number, string>;
  readonly numerals: readonly NotationNumeral[];
}

/** The key letters of the data ("G", "bb") in the words of the page. */
export type KeyName = (letters: string) => string;

const UNITS = 32;
const inWholes = (units: string | number): Duration => duration(Number(units), UNITS);

const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const alterOf = (signs: string): number => (signs.startsWith('b') ? -signs.length : signs.length);

function readVoice(text: string): { events: VoiceEvent[]; fermatas: { event: number; from: number; to: number }[]; starts: Map<number, number> } {
  const events: VoiceEvent[] = [];
  const fermatas: { event: number; from: number; to: number }[] = [];
  /** Time -> event, for the notes that are struck (not the ones a tie goes on with). */
  const starts = new Map<number, number>();
  let time = 0;
  let tied = false;
  for (const token of text.split(' ')) {
    const match = /^(?:r|([A-G])(#*|b*)(\d))\.(\d+)(~?)(\^?)$/.exec(token);
    if (!match) throw new SyntaxError(`Not a note: ${token}`);
    const [, letter, signs, octave, units, tie, fermata] = match;
    if (letter) {
      // two chorales have a double sharp, which the app's own exercises never write
      const pitch = { step: STEPS.indexOf(letter) as PitchClass['step'], alter: alterOf(signs as string) as Alter, octave: Number(octave) };
      if (!tied) starts.set(time, events.length);
      if (fermata) fermatas.push({ event: events.length, from: time, to: time + Number(units) });
      events.push(note(pitch, inWholes(units as string), tie === '~'));
    } else events.push(rest(inWholes(units as string)));
    tied = tie === '~';
    time += Number(units);
  }
  return { events, fermatas, starts };
}

/**
 * Singers breathe at the end of a phrase and of a repeated part (`sectionEnds`). A phrase ends where the last of its notes with a pause sign ends (the voices may reach it one after the other). No breath where the
 * music rests anyway, nor at the end.
 */
function breathsOf(voices: readonly ReturnType<typeof readVoice>[], sectionEnds: readonly number[]): number[] {
  const pauses = voices.flatMap(({ fermatas }) => fermatas).sort((a, b) => a.from - b.from);
  const ends: number[] = [];
  let end = -1;
  for (const pause of pauses) {
    if (pause.from >= end) {
      if (end >= 0) ends.push(end);
      end = pause.to;
    } else end = Math.max(end, pause.to);
  }
  if (end >= 0) ends.push(end);
  return [...new Set([...ends, ...sectionEnds])].sort((a, b) => a - b).filter((time) => voices.some(({ starts }) => starts.has(time))).map((time) => time / UNITS);
}

export function readChorale(data: ChoraleData, keyName: KeyName): Chorale {
  const read = data.voices.map(readVoice);
  const barLengths: Duration[] = [];
  const barNumbers: (number | null)[] = [];
  const repeats: RepeatedPart[] = [];
  const timeChanges = new Map<number, string>();
  let from: number | undefined;
  let time = 0;
  const sectionEnds: number[] = [];
  data.bars.split(' ').forEach((token, bar) => {
    const match = /^(?:(\d+\/\d+)!)?(\|:)?(\d*)\.(\d+)(:\|)?$/.exec(token);
    if (!match) throw new SyntaxError(`Not a bar: ${token}`);
    const [, change, opens, number, units, closes] = match;
    if (change) timeChanges.set(bar, change);
    if (opens) from = bar;
    barNumbers.push(number ? Number(number) : null);
    barLengths.push(inWholes(units as string));
    time += Number(units);
    if (closes) {
      repeats.push({ ...(from === undefined ? {} : { from }), to: bar + 1 });
      from = undefined;
      sectionEnds.push(time);
    }
  });
  const reading = (text: string): { key?: string; label: string } => {
    const at = text.indexOf(':');
    return at < 0 ? { label: text } : { key: `${keyName(text.slice(0, at))}:`, label: text.slice(at + 1) };
  };
  const numerals = data.chords.split(' ').map((token): NotationNumeral => {
    const [time, names] = token.split('=') as [string, string];
    const [first, second] = names.split('&').map(reading) as [ReturnType<typeof reading>, ReturnType<typeof reading>?];
    const notes = read.flatMap(({ starts }, voiceIndex) => {
      const eventIndex = starts.get(Number(time));
      return eventIndex === undefined ? [] : [{ voiceIndex, eventIndex }];
    });
    return { ...first, ...(second ? { pivot: second.label, ...(second.key ? { pivotKey: second.key } : {}) } : {}), notes: notes.reverse() };
  });
  return {
    voices: read.map(({ events }) => ({ events })),
    fermatas: new Set(read.flatMap(({ fermatas }, voice) => fermatas.map(({ event }) => `${voice}:${event}`))),
    breaths: breathsOf(read, sectionEnds),
    barLengths,
    barNumbers,
    repeats,
    timeChanges,
    numerals,
  };
}

/** Capital: a major third above the final. */
export const isMajor = ({ key }: ChoraleData): boolean => /^[A-G]/.test(key);

/** The church mode of a chorale whose key signature is not that of a major or minor key. */
export function modeOf({ key }: ChoraleData): 'ionian' | 'aeolian' | 'dorian' | 'phrygian' | 'mixolydian' {
  const mode = key.split(':')[1];
  if (mode === 'dor') return 'dorian';
  if (mode === 'phr') return 'phrygian';
  if (mode === 'mix') return 'mixolydian';
  return /^[A-G]/.test(key) ? 'ionian' : 'aeolian';
}

/** The letters of the final: "G", "bb". */
export const finalOf = ({ key }: ChoraleData): string => key.split(':')[0] as string;

export function pitchClassOf(letters: string): PitchClass {
  return { step: STEPS.indexOf((letters[0] as string).toUpperCase()) as PitchClass['step'], alter: alterOf(letters.slice(1)) as Alter };
}

const SHARPS: readonly string[] = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const FLATS: readonly string[] = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'];

/** The major key with the chorale's key signature: only for drawing it (Bach often writes one flat less than the key has). */
export function signatureKey({ sig }: ChoraleData): Tonality {
  return { kind: 'key', tonic: pitchClassOf((sig < 0 ? FLATS[-sig] : SHARPS[sig]) as string), scale: 'major' };
}

/** The key the chorale is in, for the tuning. */
export function homeKey(data: ChoraleData): Tonality {
  return { kind: 'key', tonic: pitchClassOf(finalOf(data)), scale: isMajor(data) ? 'major' : 'minor' };
}

/** Letters without accents or capitals, so that "hochsten" finds "höchsten". */
const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[’']/g, "'").toLowerCase();

export type ModeFilter = 'all' | 'major' | 'minor';

/** By number: the order of the printed collection. */
export const CHORALE_ORDERS = ['number', 'title', 'bwv'] as const;
export type ChoraleOrder = (typeof CHORALE_ORDERS)[number];

/** "36(2)/8" -> [36, 8]: the first work named, and the movement. */
const bwvPlace = ({ bwv }: ChoraleData): [number, number] => {
  const match = /^(\d+)[a-z]?(?:\(\d+\))?(?:\/(\d+))?/.exec(bwv);
  return [Number(match?.[1] ?? Number.POSITIVE_INFINITY), Number(match?.[2] ?? 0)];
};

/** The chorales in another order; equal ones stay in the order of the collection. */
export function sortChorales(chorales: readonly ChoraleData[], order: ChoraleOrder): ChoraleData[] {
  const sorted = [...chorales];
  if (order === 'number') return sorted.sort((a, b) => a.n - b.n);
  if (order === 'bwv') {
    return sorted.sort((a, b) => {
      const [[work, movement], [otherWork, otherMovement]] = [bwvPlace(a), bwvPlace(b)];
      return work - otherWork || movement - otherMovement || a.n - b.n;
    });
  }
  // letters and spaces only: a comma or an apostrophe does not count
  const letters = ({ title }: ChoraleData): string => plain(title).replace(/[^a-z ]/g, '');
  const names = new Map(sorted.map((chorale) => [chorale, letters(chorale)]));
  return sorted.sort((a, b) => {
    const [first, second] = [names.get(a) as string, names.get(b) as string];
    return first < second ? -1 : first > second ? 1 : a.n - b.n;
  });
}

/** Every word searched must be in the title, the BWV number or the number in the collection. */
export function findChorales(chorales: readonly ChoraleData[], text: string, filter: ModeFilter): ChoraleData[] {
  const words = plain(text).split(/\s+/).filter((word) => word !== '' && word !== 'bwv');
  return chorales.filter((chorale) => {
    if (filter !== 'all' && isMajor(chorale) !== (filter === 'major')) return false;
    const title = plain(chorale.title);
    const numbers = [String(chorale.n), ...chorale.bwv.split(/[^\d/]+/)];
    return words.every((word) => (/^\d/.test(word) ? numbers.some((number) => number === word || number.startsWith(`${word}/`)) : title.includes(word)));
  });
}

let loaded: Promise<readonly ChoraleData[]> | undefined;

/** The chorales, fetched the first time they are asked for (about 160 KB on the network). */
export function loadChorales(): Promise<readonly ChoraleData[]> {
  loaded ??= import('./assets/bachChorales.json').then((file) => file.default as readonly ChoraleData[]);
  // offline the first time: the next visit tries again
  loaded.catch(() => (loaded = undefined));
  return loaded;
}
