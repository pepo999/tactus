/**
 * Rules of the tonal setting that several species share, after Dubois (docs/dubois-rules-sheet.md). Each works on any
 * two voices (voice 0 the upper, voice 1 the lower) or on the lines of the counterpoint voices.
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
  type Tonality,
} from '../../core';
import { keyOfNote } from './keys';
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
const barOf = (time: number): number => Math.floor(time + 1e-9);
const onDownbeat = (time: number): boolean => Math.abs(time - barOf(time)) < 1e-9;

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
 * their bars); an octave only by contrary motion, in crotchets. Neighbouring points are judged by the parallel rules.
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
      if (perfectKind(earlier.interval) !== kind) continue;
      // the same two notes heard again are not a second fifth
      if (comparePitch(earlier.upper.note.pitch, current.upper.note.pitch) === 0 && comparePitch(earlier.lower.note.pitch, current.lower.note.pitch) === 0) continue;
      const short = length(exercise, current[cp].ref) <= 0.25;
      const contrary = motion(earlier, current) === 'contraryMotion';
      let saved = false;
      if (!onDownbeat(now)) {
        if (kind === 'fifth') {
          const bothLate = short && now - barOf(now) >= 0.5 && then - barOf(then) >= 0.5;
          saved = !bothLate && (contrary || steppedThrough(exercise, current));
        } else saved = short && contrary;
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
  const finalBar = barOf(timeOf(exercise, last));
  const crossed = all.filter((p) => comparePitch(p.upper.note.pitch, p.lower.note.pitch) < 0);
  return runs(crossed, (a, b) => all.indexOf(b) === all.indexOf(a) + 1).flatMap((stretch): Violation[] => {
    const bars = stretch.map((p) => barOf(timeOf(exercise, p)));
    if (bars.includes(0) || bars.includes(finalBar)) return [violation('voiceCrossing', 'error', refs(...stretch), { tonal: 1 })];
    return [violation('voiceCrossing', new Set(bars).size > 1 ? 'suggestion' : 'remark', refs(...stretch), { tonal: 1 })];
  });
};

export const duboisCrossing: Rule = duboisCrossingOf(0, 1);

/**
 * The harsh tritone between the two outer voices: the bass falling from the fifth to the fourth degree while the leading tone above
 * does not rise to the tonic; or (major) the bass falling from the fourth to the third degree with the leading tone following above.
 */
export const tritoneRelationOf = (upper: number, lower: number): Rule => (exercise) => {
  return pairs(harmonicPoints(exercise, upper, lower)).flatMap(([previous, current]): Violation[] => {
    // the key of the point (the home key unless the exercise modulates)
    const local = keyOfNote(exercise, previous.lower.ref);
    const major = scalePitchClasses(local)[2];
    const isMajor = major !== undefined && degree(exercise, { ...major, octave: 4 }, local) === 4;
    const from = degree(exercise, previous.lower.note.pitch, local);
    const to = degree(exercise, current.lower.note.pitch, local);
    const fifthToFourth = from === 7 && to === 5 && degree(exercise, previous.upper.note.pitch, local) === 11 && degree(exercise, current.upper.note.pitch, local) !== 0;
    const fourthToThird = isMajor && from === 5 && to === 4 && degree(exercise, current.upper.note.pitch, local) === 11;
    return fifthToFourth || fourthToThird ? [violation('tritoneRelation', 'error', refs(previous, current))] : [];
  });
};

export const tritoneRelation: Rule = tritoneRelationOf(0, 1);

/** A minim passing (or neighbour) note a minor second from the other voice. */
export const minorSecondClash: Rule = (exercise) =>
  points(exercise)
    .filter((p) => !onDownbeat(timeOf(exercise, p)) && length(exercise, p[side(exercise)].ref) === 0.5)
    .filter((p) => p.interval.number === 2 && p.interval.quality === 'minor')
    .map((p) => violation('minorSecondClash', 'suggestion', refs(p)));

/** A unison reached through a minor second. */
export const unisonByClash: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) =>
    current.interval.number === 1 && previous.interval.number === 2 && previous.interval.quality === 'minor'
      ? [violation('unisonByClash', 'suggestion', refs(previous, current))]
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

/** A seventh or ninth outlined by two leaps in the same direction: an error in short values, a suggestion in semibreves. */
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
      const short = length(exercise, second.ref) < 1;
      return [violation('compoundOutline', short ? 'error' : 'suggestion', [first.ref, second.ref, third.ref], { number: whole })];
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
        const start = segment[0] as PlacedNote;
        const end = segment.at(-1) as PlacedNote;
        const span = intervalBetween(start.note.pitch, end.note.pitch);
        const simple = simpleNumber(span);
        if (span.quality !== 'augmented' || (simple !== 4 && simple !== 5)) return [];
        const next = line[line.indexOf(end) + 1];
        const rising = comparePitch(start.note.pitch, end.note.pitch) < 0;
        const goesOn =
          next !== undefined &&
          (rising
            ? midi(next.note.pitch) - midi(end.note.pitch) === 1
            : isStep(intervalBetween(end.note.pitch, next.note.pitch)) && comparePitch(next.note.pitch, end.note.pitch) < 0);
        return goesOn ? [] : [violation('augmentedOutline', 'suggestion', segment.map((n) => n.ref), { number: simple })];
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

/**
 * The same small figure again at once: two notes heard twice over (three times returning in minims and semibreves), or three
 * or four notes repeated.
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
        const size = period === 2 && !short ? 5 : period * 2;
        if (start + size > line.length || same(start, start + 1)) continue;
        if (Array.from({ length: size - period }, (_v, k) => same(start + k, start + k + period)).every(Boolean)) {
          found.push(violation('repeatedFigure', 'suggestion', line.slice(start, start + size).map((n) => n.ref)));
          skipUntil = start + size;
        }
      }
    }
    return found;
  });

/** Crotchets: a third over the barline that goes on in the direction of the move before it. */
export const thirdAcrossBar: Rule = (exercise) =>
  lines(exercise).flatMap((line) =>
    line.slice(0, -2).flatMap((first, i): Violation[] => {
      const second = line[i + 1] as PlacedNote;
      const third = line[i + 2] as PlacedNote;
      const short = length(exercise, second.ref) <= 0.25 && length(exercise, third.ref) <= 0.25;
      if (!short || !onDownbeat(startOf(exercise, third.ref)) || intervalBetween(second.note.pitch, third.note.pitch).number !== 3) return [];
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
        const bar = (bars[barOf(start)] ??= exercise.voices.map(() => []));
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
  const held = bar.flatMap((notes) => (notes.length === 1 && !notes[0]!.tiedIn && onDownbeat(notes[0]!.start) ? [notes[0]!] : []));
  return bar.flatMap((notes) => {
    if (notes.length < 2) return notes.filter((n) => !n.tiedIn && onDownbeat(n.start));
    const events = exercise.voices[notes[0]!.ref.voiceIndex]!.events;
    return notes.filter((n, i) => {
      if (n.tiedIn || (i === 1 && notes[0]!.tiedIn)) return false;
      const clashes = (other: Sounding) => {
        const interval = intervalBetween(n.pitch, other.pitch);
        const upperFourth = interval.number % 7 === 4 && n.ref.voiceIndex !== lowest && other.ref.voiceIndex !== lowest;
        return !isConsonance(interval) && !upperFourth;
      };
      if (held.some(clashes)) return false;
      if (i === 0) return onDownbeat(n.start);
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
    const crotchets = bar.find((notes) => notes.length === 4);
    if (!crotchets) return [];
    if (index === penultimate) return flag('penultimate');
    const half = (second: boolean) => real.filter((n) => bar[n.ref.voiceIndex]!.length === 1 || (n.start - index >= 0.5 - 1e-9) === second);
    return oneChord(half(false)) && oneChord(half(true)) ? [] : flag('split');
  });
};

// ---------------------------------------------------------------- the end

/** Fourth species and florid: the penultimate bar should hold a dissonant suspension when the given melody allows one. */
export const noFinalSuspension: Rule = (exercise) => {
  const all = points(exercise);
  const last = all.at(-1);
  if (!last) return [];
  const bar = barOf(timeOf(exercise, last)) - 1;
  const downbeat = all.find((p) => timeOf(exercise, p) === bar);
  if (!downbeat || isConsonance(downbeat.interval)) return downbeat ? [violation('noFinalSuspension', 'suggestion', refs(downbeat))] : [];
  return [];
};

/** Lines judged in every species. */
export const duboisLineRules: readonly Rule[] = [compoundOutline, augmentedOutline, lineRange, repeatedFigure];
/** The part of them that can be judged on a beginning. */
export const duboisLinePrefix: readonly Rule[] = [compoundOutline];
