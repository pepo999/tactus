/**
 * First species in three and four voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). Voices are numbered from the
 * highest (0) to the lowest (the bass); the cantus firmus may be in any of them. Rules are written for any pair of voices,
 * so the number of voices is read from the exercise.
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
import { duboisCrossingOf, duboisLinePrefix, duboisLineRules, duboisRepeatedNote, tritoneRelationOf, chordSuccession, hiddenMotion } from './dubois';
import {
  MIDDLE_PERFECT_MIN,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
} from './species1';

/** More than this many bars in a row with both upper voices in thirds or sixths with the bass is a suggestion. */
export const MAX_PARALLEL_IMPERFECT = 2;
/** The solver keeps the outer voices within two octaves (close or moderately open harmony, Dubois rule 9). */
export const OUTER_MAX = 15;
/**
 * Dubois' three-voice examples take the outer voices to a seventeenth, a nineteenth and once a twentieth; wider than a
 * seventeenth is one suggestion per exercise, as in two voices (rule-check.md, three voices, first species).
 */
export const OUTER_WIDEST = 17;
/** Neighbouring upper voices more than an octave apart on more than this many chords, or ever wider than `UPPER_WIDEST`. */
export const UPPER_WIDE_CHORDS = 2;
export const UPPER_WIDEST = 13;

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

/**
 * The augmented chord of the third degree in minor (III+: the third, the fifth and the raised seventh). Dubois, four voices,
 * second species (PDF 51, his note 2): "realised by conjunct degrees" it may be used, "frequently used by J. S. Bach".
 */
export function isAugmentedMediant(exercise: Exercise, pitches: readonly Pitch[]): boolean {
  const third = scalePitchClasses(exercise.tonality)[2];
  if (!third || degreeOf(exercise, third) !== 3) return false;
  const degrees = new Set(pitches.map((pitch) => degreeOf(exercise, pitch)));
  return degrees.has(3) && degrees.has(11) && [...degrees].every((degree) => degree === 3 || degree === 7 || degree === 11);
}

/** The note is reached and left by step (the notes before and after it in its voice). */
export function steppedAround(exercise: Exercise, ref: NoteRef): boolean {
  const events = exercise.voices[ref.voiceIndex]?.events ?? [];
  const at = events[ref.eventIndex];
  const before = events[ref.eventIndex - 1];
  const after = events[ref.eventIndex + 1];
  if (at?.kind !== 'note' || before?.kind !== 'note' || after?.kind !== 'note') return false;
  return isStep(intervalBetween(before.pitch, at.pitch)) && isStep(intervalBetween(at.pitch, after.pitch));
}

/** The third degree against the raised seventh in III+, both voices moving by step (see `isAugmentedMediant`). */
export function augmentedMediantClash(exercise: Exercise, chord: readonly Pitch[], a: Pitch, b: Pitch): boolean {
  const pair = new Set([degreeOf(exercise, a), degreeOf(exercise, b)]);
  return pair.has(3) && pair.has(11) && isAugmentedMediant(exercise, chord);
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
        if (againstBass(exercise, point)) return true;
        if (simpleNumber(point.interval) === 4 && point.interval.quality === 'perfect') return false;
        if (isTritone(point.upper.note.pitch, point.lower.note.pitch)) {
          const chord = chordAt(exercise, point.upper.ref.eventIndex).flatMap((entry) => (entry ? [entry.pitch] : []));
          return !isDiminishedSix(chord);
        }
        const chord = chordAt(exercise, point.upper.ref.eventIndex).flatMap((entry) => (entry ? [entry.pitch] : []));
        if (augmentedMediantClash(exercise, chord, point.upper.note.pitch, point.lower.note.pitch) && steppedAround(exercise, point.upper.ref) && steppedAround(exercise, point.lower.ref)) return false;
        return true;
      })
      .map((point) =>
        violation('dissonance', 'error', refs(point), { reason: againstBass(exercise, point) ? 'bass' : 'upper', tonal: 1, ...intervalParams(point.interval) }),
      ),
  );

/**
 * Whether the lower note of a pair is the lowest sounding note of its chord: the real bass, also when a voice crosses below the
 * bass part (Dubois PDF 51: the tenor under the bass, the soprano's fourth over the bass part is a sixth over the real bass).
 */
function againstBass(exercise: Exercise, point: { upper: { note: { pitch: Pitch }; ref: { eventIndex: number } }; lower: { note: { pitch: Pitch } } }): boolean {
  const lowNote = Math.min(midi(point.upper.note.pitch), midi(point.lower.note.pitch));
  const chord = chordAt(exercise, point.upper.ref.eventIndex).flatMap((entry) => (entry ? [midi(entry.pitch)] : []));
  return chord.length === 0 || lowNote <= Math.min(...chord);
}

/** The first chord is the tonic triad with the tonic in the bass (the other voices: unison, third, fifth or octave over it). */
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
  return [];
};

/** The last chord: the tonic in the bass, every note of the tonic triad (unison, third, fifth or octave over it). */
export const tonalMultiClosing: Rule = (exercise) => {
  const index = chordCount(exercise) - 1;
  const chord = chordAt(exercise, index);
  const bass = chord[bassOf(exercise)];
  if (!bass) return [];
  const all = chordRefs(chord);
  const tonic = tonicOf(exercise.tonality);
  if (bass.pitch.step !== tonic.step || bass.pitch.alter !== tonic.alter) return [violation('multiClosing', 'error', all, { reason: 'notTonic' })];
  const triad = tonicTriad(exercise);
  return chord.some((entry) => entry && !triad.includes(degreeOf(exercise, entry.pitch))) ? [violation('multiClosing', 'error', all, { reason: 'notTriad' })] : [];
};

/**
 * Whether the degrees (semitones above the tonic) sounding in the next-to-last chord make the cadence chord: a complete dominant with
 * the dominant or the leading tone in the bass, or the leading-tone triad with the second degree in the bass. Extra degrees (passing
 * notes of a moving voice) do not matter.
 */
export function cadenceDegreesComplete(degrees: ReadonlySet<number>, bassDegree: number): boolean {
  const has = (set: readonly number[]) => set.every((degree) => degrees.has(degree));
  return (has([2, 7, 11]) && (bassDegree === 7 || bassDegree === 11)) || (has([2, 5, 11]) && bassDegree === 2);
}

/** Semitones above the tonic of a pitch, 0-11. */
export function degreeAboveTonic(exercise: Exercise, pitch: Pitch): number {
  return degreeOf(exercise, pitch);
}

/**
 * The cadence: the next-to-last chord is a complete dominant (V or V6) or the leading-tone triad in first inversion (vii 6),
 * so it holds the leading tone and the second degree. V with the dominant in the bass (the bass leaps to the tonic) is
 * acceptable, not preferred: a remark. A leading tone that does not rise to the tonic, or a second degree in the bass that
 * does not fall to it, is a suggestion.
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
    // the top part need not end on the tonic (Dubois, three voices, rule 7), so it may rise from the second degree to the third
    // (his four-voice second species, PDF 49, third example: B4 C5 over B2 A2); only the bass must fall
    const outer = voice === bassIndex;
    const degree = degrees[voice];
    if (degree === 11 && !toTonic(entry.pitch, next, 'ascending')) {
      found.push(violation('multiCadence', 'suggestion', [entry.ref, ...(last[voice] ? [last[voice].ref] : [])], { reason: 'leadingTone' }));
    }
    if (degree === 2 && outer && !toTonic(entry.pitch, next, 'descending')) {
      found.push(violation('multiCadence', 'suggestion', [entry.ref, ...(last[voice] ? [last[voice].ref] : [])], { reason: 'secondDegree' }));
    }
  });
  if (dominant && bassDegree === 7) found.push(violation('multiCadence', 'remark', all, { reason: 'dominantLeap' }));
  return found;
};

// ---------------------------------------------------------------- errors: pairs of voices

/** The move of a voice between two chords. */
const voiceMove = (exercise: Exercise, voice: number, from: number, to: number): { from: Pitch; to: Pitch } | undefined => {
  const a = exercise.voices[voice]?.events[from];
  const b = exercise.voices[voice]?.events[to];
  return a?.kind === 'note' && b?.kind === 'note' ? { from: a.pitch, to: b.pitch } : undefined;
};

/**
 * Whether two voices are the outer parts of a chord: the highest and the lowest sounding notes. A voice that another one crosses
 * is not an outer part there (Dubois, three voices, first species, D major, bars 9-10: the soprano reaches an octave with the
 * bass by similar motion while the cantus firmus sounds above it).
 */
function outerAt(exercise: Exercise, index: number, upper: number, lower: number): boolean {
  const sounding = chordAt(exercise, index).flatMap((entry) => (entry ? [entry] : []));
  if (sounding.length === 0) return false;
  // On a unison the voice written outside is the outer part: the highest voice of the top pitch, the lowest of the bottom one.
  const top = sounding.reduce((best, entry) => (midi(entry.pitch) > midi(best.pitch) ? entry : best));
  const bottom = sounding.reduce((best, entry) => (midi(entry.pitch) <= midi(best.pitch) ? entry : best));
  return top.ref.voiceIndex === upper && bottom.ref.voiceIndex === lower;
}

/**
 * Parallel fifths, octaves and unisons between any two voices are errors, as are the "antiparallel" ones and a unison followed
 * by an octave. A fifth or octave reached by similar motion (hidden) is an error between the outer voices (the highest and the
 * lowest sounding notes of the chord it reaches); elsewhere it is accepted when one of the two voices moves by step, otherwise
 * a suggestion. A voice that only leaps an octave does not make a hidden fifth or octave (see `octaveLeap`).
 */
export const tonalMultiPerfects: Rule = (exercise) => {
  return voicePairs(exercise).flatMap(([upper, lower]) => {
    const all = harmonicPoints(exercise, upper, lower);
    return pairs(all).flatMap(([previous, current]): Violation[] => {
      const found: Violation[] = [];
      const kind = perfectKind(current.interval);
      const moved = motionBetween(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch);
      const a = previous.interval.number;
      const b = current.interval.number;
      if ((a === 1 && b === 8) || (a === 8 && b === 1)) found.push(violation('unisonOctaveExchange', 'error', refs(previous, current)));
      if (kind === undefined) return found;
      // the same two notes with an octave leap in both voices are no second fifth (as in `antiparallelPerfects`)
      const sameClass = (side: 'upper' | 'lower') => previous[side].note.pitch.step === current[side].note.pitch.step && previous[side].note.pitch.alter === current[side].note.pitch.alter;
      if (perfectKind(previous.interval) === kind && moved === 'contraryMotion' && a !== b && !(sameClass('upper') && sameClass('lower'))) {
        found.push(violation('antiparallelPerfects', 'error', refs(previous, current)));
      }
      if (moved !== 'similarMotion') return found;
      const parallel = perfectKind(previous.interval) === kind;
      const ruleId: RuleId = kind === 'fifth' ? (parallel ? 'parallelFifths' : 'hiddenFifths') : parallel ? 'parallelOctaves' : 'hiddenOctaves';
      if (parallel) return [...found, violation(ruleId, 'error', refs(previous, current))];
      if (!hiddenMotion(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch)) return found;
      if (outerAt(exercise, current.upper.ref.eventIndex, upper, lower)) return [...found, violation(ruleId, 'error', refs(previous, current))];
      const stepped = [upper, lower].some((voice) => {
        const move = voiceMove(exercise, voice, previous.upper.ref.eventIndex, current.upper.ref.eventIndex);
        return move !== undefined && isStep(intervalBetween(move.from, move.to));
      });
      return stepped ? found : [...found, violation(ruleId, 'suggestion', refs(previous, current), { inner: 1 })];
    });
  });
};

/**
 * Dubois rule 6: voices that cross must not give the impression of two fifths or octaves. The highest and the lowest sounding
 * notes of two neighbouring chords make the same perfect interval, in similar motion, but by another pair of voices than before
 * (so no pair of voices has the parallels itself). A suggestion: Dubois says to avoid it, and tolerates it only with more than
 * four parts.
 */
export const tonalCrossedPerfects: Rule = (exercise) => {
  const length = Math.max(...exercise.voices.map((voice) => voice.events.length));
  const outer = (index: number): [Sounding, Sounding] | undefined => {
    const sounding = chordAt(exercise, index).flatMap((entry) => (entry ? [entry] : []));
    if (sounding.length < 2) return undefined;
    const sorted = [...sounding].sort((a, b) => midi(b.pitch) - midi(a.pitch));
    return [sorted[0] as Sounding, sorted.at(-1) as Sounding];
  };
  const found: Violation[] = [];
  for (let index = 1; index < length; index++) {
    const before = outer(index - 1);
    const after = outer(index);
    if (!before || !after) continue;
    const [top1, bottom1] = before;
    const [top2, bottom2] = after;
    if (top1.ref.voiceIndex === top2.ref.voiceIndex && bottom1.ref.voiceIndex === bottom2.ref.voiceIndex) continue;
    const kind = perfectKind(intervalBetween(top2.pitch, bottom2.pitch));
    if (kind === undefined || perfectKind(intervalBetween(top1.pitch, bottom1.pitch)) !== kind) continue;
    if (motionBetween(top1.pitch, top2.pitch, bottom1.pitch, bottom2.pitch) !== 'similarMotion') continue;
    found.push(violation('crossedPerfects', 'error', [top1.ref, bottom1.ref, top2.ref, bottom2.ref], { kind: kind === 'fifth' ? 5 : 8 }));
  }
  return found;
};

/** A unison in the middle is an error; with four voices tenor and bass may meet, with reserve. */
export const tonalMultiUnison: Rule = (exercise) =>
  voicePairs(exercise).flatMap(([upper, lower]) =>
    harmonicPoints(exercise, upper, lower)
      .slice(1, -1)
      .filter((point) => point.interval.number === 1)
      .map((point) => violation('unisonInMiddle', exercise.voices.length === 4 && upper === 2 ? 'suggestion' : 'error', refs(point))),
  );

/**
 * Neighbouring voices may cross inside the exercise, briefly (see `duboisCrossingOf`). With four voices the two inner voices may
 * stay crossed longer (a remark, never a suggestion): Dubois' own four-voice second species (PDF 50, cantus firmus in the tenor)
 * keeps the alto under the tenor for three and four bars, and his five-voice rules tolerate crossing everywhere but the first bar.
 */
export const tonalMultiCrossing: Rule = (exercise) =>
  exercise.voices.slice(1).flatMap((_voice, index) => {
    const found = duboisCrossingOf(index, index + 1)(exercise);
    const inner = exercise.voices.length >= 4 && index === 1;
    return inner ? found.map((v) => (v.severity === 'suggestion' ? { ...v, severity: 'remark' as const } : v)) : found;
  });

/**
 * A voice moves beyond the note its neighbour has just left (a suggestion). Going into a crossing and out of it always
 * overlaps; the crossing has its own finding, so those moves are not counted twice (Dubois' four-voice example B, bars 6-8).
 * Leaving a unison is no overlap either: both voices left the same note (Dubois, four-voice second species, PDF 50: tenor
 * and bass open on A, then go up to D and B).
 */
export const tonalMultiOverlap: Rule = (exercise) =>
  exercise.voices.slice(1).flatMap((_voice, index) =>
    pairs(harmonicPoints(exercise, index, index + 1)).flatMap(([previous, current]) => {
      const crossed = (point: HarmonicPoint) => comparePitch(point.upper.note.pitch, point.lower.note.pitch) < 0;
      if (crossed(previous) || crossed(current)) return [];
      if (comparePitch(previous.upper.note.pitch, previous.lower.note.pitch) === 0) return [];
      const upperBelow = comparePitch(current.upper.note.pitch, previous.lower.note.pitch) < 0;
      const lowerAbove = comparePitch(current.lower.note.pitch, previous.upper.note.pitch) > 0;
      return upperBelow || lowerAbove ? [violation('voiceOverlap', 'suggestion', refs(previous, current))] : [];
    }),
  );

/** The false tritone relation between the outer voices. */
export const tonalMultiTritone: Rule = (exercise) => tritoneRelationOf(0, bassOf(exercise))(exercise);

/** The outer voices not further than a seventeenth apart: one suggestion per exercise, naming every such chord. */
export const tonalOuterSpacing: Rule = (exercise) => {
  const wide = harmonicPoints(exercise, 0, bassOf(exercise)).filter((point) => point.interval.number > OUTER_WIDEST);
  return wide.length === 0 ? [] : [violation('outerSpacing', 'suggestion', refs(...wide), { reason: 'wide', limit: OUTER_WIDEST })];
};

/** A note tripled in the middle of the exercise (a doubled leading tone is allowed). */
export const tonalChordDoubling: Rule = (exercise) => {
  const found: Violation[] = [];
  for (let index = 1; index < chordCount(exercise) - 1; index++) {
    const counts = new Map<string, Sounding[]>();
    for (const entry of chordAt(exercise, index)) {
      if (entry) counts.set(pitchClassKey(entry.pitch), [...(counts.get(pitchClassKey(entry.pitch)) ?? []), entry]);
    }
    for (const same of counts.values()) {
      if (same.length > 2) found.push(violation('chordDoubling', 'suggestion', same.map((s) => s.ref), { reason: 'tripled' }));
    }
  }
  return found;
};

// ---------------------------------------------------------------- suggestions

/**
 * The fifth of a root-position chord doubled in the middle of the exercise. In a 6 chord any note may be doubled: the sixth
 * is best, the third or the bass are allowed (Dubois, three voices, rule 3), so it is not judged.
 */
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
    const fifths = rootPosition ? upper.filter((entry) => over(entry) === 7) : [];
    if (fifths.length > 1) found.push(violation('chordDoubling', 'suggestion', fifths.map((entry) => entry.ref), { reason: 'fifth' }));
  }
  return found;
};

/** Two voices repeat their note at the same time. */
export const tonalDoubleRepetition: Rule = (exercise) =>
  Array.from({ length: Math.max(0, chordCount(exercise) - 1) }, (_v, i) => i + 1).flatMap((index): Violation[] => {
    const before = chordAt(exercise, index - 1);
    const now = chordAt(exercise, index);
    const held = now.flatMap((entry, voice) => {
      const earlier = before[voice];
      return entry && earlier && comparePitch(earlier.pitch, entry.pitch) === 0 ? [[earlier.ref, entry.ref]] : [];
    });
    return held.length > 1 ? [violation('doubleRepetition', 'error', held.flat())] : [];
  });

/**
 * Every upper voice in thirds or sixths with the bass at the same time (the whole texture in parallel 6/3 chords), more than
 * twice in a row: Dubois' three-voice rule 10, "both upper parts". With four voices two inner parts may do it while the top
 * part moves on its own (his four-voice example B, bars 10-12), so all three upper parts would have to, which cannot happen
 * without parallel octaves.
 */
export const tonalParallelImperfects: Rule = (exercise) => {
  const bass = bassOf(exercise);
  const upper = Array.from({ length: bass }, (_v, voice) => harmonicPoints(exercise, voice, bass));
  const together = (upper[0] ?? []).flatMap((_point, i) => {
    const row = upper.map((points) => points[i]);
    return row.every((point): point is HarmonicPoint => point !== undefined) ? [row as HarmonicPoint[]] : [];
  });
  const same = (p: HarmonicPoint[], q: HarmonicPoint[]) => p.every((point, voice) => simpleNumber(point.interval) === simpleNumber((q[voice] as HarmonicPoint).interval));
  return runs(together, same)
    .filter((run) => run.length > MAX_PARALLEL_IMPERFECT && (run[0] ?? []).every((point) => isImperfectConsonance(point.interval)))
    .map((run) => violation('parallelImperfects', 'error', run.flatMap((row) => refs(...row)), { count: run.length }));
};

/**
 * The adjacent upper voices (not the pair with the bass) stay within an octave, apart from a chord or two (Forty Lessons;
 * Dubois' examples go beyond the octave once or twice each, up to a thirteenth). One suggestion per exercise when they are
 * wider than an octave on more than two chords, or wider than a thirteenth anywhere.
 */
export const tonalUpperSpacing: Rule = (exercise) => {
  const wide = exercise.voices.slice(1, -1).flatMap((_voice, index) => harmonicPoints(exercise, index, index + 1).filter((point) => point.interval.number > 8));
  const tooMany = new Set(wide.map((point) => point.upper.ref.eventIndex)).size > UPPER_WIDE_CHORDS;
  const extreme = wide.some((point) => point.interval.number > UPPER_WIDEST);
  return tooMany || extreme ? [violation('upperSpacing', 'suggestion', refs(...wide))] : [];
};

/**
 * More than three consecutive thirds (or sixths) between the outer voices, the two-voice rule (Dubois, three voices, rule 10:
 * "see the same species in two parts"). An inner voice may go on longer with the bass: Dubois' examples have four and five
 * thirds there (nine combinations, C, G and A flat major).
 */
export const tonalMultiConsecutiveImperfect: Rule = (exercise) =>
  runs(harmonicPoints(exercise, 0, bassOf(exercise)), (a, b) => simpleNumber(a.interval) === simpleNumber(b.interval))
    .filter((run) => run.length > 3 && run[0] !== undefined && isImperfectConsonance(run[0].interval))
    .map((run) =>
      // From four parts on the rule "may sometimes be relaxed" for the melodic line (Dubois, footnote to PDF 49): a remark.
      violation('consecutiveImperfect', exercise.voices.length >= 4 ? 'remark' : 'error', refs(...run), {
        number: simpleNumber((run[0] as HarmonicPoint).interval),
        count: run.length,
      }),
    );

/**
 * Too many perfect intervals between the outer voices in the middle: more than a third of the chords (the third of a triad
 * often lies in the middle voice). Dubois' three-voice examples have three in ten chords and four in thirteen; in two voices
 * the limit is a quarter. With four voices two inner voices hold the third and the fifth, so the soprano doubles the bass more
 * often: half the chords (Dubois' four-voice second species: five and six in fourteen chords, PDF 49-50).
 */
export const MULTI_MIDDLE_PERFECT_SHARE = 1 / 3;
export const FOUR_MIDDLE_PERFECT_SHARE = 1 / 2;
export const tonalMultiPerfectInMiddle: Rule = (exercise) => {
  const all = harmonicPoints(exercise, 0, bassOf(exercise));
  const middle = all.slice(1, -1).filter((point) => perfectKind(point.interval) !== undefined && point.interval.number !== 1);
  const share = exercise.voices.length >= 4 ? FOUR_MIDDLE_PERFECT_SHARE : MULTI_MIDDLE_PERFECT_SHARE;
  const limit = Math.max(MIDDLE_PERFECT_MIN, Math.floor(all.length * share));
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

/**
 * With four voices the bass leaps as the foundation of the chords: its leap-pattern suggestions (a leap not recovered, two leaps
 * the same way, three leaps in a row) are only remarks. Dubois' own four-voice basses leap like this (PDF 48 second example, PDF 50
 * with the cantus firmus in the tenor), and Fux (Mann, pp. 41 and 112) says that the basses can hardly avoid such skips with many
 * voices and that the rules are less rigorous as the voices increase (p. 139: "as the number of voices increases, the rules are to be
 * less rigorously observed"). The same holds for the inner voices, which fill the chords (Kennan: the middle voice is less prominent):
 * Dubois' four-voice inner voices leap five and six times in a row (PDF 51, second species with the cantus firmus in the soprano). Only
 * the top voice keeps these suggestions. None of them is Dubois' own rule (they are general melodic craft, kept as suggestions).
 */
const bassLeapsLoosened = (rule: Rule): Rule => (exercise) => {
  const found = rule(exercise);
  if (exercise.voices.length < 4) return found;
  return found.map((v) => (v.severity === 'suggestion' && v.notes.every((n) => n.voiceIndex !== 0) ? { ...v, severity: 'remark' as const } : v));
};

const multiLeapNotRecovered = bassLeapsLoosened(tonalLeapNotRecovered);
const multiConsecutiveLeaps = bassLeapsLoosened(tonalConsecutiveLeaps);
const multiLeapsInRow = bassLeapsLoosened(tonalLeapsInRow);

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
  tonalCrossedPerfects,
  tonalMultiTritone,
  tonalMultiUnison,
  tonalMultiCrossing,
  tonalMultiOverlap,
  tonalOuterSpacing,
  tonalChordDoubling,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  tonalMultiClimax,
  duboisRepeatedNote,
  multiLeapNotRecovered,
  multiConsecutiveLeaps,
  multiLeapsInRow,
  tonalFifthDoubled,
  tonalUpperSpacing,
  tonalDoubleRepetition,
  tonalParallelImperfects,
  tonalMultiConsecutiveImperfect,
  tonalMultiPerfectInMiddle,
  tonalMultiCrossRelation,
  chordSuccession,
  ...duboisLineRules,
];

/**
 * Rules whose findings on the beginning of an exercise can never disappear by adding chords: the solver discards a
 * beginning with them. Left out: the closing, the cadence and the share of perfect intervals.
 */
export function tonalMultiPrefix(_voices: 3 | 4): readonly Rule[] {
  return PREFIX_RULES;
}

const PREFIX_RULES: readonly Rule[] = [
  tonalMultiDissonance,
  tonalMultiOpening,
  tonalMultiPerfects,
  tonalCrossedPerfects,
  tonalMultiTritone,
  tonalMultiUnison,
  tonalMultiCrossing,
  tonalMultiOverlap,
  tonalOuterSpacing,
  tonalChordDoubling,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  multiLeapNotRecovered,
  multiConsecutiveLeaps,
  multiLeapsInRow,
  tonalFifthDoubled,
  tonalUpperSpacing,
  tonalDoubleRepetition,
  tonalParallelImperfects,
  tonalMultiConsecutiveImperfect,
  tonalMultiCrossRelation,
  chordSuccession,
  ...duboisLinePrefix,
];

export { species1Rhythm as tonalMultiRhythm };
