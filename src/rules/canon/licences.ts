/**
 * What Dubois writes in his own imitations and the species rules refuse (second part of the treatise, PDF 77-88: "the style is that of
 * counterpoint for two choirs"). Every licence here is one his examples use (`CANON_TWO`, `CANON_MORE` in `fixtures/dubois.ts`); the log is
 * in docs/rule-check.md, "Canon". The findings of the ordinary rules pass through `licensed`, which drops or softens them; the
 * species and the mixed species never come here.
 */
import { comparePitch, directionBetween, intervalBetween, midi, simpleNumber, tonicOf, type Exercise, type Pitch } from '../../core';
import { isConsonance, isStep } from '../analysis';
import { cadenceDegreesComplete, degreeAboveTonic } from '../tonal/multivoice';
import type { NoteRef, Rule, Violation } from '../types';
import { barOfCanon, eventStarts, isDownbeatTime, lengthOf } from './clock';

/** Where a suspension has resolved at the latest without further ado: by the half of a bar of four, by the last beat of a bar of three. */
const resolutionLimit = (exercise: Exercise): number => (exercise.canon?.metre ? (barOfCanon(exercise) * 2) / 3 : barOfCanon(exercise) / 2);

const startOf = (exercise: Exercise, ref: NoteRef): number => eventStarts(exercise, ref.voiceIndex)[ref.eventIndex] ?? 0;
const eventOf = (exercise: Exercise, ref: NoteRef) => exercise.voices[ref.voiceIndex]?.events[ref.eventIndex];

/** The event a voice sounds at a time (`undefined` past the end). */
function indexAt(exercise: Exercise, voice: number, time: number): number | undefined {
  const events = exercise.voices[voice]?.events ?? [];
  const starts = eventStarts(exercise, voice);
  const index = events.findIndex((event, i) => time >= (starts[i] as number) && time < (starts[i] as number) + lengthOf(event));
  return index < 0 ? undefined : index;
}

/** The pitch a voice sounds at a time (a rest: `undefined`). */
export function pitchSoundingAt(exercise: Exercise, voice: number, time: number): Pitch | undefined {
  const index = indexAt(exercise, voice, time);
  const event = index === undefined ? undefined : exercise.voices[voice]?.events[index];
  return event?.kind === 'note' ? event.pitch : undefined;
}

const tiedIn = (exercise: Exercise, ref: NoteRef): boolean => {
  const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
  return previous?.kind === 'note' && previous.tiedToNext;
};

/** The struck notes of a voice (ties merged), with their time and length. */
interface Struck {
  readonly start: number;
  readonly length: number;
  readonly pitch: Pitch;
  /** A rest lies just before the note, or nothing at all. */
  readonly afterRest: boolean;
}

const STRUCK = new WeakMap<Exercise, Struck[][]>();

function struckNotes(exercise: Exercise, voice: number): readonly Struck[] {
  let all = STRUCK.get(exercise);
  if (!all) {
    all = exercise.voices.map((v, voiceIndex) => {
      const starts = eventStarts(exercise, voiceIndex);
      const found: { start: number; length: number; pitch: Pitch; afterRest: boolean }[] = [];
      v.events.forEach((event, i) => {
        if (event.kind !== 'note') return;
        const previous = v.events[i - 1];
        const last = found.at(-1);
        if (previous?.kind === 'note' && previous.tiedToNext && last) last.length += lengthOf(event);
        else found.push({ start: starts[i] as number, length: lengthOf(event), pitch: event.pitch, afterRest: previous?.kind !== 'note' });
      });
      return found;
    });
    STRUCK.set(exercise, all);
  }
  return all[voice] ?? [];
}

const struckIndexAt = (exercise: Exercise, voice: number, time: number): number =>
  struckNotes(exercise, voice).findIndex((n) => time >= n.start && time < n.start + n.length);

/** Two notes sound well together: a consonance, or between two upper voices a perfect fourth or the tritone of a diminished 6 chord. */
function soundsWell(exercise: Exercise, a: number, b: number, time: number): boolean {
  const one = pitchSoundingAt(exercise, a, time);
  const two = pitchSoundingAt(exercise, b, time);
  if (!one || !two) return true; // one of them rests
  const interval = intervalBetween(one, two);
  if (isConsonance(interval)) return true;
  const bass = exercise.voices.length - 1;
  const fourthOrTritone = (simpleNumber(interval) === 4 && interval.quality !== 'diminished') || (simpleNumber(interval) === 5 && interval.quality === 'diminished');
  return exercise.voices.length > 2 && a !== bass && b !== bass && fourthOrTritone;
}

/**
 * The held voice of a suspension reaches the note a step below, though not at once: other notes may come between them, up to the
 * next downbeat (after the bar the resolution belongs to the next chord). The time of the resolution, or `undefined`.
 */
function decoratedResolution(exercise: Exercise, held: NoteRef, other: number, limit: number): number | undefined {
  const event = eventOf(exercise, held);
  if (event?.kind !== 'note') return undefined;
  const from = startOf(exercise, held);
  const next = struckNotes(exercise, held.voiceIndex).find(
    (n) =>
      n.start > from &&
      n.start <= from + limit &&
      intervalBetween(event.pitch, n.pitch).number === 2 &&
      directionBetween(event.pitch, n.pitch) === 'descending' &&
      (soundsWell(exercise, held.voiceIndex, other, n.start) || resolvedTritone(exercise, held.voiceIndex, other, n.start)),
  );
  return next?.start;
}

/** The two voices strike a dissonance together off the downbeat, coming from opposite sides, the shorter note (both, if equal) by step. */
function metByContraryMotion(exercise: Exercise, a: number, b: number, time: number): boolean {
  if (isDownbeatTime(exercise, time)) return false;
  const moves = [a, b].map((voice) => {
    const notes = struckNotes(exercise, voice);
    const index = notes.findIndex((n) => n.start === time);
    const note = notes[index];
    const before = notes[index - 1];
    return note && before && !note.afterRest ? { note, before, after: notes[index + 1] } : undefined;
  });
  const [one, two] = moves;
  if (!one || !two) return false;
  const direction = (m: { note: Struck; before: Struck }) => directionBetween(m.before.pitch, m.note.pitch);
  const byStep = (m: { note: Struck; before: Struck; after: Struck | undefined }) =>
    isStep(intervalBetween(m.before.pitch, m.note.pitch)) && m.after !== undefined && isStep(intervalBetween(m.note.pitch, m.after.pitch));
  // the same note an octave away counts as held: the other voice passes over it
  if ([one, two].some((m, i) => sameClass(m.before.pitch, m.note.pitch) && byStep((i === 0 ? two : one)))) return true;
  if (direction(one) === direction(two) || direction(one) === 'unison' || direction(two) === 'unison') return false;
  if (one.note.length === two.note.length) return byStep(one) && byStep(two);
  return byStep(one.note.length < two.note.length ? one : two);
}

const sameClass = (a: Pitch, b: Pitch): boolean => a.step === b.step && a.alter === b.alter;

/** A tritone whose two notes both resolve by step, the diminished fifth inward and the augmented fourth outward. */
function resolvedTritone(exercise: Exercise, a: number, b: number, time: number): boolean {
  const next = [a, b].map((voice) => {
    const index = struckIndexAt(exercise, voice, time);
    const note = struckNotes(exercise, voice)[index];
    const after = struckNotes(exercise, voice)[index + 1];
    return note && after ? { from: note.pitch, to: after.pitch } : undefined;
  });
  const [one, two] = next;
  if (!one || !two) return false;
  const [high, low] = comparePitch(one.from, two.from) >= 0 ? [one, two] : [two, one];
  const interval = intervalBetween(low.from, high.from);
  const inward = simpleNumber(interval) === 5 && interval.quality === 'diminished';
  if (!inward && !(simpleNumber(interval) === 4 && interval.quality === 'augmented')) return false;
  const byStep = (m: { from: Pitch; to: Pitch }) => isStep(intervalBetween(m.from, m.to));
  return byStep(high) && byStep(low) && directionBetween(high.from, high.to) === (inward ? 'descending' : 'ascending') && directionBetween(low.from, low.to) === (inward ? 'ascending' : 'descending');
}

/** The voices sounding at a time make a chord with a minor seventh over its root in the bass, `voice` holding the seventh. */
function holdsSeventh(exercise: Exercise, voice: number, time: number): boolean {
  const chord = exercise.voices.map((_v, i) => pitchSoundingAt(exercise, i, time));
  const bass = chord.at(-1);
  if (!bass || chord.filter((p) => p !== undefined).length < 3) return false;
  const above = (p: Pitch) => (((midi(p) - midi(bass)) % 12) + 12) % 12;
  const own = chord[voice];
  return own !== undefined && above(own) === 10 && chord.some((p) => p !== undefined && above(p) === 4) && chord.every((p) => p === undefined || [0, 4, 7, 10].includes(above(p)));
}

/** The dissonant notes next to a passing or neighbour note are themselves good: a fourth above the bass voice, a second quaver of the same run, a licensed meeting. */
function wellFramed(exercise: Exercise, voice: number, other: number, time: number): boolean {
  const notes = struckNotes(exercise, voice);
  const index = notes.findIndex((n) => n.start === time);
  const [before, note, after] = [notes[index - 1], notes[index], notes[index + 1]];
  if (!before || !note || !after || !isStep(intervalBetween(before.pitch, note.pitch)) || !isStep(intervalBetween(note.pitch, after.pitch))) return false;
  const direction = directionBetween(before.pitch, note.pitch);
  const good = (at: Struck, moment: number, far: Struck | undefined): boolean =>
    soundsWell(exercise, voice, other, moment) ||
    metByContraryMotion(exercise, voice, other, moment) ||
    // two passing quavers in a row, between two notes that sound well
    (note.length === 1 &&
      at.length === 1 &&
      far !== undefined &&
      directionBetween(note.pitch, after.pitch) === direction &&
      isStep(intervalBetween(at.pitch, far.pitch)) &&
      soundsWell(exercise, voice, other, far.start));
  return good(before, time - 1, notes[index - 2]) && good(after, after.start, notes[index + 2]);
}

/** A rest separates the first and the last of the notes of a melodic finding. */
function restBetweenNotes(exercise: Exercise, notes: readonly NoteRef[]): boolean {
  const voice = notes[0]?.voiceIndex ?? 0;
  const indexes = notes.map((n) => n.eventIndex);
  return (exercise.voices[voice]?.events ?? []).slice(Math.min(...indexes), Math.max(...indexes)).some((event) => event.kind === 'rest');
}

/** The repeated note is struck on a downbeat, as the attack of a suspension that then falls by step (Dubois, note on p. 82, PDF 86). */
function repeatedSuspension(exercise: Exercise, v: Violation): boolean {
  const last = v.notes.reduce((x, y) => (y.eventIndex > x.eventIndex ? y : x));
  const time = startOf(exercise, last);
  const notes = struckNotes(exercise, last.voiceIndex);
  const index = notes.findIndex((n) => n.start === time);
  const [note, after] = [notes[index], notes[index + 1]];
  if (!note || !after || !isDownbeatTime(exercise, time)) return false;
  const clashes = exercise.voices.some((_voice, other) => {
    const pitch = other === last.voiceIndex ? undefined : pitchSoundingAt(exercise, other, time);
    return pitch !== undefined && !isConsonance(intervalBetween(note.pitch, pitch));
  });
  return clashes && intervalBetween(note.pitch, after.pitch).number === 2 && directionBetween(note.pitch, after.pitch) === 'descending';
}

/**
 * A dominant cadence of two voices besides those of the species: the dominant leaping to the tonic below the leading tone, the second
 * degree or the fourth (the seventh of the chord), or the leading tone rising below the second, fourth or fifth degree.
 */
function dominantCadence(exercise: Exercise, v: Violation): boolean {
  const pitches = v.notes.map((n) => eventOf(exercise, n)).map((event) => (event?.kind === 'note' ? event.pitch : undefined));
  const [a, b, c, d] = pitches;
  if (!a || !b || !c || !d) return false;
  const [high, low] = comparePitch(a, b) >= 0 ? [[a, c], [b, d]] as const : [[b, d], [a, c]] as const;
  const degree = (p: Pitch) => degreeAboveTonic(exercise, p);
  const step = (move: readonly [Pitch, Pitch], direction: 'ascending' | 'descending') => isStep(intervalBetween(...move)) && directionBetween(...move) === direction;
  if (degree(low[1]) !== 0) return false;
  const above = degree(high[0]);
  const resolves = above === 11 ? step(high, 'ascending') && degree(high[1]) === 0 : above === 5 ? step(high, 'descending') : above === 2 ? isStep(intervalBetween(...high)) : false;
  if (degree(low[0]) === 7) return resolves;
  return degree(low[0]) === 11 && step(low, 'ascending') && (above === 7 || (above !== 11 && resolves));
}

/** The degrees sounding in the penultimate bar make a dominant, its seventh and passing notes included, over its root, third or (vii 6) the second degree. */
function dominantBar(exercise: Exercise): number | undefined {
  const BAR = barOfCanon(exercise);
  const end = exercise.voices[0]?.events.reduce((sum, event) => sum + lengthOf(event), 0) ?? 0;
  const degrees = new Set<number>();
  let bass: Pitch | undefined;
  for (let time = end - 2 * BAR; time < end - BAR; time++) {
    const now = exercise.voices.flatMap((_v, voice) => pitchSoundingAt(exercise, voice, time) ?? []);
    now.forEach((pitch) => degrees.add(degreeAboveTonic(exercise, pitch)));
    bass = now.reduce<Pitch | undefined>((low, pitch) => (low && comparePitch(low, pitch) <= 0 ? low : pitch), undefined);
  }
  if (!bass) return undefined;
  const under = degreeAboveTonic(exercise, bass);
  const seventh = [5, 7, 11].every((degree) => degrees.has(degree)) && (under === 7 || under === 11);
  return seventh || cadenceDegreesComplete(degrees, under) ? under : undefined;
}

/** The voice that enters first proposes; the others answer. */
const proposes = (exercise: Exercise, voice: number): boolean =>
  exercise.voices.every((_v, other) => (struckNotes(exercise, voice)[0]?.start ?? 0) <= (struckNotes(exercise, other)[0]?.start ?? 0));

const soft = (v: Violation, severity: 'suggestion' | 'remark', params: Record<string, string | number> = {}): Violation => ({ ...v, severity, params: { ...v.params, canon: 1, ...params } });
const PERFECTS = ['parallelFifths', 'parallelOctaves'];

/** A finding after Dubois' practice in imitations: unchanged, softened, or `undefined` when he writes it freely. */
export function licence(exercise: Exercise, v: Violation): Violation | undefined {
  const voices = [...new Set(v.notes.map((n) => n.voiceIndex))].sort((x, y) => x - y);
  const [a = 0, b = a] = voices;
  const count = exercise.voices.length;
  const bass = count - 1;
  const first = v.notes.find((n) => n.voiceIndex === a) as NoteRef | undefined;
  const second = v.notes.find((n) => n.voiceIndex === b);
  if (!first || !second) return v;
  const time = Math.max(startOf(exercise, first), startOf(exercise, second));
  const { reason } = v.params;
  const BAR = barOfCanon(exercise);
  const HALF = resolutionLimit(exercise);

  if (v.ruleId === 'unusualSuspension') return soft(v, 'remark'); // his canons use 4-5 below all the time
  if (v.ruleId === 'consecutiveImperfect' && count > 2) {
    // as in the species: with three voices only the outer ones are counted, with four it is a remark
    if (a !== 0 || b !== bass) return undefined;
    return count > 3 ? soft(v, 'remark') : v;
  }
  // with four voices only the soprano keeps the suggestions about leaps (as in the species, `bassLeapsLoosened`)
  if (count > 3 && a !== 0 && v.severity === 'suggestion' && ['leapNotRecovered', 'consecutiveLeaps', 'leapsInRow'].includes(v.ruleId)) return soft(v, 'remark');
  if (v.severity !== 'error' && !PERFECTS.includes(v.ruleId) && v.ruleId !== 'crossedPerfects') return v;
  switch (v.ruleId) {
    case 'syncopation': {
      const held = tiedIn(exercise, first) && startOf(exercise, first) === time ? first : second;
      const other = held === first ? b : a;
      if (reason === 'resolution') {
        const at = decoratedResolution(exercise, held, other, BAR);
        if (at !== undefined) return at - time <= HALF ? undefined : soft(v, 'remark', { reason: 'decorated' });
      }
      // the seventh of the dominant may stay through the whole penultimate chord
      return holdsSeventh(exercise, held.voiceIndex, time) && decoratedResolution(exercise, held, other, 2 * BAR) !== undefined ? soft(v, 'remark', { reason: 'decorated' }) : v;
    }
    case 'dissonance': {
      if (reason === 'downbeat') {
        // the entering voice meets a note held through its silence, or a suspension struck again instead of tied
        const entering = [a, b].some((voice) => struckNotes(exercise, voice).some((n) => n.start === time && n.afterRest));
        const held = [first, second].find((ref) => tiedIn(exercise, ref) && startOf(exercise, ref) === time);
        return entering && held && decoratedResolution(exercise, held, held === first ? b : a, HALF) !== undefined ? undefined : v;
      }
      if (metByContraryMotion(exercise, a, b, time)) return undefined;
      // the attack of a suspension repeated instead of tied
      for (const [voice, other] of [[a, b], [b, a]] as const) {
        const notes = struckNotes(exercise, voice);
        const index = notes.findIndex((n) => n.start === time);
        const [before, note, after] = [notes[index - 1], notes[index], notes[index + 1]];
        if (
          isDownbeatTime(exercise, time) && before && note && after && !note.afterRest && comparePitch(before.pitch, note.pitch) === 0 &&
          soundsWell(exercise, voice, other, time - 1) && intervalBetween(note.pitch, after.pitch).number === 2 && directionBetween(note.pitch, after.pitch) === 'descending'
        ) return undefined;
      }
      if (count > 2 && b !== bass && soundsWell(exercise, a, b, time) && exercise.voices.filter((_x, i) => pitchSoundingAt(exercise, i, time)).length >= 3) return undefined;
      return resolvedTritone(exercise, a, b, time) ? soft(v, 'suggestion', { reason: 'tritone' }) : v;
    }
    case 'weakBeatDissonance': {
      if (reason !== 'adjacent' && reason !== 'thirdBeat') return count > 2 && b !== bass && v.params.quality !== 'perfect' && simpleOf(v) === 4 && soundsWell(exercise, a, b, time) ? undefined : v;
      const mover = struckNotes(exercise, a).some((n) => n.start === time) ? a : b;
      return wellFramed(exercise, mover, mover === a ? b : a, time) ? undefined : v;
    }
    case 'parallelFifths':
    case 'parallelOctaves': {
      if (v.params.distance === 0 || (v.params.distance === undefined && v.params.suspension === undefined)) {
        return apart(exercise, v) >= BAR ? undefined : v;
      }
      if (v.params.suspension === 1) return b === bass ? v : undefined;
      // a whole bar lies between the two perfect intervals (Dubois, eight voices, rule on changes of position)
      if (apart(exercise, v) >= BAR) return undefined;
      return a !== 0 && b !== bass && v.severity === 'error' ? soft(v, 'suggestion') : v;
    }
    case 'hiddenOctaves': {
      // the direct octave of the last chord, the bass falling or rising from the dominant
      const end = (exercise.voices[bass]?.events ?? []).reduce((sum, event) => sum + lengthOf(event), 0) - BAR;
      const latest = Math.max(...v.notes.map((n) => startOf(exercise, n)));
      return count > 2 && latest >= end ? undefined : v;
    }
    case 'unisonInMiddle':
      return v.params.weak === 1 ? soft(v, 'remark') : soft(v, 'suggestion');
    case 'tritoneRelation':
      return soft(v, 'suggestion');
    case 'closingInterval': {
      const low = [first, second].map((n) => eventOf(exercise, n)).reduce((x, y) => (x?.kind === 'note' && y?.kind === 'note' && comparePitch(x.pitch, y.pitch) <= 0 ? x : y));
      const tonic = tonicOf(exercise.tonality);
      return reason === 'notOctave' && simpleOf(v) === 3 && low?.kind === 'note' && low.pitch.step === tonic.step && low.pitch.alter === tonic.alter ? soft(v, 'remark', { reason: 'third' }) : v;
    }
    case 'tonalCadence':
      return dominantCadence(exercise, v) ? undefined : v;
    case 'multiCadence': {
      const under = dominantBar(exercise);
      if (under === undefined) return v;
      return under === 7 ? { ...v, severity: 'remark', params: { reason: 'dominantLeap' } } : undefined;
    }
    case 'multiClosing': {
      // the raised third of the last chord of a minor canon
      const degrees = v.notes.map((n) => eventOf(exercise, n)).map((event) => (event?.kind === 'note' ? degreeAboveTonic(exercise, event.pitch) : -1));
      return reason === 'notTriad' && degrees.every((degree) => degree === 0 || degree === 4 || degree === 7) ? undefined : v;
    }
    case 'crossedPerfects': {
      // the chords compared are a bar apart: only two chords with nothing struck between them sound like parallels
      const times = v.notes.map((n) => startOf(exercise, n));
      const [from, to] = [Math.min(...times), Math.max(...times)];
      return voices.some((voice) => struckNotes(exercise, voice).some((n) => n.start > from && n.start < to)) ? undefined : v;
    }
    case 'repeatedNote':
      if (restBetweenNotes(exercise, v.notes)) return undefined;
      return soft(v, repeatedSuspension(exercise, v) ? 'remark' : 'suggestion');
    case 'forbiddenLeap':
    case 'compoundOutline':
      if (restBetweenNotes(exercise, v.notes)) return undefined;
      if (v.ruleId === 'compoundOutline') return soft(v, 'suggestion');
      // a leap of the answer that is a diminished interval only because the answer is tonal: the proposer's fifth is perfect
      return v.params.quality === 'diminished' && !proposes(exercise, a) ? soft(v, 'suggestion') : v;
    case 'monotonousRhythm':
      return soft(v, 'suggestion');
    case 'valueRun':
      return undefined; // the error of too many such bars; every bar of the run is already a suggestion
    default:
      return v;
  }
}

const simpleOf = (v: Violation): number => ((Number(v.params.number) - 1) % 7) + 1;

/** The time between the two moments a finding about two perfect intervals names, in eighths. */
function apart(exercise: Exercise, v: Violation): number {
  const times = v.notes.map((n) => startOf(exercise, n));
  const half = v.notes.length / 2;
  return Math.max(...times.slice(half)) - Math.max(...times.slice(0, half));
}

/** A rule seen through Dubois' licences for imitations. */
export const licensed = (rule: Rule): Rule => (exercise) => rule(exercise).flatMap((v) => licence(exercise, v) ?? []);

