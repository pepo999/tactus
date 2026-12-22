/**
 * Rules of the tonal setting that several species share, after Dubois (docs/dubois-rules-sheet.md). Each works on any
 * two voices (voice 0 the upper, voice 1 the lower) or on the lines of the counterpoint voices.
 */
import {
  barLength,
  comparePitch,
  directionBetween,
  intervalBetween,
  midi,
  motionBetween,
  scalePitchClasses,
  diatonicIndex,
  simpleNumber,
  STEP_SEMITONES,
  tonicOf,
  tonalityAt,
  type Exercise,
  type Pitch,
  type Tonality,
} from '../../core';
import { barOfNote, keyOfNote } from './keys';
import {
  counterpointIndices,
  harmonicPoints,
  isConsonance,
  isLeap,
  isStep,
  melodicLine,
  perfectKind,
  type HarmonicPoint,
  type PlacedNote,
} from '../analysis';
import { monotonicSegments, pairs, runs, violation } from '../helpers';
import type { NoteRef, Rule, Violation } from '../types';

const points = (exercise: Exercise): HarmonicPoint[] => harmonicPoints(exercise, 0, 1);

/**
 * A leap of one octave keeps the note: for hidden fifths and octaves it counts as standing still (oblique motion), not as
 * similar motion. Dubois writes a fifth reached so between the outer voices (three voices, first species, A flat major,
 * bars 8-9: the bass F4-F3 under D flat-C), where the outer voices never take a hidden fifth.
 */
export const octaveLeap = (from: Pitch, to: Pitch): boolean =>
  Math.abs(midi(to) - midi(from)) === 12 && from.step === to.step && from.alter === to.alter;

/** Similar motion into a perfect interval that is a real hidden fifth or octave: neither voice only leaps an octave. */
export const hiddenMotion = (upperFrom: Pitch, upperTo: Pitch, lowerFrom: Pitch, lowerTo: Pitch): boolean =>
  !octaveLeap(upperFrom, upperTo) && !octaveLeap(lowerFrom, lowerTo);
const refs = (...all: HarmonicPoint[]): NoteRef[] => all.flatMap((p) => [p.upper.ref, p.lower.ref]);
const side = (exercise: Exercise): 'upper' | 'lower' => (exercise.voices[0]?.role === 'counterpoint' ? 'upper' : 'lower');

/** The duration of an event in semibreves. */
function length(exercise: Exercise, ref: NoteRef): number {
  const event = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex];
  return event ? event.duration.numerator / event.duration.denominator : 0;
}

/** When an event of a voice begins, in semibreves from the start. */
function startOf(exercise: Exercise, ref: NoteRef): number {
  const events = exercise.voices[ref.voiceIndex]?.events ?? [];
  let start = 0;
  for (let i = 0; i < ref.eventIndex; i++) start += events[i]!.duration.numerator / events[i]!.duration.denominator;
  return start;
}

const timeOf = (exercise: Exercise, p: HarmonicPoint): number => Math.max(startOf(exercise, p.upper.ref), startOf(exercise, p.lower.ref));
/** The length of a bar in semibreves: one, except in a canon in three. */
const barSize = (exercise: Exercise): number => barLength(exercise.canon) / 8;
const barOf = (exercise: Exercise, time: number): number => Math.floor(time / barSize(exercise) + 1e-9);
/** The time since the bar began. */
const inBar = (exercise: Exercise, time: number): number => time - barOf(exercise, time) * barSize(exercise);
const onDownbeat = (exercise: Exercise, time: number): boolean => Math.abs(inBar(exercise, time)) < 1e-9;

function lines(exercise: Exercise): PlacedNote[][] {
  return counterpointIndices(exercise).flatMap((index) => {
    const voice = exercise.voices[index];
    return voice ? [melodicLine(voice, index)] : [];
  });
}

const degree = (exercise: Exercise, pitch: Pitch, tonality: Tonality = exercise.tonality): number => {
  const tonic = tonicOf(tonality);
  return (((STEP_SEMITONES[pitch.step] + pitch.alter - STEP_SEMITONES[tonic.step] - tonic.alter) % 12) + 12) % 12;
};

const motion = (a: HarmonicPoint, b: HarmonicPoint) =>
  motionBetween(a.upper.note.pitch, b.upper.note.pitch, a.lower.note.pitch, b.lower.note.pitch);

/** The note of the point's counterpoint voice is reached and left by step. */
function steppedThrough(exercise: Exercise, p: HarmonicPoint): boolean {
  const { ref, note } = p[side(exercise)];
  const events = exercise.voices[ref.voiceIndex]?.events ?? [];
  const before = events[ref.eventIndex - 1];
  const after = events[ref.eventIndex + 1];
  return before?.kind === 'note' && after?.kind === 'note' && isStep(intervalBetween(before.pitch, note.pitch)) && isStep(intervalBetween(note.pitch, after.pitch));
}

// ---------------------------------------------------------------- the opening

/** Species 2, 3 and 4: the counterpoint opens with a rest. */
export const openingRest: Rule = (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) =>
    exercise.voices[voiceIndex]?.events[0]?.kind === 'note' ? [violation('openingRest', 'error', [{ voiceIndex, eventIndex: 0 }])] : [],
  );

/** Florid: one of the four opening formulas, which all begin with a rest. */
export const floridOpeningRest: Rule = (exercise) => openingRest(exercise).map((v) => ({ ...v, severity: 'suggestion' as const }));

// ---------------------------------------------------------------- fifths and octaves at a distance

/**
 * Two fifths (or two octaves) with other notes between them: "separated by two minims" / "by four crotchets", so an error when
 * the second starts no more than a bar after the first. A fifth is saved when the second is not on a first beat and is a
 * passing or neighbour note or comes by contrary motion (in crotchets only when the two are not both in the second half of
 * their bars); an octave only by contrary motion, in crotchets. A diminished fifth followed by a perfect one is saved by
 * the notes between, but in crotchets the perfect one must not fall on a first beat. Neighbouring points are judged by the parallel rules.
 */
export const separatedPerfects: Rule = (exercise) => {
  const all = points(exercise);
  const found: Violation[] = [];
  const cp = side(exercise);
  for (let j = 2; j < all.length; j++) {
    const current = all[j] as HarmonicPoint;
    const kind = perfectKind(current.interval);
    if (kind === undefined) continue;
    const now = timeOf(exercise, current);
    for (let i = j - 2; i >= 0; i--) {
      const earlier = all[i] as HarmonicPoint;
      const then = timeOf(exercise, earlier);
      if (now - then > 1 + 1e-9) break;
      // a diminished fifth and then a perfect one with notes between: saved, unless the perfect one is on a first beat
      if (kind === 'fifth' && earlier.interval.quality === 'diminished' && simpleNumber(earlier.interval) === 5) {
        // the first beat is forbidden only in crotchets (third species, rule 5); in minims one between is enough (second species, rule 5, 3)
        const crotchets = length(exercise, current[cp].ref) <= 0.25 || length(exercise, earlier[cp].ref) <= 0.25;
        if (onDownbeat(exercise, now) && crotchets) {
          found.push(violation('separatedFifths', 'error', refs(earlier, current), { diminished: 1 }));
          break;
        }
        continue;
      }
      if (perfectKind(earlier.interval) !== kind) continue;
      // a unison and an octave are different intervals here (rule-check.md, S2-2)
      if ((earlier.interval.number === 1) !== (current.interval.number === 1)) continue;
      // the same two notes heard again, also with an octave leap in a voice, are not a second fifth (oblique motion; Dubois' third species
      // in three voices, example C: the bass leaps A3-A2 under the held E5)
      const samePitchClass = (a: Pitch, b: Pitch) => a.step === b.step && a.alter === b.alter;
      const sameNotes = (a: HarmonicPoint, b: HarmonicPoint) => samePitchClass(a.upper.note.pitch, b.upper.note.pitch) && samePitchClass(a.lower.note.pitch, b.lower.note.pitch);
      if (sameNotes(earlier, current)) continue;
      // nor is the second one new when its two notes were already heard in between: that arrival was judged (Dubois' third species in four
      // voices, PDF 53, F major: G over G, then D4 by contrary motion and D5 over the held D3). Not on a first beat, which is always judged.
      if (!onDownbeat(exercise, now) && all.slice(i + 1, j).some((between) => sameNotes(between, current))) continue;
      const short = length(exercise, current[cp].ref) <= 0.25;
      const contrary = motion(earlier, current) === 'contraryMotion';
      let saved = false;
      if (!onDownbeat(exercise, now)) {
        if (kind === 'fifth') {
          // Dubois' "both in the second half": both on the third crotchet, corresponding accented places (rule-check.md, S3-2)
          const bothLate = short && barSize(exercise) === 1 && Math.abs(inBar(exercise, now) - 0.5) < 1e-9 && Math.abs(inBar(exercise, then) - 0.5) < 1e-9;
          saved = !bothLate && (contrary || steppedThrough(exercise, current));
        } else {
          // octaves: the crotchet rule (contrary motion with crotchets between) when either note is a crotchet; a florid line mixes values
          // (Dubois, fifth species in three voices, first manner, the example with the florid bass: D flat crotchet, then A flat minim)
          saved = (short || length(exercise, earlier[cp].ref) <= 0.25) && contrary;
        }
      }
      if (!saved) {
        found.push(violation(kind === 'fifth' ? 'separatedFifths' : 'separatedOctaves', 'error', refs(earlier, current)));
        break;
      }
    }
  }
  return found;
};

// ---------------------------------------------------------------- the two voices

/**
 * The voices may cross inside the exercise, briefly: an error in the first and last bar, a remark elsewhere, a suggestion when
 * the crossing lasts beyond one bar.
 */
export const duboisCrossingOf = (upper: number, lower: number): Rule => (exercise) => {
  const all = harmonicPoints(exercise, upper, lower);
  const last = all.at(-1);
  if (!last) return [];
  const finalBar = barOf(exercise, timeOf(exercise, last));
  const crossed = all.filter((p) => comparePitch(p.upper.note.pitch, p.lower.note.pitch) < 0);
  return runs(crossed, (a, b) => all.indexOf(b) === all.indexOf(a) + 1).flatMap((stretch): Violation[] => {
    const bars = stretch.map((p) => barOf(exercise, timeOf(exercise, p)));
    if (bars.includes(0) || bars.includes(finalBar)) return [violation('voiceCrossing', 'error', refs(...stretch), { tonal: 1 })];
    return [violation('voiceCrossing', new Set(bars).size > 1 ? 'suggestion' : 'remark', refs(...stretch), { tonal: 1 })];
  });
};

export const duboisCrossing: Rule = duboisCrossingOf(0, 1);

/** Another voice than the two given has the second degree when they sound together: over the fourth degree the chord is ii 6, not IV. */
export function secondDegreeWith(exercise: Exercise, upper: NoteRef, lower: NoteRef): boolean {
  const time = Math.max(startOf(exercise, upper), startOf(exercise, lower));
  const local = keyOfNote(exercise, lower);
  return exercise.voices.some((voice, index) => {
    if (index === upper.voiceIndex || index === lower.voiceIndex) return false;
    let end = 0;
    return voice.events.some((event) => {
      const from = end;
      end += event.duration.numerator / event.duration.denominator;
      return event.kind === 'note' && from <= time + 1e-9 && end > time + 1e-9 && degree(exercise, event.pitch, local) === 2;
    });
  });
}

/**
 * The harsh tritone between the two outer voices: V to IV, the bass falling from the fifth to the fourth degree while the leading tone
 * above goes to the IV chord but not to the tonic; or (major) the bass falling from the fourth to the third degree with the leading
 * tone following above. With more voices the chord on the fourth degree is IV only if no voice has the second degree: with it, it is ii 6
 * (Dubois' third species in four voices, PDF 53, B flat major, bars 5-6: A over F, then G and C over E flat).
 */
export const tritoneRelationOf = (upper: number, lower: number): Rule => (exercise) => {
  return pairs(harmonicPoints(exercise, upper, lower)).flatMap(([previous, current]): Violation[] => {
    // the key of the point (the home key unless the exercise modulates)
    const local = keyOfNote(exercise, previous.lower.ref);
    const major = scalePitchClasses(local)[2];
    const isMajor = major !== undefined && degree(exercise, { ...major, octave: 4 }, local) === 4;
    const from = degree(exercise, previous.lower.note.pitch, local);
    const to = degree(exercise, current.lower.note.pitch, local);
    // V to IV (rule 4): the bass falls from the fifth to the fourth degree under the leading tone, and the top voice takes a note of the
    // IV chord other than the tonic (Dubois' forbidden B-A over G-F); the tonic is the allowed way out, and a top voice that goes to
    // another chord (B-D over G-F, ii 6, in his own first-species example) makes no V-IV succession.
    const toFourChord = [5, 8, 9].includes(degree(exercise, current.upper.note.pitch, local));
    const fifthToFourth = from === 7 && to === 5 && degree(exercise, previous.upper.note.pitch, local) === 11 && toFourChord && !secondDegreeWith(exercise, current.upper.ref, current.lower.ref);
    const fourthToThird = isMajor && from === 5 && to === 4 && degree(exercise, current.upper.note.pitch, local) === 11;
    return fifthToFourth || fourthToThird ? [violation('tritoneRelation', 'error', refs(previous, current), { reason: fifthToFourth ? 'fifthToFourth' : 'fourthToThird' })] : [];
  });
};

export const tritoneRelation: Rule = tritoneRelationOf(0, 1);

/** A minim passing (or neighbour) note a minor second from the other voice. */
export const minorSecondClash: Rule = (exercise) =>
  points(exercise)
    .filter((p) => !onDownbeat(exercise, timeOf(exercise, p)) && length(exercise, p[side(exercise)].ref) === 0.5)
    .filter((p) => p.interval.number === 2 && p.interval.quality === 'minor')
    .map((p) => violation('minorSecondClash', 'suggestion', refs(p)));

/** A unison reached through a minor second: "Si deve evitare" (third species, rule 7), an error (severity audit, rule-check.md). */
export const unisonByClash: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) =>
    current.interval.number === 1 && previous.interval.number === 2 && previous.interval.quality === 'minor'
      ? [violation('unisonByClash', 'error', refs(previous, current))]
      : [],
  );

/** A unison is never ornamented with a neighbour note. */
export const unisonNeighbour: Rule = (exercise) => {
  const cp = side(exercise);
  const all = points(exercise);
  return all.slice(1, -1).flatMap((here, index): Violation[] => {
    const before = all[index] as HarmonicPoint;
    const after = all[index + 2] as HarmonicPoint;
    const returns =
      before.interval.number === 1 &&
      comparePitch(before[cp].note.pitch, after[cp].note.pitch) === 0 &&
      isStep(intervalBetween(before[cp].note.pitch, here[cp].note.pitch));
    return returns ? [violation('unisonNeighbour', 'error', refs(before, here, after))] : [];
  });
};

// ---------------------------------------------------------------- the line

/** A seventh or ninth outlined by two leaps in the same direction: an error, a suggestion for a minor seventh in semibreves. */
export const compoundOutline: Rule = (exercise) =>
  lines(exercise).flatMap((line) =>
    line.slice(0, -2).flatMap((first, i): Violation[] => {
      const second = line[i + 1] as PlacedNote;
      const third = line[i + 2] as PlacedNote;
      const a = intervalBetween(first.note.pitch, second.note.pitch);
      const b = intervalBetween(second.note.pitch, third.note.pitch);
      const whole = intervalBetween(first.note.pitch, third.note.pitch).number;
      if (!isLeap(a) || !isLeap(b) || (whole !== 7 && whole !== 9)) return [];
      if (directionBetween(first.note.pitch, second.note.pitch) !== directionBetween(second.note.pitch, third.note.pitch)) return [];
      // in semibreves only the minor (or diminished) seventh is tolerated; a major seventh or a ninth is not (rule-check.md, G8)
      const tolerated = length(exercise, second.ref) >= 1 && whole === 7 && intervalBetween(first.note.pitch, third.note.pitch).quality !== 'major';
      return [violation('compoundOutline', tolerated ? 'suggestion' : 'error', [first.ref, second.ref, third.ref], { number: whole })];
    }),
  );

/**
 * A stretch in one direction from end to end an augmented fourth or fifth, unless the line goes on up a semitone (rising)
 * or down a step (falling).
 */
export const augmentedOutline: Rule = (exercise) =>
  lines(exercise).flatMap((line) =>
    monotonicSegments(line)
      .filter((segment) => segment.length >= 3)
      .flatMap((segment): Violation[] => {
        // The first note at which the outline from the start of the run becomes an augmented fourth or fifth (Dubois rule 12:
        // G sharp E D C is good, the fourth G sharp-D going on by step; what follows that point is not judged again).
        const start = segment[0] as PlacedNote;
        const rising = comparePitch(start.note.pitch, (segment[1] as PlacedNote).note.pitch) < 0;
        for (let k = 2; k < segment.length; k++) {
          const end = segment[k] as PlacedNote;
          const span = intervalBetween(start.note.pitch, end.note.pitch);
          const simple = simpleNumber(span);
          if (span.quality !== 'augmented' || (simple !== 4 && simple !== 5)) continue;
          const next = line[line.indexOf(end) + 1];
          const goesOn =
            next !== undefined &&
            (rising
              ? midi(next.note.pitch) - midi(end.note.pitch) === 1
              : isStep(intervalBetween(end.note.pitch, next.note.pitch)) && comparePitch(next.note.pitch, end.note.pitch) < 0);
          return goesOn ? [] : [violation('augmentedOutline', 'suggestion', segment.slice(0, k + 1).map((n) => n.ref), { number: simple })];
        }
        return [];
      }),
  );

/** A written line stays within an eleventh. */
export const lineRange: Rule = (exercise) =>
  lines(exercise).flatMap((line) => {
    const sorted = [...line].sort((a, b) => comparePitch(a.note.pitch, b.note.pitch));
    const low = sorted[0];
    const high = sorted.at(-1);
    return low && high && intervalBetween(low.note.pitch, high.note.pitch).number > 11
      ? [violation('lineRange', 'suggestion', [low.ref, high.ref])]
      : [];
  });

/** The triads an arpeggio can outline: major, minor, diminished, as semitones above the root. */
const TRIADS: readonly (readonly number[])[] = [
  [0, 4, 7],
  [0, 3, 7],
  [0, 3, 6],
];

const inOneTriad = (classes: ReadonlySet<number>): boolean =>
  Array.from({ length: 12 }, (_v, root) => root).some((root) => TRIADS.some((triad) => [...classes].every((pc) => triad.includes((pc - root + 12) % 12))));

/**
 * General rule 13: "Le forme arpeggiate devonsi evitare, specialmente sullo stesso accordo": four or more notes in a row inside one
 * bar (over one cantus firmus note, so on one chord), each reached by a leap, outlining one triad (three different notes at least),
 * are an error (severity audit, rule-check.md). Three notes are allowed (G9: Dubois' example has four, and his third species writes a
 * leap away and back to the same note). Arpeggios over different chords ("non lo stesso rigore") are not judged: across bars 21 of
 * his own examples have one.
 */
export const arpeggio: Rule = (exercise) =>
  lines(exercise).flatMap((line) => {
    const found: Violation[] = [];
    let start = 0;
    while (start < line.length - 3) {
      const classes = new Set([midi((line[start] as PlacedNote).note.pitch) % 12]);
      let end = start;
      const bar = barOfNote(exercise, (line[start] as PlacedNote).ref);
      while (
        end + 1 < line.length &&
        barOfNote(exercise, (line[end + 1] as PlacedNote).ref) === bar &&
        isLeap(intervalBetween((line[end] as PlacedNote).note.pitch, (line[end + 1] as PlacedNote).note.pitch))
      ) {
        const next = new Set([...classes, midi((line[end + 1] as PlacedNote).note.pitch) % 12]);
        if (!inOneTriad(next)) break;
        next.forEach((pc) => classes.add(pc));
        end++;
      }
      if (end - start >= 3 && classes.size >= 3) {
        found.push(violation('arpeggio', 'error', line.slice(start, end + 1).map((n) => n.ref)));
        start = end;
      } else start++;
    }
    return found;
  });

/**
 * An octave leap in crotchets and straight back to the same note: "only with much discretion" (Dubois, two voices, fifth species,
 * PDF 25, note 1), so a suggestion. His own examples have it twice (that one, and PDF 53, C minor).
 */
export const octaveReturn: Rule = (exercise) =>
  lines(exercise).flatMap((line) =>
    line.flatMap((middle, i): Violation[] => {
      const [before, after] = [line[i - 1], line[i + 1]];
      if (!before || !after || length(exercise, before.ref) > 0.25 || length(exercise, middle.ref) > 0.25) return [];
      const back = comparePitch(before.note.pitch, after.note.pitch) === 0 && octaveLeap(before.note.pitch, middle.note.pitch);
      return back ? [violation('octaveReturn', 'suggestion', [before.ref, middle.ref, after.ref])] : [];
    }),
  );

/**
 * The same small figure again at once (rule 22, the same notes in the same order): in crotchets two notes heard twice over in
 * one bar (from one bar to the next Dubois allows it, also three notes: his four-voice third species, PDF 53, E F G E | F G), in minims a third
 * return; three or four notes repeated, in crotchets only a whole bar.
 */
export const repeatedFigure: Rule = (exercise) =>
  lines(exercise).flatMap((line) => {
    const found: Violation[] = [];
    const same = (i: number, j: number) => comparePitch((line[i] as PlacedNote).note.pitch, (line[j] as PlacedNote).note.pitch) === 0;
    let skipUntil = 0;
    for (let start = 0; start < line.length; start++) {
      for (let period = 2; period <= 4; period++) {
        if (start < skipUntil) break;
        const short = length(exercise, (line[start] as PlacedNote).ref) <= 0.25;
        // general rule 22 shows minims and crotchets only (rule-check.md, S1-4)
        if (length(exercise, (line[start] as PlacedNote).ref) > 0.5) break;
        const size = period === 2 && !short ? 5 : period * 2;
        if (start + size > line.length || same(start, start + 1)) continue;
        if (period <= 3 && short && barOf(exercise, startOf(exercise, (line[start] as PlacedNote).ref)) !== barOf(exercise, startOf(exercise, (line[start + size - 1] as PlacedNote).ref))) continue;
        if (Array.from({ length: size - period }, (_v, k) => same(start + k, start + k + period)).every(Boolean)) {
          found.push(violation('repeatedFigure', 'suggestion', line.slice(start, start + size).map((n) => n.ref)));
          skipUntil = start + size;
        }
      }
    }
    return found;
  });

/**
 * Crotchets (rule 23): a third over the barline that goes on in the direction of the move before it. What counts is the crotchet
 * before the barline; the note it reaches may be longer (Dubois' examples end on the next bar's first note).
 */
export const thirdAcrossBar: Rule = (exercise) =>
  lines(exercise).flatMap((line) =>
    line.slice(0, -2).flatMap((first, i): Violation[] => {
      const second = line[i + 1] as PlacedNote;
      const third = line[i + 2] as PlacedNote;
      const short = length(exercise, second.ref) <= 0.25;
      if (!short || !onDownbeat(exercise, startOf(exercise, third.ref)) || intervalBetween(second.note.pitch, third.note.pitch).number !== 3) return [];
      return directionBetween(first.note.pitch, second.note.pitch) === directionBetween(second.note.pitch, third.note.pitch)
        ? [violation('thirdLeapAcrossBar', 'suggestion', [first.ref, second.ref, third.ref])]
        : [];
    }),
  );

/** A note struck again: minims and crotchets are never repeated; a semibreve may be heard twice, not three times. */
export const duboisRepeatedNote: Rule = (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const voice = exercise.voices[voiceIndex];
    if (!voice) return [];
    const line = melodicLine(voice, voiceIndex);
    return runs(line, (a, b) => comparePitch(a.note.pitch, b.note.pitch) === 0)
      .filter((run) => run.length >= (run.slice(0, -1).every((n) => length(exercise, n.ref) >= 1) ? 3 : 2))
      .map((run) => violation('repeatedNote', 'error', run.map((n) => n.ref), { tonal: 1, count: run.length }));
  });

// ---------------------------------------------------------------- the chords of a bar

/** A note in its bar: where it starts (in semibreves from the start of the piece) and whether it is held from the bar before. */
interface Sounding {
  readonly ref: NoteRef;
  readonly pitch: Pitch;
  readonly start: number;
  readonly tiedIn: boolean;
}

/** The notes of every voice that sound in each bar. */
function barsOf(exercise: Exercise): Sounding[][][] {
  const bars: Sounding[][][] = [];
  exercise.voices.forEach((voice, voiceIndex) => {
    let start = 0;
    voice.events.forEach((event, eventIndex) => {
      if (event.kind === 'note') {
        const before = voice.events[eventIndex - 1];
        const tiedIn = before?.kind === 'note' && before.tiedToNext;
        const bar = (bars[barOf(exercise, start)] ??= exercise.voices.map(() => []));
        bar[voiceIndex]!.push({ ref: { voiceIndex, eventIndex }, pitch: event.pitch, start, tiedIn });
      }
      start += event.duration.numerator / event.duration.denominator;
    });
  });
  return bars;
}

/** Whether one triad of the key (by the names of the notes) holds all these notes. */
const oneChord = (notes: readonly Sounding[]): boolean =>
  [0, 1, 2, 3, 4, 5, 6].some((root) => notes.every((n) => (n.pitch.step - root + 7) % 7 === 0 || (n.pitch.step - root + 7) % 7 === 2 || (n.pitch.step - root + 7) % 7 === 4));

/**
 * The notes of a bar that certainly belong to a chord. A voice with one note in the bar holds it. In a moving voice: the note
 * struck on the first beat, and every consonant note reached or left by a leap. A passing or neighbour note is never counted,
 * nor a tied-over note (it may be a suspension), nor the note that only decorates one.
 */
function chordNotes(exercise: Exercise, bar: readonly (readonly Sounding[])[]): Sounding[] {
  const lowest = exercise.voices.length - 1;
  const held = bar.flatMap((notes) => (notes.length === 1 && !notes[0]!.tiedIn && onDownbeat(exercise, notes[0]!.start) ? [notes[0]!] : []));
  return bar.flatMap((notes) => {
    if (notes.length < 2) return notes.filter((n) => !n.tiedIn && onDownbeat(exercise, n.start));
    const events = exercise.voices[notes[0]!.ref.voiceIndex]!.events;
    return notes.filter((n, i) => {
      if (n.tiedIn || (i === 1 && notes[0]!.tiedIn)) return false;
      const clashes = (other: Sounding) => {
        const interval = intervalBetween(n.pitch, other.pitch);
        const upperFourth = interval.number % 7 === 4 && n.ref.voiceIndex !== lowest && other.ref.voiceIndex !== lowest;
        return !isConsonance(interval) && !upperFourth;
      };
      if (held.some(clashes)) return false;
      if (i === 0) return onDownbeat(exercise, n.start);
      const leapt = (index: number) => {
        const other = events[index];
        return other?.kind === 'note' && intervalBetween(other.pitch, n.pitch).number > 2;
      };
      return leapt(n.ref.eventIndex - 1) || leapt(n.ref.eventIndex + 1);
    });
  });
}

/**
 * The chords a bar may hold: one in the first bar; two, two crotchets each, in a bar of four crotchets; one again when the
 * penultimate bar is made of four crotchets.
 */
export const chordsInBar: Rule = (exercise) => {
  const bars = barsOf(exercise);
  // the penultimate bar is known only once the piece is closed: every voice holds one semibreve in its last bar
  const last = bars.length - 1;
  const closed = bars[last]?.every((notes) => notes.length === 1 && length(exercise, notes[0]!.ref) === 1);
  const penultimate = closed ? last - 1 : -1;
  return bars.flatMap((bar, index): Violation[] => {
    if (!bar) return [];
    const real = chordNotes(exercise, bar);
    // held notes that are no chord by themselves are for the other rules to report
    if (oneChord(real) || !oneChord(bar.flatMap((notes) => (notes.length === 1 && !notes[0]!.tiedIn ? notes : [])))) return [];
    const flag = (reason: 'first' | 'penultimate' | 'split') => [violation('chordsInBar', 'error', real.map((n) => n.ref), { reason })];
    if (index === 0) return flag('first');
    // four real crotchets: a florid bar of four notes (crotchet, two quavers, minim) is not one
    const crotchets = bar.find((notes) => notes.length === 4 && notes.every((n) => Math.abs(length(exercise, n.ref) - 0.25) < 1e-9));
    if (!crotchets) return [];
    if (index === penultimate) return flag('penultimate');
    const half = (second: boolean) => real.filter((n) => bar[n.ref.voiceIndex]!.length === 1 || (n.start - index >= 0.5 - 1e-9) === second);
    return oneChord(half(false)) && oneChord(half(true)) ? [] : flag('split');
  });
};

// ---------------------------------------------------------------- formulas, sequences and chord successions

const diatonic = diatonicIndex;
/** The note name as a number, C = 0. */
const stepOf = (pitch: Pitch): number => ((diatonicIndex(pitch) % 7) + 7) % 7;

/** How many bars of five a figure may return in before it is a formula, and how long a figure has to be to count. */
const FIGURE_RETURNS = 3;
const FIGURE_WINDOW = 5;
const FIGURE_NOTES = 3;

/** The same figure (moves and rhythm, at any height) in a third bar out of five (rule-check.md, G6). */
export const figureReturns: Rule = (exercise) =>
  lines(exercise).flatMap((line) => {
    const bars = new Map<number, PlacedNote[]>();
    for (const note of line) {
      const bar = barOf(exercise, startOf(exercise, note.ref));
      bars.set(bar, [...(bars.get(bar) ?? []), note]);
    }
    const figures = new Map<string, number[]>();
    for (const [bar, notes] of bars) {
      if (notes.length < FIGURE_NOTES) continue;
      const first = diatonic(notes[0]!.note.pitch);
      const figure = notes
        .map((n) => `${startOf(exercise, n.ref) - bar * barSize(exercise)}:${length(exercise, n.ref)}:${diatonic(n.note.pitch) - first}`)
        .join(' ');
      figures.set(figure, [...(figures.get(figure) ?? []), bar]);
    }
    return [...figures.values()].flatMap((found): Violation[] => {
      const end = found.findIndex((bar, i) => i >= FIGURE_RETURNS - 1 && bar - found[i - FIGURE_RETURNS + 1]! < FIGURE_WINDOW);
      if (end < 0) return [];
      const notes = found.slice(end - FIGURE_RETURNS + 1, end + 1).flatMap((bar) => bars.get(bar)!.map((n) => n.ref));
      return [violation('figureReturns', 'suggestion', notes)];
    });
  });

/** A note or rest of a voice, with its place in the bar and its height on the staff. */
interface Placed {
  readonly ref: NoteRef;
  readonly start: number;
  readonly length: number;
  readonly height: number | undefined;
  readonly tied: boolean;
}

/**
 * A sequence (rule 9, "Si devono evitare le progressioni armoniche"): a stretch of one or more bars heard three times running,
 * every voice moved by the same number of steps (rule-check.md, G1); an error (severity audit, owner 2026-12-19). A chain of
 * suspensions is not one: that is the fourth species itself, and Dubois writes it.
 */
export const sequence: Rule = (exercise) => {
  const voices: Placed[][] = exercise.voices.map((voice, voiceIndex) => {
    let start = 0;
    return voice.events.map((event, eventIndex) => {
      const placed = {
        ref: { voiceIndex, eventIndex },
        start,
        length: event.duration.numerator / event.duration.denominator,
        height: event.kind === 'note' ? diatonic(event.pitch) : undefined,
        tied: event.kind === 'note' && event.tiedToNext === true,
      };
      start += placed.length;
      return placed;
    });
  });
  const barCount = Math.round(Math.max(0, ...voices.map((v) => (v.at(-1)?.start ?? 0) + (v.at(-1)?.length ?? 0))));
  const stretch = (from: number, size: number): Placed[][] => voices.map((v) => v.filter((e) => barOf(exercise, e.start) >= from && barOf(exercise, e.start) < from + size));

  /** The number of steps by which every voice of `b` lies above `a`, or `undefined` when it is not the same music. */
  const shift = (a: Placed[][], b: Placed[][], from: number, to: number): number | undefined => {
    let steps: number | undefined;
    for (const [v, first] of a.entries()) {
      const second = b[v]!;
      if (first.length !== second.length) return undefined;
      for (const [i, x] of first.entries()) {
        const y = second[i]!;
        if (x.start - from !== y.start - to || x.length !== y.length || (x.height === undefined) !== (y.height === undefined)) return undefined;
        if (x.height === undefined) continue;
        const move = y.height! - x.height;
        if (steps !== undefined && move !== steps) return undefined;
        steps = move;
      }
    }
    return steps;
  };

  const found: Violation[] = [];
  let from = 0;
  while (from < barCount) {
    let next = from + 1;
    for (let size = 1; from + 3 * size <= barCount; size++) {
      const [a, b, c] = [stretch(from, size), stretch(from + size, size), stretch(from + 2 * size, size)];
      // one note per voice is only a chord: a unit needs a voice that moves inside it
      if (!a.some((v) => v.length >= 2) || a.some((v) => v.length === 0)) continue;
      if (a.some((v) => v.some((e) => e.tied))) continue;
      const steps = shift(a, b, from, from + size);
      if (steps === undefined || steps === 0 || shift(b, c, from + size, from + 2 * size) !== steps) continue;
      found.push(violation('sequence', 'error', [a, b, c].flat(2).map((e) => e.ref)));
      next = from + 3 * size;
      break;
    }
    from = next;
  }
  return found;
};

/**
 * Two parts: a sixth without its third over the second or fifth degree, after a chord with the note that would be its
 * fourth, is heard as a 6/4 (rule-check.md, G11).
 */
export const impliedSixFour: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]): Violation[] => {
    if (!onDownbeat(exercise, timeOf(exercise, current)) || simpleNumber(current.interval) !== 6) return [];
    const low = comparePitch(current.lower.note.pitch, current.upper.note.pitch) <= 0 ? current.lower : current.upper;
    const tonic = tonicOf(keyOfNote(exercise, low.ref));
    const root = stepOf(low.note.pitch);
    const rank = (root - stepOf({ ...tonic, octave: 4 }) + 7) % 7;
    if (rank !== 1 && rank !== 4) return [];
    const fourth = (root + 3) % 7;
    const carried = [previous.upper, previous.lower].find((n) => stepOf(n.note.pitch) === fourth);
    if (!carried) return [];
    const high = low === current.lower ? current.upper : current.lower;
    // notes are passed as "step,alter": the message catalogues name them in their language
    const name = (pitch: Pitch): string => `${pitch.step},${pitch.alter}`;
    const params = { degree: rank + 1, low: name(low.note.pitch), high: name(high.note.pitch), carried: name(carried.note.pitch) };
    return [violation('impliedSixFour', 'suggestion', refs(previous, current), params)];
  });

/**
 * Three and four voices, one chord to the bar (rule 4): IV after V is to be avoided, IV V IV is forbidden. Only chords
 * that the notes make certain are judged.
 */
export const chordSuccession: Rule = (exercise) => {
  const count = Math.min(...exercise.voices.map((v) => v.events.length));
  const chords = Array.from({ length: count }, (_v, bar) => {
    const notes = exercise.voices.flatMap((voice, voiceIndex) => {
      const event = voice.events[bar];
      return event?.kind === 'note' ? [{ pitch: event.pitch, ref: { voiceIndex, eventIndex: bar } }] : [];
    });
    const bass = [...notes].sort((a, b) => comparePitch(a.pitch, b.pitch))[0];
    if (!bass || notes.length < exercise.voices.length) return { notes, name: undefined };
    const local = keyOfNote(exercise, bass.ref);
    const degrees = new Set(notes.map((n) => degree(exercise, n.pitch, local)));
    const within = (chord: readonly number[]) => [...degrees].every((d) => chord.includes(d));
    // V holds the fifth degree and the leading tone; IV (or iv) its root with the tonic, or its third over its root
    if (within([7, 11, 2]) && degrees.has(7) && degrees.has(11)) return { notes, name: 'five' as const };
    const sixth = degrees.has(9) || degrees.has(8);
    if (within([5, 8, 9, 0]) && degrees.has(5) && (degrees.has(0) || (sixth && degree(exercise, bass.pitch, local) === 5))) {
      return { notes, name: 'four' as const };
    }
    return { notes, name: undefined };
  });
  const found: Violation[] = [];
  for (let i = 1; i < chords.length; i++) {
    if (chords[i - 1]!.name !== 'five' || chords[i]!.name !== 'four') continue;
    const whole = i >= 2 && chords[i - 2]!.name === 'four';
    const bars = chords.slice(whole ? i - 2 : i - 1, i + 1);
    found.push(violation('chordSuccession', whole ? 'error' : 'suggestion', bars.flatMap((c) => c.notes.map((n) => n.ref)), { reason: whole ? 'fourFiveFour' : 'fiveFour' }));
  }
  return found;
};

// ---------------------------------------------------------------- the end

/**
 * Fourth species and florid, two voices: "if the given melody allows it, the penultimate bar must always contain a dissonant
 * syncope" (fourth species, rule 2), "resolving onto the leading tone" (fifth species, rule 11): an error (severity audit,
 * rule-check.md). The given melody allows it when its penultimate note is the second degree (7-6 above it, 2-3 below it, both
 * onto the leading tone); when it holds the leading tone itself, the counterpoint cannot resolve onto it, and nothing is asked.
 * The suspended note (the tonic) must also be preparable: consonant with the given note before it (with the melody ending 7-2-1
 * and the counterpoint above, the tonic over the leading tone is a ninth, so the suspension cannot be made and nothing is asked).
 */
export const noFinalSuspension: Rule = (exercise) => {
  const all = points(exercise);
  const last = all.at(-1);
  if (!last) return [];
  const bar = barOf(exercise, timeOf(exercise, last)) - 1;
  const downbeat = all.find((p) => timeOf(exercise, p) === bar);
  if (!downbeat || !isConsonance(downbeat.interval)) return [];
  const above = side(exercise) === 'upper';
  const given = above ? downbeat.lower : downbeat.upper;
  const before = exercise.voices[given.ref.voiceIndex]?.events[given.ref.eventIndex - 1];
  const beforePitch = before?.kind === 'note' ? before.pitch : undefined;
  if (!finalSuspensionNeeded(exercise, given.note.pitch, barOfNote(exercise, given.ref), beforePitch, above)) return [];
  return [violation('noFinalSuspension', 'error', refs(downbeat))];
};

/**
 * Whether the given melody allows (and so asks for) the final suspension: its note in the penultimate bar is the second degree of
 * the bar's key and the tonic, on the counterpoint's side, is consonant with the given note before it (`before`), so it can be prepared.
 */
export function finalSuspensionNeeded(exercise: Exercise, cantusPitch: Pitch, bar: number, before: Pitch | undefined, above: boolean): boolean {
  const key = tonalityAt(exercise, bar);
  if (degree(exercise, cantusPitch, key) !== 2 || before === undefined) return false;
  const fromTonic = degree(exercise, before, key);
  const preparation = above ? (12 - fromTonic) % 12 : fromTonic;
  return [0, 3, 4, 7, 8, 9].includes(preparation);
}

/** Lines judged in every species. */
export const duboisLineRules: readonly Rule[] = [compoundOutline, augmentedOutline, arpeggio, octaveReturn, lineRange, repeatedFigure];
/** The part of them that can be judged on a beginning. */
export const duboisLinePrefix: readonly Rule[] = [compoundOutline, arpeggio];

/** Dubois' examples go to a seventeenth and, for a moment, a twentieth; the parts should not be farther apart (rule-check.md, S1-2). */
const WIDEST_INTERVAL = 17;

/** One suggestion per exercise, naming every moment where the two voices are more than a seventeenth apart. */
export const duboisVoiceSpacing: Rule = (exercise) => {
  const wide = points(exercise).filter((point) => point.interval.number > WIDEST_INTERVAL);
  return wide.length === 0 ? [] : [violation('voiceSpacing', 'suggestion', refs(...wide), { limit: WIDEST_INTERVAL })];
};
