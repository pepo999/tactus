/**
 * Transcription, step 5: the metre. The notes are already on the grid (`findBeat`), so what is left is to find how they fall into bars: every
 * metre is tried with every place of the first bar line (so an upbeat is found too), and the reading that explains the melody best is taken, but
 * only when it is clearly better than the readings in the other metres. Only 3/4, 4/4 and 6/8: 2/4 cannot be told from 4/4 by ear, and the rarer ones
 * are left to the user. The weights were found by a script, together with the table in `metreData.ts`. Pure.
 */
import { LENGTHS, LENGTH_COST, type GuessedMetre } from './metreData';

export interface MetreGuess {
  readonly beats: number;
  readonly unit: 4 | 8;
  /** Semiquavers (as written, see `halved`) from the first note to the first bar line; 0 = it starts the bar. */
  readonly upbeat: number;
  /** The values are to be written half as long: a tune heard twice as fast as it is (a 6/8 whose quavers seemed crotchets). */
  readonly halved: boolean;
  /** How sure the metre is, 0 to 1. */
  readonly sure: number;
}

const METRES: readonly { readonly name: GuessedMetre; readonly beats: number; readonly unit: 4 | 8; readonly bar: number; readonly bias: number }[] = [
  { name: '3/4', beats: 3, unit: 4, bar: 12, bias: 0.25 },
  { name: '4/4', beats: 4, unit: 4, bar: 16, bias: 0 },
  { name: '6/8', beats: 6, unit: 8, bar: 12, bias: 0.32 },
];

/** What each clue is worth. */
const WEIGHTS = {
  /** An upbeat of half a bar or more is unusual, one of up to a quarter of it is common. */
  halfUpbeat: -1.8,
  longUpbeat: -2.71,
  shortUpbeat: 0.83,
  /** The note lengths are the usual ones for their places in the bar. */
  lengths: 0.58,
  /** The rhythm, and the steps of the melody, come back one bar later, or two, or four. */
  rhythmAfterBar: 2.13,
  tuneAfterBar: 3.66,
  rhythmAfterTwo: 1.45,
  tuneAfterTwo: 5.01,
  rhythmAfterFour: 3.51,
  tuneAfterFour: 2.69,
  /** Bars that begin with a note, and not with one held over the bar line. */
  downbeats: 10.85,
  /** Where the bar has two halves: notes at its beginning against notes at its middle (read together with `downbeats`, which is worth more), and their lengths. */
  moreAtStart: -11.36,
  longerAtStart: 0.49,
  /** The last note begins a bar. */
  endsAtStart: -1.07,
  /** Halving is unlikely, and less so the faster the crotchets heard (per doubling of the tempo above 100). */
  halved: -6.97,
  halvedWhenFast: 6.81,
} as const;

export const MIN_NOTES = 8;
/** Below this the metre is not written: no bar lines are better than wrong ones. */
export const SURE_ENOUGH = 0.8;
/** Values are halved only if the crotchet heard is at least this fast. */
const HALVED_MIN_BPM = 80;

const mod = (value: number, by: number): number => ((value % by) + by) % by;

/** How much of the melody is found again `lag` semiquavers later: its rhythm and its steps. */
function repeats(places: readonly number[], midis: readonly number[], lag: number): { rhythm: number; tune: number } {
  const last = places.length - 1;
  const end = places[last] as number;
  if (end - (places[0] as number) < lag * 1.5) return { rhythm: 0, tune: 0 };
  const indexAt = new Map(places.map((place, index) => [place, index]));
  const length = (i: number): number => (places[i + 1] as number) - (places[i] as number);
  const step = (i: number): number => (midis[i + 1] as number) - (midis[i] as number);
  let asked = 0;
  let rhythm = 0;
  let tune = 0;
  for (let i = 0; i < last; i++) {
    if ((places[i] as number) + lag > end) break;
    asked++;
    const j = indexAt.get((places[i] as number) + lag);
    if (j === undefined || j >= last) continue;
    if (length(i) === length(j)) rhythm++;
    if (step(i) === step(j)) tune++;
  }
  return asked === 0 ? { rhythm: 0, tune: 0 } : { rhythm: rhythm / asked - 0.3, tune: tune / asked - 0.1 };
}

/** `places` = where the notes start, in semiquavers; `midis` = their pitches; `bpm` = the crotchets heard in a minute. */
export function guessMetre(places: readonly number[], midis: readonly number[], bpm: number): MetreGuess | undefined {
  const count = places.length;
  if (count < MIN_NOTES) return undefined;
  const from = places[0] as number;
  const heard = places.map((place) => place - from);
  const readings: { guess: Omit<MetreGuess, 'sure'>; name: GuessedMetre; score: number }[] = [];
  for (const halved of [false, true]) {
    if (halved && (bpm < HALVED_MIN_BPM || heard.some((place) => place % 2 !== 0))) continue;
    const at = halved ? heard.map((place) => place / 2) : heard;
    const meanLength = (at[count - 1] as number) / (count - 1);
    const lengths = at.slice(1).map((place, i) => place - (at[i] as number));
    for (const { name, beats, unit, bar, bias } of METRES) {
      const once = repeats(at, midis, bar);
      const twice = repeats(at, midis, 2 * bar);
      const four = repeats(at, midis, 4 * bar);
      for (let upbeat = 0; upbeat < bar; upbeat += 2) {
        const inBar = at.map((place) => mod(place - upbeat, bar));
        const cost = lengths.reduce((sum, length, i) => {
          const column = (LENGTHS as readonly number[]).indexOf(length);
          return sum + (LENGTH_COST[name][inBar[i] as number]?.[column < 0 ? LENGTHS.length : column] ?? 0);
        }, 0);
        // the notes at the beginning of a bar, and (where it has two halves) at its middle
        const middle = name === '3/4' ? -1 : bar / 2;
        const notesAt = (place: number): number => inBar.filter((p) => p === place).length;
        const lengthAt = (place: number): number => {
          const those = lengths.filter((_, i) => inBar[i] === place);
          return those.length === 0 ? 0 : those.reduce((a, b) => a + b, 0) / those.length / meanLength;
        };
        const lines = Math.floor(((at[count - 1] as number) - upbeat) / bar) + 1;
        const W = WEIGHTS;
        const score =
          bias +
          (upbeat === bar / 2 ? W.halfUpbeat : upbeat > bar / 2 ? W.longUpbeat : upbeat > 0 && upbeat <= bar / 4 ? W.shortUpbeat : 0) +
          (W.lengths * -cost) / 10 / Math.sqrt(count - 1) +
          W.rhythmAfterBar * once.rhythm +
          W.tuneAfterBar * once.tune +
          W.rhythmAfterTwo * twice.rhythm +
          W.tuneAfterTwo * twice.tune +
          W.rhythmAfterFour * four.rhythm +
          W.tuneAfterFour * four.tune +
          (W.downbeats * notesAt(0)) / Math.max(1, lines) +
          (middle < 0 ? 0 : (W.moreAtStart * (notesAt(0) - notesAt(middle))) / count + W.longerAtStart * (lengthAt(0) - lengthAt(middle))) +
          (inBar[count - 1] === 0 ? W.endsAtStart : 0) +
          (halved ? W.halved + W.halvedWhenFast * Math.log2(bpm / 100) : 0);
        readings.push({ guess: { beats, unit, upbeat, halved }, name, score });
      }
    }
  }
  const best = readings.reduce((a, b) => (b.score > a.score ? b : a));
  const share = (list: typeof readings): number => list.reduce((sum, reading) => sum + Math.exp(reading.score - best.score), 0);
  return { ...best.guess, sure: share(readings.filter((reading) => reading.name === best.name)) / share(readings) };
}
