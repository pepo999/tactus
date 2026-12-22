import { duration } from './duration';
import { cantusFirmus, counterpoint, type Voice } from './voice';
import { exercise, type Exercise, type Source } from './exercise';
import { note, rest, type VoiceEvent } from './note';
import { diatonicIndex, midi, STEP_SEMITONES, type Alter, type Pitch, type Step } from './pitch';
import { scalePitchClasses, tonicOf, type Tonality } from './tonality';

/**
 * Canon (design: docs/canon-design.md). Pure music arithmetic: the layout of the two voices, the time maps and the
 * pitch maps that derive the follower from the leader. No rules here. All times are in eighths of a semibreve
 * (integers; 8 = one bar, 4 = a minim).
 */

export type Transposition = 'real' | 'tonal';
/** The degree (1, 3 or 5) that answers the tonic in an inversion. */
export type InversionAxis = 1 | 3 | 5;
export type Register = 'above' | 'below';
export type CanonKind = 'simple' | 'inversion' | 'retrograde' | 'augmentation' | 'diminution' | 'countertime';

/** The singer's register of a given cantus firmus, the highest first. */
export type CantusPart = 'soprano' | 'alto' | 'tenor' | 'bass';
export const CANTUS_PARTS: readonly CantusPart[] = ['soprano', 'alto', 'tenor', 'bass'];

export interface CanonSpec {
  /** Straight canons: signed diatonic steps from a leader note to its answer (0 unison, +4 fifth above, -7 octave below). Ignored when `inversion` is set. */
  readonly interval: number;
  readonly transposition: Transposition;
  readonly inversion?: { readonly axis: InversionAxis; readonly register: Register };
  /** 2 augmentation, 0.5 diminution. */
  readonly scale: 1 | 2 | 0.5;
  /**
   * The follower's entry, in eighths of a semibreve: a multiple of 4 (a minim), or, for counter-time, an odd number of
   * crotchets (2, 6, 10...), so the follower's strong beats fall on the leader's weak ones.
   */
  readonly delay: number;
  /**
   * Retrograde imitation: the follower sings each stretch of this many bars of the leader backwards, one stretch after the
   * other (two voices only, scale 1, entry on a whole bar after the first stretch). Absent: the notes come in order.
   */
  readonly retrograde?: 1 | 2;
  /** 8-14. */
  readonly bars: number;
  /** Free bars at the end of every voice (0-2 in two voices; three voices allow more, up to `MAX_CODA`). */
  readonly coda: number;
  /**
   * Set when the voices imitate over a given cantus firmus in semibreves, as long as the canon: where that extra voice
   * sings. Two voices imitating (no `more`) or three (one in `more`), never four.
   */
  readonly cantus?: CantusPart;
  /**
   * The leader and the free voices may leave the home key for a related one (see `docs/modulation-design.md`): their notes of the
   * related keys are not errors. The followers answer the leader as always. Absent: the canon stays in the home key.
   */
  readonly modulate?: true;
  /**
   * An infinite canon: no coda and no cadence. The last bars of the leader, as many as the last answer waits, are its beginning again, and
   * every answer that has finished starts again too, so from the last entry on the music can go round for ever. Similar or contrary
   * motion, entries on whole bars, no given cantus firmus; `coda` is 0.
   */
  readonly infinite?: true;
  /**
   * The metre: absent = bars of a semibreve. '3/4' = bars of a dotted minim, only the first beat strong (no given cantus firmus).
   * '3/2' is the same canon in doubled values, as Dubois writes it: only the rules use it (`rules/canon/triple.ts`), never a setup.
   */
  readonly metre?: '3/4' | '3/2';
  /** Followers after the first (the first one lives in the fields above): absent or empty = a canon in two voices. */
  readonly more?: readonly FollowerSpec[];
}

/** A follower after the first: it imitates the leader, with its own interval and its own entry. */
export interface FollowerSpec {
  /** As `CanonSpec.interval`; ignored with `inversion`. */
  readonly interval: number;
  readonly inversion?: { readonly axis: InversionAxis; readonly register: Register };
  /** The entry, in eighths from the LEADER's start: a whole number of bars, more than the previous follower's. */
  readonly delay: number;
  /**
   * A free voice instead of a follower (Dubois: two voices in imitation and one free voice over a cantus firmus): it imitates nothing,
   * the user writes all of it. Only as the one entry of `more`, with a cantus firmus. Its `interval` is 8 above or -8 below the
   * imitating voices (it only places its staff), its `delay` 0.
   */
  readonly free?: true;
}

export const MAX_CODA = 4;
/** The largest number of voices of a canon (one leader and three followers). */
export const MAX_CANON_VOICES = 4;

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
/** The length of a bar, in eighths. */
export const barLength = (spec: Pick<CanonSpec, 'metre'> | undefined): number => (spec?.metre === '3/4' ? 6 : spec?.metre === '3/2' ? 12 : BAR);
/** The canonic part is at least this many bars. */
const MIN_CANONIC_BARS = 3;
const STEPS = 7;

/** The number of followers of a canon (1 for a canon in two voices). */
export const followerCount = (spec: CanonSpec): number => 1 + (spec.more?.length ?? 0);

/**
 * The two-voice spec of follower `k` (0 = the first): every follower is derived, and its structure checked, as a canon of its
 * own between the leader and itself. Followers after the first are straight or inverted, at scale 1.
 */
export function followerView(spec: CanonSpec, k: number): CanonSpec {
  const { more, ...own } = spec;
  if (k === 0) return own;
  const extra = more?.[k - 1];
  if (!extra) throw new RangeError(`The canon has no follower ${k}`);
  return {
    interval: extra.interval,
    transposition: spec.transposition,
    ...(extra.inversion ? { inversion: extra.inversion } : {}),
    scale: 1,
    delay: extra.delay,
    bars: spec.bars,
    coda: spec.coda,
    ...(spec.infinite ? { infinite: true as const } : {}),
    ...(spec.metre ? { metre: spec.metre } : {}),
  };
}

/** The layout of a setup, or `undefined` when the setup is impossible. */
export function canonLayout(spec: CanonSpec): CanonLayout | undefined {
  const { bars, coda, delay, scale } = spec;
  if (!Number.isInteger(bars) || bars < 8 || bars > 14) return undefined;
  if (!Number.isInteger(coda) || coda < 0 || coda > MAX_CODA) return undefined;
  // entries on a crotchet; together with the leader the voices would only run in parallel
  if (!Number.isInteger(delay) || delay <= 0 || delay % 2 !== 0) return undefined;
  const bar = barLength(spec);
  if (spec.metre && spec.cantus) return undefined; // the given melody is in semibreves
  const counterTime = isCounterTime(spec);
  if (counterTime && (scale !== 1 || spec.retrograde)) return undefined;
  if (spec.infinite && (coda !== 0 || scale !== 1 || spec.retrograde || delay % bar !== 0 || spec.cantus)) return undefined;
  // a retrograde stretch can only be answered once the leader has sung it
  const unit = (spec.retrograde ?? 0) * bar;
  if (unit > 0 && (scale !== 1 || delay % bar !== 0 || delay < unit)) return undefined;
  // in three the canonic parts end on bar lines, in four on half bars
  const granularity = unit || (spec.metre ? (scale === 0.5 ? 2 * bar : bar) : 4);
  const total = bars * bar;
  const end = (bars - coda) * bar;
  let canonic: number;
  if (counterTime) {
    // the follower ends on a bar line, so the leader's imitated part ends on a crotchet
    canonic = end - delay;
  } else if (scale === 0.5) {
    // The follower must never answer a note the leader has not sung yet.
    if (delay * 2 < end) return undefined;
    canonic = Math.floor((2 * (end - delay)) / granularity) * granularity;
  } else {
    canonic = Math.floor((end - delay) / (scale * granularity)) * granularity;
  }
  if (canonic < MIN_CANONIC_BARS * bar || delay > canonic) return undefined;
  return { total, leaderCanonic: canonic, followerStart: delay, followerEnd: delay + scale * canonic, codaStart: end };
}

/** Where every voice of a canon in more than two voices is canonic: the leader up to `leaderCanonic`, follower k in `followers[k]`. */
export interface CanonLayoutN {
  readonly total: number;
  readonly codaStart: number;
  readonly leaderCanonic: number;
  readonly followers: readonly { readonly start: number; readonly end: number }[];
}

/**
 * The layout of a canon with any number of followers. The leader's canonic part is as long as the LAST entry allows, and every
 * follower repeats all of it, so the leader has the longest free tail and the last follower only the coda. With one follower this
 * is `canonLayout`. More followers need a straight or inverted canon at scale 1, entries on whole bars, each later than the last.
 */
export function canonLayoutN(spec: CanonSpec): CanonLayoutN | undefined {
  const count = followerCount(spec);
  if (count > MAX_CANON_VOICES - 1 || (spec.cantus && count > 2)) return undefined;
  const first = canonLayout(followerView(spec, 0));
  if (!first) return undefined;
  if (spec.more?.some((f) => f.free)) {
    // one imitating follower, the free voice, and the given cantus firmus
    if (!spec.cantus || spec.more.length !== 1) return undefined;
    return { total: first.total, codaStart: first.codaStart, leaderCanonic: first.leaderCanonic, followers: [{ start: first.followerStart, end: first.followerEnd }, { start: 0, end: 0 }] };
  }
  if (count === 1) return { total: first.total, codaStart: first.codaStart, leaderCanonic: first.leaderCanonic, followers: [{ start: first.followerStart, end: first.followerEnd }] };
  if (spec.scale !== 1 || spec.retrograde) return undefined;
  const delays = [spec.delay, ...(spec.more ?? []).map((f) => f.delay)];
  if (delays.some((d, i) => !Number.isInteger(d) || d % barLength(spec) !== 0 || (i > 0 && d <= (delays[i - 1] as number)))) return undefined;
  const views = delays.map((_, k) => canonLayout(followerView(spec, k)));
  if (views.some((view) => !view)) return undefined;
  const canonic = Math.min(...views.map((view) => (view as CanonLayout).leaderCanonic));
  if (canonic < MIN_CANONIC_BARS * barLength(spec) || (delays[delays.length - 1] as number) > canonic) return undefined;
  return { total: first.total, codaStart: first.codaStart, leaderCanonic: canonic, followers: delays.map((d) => ({ start: d, end: d + canonic })) };
}

/** The two-voice layout of follower `k`, for the functions that derive and check one follower. */
export function layoutView(layout: CanonLayoutN, k: number): CanonLayout {
  const follower = layout.followers[k];
  if (!follower) throw new RangeError(`The layout has no follower ${k}`);
  return { total: layout.total, leaderCanonic: layout.leaderCanonic, followerStart: follower.start, followerEnd: follower.end, codaStart: layout.codaStart };
}

/**
 * A voice of an infinite canon sung on: its events up to its entry, then its round (the `period` eighths from the entry) over and over
 * until `until`. As long as the drawn voice already repeats its beginning, the events are the drawn ones, in the same order.
 */
export function unrollVoice(events: readonly VoiceEvent[], entry: number, period: number, until: number): { events: VoiceEvent[]; entryIndex: number; roundCount: number } {
  const starts: number[] = [];
  let time = 0;
  for (const event of events) {
    starts.push(time);
    time += eighths(event.duration);
  }
  const entryIndex = starts.findIndex((start) => start >= entry);
  const round = events.filter((_, i) => (starts[i] as number) >= entry && (starts[i] as number) < entry + period);
  const sung = events.slice(0, entryIndex);
  for (time = entry; time < until; ) {
    for (const event of round) {
      if (time >= until) break;
      sung.push(event);
      time += eighths(event.duration);
    }
  }
  const last = sung[sung.length - 1];
  if (last?.kind === 'note' && last.tiedToNext) sung[sung.length - 1] = note(last.pitch, last.duration);
  return { events: sung, entryIndex, roundCount: round.length };
}

/** The follower's strong beats fall on the leader's weak ones: it enters after an odd number of crotchets, or, in three, inside a bar. */
export const isCounterTime = (spec: Pick<CanonSpec, 'delay' | 'metre'>): boolean => (spec.metre ? spec.delay % barLength(spec) !== 0 : spec.delay % 4 === 2);

/**
 * Whether the bar line at `time` (in eighths) closes a retrograde stretch of the leader's imitated part: no note or tie of the
 * leader may cross it.
 */
export function isStretchEnd(spec: CanonSpec, leaderCanonic: number, time: number): boolean {
  return spec.retrograde !== undefined && time <= leaderCanonic && time % (spec.retrograde * barLength(spec)) === 0;
}

/** Time of the answer to a leader note: scaled, after the delay; in a retrograde canon mirrored inside its stretch. */
export function mapTime(spec: CanonSpec, start: number, length: number): { start: number; length: number } {
  if (spec.retrograde) {
    const unit = spec.retrograde * barLength(spec);
    const from = Math.floor(start / unit) * unit;
    return { start: spec.delay + from + (unit - (start - from) - length), length };
  }
  return { start: spec.delay + spec.scale * start, length: spec.scale * length };
}

/** Scales a time (start offset or length) by the factor of an augmentation or diminution. */
export function scaleTime(time: number, factor: 1 | 2 | 0.5): number {
  return time * factor;
}

export function canonKind(spec: CanonSpec): CanonKind {
  if (spec.retrograde) return 'retrograde';
  if (isCounterTime(spec)) return 'countertime';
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

/**
 * Where a follower lies against the leader, in diatonic steps (positive: above): its interval, or for an inversion the
 * distance from the tonic to the degree that answers it. It orders the staves; the notes themselves can cross it.
 */
function nominalOffset(follower: { interval: number; inversion?: { axis: InversionAxis; register: Register } }): number {
  if (!follower.inversion) return follower.interval;
  const to = follower.inversion.axis - 1;
  return follower.inversion.register === 'above' ? to || STEPS : -(((STEPS - to) % STEPS) || STEPS);
}

function rolesByHeight(spec: CanonSpec): { role: number; offset: number }[] {
  const count = followerCount(spec);
  const roles = [{ role: 0, offset: 0 }, ...Array.from({ length: count }, (_, k) => ({ role: k + 1, offset: nominalOffset(k === 0 ? spec : (spec.more as readonly FollowerSpec[])[k - 1] as FollowerSpec) }))];
  return roles.sort((a, b) => b.offset - a.offset || a.role - b.role);
}

/**
 * The voices of a canon from the highest to the lowest (index 0 is the highest): `leader` is the leader's voice index, `followers[k]`
 * the voice index of follower k. The order comes from the setup, never from the notes, so the staves do not move while writing;
 * a tie goes to the leader, then to the earlier entry.
 */
export function canonOrder(spec: CanonSpec): { leader: number; followers: number[] } {
  const roles = rolesByHeight(spec);
  const cantus = cantusIndex(spec);
  // the given voice takes its own place among the voices, and pushes down those at and below it
  const voiceOf = (role: number): number => {
    const index = roles.findIndex((r) => r.role === role);
    return cantus !== undefined && index >= cantus ? index + 1 : index;
  };
  return { leader: voiceOf(0), followers: Array.from({ length: followerCount(spec) }, (_, k) => voiceOf(k + 1)) };
}

/** The voice index of the given cantus firmus: on top as a soprano, at the bottom as a bass, between the two otherwise. */
export function cantusIndex(spec: CanonSpec): number | undefined {
  if (!spec.cantus) return undefined;
  if (spec.cantus === 'soprano') return 0;
  if (spec.cantus === 'bass') return followerCount(spec) + 1;
  // with four voices the alto is the second and the tenor the third; with three they share the middle
  return spec.cantus === 'tenor' ? followerCount(spec) : 1;
}

/** The given voice is at no particular distance from the others: far from all of them, on its side. */
const CANTUS_OFFSET: Readonly<Record<CantusPart, number>> = { soprano: 100, alto: 50, tenor: 50, bass: -100 };

/** Where each voice lies against the leader (diatonic steps, positive above), by voice index: the nominal distances between voices. */
export function canonOffsets(spec: CanonSpec): number[] {
  const offsets = rolesByHeight(spec).map((r) => r.offset);
  const cantus = cantusIndex(spec);
  if (cantus !== undefined) offsets.splice(cantus, 0, CANTUS_OFFSET[spec.cantus as CantusPart]);
  return offsets;
}

/** Builds the checkable form of a canon in two voices: two counterpoint voices, the higher first. */
export function canonExercise(
  spec: CanonSpec,
  tonality: Tonality,
  leader: readonly VoiceEvent[],
  follower: readonly VoiceEvent[],
  source: Source,
): Exercise {
  return canonExerciseN(spec, tonality, leader, [follower], source);
}

/** Builds the checkable form of a canon with any number of followers: counterpoint voices from the highest to the lowest (`canonOrder`). */
export function canonExerciseN(
  spec: CanonSpec,
  tonality: Tonality,
  leader: readonly VoiceEvent[],
  followers: readonly (readonly VoiceEvent[])[],
  source: Source,
  cantus?: readonly VoiceEvent[],
): Exercise {
  if (followers.length !== followerCount(spec)) throw new RangeError(`The setup has ${followerCount(spec)} followers, got ${followers.length}`);
  const order = canonOrder(spec);
  const given = cantusIndex(spec);
  if ((given === undefined) !== (cantus === undefined)) throw new RangeError('The cantus firmus of the canon does not match its setup');
  const voices = new Array<Voice>(followers.length + (given === undefined ? 1 : 2));
  if (given !== undefined) voices[given] = cantusFirmus(cantus as readonly VoiceEvent[]);
  voices[order.leader] = counterpoint(5, leader);
  followers.forEach((events, k) => {
    voices[order.followers[k] as number] = counterpoint(5, events);
  });
  return exercise({ tonality, voices, source, canon: spec });
}

function eighths(d: { numerator: number; denominator: number }): number {
  const value = (d.numerator * 8) / d.denominator;
  if (!Number.isInteger(value)) throw new RangeError(`A duration of ${d.numerator}/${d.denominator} is not a whole number of eighths`);
  return value;
}

/** A stretch of time, in eighths. */
export interface TimedSpan {
  readonly start: number;
  readonly length: number;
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

/** The rests of the leader's canonic part (a rest that passes its end is cut there), one for each written rest, in time order. */
export function leaderRests(events: readonly VoiceEvent[], layout: CanonLayout): TimedSpan[] {
  const rests: TimedSpan[] = [];
  let time = 0;
  for (const event of events) {
    const length = eighths(event.duration);
    if (event.kind === 'rest' && time < layout.leaderCanonic) rests.push({ start: time, length: Math.min(length, layout.leaderCanonic - time) });
    time += length;
  }
  return rests;
}

/** Largest power of two (8, 4, 2, 1) that fits in `remaining` and starts on its own grid. */
function pieceSize(time: number, remaining: number): number {
  for (const size of [8, 4, 2, 1]) {
    if (size <= remaining && time % size === 0) return size;
  }
  return 1;
}

/**
 * The same in a bar of three crotchets: a note keeps one value inside its bar (dotted ones included) where there is one that shows the
 * beats; a silence is cut into whole bars and crotchets.
 */
function triplePieceSize(time: number, remaining: number, silent: boolean): number {
  const at = time % 6;
  const length = Math.min(remaining, 6 - at);
  if (length === 6) return 6;
  if (silent) return at % 2 === 0 && length >= 2 ? 2 : 1;
  if (length === 5) return at === 0 ? 4 : 1;
  if (length === 4) return at % 2 === 0 ? 4 : 1;
  return length === 3 && at === 3 ? 1 : length;
}

/** Cuts timed notes into voice events from `from` to `to`: tied pieces that never cross a bar line (`bar` eighths long: 8, or 6 in three), rests in the gaps. */
export function toEvents(notes: readonly TimedPitch[], from: number, to: number, bar = BAR): VoiceEvent[] {
  const events: VoiceEvent[] = [];
  let time = from;
  const fill = (until: number, pitch: Pitch | undefined): void => {
    while (time < until) {
      const size = bar === 6 ? triplePieceSize(time, until - time, pitch === undefined) : pieceSize(time, until - time);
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
  // a free voice has no canonic part: nothing to derive
  if (layout.followerEnd <= layout.followerStart) return { ok: true, notes: [] };
  const pitches = mapPitches(leader, spec, tonality);
  const bad = pitches.flatMap((p, index) => (p ? [] : [index]));
  if (bad.length > 0) return { ok: false, unrepresentable: bad };
  const mapped = leader.map((item, index): TimedPitch => {
    const time = mapTime(spec, item.start, item.length);
    if (!Number.isInteger(time.start) || !Number.isInteger(time.length)) throw new RangeError('The answer does not fall on the eighth-note grid');
    return { ...time, pitch: pitches[index] as Pitch, source: index };
  });
  mapped.sort((a, b) => a.start - b.start);
  return { ok: true, notes: spec.transposition === 'tonal' ? applyMinorInflections(mapped, tonality) : mapped };
}

/** Every follower's canonic notes: `deriveFollower` on the two-voice view of each one. */
export function deriveFollowers(leader: readonly TimedPitch[], spec: CanonSpec, tonality: Tonality, layout: CanonLayoutN): Derived[] {
  return layout.followers.map((_, k) => deriveFollower(leader, followerView(spec, k), tonality, layoutView(layout, k)));
}
