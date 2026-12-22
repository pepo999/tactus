/**
 * The rules of a canon in three or four voices that look at two voices at a time. Every pair of voices is cut out as a two-voice
 * canon exercise (a "view": the same voices, the higher first) and judged by the same rule functions as a canon in two voices;
 * the findings are mapped back to the real voices. What changes with more voices (docs/dubois-rules-sheet.md, the same
 * loosening as the tonal species 2-5 in more voices): a perfect fourth between two upper voices is a consonance, and so is a
 * tritone between them where all the voices make the diminished 6 chord, a hidden fifth
 * or octave other than between the outer voices is accepted when one of the two moves by step and otherwise is a suggestion,
 * and with four voices tenor and bass may meet in unison, with reserve.
 */
import { canonOffsets, intervalBetween, midi, type CanonSpec, type Exercise, type Pitch } from '../../core';
import { isStep } from '../analysis';
import { remap, unique } from '../multiSpecies';
import { duboisCrossingOf, tritoneRelationOf } from '../tonal/dubois';
import { isDiminishedSix } from '../tonal/multivoice';
import { crossRelation, unisonOctaveExchange, antiparallelPerfects, voiceOverlapWith } from '../tonal/species1';
import { perfectsAcrossSuspension5With, tonalSpecies5PerfectsWith } from '../tonal/species5';
import { consecutiveImperfect } from '../species1';
import type { Rule, Violation } from '../types';
import { CANON_CLOCK, eventStarts, lengthOf } from './clock';
import { canonDissonance, canonMinorSecondClash, canonUnisonInMiddle, canonWeakDissonance } from './dissonance';

/** A valid two-voice spec, carried by a view only so that the rules know the exercise is a canon (it has no cantus firmus). */
const STUB: CanonSpec = { interval: 0, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1 };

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
    view = { tonality: exercise.tonality, voices: [exercise.voices[a], exercise.voices[b]] as Exercise['voices'], source: exercise.source, canon: exercise.canon?.metre ? { ...STUB, metre: exercise.canon.metre } : STUB };
    views.set(key, view);
  }
  return view;
}

const perfects = tonalSpecies5PerfectsWith(CANON_CLOCK);
const acrossSuspension = perfectsAcrossSuspension5With(CANON_CLOCK.downbeat);

/** Rules run on every pair of voices. */
const PAIR_RULES: readonly Rule[] = [canonDissonance, canonWeakDissonance, perfects, acrossSuspension, antiparallelPerfects, unisonOctaveExchange, canonUnisonInMiddle, crossRelation, canonMinorSecondClash, consecutiveImperfect];
/** The false tritone relation, between the outer voices only. */
const outerTritone = (exercise: Exercise): Violation[] => tritoneRelationOf(0, exercise.voices.length - 1)(exercise);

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

/** One of the two voices of a hidden fifth or octave moves by step between the two moments they sound together. */
function movesByStep(exercise: Exercise, a: number, b: number, v: Violation): boolean {
  const times = [0, 1].map((k) => {
    const starts = [a, b].map((voice) => {
      const events = v.notes.filter((n) => n.voiceIndex === voice).map((n) => n.eventIndex).sort((x, y) => x - y);
      return events[k] === undefined ? undefined : (eventStarts(exercise, voice)[events[k] as number] as number);
    });
    return starts.every((t) => t !== undefined) ? Math.max(...(starts as number[])) : undefined;
  });
  const [t0, t1] = times;
  if (t0 === undefined || t1 === undefined) return false;
  return [a, b].some((voice) => {
    const from = soundingAt(exercise, voice, t0);
    const to = soundingAt(exercise, voice, t1);
    return from !== undefined && to !== undefined && isStep(intervalBetween(from, to));
  });
}

/** The two notes of a finding make a tritone and, where they meet, all the voices sound the diminished 6 chord (of the cadence, above all). */
function inDiminishedSix(exercise: Exercise, v: Violation): boolean {
  const time = Math.max(...v.notes.map((n) => eventStarts(exercise, n.voiceIndex)[n.eventIndex] as number));
  const chord = exercise.voices.map((_voice, index) => soundingAt(exercise, index, time));
  const sounding = chord.filter((pitch): pitch is Pitch => pitch !== undefined);
  return sounding.length === chord.length && isDiminishedSix([...sounding].sort((x, y) => midi(y) - midi(x)));
}

const isTritone = (v: Violation): boolean =>
  (v.params.quality === 'augmented' && ((Number(v.params.number) - 1) % 7) + 1 === 4) ||
  (v.params.quality === 'diminished' && ((Number(v.params.number) - 1) % 7) + 1 === 5);

/** What more voices change in a finding of the pair (`a`, `b`), or `undefined` when the finding does not apply. */
function loosen(exercise: Exercise, a: number, b: number, v: Violation): Violation | undefined {
  const voices = exercise.voices.length;
  const bass = voices - 1;
  const touchesBass = b === bass;
  if (!touchesBass && DISSONANCE_IDS.includes(v.ruleId) && (isPerfectFourth(v) || (isTritone(v) && inDiminishedSix(exercise, v)))) return undefined;
  if (HIDDEN.includes(v.ruleId) && v.severity === 'error') {
    if (a === 0 && b === bass) return v;
    return movesByStep(exercise, a, b, v) ? undefined : { ...v, severity: 'suggestion', params: { ...v.params, inner: 1 } };
  }
  if (v.ruleId === 'unisonInMiddle' && v.severity === 'error' && voices === 4 && a === 2) return { ...v, severity: 'suggestion' };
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

/** The pair rules on two voices that BOTH move (any two florid lines, whatever their species), as the findings of the whole exercise. */
export function pairFindings(exercise: Exercise, a: number, b: number): Violation[] {
  const view = pairView(exercise, a, b);
  return remap(PAIR_RULES.flatMap((rule) => rule(view)), [a, b]).flatMap((v) => loosen(exercise, a, b, v) ?? []);
}

/** Every pair rule on every pair of voices. */
export const canonPairs: Rule = (exercise) => [...runPairs(exercise, PAIR_RULES), ...outerTritone(exercise)];
/** Crossing: an error in the first and last bar, tolerated inside, only a remark between two voices a unison or a second apart (a round, where it cannot be avoided). */
export const canonMultiCrossing: Rule = (exercise) => {
  const spec = exercise.canon;
  if (!spec) return [];
  const offsets = canonOffsets(spec);
  const found: Violation[] = [];
  for (let a = 0; a + 1 < exercise.voices.length; a++) {
    for (let b = a + 1; b < exercise.voices.length; b++) {
      const gap = Math.abs((offsets[a] as number) - (offsets[b] as number));
      const crossed = remap(duboisCrossingOf(0, 1)(pairView(exercise, a, b)), [a, b]);
      found.push(...crossed.map((v) => (gap <= 1 && v.severity === 'suggestion' ? { ...v, severity: 'remark' as const } : v)));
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
