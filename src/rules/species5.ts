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
import { barLength, cantusFirmusOf, directionBetween, intervalBetween, type Exercise, type Voice } from '../core';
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
import { acrossLigature, syncopation } from './species4';
import { noFinalSuspension } from './tonal/dubois';
import type { CounterpointStyle } from './style';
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

/**
 * The tonal patterns (Dubois, p. 19): no semibreve before the last bar; quavers in pairs on the second or fourth crotchet.
 * Both pairs in one bar (four quavers split two and two) are "admissible" but to be avoided as far as possible
 * (`manyQuavers`, a suggestion). Two crotchets followed by a minim that is not tied are only discouraged (`limpingCrotchets`).
 */
export const TONAL_FLORID_PATTERNS: ReadonlySet<string> = new Set(
  [[4, 4], [4, 2, 2], [2, 2, 4], [2, 2, 2, 2]].flatMap((pattern) => {
    const variants: number[][] = [pattern];
    let offset = 0;
    pattern.forEach((size, index) => {
      if (size === 2 && (offset === 2 || offset === 6)) variants.push([...pattern.slice(0, index), 1, 1, ...pattern.slice(index + 1)]);
      offset += size;
    });
    if (pattern.join(',') === '2,2,2,2') variants.push([2, 1, 1, 2, 1, 1]);
    return variants.map((variant) => variant.join(','));
  }),
);

/**
 * A dotted minim from the first beat, followed by a crotchet or two quavers (Knapik; Forty Lessons, lesson X): tonal species
 * exercises only, a suggestion where every other voice is in semibreves (`dottedMinim`; rule-check.md, S5-2). Not in the canon,
 * whose follower is written in plain values.
 */
export const DOTTED_PATTERNS: readonly string[] = ['6,2', '6,1,1'];

/** The patterns a bar may have: the florid ones, or one semibreve in the last bar. */
export function floridPatternsFor(bar: number, bars: number, style: CounterpointStyle = 'modal', dotted = false): readonly string[] {
  if (bar === bars - 1) return ['8'];
  if (style !== 'tonal') return [...FLORID_PATTERNS];
  return [...TONAL_FLORID_PATTERNS, ...(dotted ? DOTTED_PATTERNS : [])];
}

/** Only the first note of the exercise may be a rest, of a minim or a crotchet. */
export function floridRestAllowed(bar: number, offset: number, units: number): boolean {
  return bar === 0 && offset === 0 && (units === 4 || units === 2);
}

/** A canon rests freely (Dubois' imitations do): a crotchet, a minim or a whole bar on its own grid, but never in the last bar. */
export function canonRestAllowed(bar: number, offset: number, units: number, bars: number): boolean {
  return bar < bars - 1 && (units === 2 || units === 4 || units === 8) && offset % units === 0;
}

/**
 * A tie joins a weak-half minim to the minim or the crotchet that begins the next bar, never into the last bar (Fux ties a minim to a
 * crotchet in nearly every florid example). Tonal: the fourth crotchet may be tied to the crotchet that begins the next bar.
 */
export function floridTieAllowed(
  bar: number,
  offset: number,
  units: number,
  nextUnits: number | undefined,
  bars: number,
  style: CounterpointStyle = 'modal',
): boolean {
  if (bar >= bars - 2) return false;
  if (style === 'tonal') {
    if (offset === 4 && units === 4) return nextUnits === 4 || nextUnits === 2;
    return offset === 6 && units === 2 && nextUnits === 2;
  }
  return offset === 4 && units === 4 && (nextUnits === 4 || nextUnits === 2);
}

export interface TimedEvent {
  readonly bar: number;
  /** Start inside the bar, in eighths. */
  readonly offset: number;
  readonly units: number;
}

/** Position of every event of a voice, assuming a cantus firmus of equal notes. */
export function timing(exercise: Exercise, voiceIndex: number): TimedEvent[] {
  const cantusNote = exercise.canon ? undefined : cantusFirmusOf(exercise).events[0]; // a canon has no cantus firmus: its bar is a semibreve, or three beats
  const cantusLength = cantusNote ? cantusNote.duration.numerator / cantusNote.duration.denominator : 1;
  const bar = barLength(exercise.canon);
  let start = 0;
  return (exercise.voices[voiceIndex]?.events ?? []).map((event) => {
    const units = Math.round((8 * event.duration.numerator) / event.duration.denominator / cantusLength);
    const timed = { bar: Math.floor(start / bar), offset: start % bar, units };
    start += units;
    return timed;
  });
}

/** The pattern of every bar of the counterpoint: "4,2,2". */
function barPatterns(timed: readonly TimedEvent[]): string[][] {
  const bars: number[][] = [];
  timed.forEach((timed) => {
    (bars[timed.bar] ??= []).push(timed.units);
  });
  return bars.map((units) => [units.join(',')]);
}

// ---------------------------------------------------------------- structure

/**
 * Every bar but the last is one of the florid patterns (a bar is never crossed
 * by a note); the first note may be a rest of a minim or a crotchet; a tie joins
 * a weak-half minim to the minim or crotchet that begins the next bar (never into the last
 * bar); the last bar is one semibreve.
 */
function floridRhythm(style: CounterpointStyle, crotchetRest = false): Rule {
  return (exercise) =>
    counterpointIndices(exercise).flatMap((voiceIndex) => {
      const voice = exercise.voices[voiceIndex];
      if (!voice) return [];
      const bars = cantusFirmusOf(exercise).events.length;
      const timed = timing(exercise, voiceIndex);
      const total = timed.reduce((sum, t) => sum + t.units, 0);
      if (total !== bars * 8) {
        return [violation('species5Rhythm', 'error', [{ voiceIndex, eventIndex: voice.events.length - 1 }], { reason: 'pattern', ...(style === 'tonal' ? { tonal: 1 } : {}) })];
      }
      return floridBarProblems(voice, voiceIndex, timed, bars, style, 0, bars, style === 'tonal', crotchetRest);
    });
}

/**
 * The rhythm problems of the bars `[fromBar, toBar)` of one voice (the first one found): the events' rests and ties, then the
 * pattern of every bar. `bars` is the length of the whole piece (the last bar is one semibreve). Shared by the species and the canon.
 */
export function floridBarProblems(
  voice: Voice,
  voiceIndex: number,
  timed: readonly TimedEvent[],
  bars: number,
  style: CounterpointStyle,
  fromBar = 0,
  toBar = bars,
  dotted = false,
  crotchetRest = false,
  freeRests = false,
): Violation[] {
  const tonal = style === 'tonal' ? { tonal: 1 } : {};
  // a crotchet rest in place of a note that begins a half bar (the first or the third crotchet), between two notes
  const restOnThird = (index: number, here: TimedEvent): boolean => {
    const before = voice.events[index - 1];
    const after = voice.events[index + 1];
    return crotchetRest && (here.offset === 0 || here.offset === 4) && here.units === 2 && before?.kind === 'note' && after?.kind === 'note';
  };
  const fail = (eventIndex: number, reason: string): Violation[] => [
    violation('species5Rhythm', 'error', [{ voiceIndex, eventIndex: Math.min(eventIndex, voice.events.length - 1) }], { reason, ...tonal }),
  ];
  for (let index = 0; index < voice.events.length; index++) {
    const event = voice.events[index];
    const here = timed[index];
    if (!event || !here || here.bar < fromBar || here.bar >= toBar) continue;
    if (here.offset + here.units > 8) return fail(index, 'pattern');
    if (event.kind === 'rest' && !(freeRests && canonRestAllowed(here.bar, here.offset, here.units, bars)) && !floridRestAllowed(here.bar, here.offset, here.units) && !restOnThird(index, here)) return fail(index, 'pattern');
    if (event.kind === 'note' && event.tiedToNext) {
      const next = timed[index + 1];
      if (!floridTieAllowed(here.bar, here.offset, here.units, next?.units, bars, style)) return fail(index, 'tie');
    }
  }
  const patterns = barPatterns(timed);
  for (let bar = fromBar; bar < toBar; bar++) {
    const pattern = patterns[bar]?.[0];
    const firstEvent = timed.findIndex((t) => t.bar === bar);
    if (freeRests && pattern === '8' && voice.events[firstEvent]?.kind === 'rest') continue; // a whole bar of rest
    if (pattern === undefined || !floridPatternsFor(bar, bars, style, dotted).includes(pattern)) {
      const quaver = pattern?.includes('1');
      return fail(firstEvent, quaver ? 'quaver' : 'pattern');
    }
  }
  return [];
}

export const species5Rhythm: Rule = floridRhythm('modal');

/** The tonal rhythm of fifth species (see `TONAL_FLORID_PATTERNS`). */
export const tonalSpecies5Rhythm: Rule = floridRhythm('tonal');

/**
 * The tonal florid rhythm of a voice among three or four: Dubois also writes a crotchet rest in the middle of the line, in place of the
 * note that begins a half bar (fifth species in three voices: the first-manner example in G major, bar 10, a rest on the downbeat; the
 * third-manner example in G major with the cantus firmus above, a rest on the third beat after a minim).
 */
export const tonalMultiSpecies5Rhythm: Rule = floridRhythm('tonal', true);

// ---------------------------------------------------------------- dissonance

/**
 * Dissonance off the downbeat. A dissonant note must be a passing note: reached
 * and left by step in the same direction, between two consonances (pp. 56, 63-64);
 * leaps into or out of it are errors, and so are neighbour notes except the lower one of a quaver (Fux's own ornament of a ligature,
 * p. 75-76) and of a crotchet off the strong beats (a suggestion, see species 3). In addition:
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
    const params = { cambiata: 1, ...intervalParams(point.interval) };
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
    if (directionBetween(previous.pitch, note.pitch) !== directionBetween(note.pitch, next.pitch)) {
      if (comingDown && here.units === 1 && here.offset % 2 === 1) return [];
      if (comingDown && here.units === 2 && here.offset % 4 === 2) return [violation('weakBeatDissonance', 'suggestion', refs(point), { reason: 'lowerNeighbor', ...params })];
      return fail('neighbor');
    }
    const framed = before !== undefined && after !== undefined && isConsonance(before.interval) && isConsonance(after.interval);
    return framed ? [] : fail('thirdBeat');
  });
};

// ---------------------------------------------------------------- perfect intervals

/**
 * Fifths and octaves on consecutive downbeats: an error when only a few notes lie
 * between them (second species), only a remark when there are at least three
 * (Fux does it in third species, p. 66). A second one that is held over the barline was struck on the weak half before, so the
 * voices do not move together into it: nothing to say (Fux's Lydian example below and Mixolydian above).
 */
export const perfectsOnDownbeatsSpecies5: Rule = (exercise) =>
  perfectsOnDownbeats(exercise).flatMap((found) => {
    if (found.severity !== 'error') return found;
    const own = found.notes.filter((n) => n.voiceIndex === counterpointIndices(exercise)[0]).map((n) => n.eventIndex);
    const before = exercise.voices[counterpointIndices(exercise)[0] ?? 0]?.events[Math.max(...own) - 1];
    if (before?.kind === 'note' && before.tiedToNext) return [];
    const between = Math.max(...own) - Math.min(...own);
    return between >= 4
      ? violation('perfectsAcrossBar', 'remark', found.notes, { fifth: found.ruleId === 'parallelFifths' ? 1 : 0 })
      : found;
  });

/** Syncope preparations in neighbouring bars: the same "retardatione sublata" test as in fourth species. */
export const perfectsAcrossLigatures: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  return acrossLigature(perfectsOn(
    (ex, point) => !isDownbeat(ex, point) && point[side].note.tiedToNext,
    (previous, current) => {
      const other = side === 'upper' ? 'lower' : 'upper';
      return current[other].ref.eventIndex - previous[other].ref.eventIndex === 1;
    },
  ))(exercise);
};

// ---------------------------------------------------------------- suggestions

/**
 * Two crotchets at the start of a bar with no ligature after them: "the singing seems to limp" (p. 80, advice). With
 * `struckOnly` (tonal, Dubois rule 6) a first crotchet held over the barline does not count: it is a suspension shortened
 * to a crotchet, whose decorated resolutions Dubois writes in this rhythm (rule 7).
 */
export const limpingCrotchetsFor =
  (select: (voiceIndex: number, eventIndex: number) => boolean = () => true, struckOnly = false): Rule =>
  (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const voice = exercise.voices[voiceIndex];
    const timed = timing(exercise, voiceIndex);
    return timed.flatMap((here, index): Violation[] => {
      const event = voice?.events[index];
      const third = timed[index + 2];
      const last = voice?.events[index + 2];
      const startsWithCrotchets = here.offset === 0 && here.units === 2 && timed[index + 1]?.units === 2 && third?.units === 4;
      const tiedOut = last?.kind === 'note' && last.tiedToNext;
      const before = voice?.events[index - 1];
      const heldIn = struckOnly && before?.kind === 'note' && before.tiedToNext;
      return event?.kind === 'note' && select(voiceIndex, index) && startsWithCrotchets && !tiedOut && !heldIn ? [violation('limpingCrotchets', 'suggestion', [{ voiceIndex, eventIndex: index }])] : [];
    });
  });

/** The same bar pattern more than three times in a row: florid counterpoint is meant to vary its figures. */
export const monotonousRhythmFor =
  (voices: (exercise: Exercise) => number[] = counterpointIndices, allowed = 3, severity: 'error' | 'suggestion' = 'suggestion'): Rule =>
  (exercise) =>
  voices(exercise).flatMap((voiceIndex) => {
    const patterns = barPatterns(timing(exercise, voiceIndex)).map((p) => p[0]);
    const timed = timing(exercise, voiceIndex);
    const found: Violation[] = [];
    let run = 1;
    for (let bar = 2; bar < patterns.length - 1; bar++) {
      run = patterns[bar] === patterns[bar - 1] ? run + 1 : 1;
      if (run === allowed + 1) {
        const eventIndex = timed.findIndex((t) => t.bar === bar);
        found.push(violation('monotonousRhythm', severity, [{ voiceIndex, eventIndex }], { allowed }));
      }
    }
    return found;
  });

export const limpingCrotchets: Rule = limpingCrotchetsFor();
export const monotonousRhythm: Rule = monotonousRhythmFor();

/** Repeated notes, except the resolution of a ligature announced by a crotchet and struck again on the half bar (Mann, Fig. 80). */
export const repeatedNoteSpecies5: Rule = (exercise) => {
  const timed = timing(exercise, counterpointIndices(exercise)[0] ?? 0);
  return repeatedNote(exercise).filter((found) => {
    const [first, second] = found.notes;
    const voice = exercise.voices[first?.voiceIndex ?? 0];
    const held = first && voice?.events[first.eventIndex - 2];
    const announced = found.notes.length === 2 && first && second && timed[first.eventIndex]?.offset === 2 && timed[first.eventIndex]?.units === 2 && timed[second.eventIndex]?.offset === 4;
    return !(announced && held?.kind === 'note' && held.tiedToNext);
  });
};

/** The dissonant suspension into the cadence: a rule of fourth species (p. 60 in Mann); here Fux only shows it, in all twelve florid examples: a suggestion. */
export const finalSuspensionAdvised: Rule = (exercise) => noFinalSuspension(exercise).map((found) => ({ ...found, severity: 'suggestion' }));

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
  repeatedNoteSpecies5,
  leapNotRecoveredSpecies2,
  consecutiveLeaps,
  outlinedTritone,
  multipleClimax,
  voiceSpacing,
  voiceCrossing,
  limpingCrotchets,
  monotonousRhythm,
  finalSuspensionAdvised,
];
