/**
 * First species in three and four voices, tonal setting (Salzer & Schachter, three parts, with the four-voice relaxations
 * decided by the owner: docs/tonal-species-rules-sheet.md sections K and O). Voices are numbered from the highest (0) to the
 * lowest (the bass); the cantus firmus may be in any of them. Rules are written for any pair of voices, so the number of
 * voices is read from the exercise.
 */
import {
  comparePitch,
  directionBetween,
  intervalBetween,
  midi,
  motionBetween,
  scalePitchClasses,
  simpleNumber,
  STEP_SEMITONES,
  tonicOf,
  type Exercise,
  type Pitch,
  type PitchClass,
} from '../../core';
import { harmonicPoints, isImperfectConsonance, isConsonance, isStep, perfectKind, type HarmonicPoint } from '../analysis';
import { intervalParams, pairs, runs, violation } from '../helpers';
import { species1Rhythm } from '../species1';
import type { NoteRef, Rule, RuleId, Violation } from '../types';
import {
  MIDDLE_PERFECT_MIN,
  MIDDLE_PERFECT_SHARE,
  sixthLeaps,
  tendencyToneLeap,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  tonalRepeatedNote,
} from './species1';

/** More than this many incomplete chords in a row is a suggestion. */
export const MAX_INCOMPLETE_IN_ROW = 2;
/** Outer voices: at least a fifth apart in the middle, never more than two octaves; above a thirteenth is a suggestion. */
export const OUTER_MIN = 5;
export const OUTER_MAX = 15;
export const OUTER_COMFORT = 13;

// ---------------------------------------------------------------- helpers

const bassOf = (exercise: Exercise): number => exercise.voices.length - 1;
const chordCount = (exercise: Exercise): number => exercise.voices[0]?.events.length ?? 0;

function voicePairs(exercise: Exercise): [number, number][] {
  const result: [number, number][] = [];
  for (let upper = 0; upper < exercise.voices.length; upper++) {
    for (let lower = upper + 1; lower < exercise.voices.length; lower++) result.push([upper, lower]);
  }
  return result;
}

function refs(...all: HarmonicPoint[]): NoteRef[] {
  return all.flatMap((point) => [point.upper.ref, point.lower.ref]);
}

interface Sounding {
  readonly pitch: Pitch;
  readonly ref: NoteRef;
}

/** The notes sounding together at chord `index`, highest voice first (undefined where a voice has no note). */
function chordAt(exercise: Exercise, index: number): (Sounding | undefined)[] {
  return exercise.voices.map((voice, voiceIndex) => {
    const event = voice.events[index];
    return event?.kind === 'note' ? { pitch: event.pitch, ref: { voiceIndex, eventIndex: index } } : undefined;
  });
}

const chordRefs = (chord: readonly (Sounding | undefined)[]): NoteRef[] => chord.flatMap((entry) => (entry ? [entry.ref] : []));

function semitonesOf(pc: PitchClass): number {
  return STEP_SEMITONES[pc.step] + pc.alter;
}

/** Semitones above the tonic, 0-11. */
function degreeOf(exercise: Exercise, pc: PitchClass): number {
  return (((semitonesOf(pc) - semitonesOf(tonicOf(exercise.tonality))) % 12) + 12) % 12;
}

/** The degrees (semitones above the tonic) of the tonic triad. */
function tonicTriad(exercise: Exercise): number[] {
  const scale = scalePitchClasses(exercise.tonality);
  return [0, ...[scale[2], scale[4]].flatMap((pc) => (pc ? [degreeOf(exercise, pc)] : []))];
}

const pitchClassKey = (pitch: Pitch): string => `${pitch.step}:${pitch.alter}`;

/** Number of distinct pitch classes of a chord. */
function distinctCount(chord: readonly (Sounding | undefined)[]): number {
  return new Set(chord.flatMap((entry) => (entry ? [pitchClassKey(entry.pitch)] : []))).size;
}

/**
 * The diminished triad in first inversion (the only chord where a tritone between two upper voices is accepted): every
 * voice is a unison/octave, a minor third or a major sixth over the bass, and both of the last two are present.
 */
export function isDiminishedSix(pitches: readonly Pitch[]): boolean {
  const bass = pitches.at(-1);
  if (!bass) return false;
  const above = pitches.slice(0, -1).map((pitch) => (((midi(pitch) - midi(bass)) % 12) + 12) % 12);
  return above.every((value) => [0, 3, 9].includes(value)) && above.includes(3) && above.includes(9);
}

function isTritone(upper: Pitch, lower: Pitch): boolean {
  const interval = intervalBetween(upper, lower);
  const simple = simpleNumber(interval);
  return (simple === 4 && interval.quality === 'augmented') || (simple === 5 && interval.quality === 'diminished');
}

// ---------------------------------------------------------------- errors: the chord

/**
 * Every voice is consonant with the bass (the fourth is a dissonance); two upper voices are consonant, or a perfect fourth
 * (a first-inversion chord), or a tritone in the diminished 6 chord. Seconds and sevenths between upper voices are errors.
 */
export const tonalMultiDissonance: Rule = (exercise) =>
  voicePairs(exercise).flatMap(([upper, lower]) =>
    harmonicPoints(exercise, upper, lower)
      .filter((point) => {
        if (isConsonance(point.interval)) return false;
        if (lower === bassOf(exercise)) return true;
        if (simpleNumber(point.interval) === 4 && point.interval.quality === 'perfect') return false;
        if (isTritone(point.upper.note.pitch, point.lower.note.pitch)) {
          const chord = chordAt(exercise, point.upper.ref.eventIndex).flatMap((entry) => (entry ? [entry.pitch] : []));
          return !isDiminishedSix(chord);
        }
        return true;
      })
      .map((point) =>
        violation('dissonance', 'error', refs(point), { reason: lower === bassOf(exercise) ? 'bass' : 'upper', tonal: 1, ...intervalParams(point.interval) }),
      ),
  );

/**
 * The first chord is the tonic triad with the tonic in the bass; no note is doubled except the tonic (the top voice may
 * start on the third).
 */
export const tonalMultiOpening: Rule = (exercise) => {
  const chord = chordAt(exercise, 0);
  const bass = chord[bassOf(exercise)];
  if (!bass) return [];
  const all = chordRefs(chord);
  const tonic = tonicOf(exercise.tonality);
  if (bass.pitch.step !== tonic.step || bass.pitch.alter !== tonic.alter) {
    return [violation('multiOpening', 'error', all, { reason: 'bassNotTonic' })];
  }
  const triad = tonicTriad(exercise);
  if (chord.some((entry) => entry && !triad.includes(degreeOf(exercise, entry.pitch)))) {
    return [violation('multiOpening', 'error', all, { reason: 'notTonicChord' })];
  }
  const seen = new Set<string>();
  for (const entry of chord) {
    if (!entry) continue;
    const key = pitchClassKey(entry.pitch);
    if (seen.has(key) && degreeOf(exercise, entry.pitch) !== 0) return [violation('multiOpening', 'error', all, { reason: 'doubled' })];
    seen.add(key);
  }
  return [];
};

/** The last chord: the tonic in the bass, the outer voices an octave or unison, every note of the tonic triad (the third may be missing). */
export const tonalMultiClosing: Rule = (exercise) => {
  const index = chordCount(exercise) - 1;
  const chord = chordAt(exercise, index);
  const bass = chord[bassOf(exercise)];
  const top = chord[0];
  if (!bass || !top) return [];
  const all = chordRefs(chord);
  const tonic = tonicOf(exercise.tonality);
  if (bass.pitch.step !== tonic.step || bass.pitch.alter !== tonic.alter) return [violation('multiClosing', 'error', all, { reason: 'notTonic' })];
  const triad = tonicTriad(exercise);
  if (chord.some((entry) => entry && !triad.includes(degreeOf(exercise, entry.pitch)))) return [violation('multiClosing', 'error', all, { reason: 'notTriad' })];
  const interval = intervalBetween(top.pitch, bass.pitch);
  return perfectKind(interval) === 'unisonOrOctave'
    ? []
    : [violation('multiClosing', 'error', [top.ref, bass.ref], { reason: 'notOctave', ...intervalParams(interval) })];
};

/**
 * The cadence: the next-to-last chord is a complete dominant (V or V6) or the leading-tone triad in first inversion (vii 6),
 * so it holds the leading tone and the second degree; the leading tone rises to the tonic and, in the outer voices, the second
 * degree falls to it by step. V with the dominant in the bass (the bass leaps to the tonic) is acceptable, not preferred: a remark.
 * A leading tone in an inner voice that does not rise to the tonic is a suggestion.
 */
export const tonalMultiCadence: Rule = (exercise) => {
  const count = chordCount(exercise);
  if (count < 2) return [];
  const penultimate = chordAt(exercise, count - 2);
  const last = chordAt(exercise, count - 1);
  const bassIndex = bassOf(exercise);
  const all = [...chordRefs(penultimate), ...chordRefs(last)];
  const degrees = penultimate.map((entry) => (entry ? degreeOf(exercise, entry.pitch) : -1));
  const set = [...new Set(degrees)].sort((a, b) => a - b).join(',');
  const dominant = set === '2,7,11';
  const leadingToneChord = set === '2,5,11';
  const bassDegree = degrees[bassIndex];
  const bassOk = dominant ? bassDegree === 7 || bassDegree === 11 : leadingToneChord && bassDegree === 2;
  if (!bassOk) return [violation('multiCadence', 'error', all, { reason: set.split(',').length < 3 ? 'incomplete' : 'notDominant' })];
  const found: Violation[] = [];
  const tonic = tonicOf(exercise.tonality);
  const toTonic = (from: Pitch, to: Pitch | undefined, direction: 'ascending' | 'descending') =>
    to !== undefined && to.step === tonic.step && to.alter === tonic.alter && isStep(intervalBetween(from, to)) && directionBetween(from, to) === direction;
  penultimate.forEach((entry, voice) => {
    if (!entry) return;
    const next = last[voice]?.pitch;
    const outer = voice === 0 || voice === bassIndex;
    const degree = degrees[voice];
    if (degree === 11 && !toTonic(entry.pitch, next, 'ascending')) {
      found.push(violation('multiCadence', outer ? 'error' : 'suggestion', [entry.ref, ...(last[voice] ? [last[voice].ref] : [])], { reason: 'leadingTone' }));
    }
    if (degree === 2 && outer && !toTonic(entry.pitch, next, 'descending')) {
      found.push(violation('multiCadence', 'error', [entry.ref, ...(last[voice] ? [last[voice].ref] : [])], { reason: 'secondDegree' }));
    }
  });
  if (dominant && bassDegree === 7) found.push(violation('multiCadence', 'remark', all, { reason: 'dominantLeap' }));
  return found;
};

// ---------------------------------------------------------------- errors: pairs of voices

/** The move of a voice between two chords, from the points of a pair. */
const voiceMove = (exercise: Exercise, voice: number, from: number, to: number): { from: Pitch; to: Pitch } | undefined => {
  const a = exercise.voices[voice]?.events[from];
  const b = exercise.voices[voice]?.events[to];
  return a?.kind === 'note' && b?.kind === 'note' ? { from: a.pitch, to: b.pitch } : undefined;
};

/**
 * A hidden fifth or octave between an inner and an outer voice is accepted when the other outer voice moves in contrary
 * motion and, if the top voice is one of the two, it moves by step.
 */
function hiddenAccepted(exercise: Exercise, outer: number, inner: number, previous: HarmonicPoint, current: HarmonicPoint): boolean {
  const bass = bassOf(exercise);
  const otherOuter = outer === 0 ? bass : 0;
  const from = previous.upper.ref.eventIndex;
  const to = current.upper.ref.eventIndex;
  const mover = voiceMove(exercise, outer, from, to);
  const other = voiceMove(exercise, otherOuter, from, to);
  if (!mover || !other) return false;
  const direction = directionBetween(mover.from, mover.to);
  const otherDirection = directionBetween(other.from, other.to);
  const contrary = direction !== 'unison' && otherDirection !== 'unison' && direction !== otherDirection;
  const top = voiceMove(exercise, 0, from, to);
  const topStep = outer === 0 || inner === 0 ? top !== undefined && isStep(intervalBetween(top.from, top.to)) : true;
  return contrary && topStep;
}

/**
 * Parallel fifths, octaves and unisons between any two voices are errors, as are the "antiparallel" ones and a unison followed
 * by an octave. A fifth or octave reached by similar motion (hidden) is an error between the outer voices (except into the final
 * octave by a cadence); between an inner and an outer voice it is accepted when `hiddenAccepted`, otherwise an error with three
 * voices and a suggestion with four; between two inner voices a suggestion.
 */
export const tonalMultiPerfects: Rule = (exercise) => {
  const bass = bassOf(exercise);
  const voices = exercise.voices.length;
  return voicePairs(exercise).flatMap(([upper, lower]) => {
    const all = harmonicPoints(exercise, upper, lower);
    return pairs(all).flatMap(([previous, current], index): Violation[] => {
      const found: Violation[] = [];
      const kind = perfectKind(current.interval);
      const moved = motionBetween(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch);
      const a = previous.interval.number;
      const b = current.interval.number;
      if ((a === 1 && b === 8) || (a === 8 && b === 1)) found.push(violation('unisonOctaveExchange', 'error', refs(previous, current)));
      if (kind === undefined) return found;
      if (perfectKind(previous.interval) === kind && moved === 'contraryMotion' && a !== b) {
        found.push(violation('antiparallelPerfects', 'error', refs(previous, current)));
      }
      if (moved !== 'similarMotion') return found;
      const parallel = perfectKind(previous.interval) === kind;
      const ruleId: RuleId = kind === 'fifth' ? (parallel ? 'parallelFifths' : 'hiddenFifths') : parallel ? 'parallelOctaves' : 'hiddenOctaves';
      if (parallel) return [...found, violation(ruleId, 'error', refs(previous, current))];
      // the cadence: a hidden octave into the final chord with a step in one of the voices
      if (kind === 'unisonOrOctave' && current === all.at(-1) && index === all.length - 2) {
        const stepUpper = isStep(intervalBetween(previous.upper.note.pitch, current.upper.note.pitch));
        const stepLower = isStep(intervalBetween(previous.lower.note.pitch, current.lower.note.pitch));
        if (stepUpper || stepLower) return found;
      }
      const outerUpper = upper === 0;
      const outerLower = lower === bass;
      if (outerUpper && outerLower) return [...found, violation(ruleId, 'error', refs(previous, current))];
      if (outerUpper || outerLower) {
        const [outer, inner] = outerUpper ? [upper, lower] : [lower, upper];
        if (hiddenAccepted(exercise, outer, inner, previous, current)) return found;
        return [...found, violation(ruleId, voices === 3 ? 'error' : 'suggestion', refs(previous, current), { inner: 1 })];
      }
      return [...found, violation(ruleId, 'suggestion', refs(previous, current), { inner: 1 })];
    });
  });
};

/** A unison in the middle: an error with three voices, a suggestion with four (it is allowed in the first and last chords). */
export const tonalMultiUnison: Rule = (exercise) =>
  voicePairs(exercise).flatMap(([upper, lower]) =>
    harmonicPoints(exercise, upper, lower)
      .slice(1, -1)
      .filter((point) => point.interval.number === 1)
      .map((point) => violation('unisonInMiddle', exercise.voices.length === 3 ? 'error' : 'suggestion', refs(point))),
  );

/** A voice above one that should be higher (neighbouring voices). */
export const tonalMultiCrossing: Rule = (exercise) =>
  exercise.voices.slice(1).flatMap((_voice, index) =>
    harmonicPoints(exercise, index, index + 1)
      .filter((point) => comparePitch(point.upper.note.pitch, point.lower.note.pitch) < 0)
      .map((point) => violation('voiceCrossing', 'error', refs(point))),
  );

/** A voice moves beyond the note its neighbour has just left (a suggestion: the sheet makes only the crossing an error in more than two voices). */
export const tonalMultiOverlap: Rule = (exercise) =>
  exercise.voices.slice(1).flatMap((_voice, index) =>
    pairs(harmonicPoints(exercise, index, index + 1)).flatMap(([previous, current]) => {
      const upperBelow = comparePitch(current.upper.note.pitch, previous.lower.note.pitch) < 0;
      const lowerAbove = comparePitch(current.lower.note.pitch, previous.upper.note.pitch) > 0;
      return upperBelow || lowerAbove ? [violation('voiceOverlap', 'suggestion', refs(previous, current))] : [];
    }),
  );

/** The outer voices at least a fifth apart in the middle and never more than two octaves; above a thirteenth is a suggestion. */
export const tonalOuterSpacing: Rule = (exercise) => {
  const all = harmonicPoints(exercise, 0, bassOf(exercise));
  return all.flatMap((point, index): Violation[] => {
    const number = point.interval.number;
    const middle = index > 0 && index < all.length - 1;
    if (number > OUTER_MAX) return [violation('outerSpacing', 'error', refs(point), { reason: 'wide', ...intervalParams(point.interval) })];
    if (middle && number < OUTER_MIN) return [violation('outerSpacing', 'error', refs(point), { reason: 'close', ...intervalParams(point.interval) })];
    if (middle && number > OUTER_COMFORT) return [violation('outerSpacing', 'suggestion', refs(point), { reason: 'wide', ...intervalParams(point.interval) })];
    return [];
  });
};

/** The leading tone is never doubled; a note is not tripled in the middle of the exercise. */
export const tonalChordDoubling: Rule = (exercise) => {
  const found: Violation[] = [];
  for (let index = 0; index < chordCount(exercise); index++) {
    const chord = chordAt(exercise, index);
    const present = chord.flatMap((entry) => (entry ? [entry] : []));
    const middle = index > 0 && index < chordCount(exercise) - 1;
    const counts = new Map<string, Sounding[]>();
    for (const entry of present) counts.set(pitchClassKey(entry.pitch), [...(counts.get(pitchClassKey(entry.pitch)) ?? []), entry]);
    for (const same of counts.values()) {
      const first = same[0];
      if (!first) continue;
      if (same.length > 1 && degreeOf(exercise, first.pitch) === 11) found.push(violation('chordDoubling', 'error', same.map((s) => s.ref), { reason: 'leadingTone' }));
      else if (same.length > 2 && middle) found.push(violation('chordDoubling', 'error', same.map((s) => s.ref), { reason: 'tripled' }));
    }
  }
  return found;
};

// ---------------------------------------------------------------- suggestions

/** The fifth of a chord doubled in the middle of the exercise (the third of a first-inversion chord's root position counts as its fifth). */
export const tonalFifthDoubled: Rule = (exercise) => {
  const found: Violation[] = [];
  const bass = bassOf(exercise);
  for (let index = 1; index < chordCount(exercise) - 1; index++) {
    const chord = chordAt(exercise, index);
    const low = chord[bass];
    if (!low) continue;
    const upper = chord.slice(0, bass).flatMap((entry) => (entry ? [entry] : []));
    const over = (entry: Sounding): number => (((midi(entry.pitch) - midi(low.pitch)) % 12) + 12) % 12;
    const hasSeventhFree = upper.every((entry) => [0, 3, 4, 7, 8, 9].includes(over(entry)));
    if (!hasSeventhFree) continue;
    const rootPosition = upper.some((entry) => over(entry) === 7) && upper.every((entry) => ![8, 9].includes(over(entry)));
    const firstInversion = upper.some((entry) => [8, 9].includes(over(entry))) && upper.some((entry) => [3, 4].includes(over(entry)));
    const fifths = upper.filter((entry) => (rootPosition ? over(entry) === 7 : firstInversion ? [3, 4].includes(over(entry)) : false));
    if (fifths.length > 1) found.push(violation('chordDoubling', 'suggestion', fifths.map((entry) => entry.ref), { reason: 'fifth' }));
  }
  return found;
};

/** More than two incomplete chords (fewer than three different notes) in a row in the middle. */
export const tonalIncompleteChords: Rule = (exercise) => {
  const middle = Array.from({ length: Math.max(0, chordCount(exercise) - 2) }, (_v, i) => i + 1).map((index) => ({ index, chord: chordAt(exercise, index) }));
  return runs(middle, (a, b) => (distinctCount(a.chord) < 3) === (distinctCount(b.chord) < 3))
    .filter((run) => run[0] !== undefined && distinctCount(run[0].chord) < 3 && run.length > MAX_INCOMPLETE_IN_ROW)
    .map((run) => violation('incompleteChords', 'suggestion', run.flatMap((entry) => chordRefs(entry.chord)), { count: run.length }));
};

/** The adjacent upper voices (not the pair with the bass) stay within an octave. */
export const tonalUpperSpacing: Rule = (exercise) =>
  exercise.voices.slice(1, -1).flatMap((_voice, index) =>
    harmonicPoints(exercise, index, index + 1)
      .filter((point) => point.interval.number > 8)
      .map((point) => violation('upperSpacing', 'suggestion', refs(point), intervalParams(point.interval))),
  );

/** Three voices, outer voices an octave or more apart: the middle voice lies closer to the top than to the bottom (S&S, a suggestion). */
export const tonalMiddleVoiceHigh: Rule = (exercise) => {
  if (exercise.voices.length !== 3) return [];
  const upperPairs = harmonicPoints(exercise, 0, 1);
  const lowerPairs = harmonicPoints(exercise, 1, 2);
  return upperPairs.flatMap((upper, index): Violation[] => {
    const lower = lowerPairs[index];
    if (!lower || index === 0 || index === upperPairs.length - 1) return [];
    const top = midi(upper.upper.note.pitch);
    const middle = midi(upper.lower.note.pitch);
    const bottom = midi(lower.lower.note.pitch);
    return top - bottom >= 12 && top - middle > middle - bottom ? [violation('middleVoiceLow', 'suggestion', refs(upper, lower))] : [];
  });
};

/** More than three consecutive thirds (or sixths) between any two voices. */
export const tonalMultiConsecutiveImperfect: Rule = (exercise) =>
  voicePairs(exercise).flatMap(([upper, lower]) =>
    runs(harmonicPoints(exercise, upper, lower), (a, b) => simpleNumber(a.interval) === simpleNumber(b.interval))
      .filter((run) => run.length > 3 && run[0] !== undefined && isImperfectConsonance(run[0].interval))
      .map((run) => violation('consecutiveImperfect', 'suggestion', refs(...run), { number: simpleNumber((run[0] as HarmonicPoint).interval), count: run.length })),
  );

/** Too many perfect intervals between the outer voices in the middle. */
export const tonalMultiPerfectInMiddle: Rule = (exercise) => {
  const all = harmonicPoints(exercise, 0, bassOf(exercise));
  const middle = all.slice(1, -1).filter((point) => perfectKind(point.interval) !== undefined && point.interval.number !== 1);
  const limit = Math.max(MIDDLE_PERFECT_MIN, Math.floor(all.length * MIDDLE_PERFECT_SHARE));
  return middle.length > limit ? [violation('perfectInMiddle', 'suggestion', refs(...middle), { count: middle.length, limit })] : [];
};

/** A note and its chromatic alteration in different voices on neighbouring chords. */
export const tonalMultiCrossRelation: Rule = (exercise) => {
  const split = (a: Pitch, b: Pitch) => a.step === b.step && a.alter !== b.alter;
  const found: Violation[] = [];
  for (let index = 1; index < chordCount(exercise); index++) {
    const before = chordAt(exercise, index - 1);
    const now = chordAt(exercise, index);
    voicePairs(exercise).forEach(([a, b]) => {
      const x = before[a];
      const y = now[b];
      const z = before[b];
      const w = now[a];
      if ((x && y && split(x.pitch, y.pitch)) || (z && w && split(z.pitch, w.pitch))) {
        found.push(violation('crossRelation', 'suggestion', [x, y, z, w].flatMap((entry) => (entry ? [entry.ref] : []))));
      }
    });
  }
  return found;
};

/** The high point of an inner voice or the bass is not as important as the soprano's: repeated, it is only a suggestion here. */
export const tonalMultiClimax: Rule = (exercise) => tonalMultipleClimax(exercise).map((v) => ({ ...v, severity: 'suggestion' as const }));

/** All rules for three or four voices in first species, tonal setting, errors first. */
export function tonalMultiRules(_voices: 3 | 4): readonly Rule[] {
  return ALL_RULES;
}

const ALL_RULES: readonly Rule[] = [
  tonalMultiDissonance,
  tonalMultiOpening,
  tonalMultiClosing,
  tonalMultiCadence,
  tonalMultiPerfects,
  tonalMultiUnison,
  tonalMultiCrossing,
  tonalMultiOverlap,
  tonalOuterSpacing,
  tonalChordDoubling,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  tonalMultiClimax,
  tonalRepeatedNote,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  tonalFifthDoubled,
  tonalIncompleteChords,
  tonalUpperSpacing,
  tonalMiddleVoiceHigh,
  tonalMultiConsecutiveImperfect,
  tonalMultiPerfectInMiddle,
  tonalMultiCrossRelation,
];

/**
 * Rules whose findings on the beginning of an exercise can never disappear by adding chords: the solver discards a
 * beginning with them. Left out: the closing, the cadence, the share of perfect intervals and the incomplete chords.
 */
export function tonalMultiPrefix(_voices: 3 | 4): readonly Rule[] {
  return PREFIX_RULES;
}

const PREFIX_RULES: readonly Rule[] = [
  tonalMultiDissonance,
  tonalMultiOpening,
  tonalMultiPerfects,
  tonalMultiUnison,
  tonalMultiCrossing,
  tonalMultiOverlap,
  tonalOuterSpacing,
  tonalChordDoubling,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  tonalRepeatedNote,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  tonalFifthDoubled,
  tonalUpperSpacing,
  tonalMiddleVoiceHigh,
  tonalMultiConsecutiveImperfect,
  tonalMultiCrossRelation,
];

export { species1Rhythm as tonalMultiRhythm };
