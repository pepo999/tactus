import { duration } from './duration';
import { counterpoint } from './voice';
import { exercise, type Exercise, type Source } from './exercise';
import { note, rest, type VoiceEvent } from './note';
import { diatonicIndex, midi, STEP_SEMITONES, type Alter, type Pitch, type Step } from './pitch';
import { scalePitchClasses, tonicOf, type Tonality } from './tonality';

/**
 * Canon (design: docs/canon-design.md). Pure music arithmetic: the layout of the two voices, the time maps and the
 * pitch maps that derive the follower from the leader. No rules here. All times are in eighths of a semibreve
 * (integers; 8 = one bar, 4 = a minim).
 */

export type CanonLevel = 'whole' | 'florid';
export type Transposition = 'real' | 'tonal';
/** The degree (1, 3 or 5) that answers the tonic in an inversion. */
export type InversionAxis = 1 | 3 | 5;
export type Register = 'above' | 'below';
export type CanonKind = 'simple' | 'inversion' | 'retrograde' | 'augmentation' | 'diminution';

export interface CanonSpec {
  readonly level: CanonLevel;
  /** Straight canons: signed diatonic steps from a leader note to its answer (0 unison, +4 fifth above, -7 octave below). Ignored when `inversion` is set. */
  readonly interval: number;
  readonly transposition: Transposition;
  readonly inversion?: { readonly axis: InversionAxis; readonly register: Register };
  readonly retrograde: boolean;
  /** 2 augmentation, 0.5 diminution. */
  readonly scale: 1 | 2 | 0.5;
  /** The follower's entry, in eighths of a semibreve (a multiple of 4: a minim). */
  readonly delay: number;
  /** 8-14. */
  readonly bars: number;
  /** Free bars at the end of both voices. */
  readonly coda: 0 | 1 | 2;
}

/** Where each voice is canonic and where it is free, in eighths (8 = one bar). Computed, never stored. */
export interface CanonLayout {
  readonly total: number;
  /** The leader's canonic part is [0, leaderCanonic). */
  readonly leaderCanonic: number;
  /** The follower's canonic part is [followerStart, followerEnd). */
  readonly followerStart: number;
  readonly followerEnd: number;
  readonly codaStart: number;
}

/** A note of a melody with its place in time (ties merged), and where it came from. */
export interface TimedPitch {
  readonly start: number;
  readonly length: number;
  readonly pitch: Pitch;
  /** Follower: index of the leader note it answers. */
  readonly source?: number;
}

export type Derived =
  | { readonly ok: true; readonly notes: readonly TimedPitch[] }
  /** Indexes of the leader notes whose answer needs a double accidental. */
  | { readonly ok: false; readonly unrepresentable: readonly number[] };

export const BAR = 8;
const MIN_CANONIC = 24;

/** The layout of a setup, or `undefined` when the setup is impossible. */
export function canonLayout(spec: CanonSpec): CanonLayout | undefined {
  const { bars, coda, delay, scale, level } = spec;
  if (!Number.isInteger(bars) || bars < 8 || bars > 14) return undefined;
  if (coda !== 0 && coda !== 1 && coda !== 2) return undefined;
  if (!Number.isInteger(delay) || delay < 0 || delay % 4 !== 0) return undefined;
  if (delay === 0 && !spec.retrograde) return undefined;
  const granularity = level === 'whole' ? BAR : 4;
  const total = bars * BAR;
  const end = (bars - coda) * BAR;
  let canonic: number;
  if (scale === 0.5) {
    // The follower must never answer a note the leader has not sung yet.
    if (delay * 2 < end) return undefined;
    canonic = Math.floor((2 * (end - delay)) / granularity) * granularity;
  } else {
    canonic = Math.floor((end - delay) / (scale * granularity)) * granularity;
  }
  if (canonic < MIN_CANONIC || delay > canonic) return undefined;
  return { total, leaderCanonic: canonic, followerStart: delay, followerEnd: delay + scale * canonic, codaStart: end };
}

/** Time of the answer to a leader note: straight or retrograde, scaled, after the delay. */
export function mapTime(spec: CanonSpec, layout: CanonLayout, start: number, length: number): { start: number; length: number } {
  const from = spec.retrograde ? retrogradeTime(start, length, layout.leaderCanonic) : start;
  return { start: spec.delay + spec.scale * from, length: spec.scale * length };
}

/** Retrograde: a note [start, start + length) of a canonic part of length `canonic` becomes the mirror image. */
export function retrogradeTime(start: number, length: number, canonic: number): number {
  return canonic - start - length;
}

/** Scales a time (start offset or length) by the factor of an augmentation or diminution. */
export function scaleTime(time: number, factor: 1 | 2 | 0.5): number {
  return time * factor;
}

export function canonKind(spec: CanonSpec): CanonKind {
  if (spec.retrograde) return 'retrograde';
  if (spec.inversion) return 'inversion';
  if (spec.scale === 2) return 'augmentation';
  if (spec.scale === 0.5) return 'diminution';
  return 'simple';
}

/** Which of the two voices of a canon exercise is which: the higher one is voice 0 (a unison: the leader). */
export function canonVoices(spec: CanonSpec): { leader: 0 | 1; follower: 0 | 1 } {
  const followerAbove = spec.inversion ? spec.inversion.register === 'above' : spec.interval > 0;
  return followerAbove ? { leader: 1, follower: 0 } : { leader: 0, follower: 1 };
}

/** Builds the checkable form of a canon: two counterpoint voices, the higher first. */
export function canonExercise(
  spec: CanonSpec,
  tonality: Tonality,
  leader: readonly VoiceEvent[],
  follower: readonly VoiceEvent[],
  source: Source,
): Exercise {
  const species = spec.level === 'whole' ? 1 : 5;
  const { leader: leaderIndex } = canonVoices(spec);
  const voices = leaderIndex === 0 ? [counterpoint(species, leader), counterpoint(species, follower)] : [counterpoint(species, follower), counterpoint(species, leader)];
  return exercise({ tonality, voices, source, canon: spec });
}

function eighths(d: { numerator: number; denominator: number }): number {
  const value = (d.numerator * 8) / d.denominator;
  if (!Number.isInteger(value)) throw new RangeError(`A duration of ${d.numerator}/${d.denominator} is not a whole number of eighths`);
  return value;
}

/** The notes of the leader's canonic part [0, leaderCanonic): ties merged into one note, rests skipped. */
export function leaderNotes(events: readonly VoiceEvent[], layout: CanonLayout): TimedPitch[] {
  const notes: TimedPitch[] = [];
  let time = 0;
  let open: { start: number; pitch: Pitch; length: number } | undefined;
  for (const event of events) {
    const length = eighths(event.duration);
    if (event.kind === 'note') {
      if (open) open.length += length;
      else open = { start: time, pitch: event.pitch, length };
      if (!event.tiedToNext) {
        if (open.start < layout.leaderCanonic) notes.push(open);
        open = undefined;
      }
    }
    time += length;
  }
  return notes;
}

/** Largest power of two (8, 4, 2, 1) that fits in `remaining` and starts on its own grid. */
function pieceSize(time: number, remaining: number): number {
  for (const size of [8, 4, 2, 1]) {
    if (size <= remaining && time % size === 0) return size;
  }
  return 1;
}

/** Cuts timed notes into voice events from `from` to `to`: tied pieces that never cross a bar line, rests in the gaps. */
export function toEvents(notes: readonly TimedPitch[], from: number, to: number): VoiceEvent[] {
  const events: VoiceEvent[] = [];
  let time = from;
  const fill = (until: number, pitch: Pitch | undefined): void => {
    while (time < until) {
      const size = pieceSize(time, until - time);
      const last = time + size >= until;
      events.push(pitch ? note(pitch, duration(size, 8), !last) : rest(duration(size, 8)));
      time += size;
    }
  };
  const ordered = [...notes].sort((a, b) => a.start - b.start);
  for (const item of ordered) {
    if (item.start < time) throw new RangeError('Canon notes overlap or start before the range');
    if (item.start + item.length > to) throw new RangeError('A canon note ends after the range');
    fill(item.start, undefined);
    fill(item.start + item.length, item.pitch);
  }
  fill(to, undefined);
  return events;
}

// ---- pitch maps ----

const STEPS = 7;

function tonicStep(tonality: Tonality): number {
  return tonicOf(tonality).step;
}

/** Degree 0-6 of a step counted from the tonic. */
function degreeOf(step: number, tonality: Tonality): number {
  return (((step - tonicStep(tonality)) % STEPS) + STEPS) % STEPS;
}

function isMinor(tonality: Tonality): boolean {
  return tonality.kind === 'key' ? tonality.scale === 'minor' : tonality.mode === 'aeolian';
}

/** The chromatic deviation of a pitch from its own degree of the scale (0 = in the scale). */
function deltaOf(p: Pitch, tonality: Tonality): number {
  return p.alter - (scalePitchClasses(tonality)[degreeOf(p.step, tonality)] as { alter: Alter }).alter;
}

/** In minor the raised 6th and 7th are inflections, not chromatic notes. */
function isInflection(p: Pitch, tonality: Tonality): boolean {
  const degree = degreeOf(p.step, tonality);
  return isMinor(tonality) && (degree === 5 || degree === 6) && deltaOf(p, tonality) === 1;
}

/** The pitch on the diatonic line `index` with a chromatic deviation from its degree, or `undefined` if it needs a double accidental. */
function spell(index: number, delta: number, tonality: Tonality): Pitch | undefined {
  const step = (((index % STEPS) + STEPS) % STEPS) as Step;
  const octave = Math.floor(index / STEPS);
  const base = (scalePitchClasses(tonality)[degreeOf(step, tonality)] as { alter: Alter }).alter;
  const alter = base + delta;
  if (alter < -1 || alter > 1) return undefined;
  return { step, alter: alter as Alter, octave };
}

/** The pitch on the diatonic line `index` whose sound is `semitones` (MIDI), or `undefined` if it needs a double accidental. */
function spellSounding(index: number, semitones: number): Pitch | undefined {
  const step = (((index % STEPS) + STEPS) % STEPS) as Step;
  const octave = Math.floor(index / STEPS);
  const alter = semitones - ((octave + 1) * 12 + STEP_SEMITONES[step]);
  if (alter < -1 || alter > 1) return undefined;
  return { step, alter: alter as Alter, octave };
}

/** Tonal transposition by `interval` diatonic steps: the chromatic deviation is carried, a minor inflection is dropped. */
export function transposeTonal(p: Pitch, interval: number, tonality: Tonality): Pitch | undefined {
  return spell(diatonicIndex(p) + interval, isInflection(p, tonality) ? 0 : deltaOf(p, tonality), tonality);
}

/** Semitones of the scale interval from the tonic to the degree `interval` steps above it (negative: below). */
export function scaleIntervalSemitones(interval: number, tonality: Tonality): number {
  const octaves = Math.floor(interval / STEPS);
  const degree = interval - octaves * STEPS;
  const scale = scalePitchClasses(tonality);
  const tonic = scale[0] as { step: Step; alter: Alter };
  const target = scale[degree] as { step: Step; alter: Alter };
  const up = (((STEP_SEMITONES[target.step] + target.alter - STEP_SEMITONES[tonic.step] - tonic.alter) % 12) + 12) % 12;
  return up + octaves * 12;
}

/** Real transposition: every note moves by the same interval, of the size the key's own scale gives. */
export function transposeReal(p: Pitch, interval: number, tonality: Tonality): Pitch | undefined {
  return spellSounding(diatonicIndex(p) + interval, midi(p) + scaleIntervalSemitones(interval, tonality));
}

/** The degree that answers degree `degree` (0-6) in an inversion with the given axis. */
export function invertedDegree(degree: number, axis: InversionAxis): number {
  return (((axis - 1 - degree) % STEPS) + STEPS) % STEPS;
}

/**
 * The note that answers the first note `first` of an inversion: the nearest one of the mirrored degree above or below it
 * (the octave when the degree stays), spelled in the key (the chromatic deviation negated).
 */
export function inversionAnchor(first: Pitch, axis: InversionAxis, register: Register, tonality: Tonality): Pitch | undefined {
  const from = degreeOf(first.step, tonality);
  const to = invertedDegree(from, axis);
  const gap = register === 'above' ? ((to - from + STEPS) % STEPS) || STEPS : -(((from - to + STEPS) % STEPS) || STEPS);
  return spell(diatonicIndex(first) + gap, isInflection(first, tonality) ? 0 : -deltaOf(first, tonality), tonality);
}

/** Tonal inversion of `p` about the anchor pair (`first` is answered by `anchor`): the chromatic deviation is negated. */
export function invertTonal(p: Pitch, first: Pitch, anchor: Pitch, tonality: Tonality): Pitch | undefined {
  const index = diatonicIndex(anchor) - (diatonicIndex(p) - diatonicIndex(first));
  return spell(index, isInflection(p, tonality) ? 0 : -deltaOf(p, tonality), tonality);
}

/** Real inversion: the exact semitone mirror about the anchor pair. */
export function invertReal(p: Pitch, first: Pitch, anchor: Pitch): Pitch | undefined {
  const index = diatonicIndex(anchor) - (diatonicIndex(p) - diatonicIndex(first));
  return spellSounding(index, midi(first) + midi(anchor) - midi(p));
}

/**
 * Raises the follower's own 7th where its line rises by step to the tonic, and its 6th where it rises by step to a raised 7th
 * (minor only; notes with a chromatic deviation of their own are left as they are). `notes` are in time order.
 */
export function applyMinorInflections(notes: readonly TimedPitch[], tonality: Tonality): TimedPitch[] {
  const result = [...notes];
  if (!isMinor(tonality)) return result;
  const scale = scalePitchClasses(tonality);
  for (let i = result.length - 2; i >= 0; i--) {
    const current = result[i] as TimedPitch;
    const next = result[i + 1] as TimedPitch;
    const degree = degreeOf(current.pitch.step, tonality);
    if ((degree !== 5 && degree !== 6) || deltaOf(current.pitch, tonality) !== 0) continue;
    if (diatonicIndex(next.pitch) !== diatonicIndex(current.pitch) + 1) continue;
    const nextDegree = degreeOf(next.pitch.step, tonality);
    const rises = degree === 6 ? nextDegree === 0 : nextDegree === 6 && deltaOf(next.pitch, tonality) === 1;
    if (!rises) continue;
    const base = (scale[degree] as { alter: Alter }).alter;
    result[i] = { ...current, pitch: { ...current.pitch, alter: (base + 1) as Alter } };
  }
  return result;
}

function mapPitches(leader: readonly TimedPitch[], spec: CanonSpec, tonality: Tonality): (Pitch | undefined)[] {
  const first = leader[0];
  if (!first) return [];
  if (spec.inversion) {
    const { axis, register } = spec.inversion;
    const anchor = inversionAnchor(first.pitch, axis, register, tonality);
    return leader.map((item) => {
      if (!anchor) return undefined;
      return spec.transposition === 'real' ? invertReal(item.pitch, first.pitch, anchor) : invertTonal(item.pitch, first.pitch, anchor, tonality);
    });
  }
  return leader.map((item) => (spec.transposition === 'real' ? transposeReal(item.pitch, spec.interval, tonality) : transposeTonal(item.pitch, spec.interval, tonality)));
}

/**
 * The follower's canonic notes, derived from the leader's canonic notes (in time order): pitch map, time map, then the minor
 * inflections of a tonal answer. Notes that need a double accidental are reported (by leader index) and nothing is derived.
 */
export function deriveFollower(leader: readonly TimedPitch[], spec: CanonSpec, tonality: Tonality, layout: CanonLayout): Derived {
  const pitches = mapPitches(leader, spec, tonality);
  const bad = pitches.flatMap((p, index) => (p ? [] : [index]));
  if (bad.length > 0) return { ok: false, unrepresentable: bad };
  const mapped = leader.map((item, index): TimedPitch => {
    const time = mapTime(spec, layout, item.start, item.length);
    if (!Number.isInteger(time.start) || !Number.isInteger(time.length)) throw new RangeError('The answer does not fall on the eighth-note grid');
    return { ...time, pitch: pitches[index] as Pitch, source: index };
  });
  mapped.sort((a, b) => a.start - b.start);
  return { ok: true, notes: spec.transposition === 'tonal' ? applyMinorInflections(mapped, tonality) : mapped };
}
