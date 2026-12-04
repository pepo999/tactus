import { STEP_SEMITONES, type Alter, type Step } from './pitch';

/** A pitch without octave, e.g. D or F#. */
export interface PitchClass {
  readonly step: Step;
  readonly alter: Alter;
}

/** Fux's six modes. */
export type Mode = 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'aeolian' | 'ionian';

export type KeyScale = 'major' | 'minor';

/**
 * What an exercise is written in: a church mode on any final (transposition allowed),
 * or a major/minor key. Kept separate because the rules may differ
 * (e.g. musica ficta in modes vs. leading tone in keys); the rules engine decides.
 */
export type Tonality =
  | { readonly kind: 'mode'; readonly mode: Mode; readonly final: PitchClass }
  | { readonly kind: 'key'; readonly scale: KeyScale; readonly tonic: PitchClass };

/** Semitones above the final for each scale degree. Minor = natural minor. */
const PATTERNS: Readonly<Record<Mode | KeyScale, readonly number[]>> = {
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

/** The untransposed final of each mode (Fux): D, E, F, G, A, C. */
export const NATURAL_FINALS: Readonly<Record<Mode, PitchClass>> = {
  dorian: { step: 1, alter: 0 },
  phrygian: { step: 2, alter: 0 },
  lydian: { step: 3, alter: 0 },
  mixolydian: { step: 4, alter: 0 },
  aeolian: { step: 5, alter: 0 },
  ionian: { step: 0, alter: 0 },
};

/** A mode on its natural final, or transposed to `final`. */
export function modal(mode: Mode, final: PitchClass = NATURAL_FINALS[mode]): Tonality {
  return { kind: 'mode', mode, final };
}

export function key(tonic: PitchClass, scale: KeyScale): Tonality {
  return { kind: 'key', scale, tonic };
}

export function tonicOf(tonality: Tonality): PitchClass {
  return tonality.kind === 'mode' ? tonality.final : tonality.tonic;
}

/**
 * The seven pitch classes of the tonality, spelled diatonically from the tonic
 * (one per letter). Throws if a degree would need a double sharp/flat.
 */
export function scalePitchClasses(tonality: Tonality): PitchClass[] {
  const tonic = tonicOf(tonality);
  const pattern = PATTERNS[tonality.kind === 'mode' ? tonality.mode : tonality.scale];
  const tonicSemitones = STEP_SEMITONES[tonic.step] + tonic.alter;

  return pattern.map((offset, degree) => {
    const step = ((tonic.step + degree) % 7) as Step;
    const target = tonicSemitones + offset;
    // Shortest signed distance from the natural letter to the target, in -6..5.
    const alter = ((((target - STEP_SEMITONES[step]) % 12) + 18) % 12) - 6;
    if (alter < -1 || alter > 1) {
      throw new RangeError(`Degree ${degree + 1} of this tonality needs a double accidental`);
    }
    return { step, alter: alter as Alter };
  });
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

/** Parses "D", "F#", "Bb". Throws on invalid input. */
export function parsePitchClass(text: string): PitchClass {
  const match = /^([A-G])([#b]?)$/.exec(text.trim());
  if (!match) {
    throw new SyntaxError(`Invalid pitch class: "${text}"`);
  }
  const step = LETTERS.indexOf(match[1] as (typeof LETTERS)[number]) as Step;
  const alter: Alter = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return { step, alter };
}

export function formatPitchClass(pc: PitchClass): string {
  return `${LETTERS[pc.step]}${pc.alter === 1 ? '#' : pc.alter === -1 ? 'b' : ''}`;
}
