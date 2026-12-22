/**
 * Three and four voices, note against note (Fux, Gradus ad Parnassum, pp. 81-88):
 * every voice moves in semibreves. Voices are ordered from the highest to the lowest;
 * the cantus firmus may be in any of them.
 *
 * Fux's rules for more parts are looser than for two ("in the composition of
 * more parts the rules need not be observed so rigorously", p. 86), so the
 * choices below were made by Claude on the owner's delegation and are to be
 * reviewed (see CLAUDE.md):
 * - every voice is consonant with the lowest one; between two upper voices a
 *   fourth or a diminished fifth is also allowed: "the nature of the intervals is
 *   to be determined by reckoning from the bass" (four voices, Mann p. 115);
 * - the harmony is the triad (third and fifth over the bass) "wherever nothing
 *   else prevents it" (p. 82), or the sixth in place of the fifth: a chord without
 *   them is a suggestion;
 * - parallel fifths/octaves are errors between any two voices; a fifth or octave
 *   reached by similar motion (hidden) is only a suggestion, because Fux allows
 *   it where it cannot be avoided (p. 87); in the last move, into a correct
 *   cadence, perfect-to-perfect motion with the bass is a remark.
 */
import {
  comparePitch,
  intervalBetween,
  motionBetween,
  simpleNumber,
  tonicOf,
  type Exercise,
} from '../core';
import { counterpointIndices, harmonicPoints, isConsonance, perfectKind, type HarmonicPoint } from './analysis';
import { intervalParams, pairs, violation } from './helpers';
import {
  consecutiveLeaps,
  forbiddenLeap,
  leapNotRecovered,
  multipleClimax,
  outlinedTritone,
  repeatedNote,
  species1Rhythm,
  cadenceBetween,
} from './species1';
import type { NoteRef, Rule, RuleId, Violation } from './types';

function voicePairs(exercise: Exercise): [number, number][] {
  const result: [number, number][] = [];
  for (let upper = 0; upper < exercise.voices.length; upper++) {
    for (let lower = upper + 1; lower < exercise.voices.length; lower++) result.push([upper, lower]);
  }
  return result;
}

function pairRefs(...all: HarmonicPoint[]): NoteRef[] {
  return all.flatMap((point) => [point.upper.ref, point.lower.ref]);
}

/** Number of the last voice, the bass. */
const bassOf = (exercise: Exercise) => exercise.voices.length - 1;

/** The notes sounding together at chord `index`, from the highest voice to the lowest. */
function chordAt(exercise: Exercise, index: number) {
  return exercise.voices.map((voice, voiceIndex) => {
    const event = voice.events[index];
    return event?.kind === 'note' ? { pitch: event.pitch, ref: { voiceIndex, eventIndex: index } } : undefined;
  });
}

function chordCount(exercise: Exercise): number {
  return exercise.voices[0]?.events.length ?? 0;
}

// ---------------------------------------------------------------- errors

/** Every voice is consonant with the bass (the fourth is a dissonance); two upper voices may also form a fourth or a diminished fifth (Fux's Dorian model with the cantus firmus in the bass, bars 5 and 10). */
export const multiDissonance: Rule = (exercise) =>
  voicePairs(exercise).flatMap(([upper, lower]) =>
    harmonicPoints(exercise, upper, lower)
      .filter((point) => {
        const supported = simpleNumber(point.interval) === 4 || simpleNumber(point.interval) === 5;
        return !isConsonance(point.interval) && !(lower !== bassOf(exercise) && supported);
      })
      .map((point) =>
        violation('dissonance', 'error', pairRefs(point), {
          reason: lower === bassOf(exercise) ? 'bass' : 'upper',
          ...intervalParams(point.interval),
        }),
      ),
  );

/** The first chord is the triad of the final or a part of it: the final in the bass, the other voices a unison, octave, third or fifth over it (Fux's models begin with the third in the soprano). */
export const multiOpening: Rule = (exercise) => {
  const chord = chordAt(exercise, 0);
  const bass = chord[bassOf(exercise)];
  if (!bass) return [];
  const tonic = tonicOf(exercise.tonality);
  if (bass.pitch.step !== tonic.step || bass.pitch.alter !== tonic.alter) {
    return [violation('openingInterval', 'error', chord.flatMap((entry) => (entry ? [entry.ref] : [])), { multi: 1 })];
  }
  return chord.flatMap((entry, voiceIndex): Violation[] => {
    if (!entry || voiceIndex === bassOf(exercise)) return [];
    const simple = simpleNumber(intervalBetween(entry.pitch, bass.pitch));
    return [1, 3, 5, 8].includes(simple) ? [] : [violation('openingInterval', 'error', [entry.ref, bass.ref], { multi: 1 })];
  });
};

/**
 * The last chord is built on the final: the bass is on the tonic, the outer voices form an
 * octave or unison, and the other voices a unison, octave or fifth over the bass. The third is better left out; a major third is
 * only a suggestion (Fux uses it where the fifth would make parallels, Mann pp. 82, 88), a minor one an error ("not capable of giving
 * a sense of conclusion", p. 80).
 */
export const multiClosing: Rule = (exercise) => {
  const index = chordCount(exercise) - 1;
  const chord = chordAt(exercise, index);
  const bass = chord[bassOf(exercise)];
  if (!bass) return [];
  const tonic = tonicOf(exercise.tonality);
  const refs = chord.flatMap((entry) => (entry ? [entry.ref] : []));
  if (bass.pitch.step !== tonic.step || bass.pitch.alter !== tonic.alter) {
    return [violation('closingInterval', 'error', refs, { reason: 'notTonic' })];
  }
  return chord.flatMap((entry, voiceIndex): Violation[] => {
    if (!entry || voiceIndex === bassOf(exercise)) return [];
    const interval = intervalBetween(entry.pitch, bass.pitch);
    const kind = perfectKind(interval);
    const outer = voiceIndex === 0;
    const ok = outer ? kind === 'unisonOrOctave' : kind !== undefined;
    const majorThird = interval.quality === 'major' && simpleNumber(interval) === 3;
    return ok ? [] : [violation('closingInterval', majorThird ? 'suggestion' : 'error', [entry.ref, bass.ref], { reason: 'notOctave', ...intervalParams(interval) })];
  });
};

/**
 * The cadence: two of the voices make a major sixth to an octave, or a minor third to a unison, in contrary motion by step. They need
 * not include the bass, which may go from the fifth degree to the final under them (Fux's models, Mann pp. 78-79).
 * The outer voices are the ones reported when no pair does it.
 */
export const multiCadence: Rule = (exercise) => {
  if (voicePairs(exercise).some(([upper, lower]) => cadenceBetween(exercise, upper, lower).length === 0)) return [];
  return cadenceBetween(exercise, 0, bassOf(exercise)).map((v) => ({ ...v, params: { ...v.params, multi: 1 } }));
};

/**
 * Parallel fifths and octaves (and unisons) between any two voices are errors;
 * a fifth or octave reached by similar motion from another interval (hidden) is a
 * suggestion: Fux accepts it where it cannot be avoided (p. 87).
 */
export const multiParallels: Rule = (exercise) => {
  const cadenceOk = multiCadence(exercise).length === 0;
  const lastIndex = chordCount(exercise) - 1;
  return voicePairs(exercise).flatMap(([upper, lower]) =>
    pairs(harmonicPoints(exercise, upper, lower)).flatMap(([previous, current]): Violation[] => {
      const kind = perfectKind(current.interval);
      if (kind === undefined) return [];
      const motion = motionBetween(
        previous.upper.note.pitch,
        current.upper.note.pitch,
        previous.lower.note.pitch,
        current.lower.note.pitch,
      );
      if (motion !== 'similarMotion') return [];
      const parallel = perfectKind(previous.interval) === kind;
      const ruleId: RuleId = kind === 'fifth' ? (parallel ? 'parallelFifths' : 'hiddenFifths') : parallel ? 'parallelOctaves' : 'hiddenOctaves';
      // the final move into the cadence: Fux accepts perfect-to-perfect motion with the bass there,
      // "because it cannot be otherwise" (p. 86): a remark, no penalty
      if (cadenceOk && lower === bassOf(exercise) && current.lower.ref.eventIndex === lastIndex) {
        return [violation(ruleId, 'remark', pairRefs(previous, current), { cadence: 1 })];
      }
      return [violation(ruleId, parallel ? 'error' : 'suggestion', pairRefs(previous, current))];
    }),
  );
};

// ---------------------------------------------------------------- suggestions

/** A unison between two voices in the middle of the exercise. */
export const multiUnison: Rule = (exercise) =>
  voicePairs(exercise).flatMap(([upper, lower]) =>
    harmonicPoints(exercise, upper, lower)
      .slice(1, -1)
      .filter((point) => point.interval.number === 1)
      .map((point) => violation('unisonInMiddle', 'suggestion', pairRefs(point))),
  );

/** Neighbouring voices more than a twelfth apart. */
export const multiSpacing: Rule = (exercise) =>
  exercise.voices.slice(1).flatMap((_voice, index) =>
    harmonicPoints(exercise, index, index + 1)
      .filter((point) => point.interval.number > 12)
      .map((point) => violation('voiceSpacing', 'suggestion', pairRefs(point), { limit: 12, ...intervalParams(point.interval) })),
  );

/** A voice above one that should be higher: a remark, as with two voices (Mann, p. 36, note: "especially in three parts"). */
export const multiCrossing: Rule = (exercise) =>
  exercise.voices.slice(1).flatMap((_voice, index) =>
    harmonicPoints(exercise, index, index + 1)
      .filter((point) => comparePitch(point.upper.note.pitch, point.lower.note.pitch) < 0)
      .map((point) => violation('voiceCrossing', 'remark', pairRefs(point))),
  );

/** The harmony is the triad: over the bass a third and a fifth, except in the first and last chord (p. 82); a sixth may stand for the fifth (Fux's models have two to four such chords each). */
export const incompleteTriad: Rule = (exercise) => {
  const found: Violation[] = [];
  for (let index = 1; index < chordCount(exercise) - 1; index++) {
    const chord = chordAt(exercise, index);
    const bass = chord[bassOf(exercise)];
    if (!bass) continue;
    const numbers = new Set(
      chord.flatMap((entry, voiceIndex) => {
        if (!entry || voiceIndex === bassOf(exercise)) return [];
        const simple = simpleNumber(intervalBetween(entry.pitch, bass.pitch));
        return [simple === 8 ? 1 : simple];
      }),
    );
    if (!numbers.has(3) || !(numbers.has(5) || numbers.has(6))) {
      found.push(violation('incompleteTriad', 'suggestion', chord.flatMap((entry) => (entry ? [entry.ref] : [])), { sixth: numbers.has(6) ? 1 : 0 }));
    }
  }
  return found;
};

/**
 * The style of the line (repeated notes, leaps not recovered, leaps in a row, a second high point) is asked of the highest voice only:
 * the bass and the inner voices carry the harmony, and Fux's repeat notes and leap in every model for more voices.
 */
const ofTopVoice =
  (rule: Rule): Rule =>
  (exercise) =>
    rule(exercise).filter((v) => v.notes.every((n) => n.voiceIndex === 0));

/** Melodic rules for the counterpoint voices (first-species set; leap recovery in the opposite direction). */
const melodic: readonly Rule[] = [forbiddenLeap, ofTopVoice(repeatedNote), ofTopVoice(leapNotRecovered), ofTopVoice(consecutiveLeaps), outlinedTritone, ofTopVoice(multipleClimax)];

/** All rules for three or four voices in first species, errors first. */
export const multiVoiceRules: readonly Rule[] = [
  multiDissonance,
  multiOpening,
  multiClosing,
  multiCadence,
  multiParallels,
  ...melodic,
  multiUnison,
  multiSpacing,
  multiCrossing,
  incompleteTriad,
];

/** Every counterpoint voice is in first species with the rhythm of the cantus firmus. */
export const multiVoiceRhythm: Rule = species1Rhythm;

/** True when every counterpoint voice of the exercise is first species. */
export function isFirstSpeciesOnly(exercise: Exercise): boolean {
  return counterpointIndices(exercise).every((index) => {
    const voice = exercise.voices[index];
    return voice?.role === 'counterpoint' && voice.species === 1;
  });
}
