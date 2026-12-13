/**
 * The rules of a canon in three or four voices that look at two voices at a time. Every pair of voices is cut out as a two-voice
 * canon exercise (a "view": the same voices, the higher first) and judged by the same rule functions as a canon in two voices;
 * the findings are mapped back to the real voices. What changes with more voices (sheet K and O of the tonal rule sheet, the
 * same loosening as the tonal species 2-5 in more voices): a perfect fourth between two upper voices is a consonance, a hidden
 * fifth or octave that involves an inner voice is accepted under the three-part exception of S&S and otherwise judged by the
 * level, a unison in the middle is only a suggestion with four voices.
 */
import { canonOffsets, directionBetween, intervalBetween, type CanonLevel, type CanonSpec, type Exercise, type Pitch } from '../../core';
import { isStep } from '../analysis';
import { remap, unique } from '../multiSpecies';
import { crossRelation, tonalVoiceCrossingWith, unisonOctaveExchange, antiparallelPerfects, voiceOverlapWith } from '../tonal/species1';
import { perfectsAcrossSuspension5With, tonalSpecies5PerfectsWith } from '../tonal/species5';
import { consecutiveImperfect } from '../species1';
import type { Rule, Violation } from '../types';
import { CANON_CLOCK, eventStarts, lengthOf } from './clock';
import { canonDissonance, canonUnisonInMiddle, canonWeakDissonance } from './dissonance';

const STUBS = new Map<CanonLevel, CanonSpec>();
/** A valid two-voice spec, carried by a view only so that the rules know the exercise is a canon (it has no cantus firmus). */
function stub(level: CanonLevel): CanonSpec {
  let found = STUBS.get(level);
  if (!found) {
    found = { level, interval: 0, transposition: 'tonal', retrograde: false, scale: 1, delay: 8, bars: 10, coda: 1 };
    STUBS.set(level, found);
  }
  return found;
}

const VIEWS = new WeakMap<Exercise, Map<string, Exercise>>();

/** Voices `a` and `b` (a < b) as a two-voice canon exercise. The view is made once per exercise, so the rules' caches work. */
export function pairView(exercise: Exercise, a: number, b: number): Exercise {
  let views = VIEWS.get(exercise);
  if (!views) {
    views = new Map();
    VIEWS.set(exercise, views);
  }
  const key = `${a}:${b}`;
  let view = views.get(key);
  if (!view) {
    view = { tonality: exercise.tonality, voices: [exercise.voices[a], exercise.voices[b]] as Exercise['voices'], source: exercise.source, canon: stub(exercise.canon?.level ?? 'whole') };
    views.set(key, view);
  }
  return view;
}

const perfects = tonalSpecies5PerfectsWith(CANON_CLOCK);
const acrossSuspension = perfectsAcrossSuspension5With(CANON_CLOCK.downbeat);

/** Rules run on every pair of voices. */
const PAIR_RULES: readonly Rule[] = [canonDissonance, canonWeakDissonance, perfects, acrossSuspension, antiparallelPerfects, unisonOctaveExchange, canonUnisonInMiddle, crossRelation, consecutiveImperfect];
/** The same without the ones that wait for the next note, for a beginning (the generator). */
const HARD_RULES: readonly Rule[] = [perfects, acrossSuspension, antiparallelPerfects, unisonOctaveExchange];

const HIDDEN = ['hiddenFifths', 'hiddenOctaves'];
const DISSONANCE_IDS = ['dissonance', 'weakBeatDissonance', 'syncopation'];

const isPerfectFourth = (v: Violation): boolean => v.params.quality === 'perfect' && ((Number(v.params.number) - 1) % 7) + 1 === 4;

/** The pitch a voice sounds at a time, in eighths (a rest: undefined). */
function soundingAt(exercise: Exercise, voice: number, time: number): Pitch | undefined {
  const events = exercise.voices[voice]?.events ?? [];
  const starts = eventStarts(exercise, voice);
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const start = starts[i] as number;
    if (event && time >= start && time < start + lengthOf(event)) return event.kind === 'note' ? event.pitch : undefined;
  }
  return undefined;
}

/**
 * The three-part exception of S&S for a hidden fifth or octave between an inner voice and an outer voice: the other outer voice moves
 * in contrary motion and, if the top voice is one of the two, it moves by step. The moves are taken at the two moments the pair sounds together.
 */
function hiddenException(exercise: Exercise, a: number, b: number, v: Violation): boolean {
  const bass = exercise.voices.length - 1;
  const outer = a === 0 || a === bass ? a : b;
  const thirdOuter = outer === 0 ? bass : 0;
  const times = [0, 1].map((k) => {
    const starts = [a, b].map((voice) => {
      const events = v.notes.filter((n) => n.voiceIndex === voice).map((n) => n.eventIndex).sort((x, y) => x - y);
      return events[k] === undefined ? undefined : (eventStarts(exercise, voice)[events[k] as number] as number);
    });
    return starts.every((t) => t !== undefined) ? Math.max(...(starts as number[])) : undefined;
  });
  const [t0, t1] = times;
  if (t0 === undefined || t1 === undefined) return false;
  const move = (voice: number) => {
    const from = soundingAt(exercise, voice, t0);
    const to = soundingAt(exercise, voice, t1);
    return from && to ? { from, to } : undefined;
  };
  const mover = move(outer);
  const against = move(thirdOuter);
  if (!mover || !against) return false;
  const direction = directionBetween(mover.from, mover.to);
  const otherDirection = directionBetween(against.from, against.to);
  const contrary = direction !== 'unison' && otherDirection !== 'unison' && direction !== otherDirection;
  const top = move(0);
  const topInPair = a === 0 || b === 0;
  return contrary && (!topInPair || (top !== undefined && isStep(intervalBetween(top.from, top.to))));
}

/** What more voices change in a finding of the pair (`a`, `b`), or `undefined` when the finding does not apply. */
function loosen(exercise: Exercise, a: number, b: number, v: Violation): Violation | undefined {
  const voices = exercise.voices.length;
  const bass = voices - 1;
  const touchesBass = b === bass;
  if (!touchesBass && DISSONANCE_IDS.includes(v.ruleId) && isPerfectFourth(v)) return undefined;
  if (HIDDEN.includes(v.ruleId) && v.severity === 'error') {
    const outerPair = a === 0 && b === bass;
    if (outerPair) return v;
    const innerOuter = a === 0 || b === bass;
    if (innerOuter && hiddenException(exercise, a, b, v)) return undefined;
    const wholeThree = voices === 3 && exercise.canon?.level === 'whole';
    return innerOuter && wholeThree ? v : { ...v, severity: 'suggestion', params: { ...v.params, inner: 1 } };
  }
  if (v.ruleId === 'unisonInMiddle' && v.severity === 'error' && voices === 4) return { ...v, severity: 'suggestion' };
  return v;
}

function runPairs(exercise: Exercise, rules: readonly Rule[]): Violation[] {
  const found: Violation[] = [];
  const n = exercise.voices.length;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const view = pairView(exercise, a, b);
      for (const v of remap(rules.flatMap((rule) => rule(view)), [a, b])) {
        const adjusted = loosen(exercise, a, b, v);
        if (adjusted) found.push(adjusted);
      }
    }
  }
  return unique(found);
}

/** Every pair rule on every pair of voices. */
export const canonPairs: Rule = (exercise) => runPairs(exercise, PAIR_RULES);
/** The pair rules whose findings on a beginning never disappear (for the generator). */
export const canonPairsHard: Rule = (exercise) => runPairs(exercise, HARD_RULES);

/** Crossing is a suggestion per crossed stretch, only a remark between two voices a unison or a second apart (a round, where it cannot be avoided). */
export const canonMultiCrossing: Rule = (exercise) => {
  const spec = exercise.canon;
  if (!spec) return [];
  const offsets = canonOffsets(spec);
  const found: Violation[] = [];
  for (let a = 0; a + 1 < exercise.voices.length; a++) {
    for (let b = a + 1; b < exercise.voices.length; b++) {
      const gap = Math.abs((offsets[a] as number) - (offsets[b] as number));
      const view = pairView(exercise, a, b);
      found.push(...remap(tonalVoiceCrossingWith(gap <= 1 ? 'remark' : 'suggestion', { perStretch: true })(view), [a, b]));
    }
  }
  return unique(found);
};

/** Neighbouring voices only: a voice that goes beyond the previous position of the next one. */
export const canonMultiOverlap: Rule = (exercise) => {
  const found: Violation[] = [];
  for (let a = 0; a + 1 < exercise.voices.length; a++) found.push(...remap(voiceOverlapWith('suggestion')(pairView(exercise, a, a + 1)), [a, a + 1]));
  return unique(found);
};
