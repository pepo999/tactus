/**
 * Fifth (florid) species, two voices (Fux): a mixture of the first four species
 * (Latin first edition, pp. 76-80). Fux says there is nothing new "except the
 * concinnity of the melody", so every rule here is a species 2-4 rule applied
 * according to where a note falls in the bar.
 *
 * Time is counted in eighths of the cantus firmus note: a bar has 8 units, a
 * minim 4, a crotchet 2, a quaver ("fusa") 1.
 * Which findings are errors, suggestions or remarks was decided by Claude on
 * the owner's delegation (see CLAUDE.md).
 */
import { cantusFirmusOf, directionBetween, intervalBetween, type Exercise } from '../core';
import { counterpointIndices, isConsonance } from './analysis';
import { intervalParams, violation } from './helpers';
import {
  counterpointSide,
  isDownbeat,
  leapNotRecoveredSpecies2,
  perfectsOn,
  perfectsOnDownbeats,
  points,
  refs,
  unisonInMiddleSpecies2,
} from './species2';
import {
  cadence,
  closingInterval,
  consecutiveLeaps,
  forbiddenLeap,
  multipleClimax,
  openingInterval,
  outlinedTritone,
  perfectBySimilarMotion,
  repeatedNote,
  voiceCrossing,
  voiceSpacing,
} from './species1';
import { syncopation } from './species4';
import type { Rule, Violation } from './types';

/** The bar patterns of florid counterpoint, in eighths: semibreve, two minims, minim + 2 crotchets, 2 crotchets + minim, 4 crotchets. */
const BASE_PATTERNS: readonly (readonly number[])[] = [[8], [4, 4], [4, 2, 2], [2, 2, 4], [2, 2, 2, 2]];

/** Every allowed pattern, as "4,2,1,1": a crotchet at offset 2 or 6 (second or fourth crotchet) may be two quavers. */
export const FLORID_PATTERNS: ReadonlySet<string> = new Set(
  BASE_PATTERNS.flatMap((pattern) => {
    let variants: number[][] = [[]];
    let offset = 0;
    for (const size of pattern) {
      const splittable = size === 2 && (offset === 2 || offset === 6);
      variants = variants.flatMap((variant) => (splittable ? [[...variant, 2], [...variant, 1, 1]] : [[...variant, size]]));
      offset += size;
    }
    return variants.map((variant) => variant.join(','));
  }),
);

/** The patterns a bar may have: the florid ones, or one semibreve in the last bar. */
export function floridPatternsFor(bar: number, bars: number): readonly string[] {
  return bar === bars - 1 ? ['8'] : [...FLORID_PATTERNS];
}

/** Only the first note of the exercise may be a rest, of a minim or a crotchet. */
export function floridRestAllowed(bar: number, offset: number, units: number): boolean {
  return bar === 0 && offset === 0 && (units === 4 || units === 2);
}

/** A tie joins a weak-half minim to the minim that begins the next bar, never into the last bar. */
export function floridTieAllowed(bar: number, offset: number, units: number, nextUnits: number | undefined, bars: number): boolean {
  return offset === 4 && units === 4 && nextUnits === 4 && bar < bars - 2;
}

export interface TimedEvent {
  readonly bar: number;
  /** Start inside the bar, in eighths. */
  readonly offset: number;
  readonly units: number;
}

/** Position of every event of a voice, assuming a cantus firmus of equal notes. */
export function timing(exercise: Exercise, voiceIndex: number): TimedEvent[] {
  const cantusNote = cantusFirmusOf(exercise).events[0];
  const cantusLength = cantusNote ? cantusNote.duration.numerator / cantusNote.duration.denominator : 1;
  let start = 0;
  return (exercise.voices[voiceIndex]?.events ?? []).map((event) => {
    const units = Math.round((8 * event.duration.numerator) / event.duration.denominator / cantusLength);
    const timed = { bar: Math.floor(start / 8), offset: start % 8, units };
    start += units;
    return timed;
  });
}

/** The pattern of every bar of the counterpoint: "4,2,2". */
function barPatterns(exercise: Exercise, voiceIndex: number): string[][] {
  const bars: number[][] = [];
  timing(exercise, voiceIndex).forEach((timed) => {
    (bars[timed.bar] ??= []).push(timed.units);
  });
  return bars.map((units) => [units.join(',')]);
}

// ---------------------------------------------------------------- structure

/**
 * Every bar but the last is one of the florid patterns (a bar is never crossed
 * by a note); the first note may be a rest of a minim or a crotchet; a tie joins
 * a weak-half minim to the minim that begins the next bar (never into the last
 * bar); the last bar is one semibreve.
 */
export const species5Rhythm: Rule = (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const voice = exercise.voices[voiceIndex];
    if (!voice) return [];
    const bars = cantusFirmusOf(exercise).events.length;
    const timed = timing(exercise, voiceIndex);
    const fail = (eventIndex: number, reason: string): Violation[] => [
      violation('species5Rhythm', 'error', [{ voiceIndex, eventIndex: Math.min(eventIndex, voice.events.length - 1) }], { reason }),
    ];
    const total = timed.reduce((sum, t) => sum + t.units, 0);
    if (total !== bars * 8) return fail(voice.events.length - 1, 'pattern');
    for (let index = 0; index < voice.events.length; index++) {
      const event = voice.events[index];
      const here = timed[index];
      if (!event || !here) continue;
      if (here.offset + here.units > 8) return fail(index, 'pattern');
      if (event.kind === 'rest' && !floridRestAllowed(here.bar, here.offset, here.units)) return fail(index, 'pattern');
      if (event.kind === 'note' && event.tiedToNext) {
        const next = timed[index + 1];
        if (!floridTieAllowed(here.bar, here.offset, here.units, next?.units, bars)) return fail(index, 'tie');
      }
    }
    const patterns = barPatterns(exercise, voiceIndex);
    for (let bar = 0; bar < bars; bar++) {
      const pattern = patterns[bar]?.[0];
      const firstEvent = timed.findIndex((t) => t.bar === bar);
      if (pattern === undefined || !floridPatternsFor(bar, bars).includes(pattern)) {
        const quaver = pattern?.includes('1');
        return fail(firstEvent, quaver ? 'quaver' : 'pattern');
      }
    }
    return [];
  });

// ---------------------------------------------------------------- dissonance

/**
 * Dissonance off the downbeat. A dissonant note must be a passing note: reached
 * and left by step in the same direction, between two consonances (pp. 56, 63-64);
 * neighbour notes and leaps into or out of it are errors. In addition:
 * - a note tied to the next bar prepares a syncope and is always consonant (p. 69);
 * - a crotchet or quaver on the third beat (offset 4) is a passing note only
 *   between consonances, "diminutio saltus tertiae" (p. 63);
 * - the cambiata (p. 64-65): a dissonant second crotchet reached by step down may leap
 *   a third down to a consonance.
 * The dissonant syncope on the downbeat is judged by `syncopation`.
 */
export const weakPositionDissonance: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const all = points(exercise);
  const voiceIndex = counterpointIndices(exercise)[0] ?? 0;
  const timed = timing(exercise, voiceIndex);
  return all.flatMap((point, index): Violation[] => {
    if (isDownbeat(exercise, point) || isConsonance(point.interval)) return [];
    const { ref, note } = point[side];
    const events = exercise.voices[ref.voiceIndex]?.events ?? [];
    const previous = events[ref.eventIndex - 1];
    const next = events[ref.eventIndex + 1];
    const here = timed[ref.eventIndex];
    const params = intervalParams(point.interval);
    const fail = (reason: string) => [violation('weakBeatDissonance', 'error', refs(point), { reason, ...params })];
    if (note.tiedToNext) return fail('ligature');
    if (previous?.kind !== 'note' || next?.kind !== 'note' || !here) return fail('leap');

    const before = all[index - 1];
    const after = all[index + 1];
    const toStep = intervalBetween(previous.pitch, note.pitch).number === 2;
    const fromStep = intervalBetween(note.pitch, next.pitch).number === 2;
    const comingDown = directionBetween(previous.pitch, note.pitch) === 'descending';
    if (here.offset === 2 && here.units === 2 && toStep && comingDown) {
      const cambiata =
        intervalBetween(note.pitch, next.pitch).number === 3 &&
        directionBetween(note.pitch, next.pitch) === 'descending' &&
        after !== undefined &&
        isConsonance(after.interval);
      if (cambiata) return [];
    }
    if (!toStep || !fromStep) return fail('leap');
    if (directionBetween(previous.pitch, note.pitch) !== directionBetween(note.pitch, next.pitch)) return fail('neighbor');
    const framed = before !== undefined && after !== undefined && isConsonance(before.interval) && isConsonance(after.interval);
    return framed ? [] : fail('thirdBeat');
  });
};

// ---------------------------------------------------------------- perfect intervals

/**
 * Fifths and octaves on consecutive downbeats: an error when only a few notes lie
 * between them (second species), only a remark when there are at least three
 * (Fux does it in third species, p. 66).
 */
export const perfectsOnDownbeatsSpecies5: Rule = (exercise) =>
  perfectsOnDownbeats(exercise).map((found) => {
    if (found.severity !== 'error') return found;
    const own = found.notes.filter((n) => n.voiceIndex === counterpointIndices(exercise)[0]).map((n) => n.eventIndex);
    const between = Math.max(...own) - Math.min(...own);
    return between >= 4
      ? violation('perfectsAcrossBar', 'remark', found.notes, { fifth: found.ruleId === 'parallelFifths' ? 1 : 0 })
      : found;
  });

/** Syncope preparations in neighbouring bars: the same "retardatione sublata" test as in fourth species. */
export const perfectsAcrossLigatures: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  return perfectsOn(
    (ex, point) => !isDownbeat(ex, point) && point[side].note.tiedToNext,
    (previous, current) => {
      const other = side === 'upper' ? 'lower' : 'upper';
      return current[other].ref.eventIndex - previous[other].ref.eventIndex === 1;
    },
  )(exercise);
};

// ---------------------------------------------------------------- suggestions

/** Two crotchets at the start of a bar with no ligature after them: "the singing seems to limp" (p. 80, advice). */
export const limpingCrotchets: Rule = (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const voice = exercise.voices[voiceIndex];
    const timed = timing(exercise, voiceIndex);
    return timed.flatMap((here, index): Violation[] => {
      const event = voice?.events[index];
      const third = timed[index + 2];
      const last = voice?.events[index + 2];
      const startsWithCrotchets = here.offset === 0 && here.units === 2 && timed[index + 1]?.units === 2 && third?.units === 4;
      const tiedOut = last?.kind === 'note' && last.tiedToNext;
      return event?.kind === 'note' && startsWithCrotchets && !tiedOut ? [violation('limpingCrotchets', 'suggestion', [{ voiceIndex, eventIndex: index }])] : [];
    });
  });

/** The same bar pattern more than three times in a row: florid counterpoint is meant to vary its figures. */
export const monotonousRhythm: Rule = (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const patterns = barPatterns(exercise, voiceIndex).map((p) => p[0]);
    const timed = timing(exercise, voiceIndex);
    const found: Violation[] = [];
    let run = 1;
    for (let bar = 2; bar < patterns.length - 1; bar++) {
      run = patterns[bar] === patterns[bar - 1] ? run + 1 : 1;
      if (run === 4) {
        const eventIndex = timed.findIndex((t) => t.bar === bar);
        found.push(violation('monotonousRhythm', 'suggestion', [{ voiceIndex, eventIndex }]));
      }
    }
    return found;
  });

/** All species 5 rules, errors first. */
export const species5Rules: readonly Rule[] = [
  syncopation,
  weakPositionDissonance,
  openingInterval,
  closingInterval,
  cadence,
  perfectBySimilarMotion,
  perfectsOnDownbeatsSpecies5,
  perfectsAcrossLigatures,
  unisonInMiddleSpecies2,
  forbiddenLeap,
  repeatedNote,
  leapNotRecoveredSpecies2,
  consecutiveLeaps,
  outlinedTritone,
  multipleClimax,
  voiceSpacing,
  voiceCrossing,
  limpingCrotchets,
  monotonousRhythm,
];
