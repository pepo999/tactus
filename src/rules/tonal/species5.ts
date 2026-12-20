/**
 * Fifth (florid) species, two voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). Every note value follows the
 * rules of its species (minims as in second, crotchets as in third, ties as in fourth); quavers are new. What is specific
 * here is the dissonance by note value, the suspension, the quavers and the rhythm. Time is counted in eighths of a bar.
 */
import { comparePitch, directionBetween, intervalBetween, simpleNumber, type Exercise, type Pitch } from '../../core';
import { counterpointIndices, isConsonance, isStep, perfectKind, type HarmonicPoint } from '../analysis';
import { intervalParams, runs, violation } from '../helpers';
import { counterpointSide, isDownbeat, points, refs } from '../species2';
import { closingInterval } from '../species1';
import { limpingCrotchetsFor, timing, tonalSpecies5Rhythm } from '../species5';
import type { NoteRef, Rule, RuleId, Violation } from '../types';
import {
  compoundOutline,
  duboisCrossing,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  floridOpeningRest,
  minorSecondClash,
  noFinalSuspension,
  separatedPerfects,
  thirdAcrossBar,
  tritoneRelation,
  unisonByClash,
  unisonNeighbour,
  chordsInBar, duboisVoiceSpacing, impliedSixFour } from './dubois';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  tonalCadence,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalNonDiatonicLine,
  tonalOpening,
  tonalPerfectMotion,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';
import { motionOf, reachedByLeap, tonalMultipleClimax3, fillsFourth } from './species3';
import { tonalConsecutiveImperfectWith } from './species2';

/** More than three thirds or sixths in a row: a suggestion here (one of Dubois' florid examples has four). */
const tonalConsecutiveImperfect5: Rule = (exercise) => tonalConsecutiveImperfectWith('suggestion')(exercise);

/** More than this many bars in a row of the same prevailing note value or the same figure is a suggestion. */
export const MAX_SAME_VALUE_BARS = 2;

export { tonalSpecies5Rhythm };

function counterpointVoice(exercise: Exercise): number {
  return counterpointIndices(exercise)[0] ?? 0;
}

/** The pitch of an event of the counterpoint, if it is a note. */
function pitchAt(exercise: Exercise, voiceIndex: number, eventIndex: number): Pitch | undefined {
  const event = exercise.voices[voiceIndex]?.events[eventIndex];
  return event?.kind === 'note' ? event.pitch : undefined;
}

function stepDown(from: Pitch, to: Pitch): boolean {
  return intervalBetween(from, to).number === 2 && directionBetween(from, to) === 'descending';
}

// ---------------------------------------------------------------- dissonance on the downbeat: the suspension

/** What the suspension rule found at one dissonant downbeat. */
interface SuspensionReading {
  readonly findings: Violation[];
  /** Notes of the counterpoint between the suspension and its resolution (Dubois' "varianti"): free, see `exemptDecorations`. */
  readonly decorations: readonly number[];
  /** The "little used" resolution: the resolution note struck on the second crotchet and again on the second half. */
  readonly repeated?: readonly [number, number];
}

/**
 * A dissonant downbeat must be the tied note of a suspension: prepared by a minim (a consonant one, see `weakDissonance`),
 * resolved by a step down to a consonance on the second half of the bar (Dubois, fifth species rule 7). The forms are those
 * of tonal fourth species. A suspension shortened to a crotchet may be followed by any "variant" before the resolution
 * (a note or two quavers, consonant or not, by step or leap); touching the resolution on the second crotchet and moving
 * away from it is an error ("never diminish the value of a suspension"); touching it and striking it again on the second
 * half is "little used" (a remark). Rule 7 bis: a minor seventh above the bass may resolve only on the next downbeat if
 * the rest of its bar is decorated above it (a remark).
 */
function readSuspensions(exercise: Exercise): SuspensionReading[] {
  const side = counterpointSide(exercise);
  const voiceIndex = counterpointVoice(exercise);
  const events = exercise.voices[voiceIndex]?.events ?? [];
  const timed = timing(exercise, voiceIndex);
  const all = points(exercise);
  const pointOf = (eventIndex: number): HarmonicPoint | undefined => all.find((p) => p[side].ref.eventIndex === eventIndex);
  return all.flatMap((point): SuspensionReading[] => {
    if (!isDownbeat(exercise, point) || isConsonance(point.interval)) return [];
    const only = (...findings: Violation[]): SuspensionReading[] => [{ findings, decorations: [] }];
    const params = intervalParams(point.interval);
    const { ref, note } = point[side];
    const i = ref.eventIndex;
    const previous = events[i - 1];
    if (!(previous?.kind === 'note' && previous.tiedToNext)) {
      return only(violation('dissonance', 'error', refs(point), { beat: 'strong', reason: 'notTied', species: 5, ...params }));
    }
    const simple = simpleNumber(point.interval);
    // the form of a suspension is that of the sounding voices: a crossed counterpoint holds its note below (Dubois, three voices, fifth
    // species, first manner, complete example, bar 3: G held under the tenor's A flat, resolved to F, a 2-3)
    const held: 'upper' | 'lower' = comparePitch(note.pitch, point[side === 'upper' ? 'lower' : 'upper'].note.pitch) > 0 ? 'upper' : 'lower';
    if ((timed[i - 1]?.units ?? 0) < 4) return only(violation('shortPreparation', 'error', refs(point)));
    if (simple !== 2 && simple !== 4 && simple !== 7) return only(violation('syncopation', 'error', refs(point), { reason: 'type', ...params }));

    const bar = timed[i]?.bar;
    const resolves = (eventIndex: number) => {
      const pitch = pitchAt(exercise, voiceIndex, eventIndex);
      const at = pointOf(eventIndex);
      return pitch !== undefined && at !== undefined && stepDown(note.pitch, pitch) && isConsonance(at.interval);
    };
    // the note that begins the second half of the bar
    let half = i + 1;
    while (timed[half] !== undefined && timed[half]?.bar === bar && (timed[half]?.offset ?? 0) < 4) half++;
    const between = Array.from({ length: half - i - 1 }, (_, n) => i + 1 + n);
    const atHalf = timed[half]?.bar === bar && timed[half]?.offset === 4;

    let reading: SuspensionReading;
    if (atHalf && resolves(half)) {
      const early = between[0];
      const earlyPitch = early === undefined ? undefined : pitchAt(exercise, voiceIndex, early);
      const halfPitch = pitchAt(exercise, voiceIndex, half);
      const repeated = between.length === 1 && early !== undefined && earlyPitch !== undefined && halfPitch !== undefined && comparePitch(earlyPitch, halfPitch) === 0;
      reading = repeated
        ? { findings: [violation('lateResolution', 'remark', refs(point), { repeated: 1 })], decorations: between, repeated: [early, half] }
        : { findings: [], decorations: between };
    } else if (between[0] !== undefined && resolves(between[0])) {
      return only(violation('lateResolution', 'error', refs(point)));
    } else {
      // rule 7 bis: a minor seventh above the bass, decorated above until the next downbeat, where it resolves
      const rest = events.flatMap((_, n) => (n > i && timed[n]?.bar === bar ? [n] : []));
      const next = rest.length > 0 ? (rest[rest.length - 1] as number) + 1 : i + 1;
      const above = rest.every((n) => {
        const pitch = pitchAt(exercise, voiceIndex, n);
        return pitch !== undefined && comparePitch(pitch, note.pitch) >= 0;
      });
      const delayed = held === 'upper' && simple === 7 && point.interval.quality === 'minor' && rest.length > 0 && above && timed[next]?.offset === 0 && resolves(next);
      if (!delayed) {
        const where: NoteRef[] = [...refs(point), ...between.slice(0, 2).map((eventIndex) => ({ voiceIndex, eventIndex }))];
        return only(violation('syncopation', 'error', where, { reason: 'resolution', ...params }));
      }
      reading = { findings: [violation('delayedSuspension', 'remark', refs(point), params)], decorations: rest };
    }
    if (held === 'lower' && simple === 7) return only(violation('syncopation', 'error', refs(point), { reason: 'seventhBelow', ...params }));
    if (held === 'upper' && point.interval.number === 2) return only(violation('syncopation', 'error', refs(point), { reason: 'type', ...params }));
    if (held === 'lower' && simple === 4) reading.findings.unshift(violation('unusualSuspension', 'suggestion', refs(point), { form: '4-5' }));
    return [reading];
  });
}

export const tonalSuspension5: Rule = (exercise) => readSuspensions(exercise).flatMap((reading) => reading.findings);

/**
 * Dubois, fifth species rules 4 and 7: the notes between a suspension and its resolution (the "variants") are free; they are
 * not judged as dissonances, and the fifths and octaves they make are not counted. The "little used" resolution repeats its note.
 */
export const exemptDecorations =
  (rule: Rule): Rule =>
  (exercise) => {
    const voiceIndex = counterpointVoice(exercise);
    const readings = readSuspensions(exercise);
    const free = new Set(readings.flatMap((reading) => reading.decorations));
    const repeats = readings.flatMap((reading) => (reading.repeated ? [reading.repeated.join(',')] : []));
    if (free.size === 0) return rule(exercise);
    return rule(exercise).filter((found) => {
      const own = found.notes.filter((n) => n.voiceIndex === voiceIndex).map((n) => n.eventIndex);
      if (found.ruleId === 'repeatedNote') return !repeats.includes(own.join(','));
      return !own.some((n) => free.has(n));
    });
  };

// ---------------------------------------------------------------- dissonance off the downbeat

/**
 * A dissonance that is not on the downbeat: a passing note (step, same direction) or, shorter than a minim, a neighbour
 * note (step away and back), between two consonances. A tied note prepares a suspension and is consonant. A quaver of a
 * pair is reached and left by step, in either direction.
 */
export interface WeakDissonanceTarget {
  /** The voice whose note is judged, and its side of the harmonic points. */
  readonly voiceIndex: number;
  readonly side: 'upper' | 'lower';
  readonly downbeat: PairClock['downbeat'];
  /** Only the points for which this holds are judged (default: all). */
  readonly select?: (exercise: Exercise, point: HarmonicPoint) => boolean;
}

/** The weak-position dissonance rule of the voice `target` picks (the other voice is the one it sounds against). */
export const weakDissonanceFor = (target: (exercise: Exercise) => WeakDissonanceTarget): Rule => (exercise) => {
  const { side, voiceIndex, downbeat, select } = target(exercise);
  const events = exercise.voices[voiceIndex]?.events ?? [];
  const timed = timing(exercise, voiceIndex);
  const all = points(exercise);
  return all.flatMap((point, k): Violation[] => {
    if (downbeat(exercise, point) || isConsonance(point.interval) || (select && !select(exercise, point))) return [];
    const { ref, note } = point[side];
    const i = ref.eventIndex;
    const here = timed[i];
    if (!here) return [];
    const at = (offset: number): Pitch | undefined => pitchAt(exercise, voiceIndex, i + offset);
    const where: NoteRef[] = refs(point);
    const params = { tonal: 1, species: 5, beat: here.offset / 2 + 1, ...intervalParams(point.interval) };
    const fail = (reason: string): Violation[] => [violation('weakBeatDissonance', 'error', where, { reason, ...params })];
    if (note.tiedToNext) return fail('ligature');

    const before = at(-1);
    const after = at(1);
    if (!before || !after) return fail('leap');
    const framed = (() => {
      const earlier = all[k - 1];
      const later = all[k + 1];
      return earlier !== undefined && later !== undefined && isConsonance(earlier.interval) && isConsonance(later.interval);
    })();
    const toStep = intervalBetween(before, note.pitch).number === 2;
    const fromStep = intervalBetween(note.pitch, after).number === 2;

    if (here.units === 1) {
      if (!toStep || !fromStep) return fail('leap');
      return framed ? [] : fail('adjacent');
    }
    if (here.units === 4) {
      if (!toStep || !fromStep) return fail('leap');
      // a neighbour minim is allowed, as in second species (rule-check.md, S2-1)
      return framed ? [] : fail('thirdBeat');
    }
    // crotchets, as in third species
    if (!toStep || !fromStep) return fail('leap');
    return framed || fillsFourth(all, k, at) ? [] : fail('adjacent');
  });
};

export const tonalWeakDissonance5: Rule = weakDissonanceFor((exercise) => ({
  side: counterpointSide(exercise),
  voiceIndex: counterpointVoice(exercise),
  downbeat: isDownbeat,
}));

// ---------------------------------------------------------------- the quavers

/**
 * Quavers come in conjunct pairs (the second reached by step from the first; a leap may lead into the first). Leaving the
 * pair by a leap is a suggestion.
 */
export const eighthMotionFor =
  (select: (voiceIndex: number, eventIndex: number) => boolean = () => true): Rule =>
  (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const timed = timing(exercise, voiceIndex);
    const found: Violation[] = [];
    timed.forEach((here, i) => {
      if (here.units !== 1 || !select(voiceIndex, i)) return;
      const place = (...indexes: number[]): NoteRef[] => indexes.filter((n) => n >= 0).map((eventIndex) => ({ voiceIndex, eventIndex }));
      const pitch = pitchAt(exercise, voiceIndex, i);
      const next = pitchAt(exercise, voiceIndex, i + 1);
      if (!pitch) return;
      if (here.offset % 2 === 0) {
        if (next && intervalBetween(pitch, next).number !== 2) found.push(violation('eighthStep', 'error', place(i, i + 1), { reason: 'pair' }));
      } else if (next && intervalBetween(pitch, next).number !== 2) {
        found.push(violation('eighthStep', 'suggestion', place(i, i + 1), { reason: 'leave' }));
      }
    });
    return found;
  });

export const eighthMotion: Rule = eighthMotionFor();

/** More than two quavers in a bar: "as far as possible" not (Dubois rule 2); four are admissible only split two and two. */
export const manyQuaversFor =
  (select: (voiceIndex: number, eventIndex: number) => boolean = () => true): Rule =>
  (exercise) =>
    counterpointIndices(exercise).flatMap((voiceIndex) => {
      const timed = timing(exercise, voiceIndex);
      const bars = new Map<number, number[]>();
      timed.forEach((here, i) => {
        if (here.units === 1 && select(voiceIndex, i)) bars.set(here.bar, [...(bars.get(here.bar) ?? []), i]);
      });
      return [...bars.values()]
        .filter((quavers) => quavers.length > 2)
        .map((quavers) => violation('manyQuavers', 'suggestion', quavers.map((eventIndex) => ({ voiceIndex, eventIndex })), { count: quavers.length }));
    });

export const manyQuavers: Rule = manyQuaversFor();

// ---------------------------------------------------------------- perfect intervals

/** What the perfect-interval rules need to know about time: the downbeats, and which notes are emphasised by a leap. */
export interface PairClock {
  readonly downbeat: (exercise: Exercise, point: HarmonicPoint) => boolean;
  readonly leap: (exercise: Exercise, point: HarmonicPoint) => boolean;
}

/** The clock of the species: the downbeat is where the cantus firmus note begins. */
export const SPECIES_CLOCK: PairClock = { downbeat: isDownbeat, leap: reachedByLeap };

/**
 * Fifths, octaves and unisons by the number of notes between them: next to each other an error; downbeat to downbeat with
 * one note between (two minims) an error for octaves, for fifths an error only when one is emphasised by a leap, otherwise
 * a suggestion; with two notes between an error if one of them is emphasised by a leap; with three or more allowed. Two
 * afterbeats are free except next to each other. A perfect interval reached in similar motion (hidden) is an error on a
 * downbeat and a suggestion off it; the cadence into the final octave is exempt.
 */
export const tonalSpecies5PerfectsWith = (clock: PairClock): Rule => (exercise) => {
  const isDownbeat = clock.downbeat;
  const reachedByLeap = clock.leap;
  const all = points(exercise);
  const found: Violation[] = [];
  const idOf = (kind: 'fifth' | 'unisonOrOctave', hidden: boolean): RuleId =>
    kind === 'fifth' ? (hidden ? 'hiddenFifths' : 'parallelFifths') : hidden ? 'hiddenOctaves' : 'parallelOctaves';
  for (let j = 1; j < all.length; j++) {
    const current = all[j] as HarmonicPoint;
    const kind = perfectKind(current.interval);
    if (kind === undefined) continue;
    for (let gap = 1; gap <= 3 && gap <= j; gap++) {
      const earlier = all[j - gap] as HarmonicPoint;
      if (perfectKind(earlier.interval) !== kind || motionOf(earlier, current) !== 'similarMotion') continue;
      const bothDownbeats = isDownbeat(exercise, earlier) && isDownbeat(exercise, current);
      const downbeats = isDownbeat(exercise, earlier) || isDownbeat(exercise, current);
      const emphasised = reachedByLeap(exercise, earlier) || reachedByLeap(exercise, current);
      const where = refs(earlier, current);
      const params = { distance: gap - 1 };
      if (gap === 1) found.push(violation(idOf(kind, false), 'error', where, params));
      else if (gap === 2 && bothDownbeats && kind === 'fifth' && !emphasised) found.push(violation(idOf(kind, false), 'suggestion', where, params));
      else if (gap === 2) found.push(violation(idOf(kind, false), downbeats ? 'error' : 'suggestion', where, params));
      else if (downbeats && emphasised) found.push(violation(idOf(kind, false), 'error', where, params));
    }
    const previous = all[j - 1] as HarmonicPoint;
    if (perfectKind(previous.interval) === kind || motionOf(previous, current) !== 'similarMotion') continue;
    if (j === all.length - 1 && kind === 'unisonOrOctave') {
      const stepUpper = intervalBetween(previous.upper.note.pitch, current.upper.note.pitch).number === 2;
      const stepLower = intervalBetween(previous.lower.note.pitch, current.lower.note.pitch).number === 2;
      if (stepUpper || stepLower) continue;
    }
    found.push(violation(idOf(kind, true), isDownbeat(exercise, current) ? 'error' : 'suggestion', refs(previous, current)));
  }
  return found;
};

export const tonalSpecies5Perfects: Rule = tonalSpecies5PerfectsWith(SPECIES_CLOCK);

/**
 * A perfect interval, a dissonant suspension and then the same perfect interval in similar motion: parallel once the
 * suspension is taken away ("retardatione sublata").
 */
export const perfectsAcrossSuspension5With = (downbeat: PairClock['downbeat']): Rule => (exercise) => {
  const isDownbeat = downbeat;
  const all = points(exercise);
  return all.flatMap((point, k): Violation[] => {
    if (!isDownbeat(exercise, point) || isConsonance(point.interval)) return [];
    const before = all[k - 1];
    const after = all.slice(k + 1).find((p) => isConsonance(p.interval));
    if (!before || !after) return [];
    const kind = perfectKind(after.interval);
    if (kind === undefined || perfectKind(before.interval) !== kind || motionOf(before, after) !== 'similarMotion') return [];
    return [violation(kind === 'fifth' ? 'parallelFifths' : 'parallelOctaves', 'error', refs(before, after), { suspension: 1 })];
  });
};

export const perfectsAcrossSuspension5: Rule = perfectsAcrossSuspension5With(isDownbeat);

/** A unison in the middle: never on a first beat; elsewhere it is tolerated (a remark). */
export const tonalUnisonInMiddle5: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .map((p) => (isDownbeat(exercise, p) ? violation('unisonInMiddle', 'error', refs(p)) : violation('weakBeatUnison', 'remark', refs(p), { tonal: 1 })));

// ---------------------------------------------------------------- rhythm of the line

/**
 * The prevailing value of each bar but the last: minims, crotchets (quavers do not count as a change), or a mixture. A bar of minims
 * that begins with a tied note is a syncopation (the fourth species), a kind of its own (owner's decision, 2026-12-20).
 */
function barValues(exercise: Exercise, voiceIndex: number): { kind: 'minim' | 'crotchet' | 'syncope' | 'mixed'; first: number; bar: number }[] {
  const timed = timing(exercise, voiceIndex);
  const bars = Math.max(-1, ...timed.map((t) => t.bar));
  const result: { kind: 'minim' | 'crotchet' | 'syncope' | 'mixed'; first: number; bar: number }[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const sizes = timed.filter((t) => t.bar === bar && t.units !== 1).map((t) => t.units);
    // a first bar that opens with a rest is one of the opening formulas, not a choice of values (Dubois, fifth species in three
    // voices, the example with the florid bass: rest and minim, then two bars of minims)
    const formula = bar === 0 && exercise.voices[voiceIndex]?.events[0]?.kind === 'rest';
    const first = timed.findIndex((t) => t.bar === bar);
    const before = exercise.voices[voiceIndex]?.events[first - 1];
    const tiedIn = before?.kind === 'note' && before.tiedToNext;
    const value = sizes.every((s) => s === 4) ? (tiedIn ? 'syncope' : 'minim') : sizes.every((s) => s === 2) ? 'crotchet' : 'mixed';
    result.push({ kind: formula ? 'mixed' : value, first, bar });
  }
  return result;
}

/**
 * More than two bars of one prevailing note value (quavers do not count as a change): a suggestion in every bar past the second (Dubois
 * himself writes three bars of minims twice in his three-voice examples, where a tie changes the figure; the error of his rule 14 is the
 * identical figure, `floridMonotony`). Rule 1 defines the florid counterpoint as "a mixture of the preceding species": when the bars past
 * the second of such runs are more than half of the bars (all but the last), the line is no longer florid, an error (owner's decision,
 * 2026-12-19, as for the fourth species).
 */
export const valueRunFor =
  (voices: (exercise: Exercise) => number[] = counterpointIndices): Rule =>
  (exercise) =>
  voices(exercise).flatMap((voiceIndex) => {
    const bars = barValues(exercise, voiceIndex);
    const long = runs(bars, (a, b) => a.kind === b.kind && a.kind !== 'mixed').filter((run) => run.length > MAX_SAME_VALUE_BARS && run[0]?.kind !== 'mixed');
    const repeated = long.flatMap((run) => run.slice(MAX_SAME_VALUE_BARS));
    const found = long.flatMap((run) => run.slice(MAX_SAME_VALUE_BARS).map((bar) => violation('valueRun', 'suggestion', [{ voiceIndex, eventIndex: bar.first }], { from: (run[0]?.bar ?? 0) + 1, to: (run.at(-1)?.bar ?? 0) + 1 })));
    if (bars.length > 0 && repeated.length / bars.length > MAX_REPEATED_SHARE) {
      found.push(violation('valueRun', 'error', repeated.map((bar) => ({ voiceIndex, eventIndex: bar.first })), { reason: 'mixture', count: repeated.length, total: bars.length }));
    }
    return found;
  });

/** Beyond this share of repeated bars the line is not a mixture of species (owner's decision, 2026-12-19, as for the fourth species). */
const MAX_REPEATED_SHARE = 1 / 2;

export const valueRun: Rule = valueRunFor();

// ---------------------------------------------------------------- the rule sets

/** Two struck crotchets and an untied minim in a bar: "graceless", to be used with great reserve (Dubois rule 6). */
export const tonalLimpingCrotchets: Rule = limpingCrotchetsFor(undefined, true);

/** The figure of every bar: the note values with rests and ties ("4~|^4,2,2"): a tied bar is the fourth species, an untied one another. */
function barFigures(exercise: Exercise, voiceIndex: number): { figure: string; first: number }[] {
  const events = exercise.voices[voiceIndex]?.events ?? [];
  const bars: { figure: string[]; first: number }[] = [];
  timing(exercise, voiceIndex).forEach((t, index) => {
    const event = events[index];
    const before = events[index - 1];
    const tiedIn = before?.kind === 'note' && before.tiedToNext ? '^' : '';
    const mark = event?.kind === 'rest' ? 'r' : event?.kind === 'note' && event.tiedToNext ? '~' : '';
    (bars[t.bar] ??= { figure: [], first: index }).figure.push(`${tiedIn}${t.units}${mark}`);
  });
  return bars.map((bar) => ({ figure: bar.figure.join(','), first: bar.first }));
}

/**
 * Dubois, fifth species, rule 14 (PDF 25): "do not use the same values and the same figures for more than two bars": the identical bar
 * figure a third time in a row is an error (owner's decision, 2026-12-19), whether the bars are all crotchets, all minims or a mixed
 * figure. Ties are part of the figure: Dubois writes three bars of minims where a tie changes the species (fifth species in three voices,
 * first manner, E flat major, bars 6-8; third manner, G major, bars 6-8). The first bar (often an opening formula) and the last are left out.
 */
export const floridMonotonyFor =
  (voices: (exercise: Exercise) => number[] = counterpointIndices): Rule =>
  (exercise) =>
    voices(exercise).flatMap((voiceIndex) => {
      const bars = barFigures(exercise, voiceIndex);
      const found: Violation[] = [];
      let run = 1;
      for (let bar = 2; bar < bars.length - 1; bar++) {
        run = bars[bar]?.figure === bars[bar - 1]?.figure ? run + 1 : 1;
        if (run === MAX_SAME_VALUE_BARS + 1) found.push(violation('monotonousRhythm', 'error', [{ voiceIndex, eventIndex: (bars[bar] as { first: number }).first }], { allowed: MAX_SAME_VALUE_BARS }));
      }
      return found;
    });

export const floridMonotony: Rule = floridMonotonyFor();

/**
 * A dotted minim inside the bar: Dubois avoids it in two parts, the other books find it good against a voice that moves
 * (rule-check.md, S5-2). With more voices a suggestion wherever the other voices are in semibreves; mixed species leave
 * it out. In two voices an error (severity audit, 2026-12-19: "non si deve" with no softener in the two-part chapter).
 */
export const dottedMinimWith =
  (severity: Violation['severity']): Rule =>
  (exercise) =>
    counterpointIndices(exercise).flatMap((voiceIndex) =>
      timing(exercise, voiceIndex).flatMap((t, eventIndex): Violation[] =>
        t.units === 6 && exercise.voices[voiceIndex]?.events[eventIndex]?.kind === 'note' ? [violation('dottedMinim', severity, [{ voiceIndex, eventIndex }])] : [],
      ),
    );

/** The dotted minim with more voices (a suggestion). */
export const dottedMinim: Rule = dottedMinimWith('suggestion');

/** The dotted minim in two voices (an error). */
export const dottedMinimTwoVoices: Rule = dottedMinimWith('error');

/** All tonal species 5 rules (two voices), errors first. */
export const tonalSpecies5Rules: readonly Rule[] = [
  tonalSuspension5,
  exemptDecorations(tonalWeakDissonance5),
  eighthMotion,
  manyQuavers,
  tonalOpening,
  closingInterval,
  tonalCadence,
  exemptDecorations(tonalPerfectMotion),
  chordsInBar,
  exemptDecorations(separatedPerfects),
  exemptDecorations(perfectsAcrossSuspension5),
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle5,
  unisonNeighbour,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  exemptDecorations(duboisRepeatedNote),
  voiceOverlap,
  floridOpeningRest,
  minorSecondClash,
  unisonByClash,
  tonalConsecutiveImperfect5,
  thirdAcrossBar,
  noFinalSuspension,
  tonalLimpingCrotchets,
  tonalMultipleClimax3,
  perfectInMiddleOn(isDownbeat),
  exemptDecorations(tonalLeapNotRecovered),
  exemptDecorations(tonalConsecutiveLeaps),
  exemptDecorations(tonalLeapsInRow),
  crossRelation,
  valueRun,
  floridMonotony,
  duboisVoiceSpacing,
  impliedSixFour,
  ...duboisLineRules.map((rule) => (rule === compoundOutline ? exemptDecorations(rule) : rule)),
  dottedMinimTwoVoices,
];

/**
 * Rules whose findings on a beginning never disappear by adding notes (the dissonance rules wait for the notes they
 * need after the last one, see the solver). Not here: the cadence, the closing interval, the high point and the
 * share of perfect intervals.
 */
export const tonalSpecies5Prefix: readonly Rule[] = [
  tonalSuspension5,
  exemptDecorations(tonalWeakDissonance5),
  eighthMotion,
  tonalOpening,
  exemptDecorations(tonalPerfectMotion),
  chordsInBar,
  exemptDecorations(separatedPerfects),
  exemptDecorations(perfectsAcrossSuspension5),
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle5,
  unisonNeighbour,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  exemptDecorations(duboisRepeatedNote),
  voiceOverlap,
  minorSecondClash,
  unisonByClash,
  tonalConsecutiveImperfect5,
  thirdAcrossBar,
  exemptDecorations(tonalLeapNotRecovered),
  exemptDecorations(tonalConsecutiveLeaps),
  exemptDecorations(tonalLeapsInRow),
  crossRelation,
  duboisVoiceSpacing,
  ...duboisLinePrefix.map((rule) => (rule === compoundOutline ? exemptDecorations(rule) : rule)),
];
