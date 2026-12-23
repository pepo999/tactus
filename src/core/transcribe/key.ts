/**
 * Transcription: the key that fits the notes best. The Krumhansl-Schmuckler method: the length-weighted pitch-class histogram is
 * compared (correlation) with the major and minor profiles turned to each of the twelve tonics; the first and last notes count
 * extra for the tonic. If the two best keys are too close, no key is returned (the caller writes no key signature).
 */
import type { HeardNote } from './notes';

/** The scales of the key choice: the guess finds major or minor only, the user may pick any of Fux's modes too. */
export type KeyScaleName = 'major' | 'minor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian';
export const KEY_SCALES: readonly KeyScaleName[] = ['major', 'minor', 'dorian', 'phrygian', 'lydian', 'mixolydian'];

/** The degrees that belong to each scale, in semitones from the tonic (in minor the raised sixth and seventh too). */
export const KEY_DEGREES: Readonly<Record<KeyScaleName, readonly number[]>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 9, 10, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10, 11],
};

export interface GuessedKey {
  /** 0 = C ... 11 = B. */
  readonly tonic: number;
  readonly scale: KeyScaleName;
}

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

const correlation = (a: readonly number[], b: readonly number[]): number => {
  const mean = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    const x = (a[i] as number) - ma;
    const y = (b[i] as number) - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return da === 0 || db === 0 ? 0 : num / Math.sqrt(da * db);
};

const MAJOR_DEGREES = [0, 2, 4, 5, 7, 9, 11];
/** The natural minor and the raised seventh. */
const MINOR_DEGREES = [0, 2, 3, 5, 7, 8, 10];
/** The raised sixth and seventh of the minor are possible but less sure: half the penalty. */
const MINOR_RAISED = [9, 11];
const OUTSIDE_WEIGHT = 1.5;

/** How much better the best key must be than the best of the OTHER key (not the relative or neighbouring one) to be returned. */
export const KEY_MARGIN = 0.03;

export interface KeyScore extends GuessedKey {
  readonly score: number;
}

/** Every key with its score, best first. */
export function rankKeys(notes: readonly Pick<HeardNote, 'start' | 'end' | 'midi'>[]): KeyScore[] {
  const histogram = new Array<number>(12).fill(0);
  notes.forEach((note, index) => {
    const edge = index === 0 || index === notes.length - 1 ? 1.5 : 1;
    histogram[((note.midi % 12) + 12) % 12] = (histogram[((note.midi % 12) + 12) % 12] as number) + Math.max(0.05, note.end - note.start) * edge;
  });
  const ranked: KeyScore[] = [];
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const scale of ['major', 'minor'] as const) {
      const profile = scale === 'major' ? MAJOR : MINOR;
      const turned = histogram.map((_, pc) => profile[(pc - tonic + 12) % 12] as number);
      let score = correlation(histogram, turned);
      // length sounding outside the key's scale counts against it (a tune with E flat and no E is not in F major)
      const total = histogram.reduce((a, b) => a + b, 0);
      const inside = scale === 'major' ? MAJOR_DEGREES : MINOR_DEGREES;
      const outside = histogram.reduce((sum, length, pc) => {
        const degree = (pc - tonic + 12) % 12;
        return sum + (inside.includes(degree) ? 0 : scale === 'minor' && MINOR_RAISED.includes(degree) ? length / 2 : length);
      }, 0);
      if (total > 0) score -= OUTSIDE_WEIGHT * (outside / total);
      // the last note is usually the tonic; the first often is
      const last = notes[notes.length - 1];
      if (last && (((last.midi - tonic) % 12) + 12) % 12 === 0) score += 0.08;
      const first = notes[0];
      if (first && (((first.midi - tonic) % 12) + 12) % 12 === 0) score += 0.03;
      ranked.push({ tonic, scale, score });
    }
  }
  return ranked.sort((a, b) => b.score - a.score);
}

/** The best key, or undefined when there are too few notes or no key is clearly better than the rest. */
export function guessKey(notes: readonly Pick<HeardNote, 'start' | 'end' | 'midi'>[]): GuessedKey | undefined {
  if (notes.length < 4) return undefined;
  const ranked = rankKeys(notes);
  const best = ranked[0] as KeyScore;
  const next = ranked[1] as KeyScore;
  if (best.score - next.score < KEY_MARGIN && !isRelative(best, next)) return undefined;
  if (best.score < 0.4) return undefined;
  return { tonic: best.tonic, scale: best.scale };
}

/** A major key and its relative minor use the same notes: their closeness is not a doubt about the notes, the best one is taken. */
const isRelative = (a: GuessedKey, b: GuessedKey): boolean =>
  a.scale !== b.scale && (a.scale === 'major' ? (a.tonic + 9) % 12 === b.tonic : (b.tonic + 9) % 12 === a.tonic);
