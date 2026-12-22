/**
 * The structure of a canon: the follower is a faithful copy of the leader (re-derived here with `deriveFollower`, the same
 * function the editor uses), the rhythm of the written parts fits the level, and the leader's canonic part ends where the
 * layout says. If anything here is wrong nothing else is checked.
 */
import {
  canonLayoutN,
  canonOrder,
  deriveFollower,
  followerView,
  followerCount,
  isStretchEnd,
  layoutView,
  unrollVoice,
  leaderNotes,
  tonicOf,
  type CanonLayout,
  type CanonLayoutN,
  type CanonSpec,
  type Exercise,
  type Pitch,
  type TimedPitch,
  type VoiceEvent,
} from '../../core';
import { violation } from '../helpers';
import { floridBarProblems, type TimedEvent } from '../species5';
import type { NoteRef, Rule, Violation } from '../types';
import { barOfCanon, eventStarts, lengthOf } from './clock';
import { canonPatternsFor, canonRestFits, canonTieFits } from './figures';

/** A note of a voice with its ties merged, and the event it starts at. */
export interface MergedNote {
  readonly start: number;
  readonly length: number;
  readonly pitch: Pitch;
  readonly eventIndex: number;
}

/** A canonic note of the follower that differs from the exact answer only by its accidental. */
export interface Alteration {
  readonly follower: NoteRef;
  readonly leader: NoteRef;
  readonly derived: Pitch;
  readonly actual: Pitch;
}

/** One follower of a canon: where it lies in the exercise and which leader note each of its notes answers. */
export interface FollowerContext {
  /** 0 for the first follower. */
  readonly k: number;
  readonly voiceIndex: number;
  /** The two-voice layout between the leader and this follower. */
  readonly layout: CanonLayout;
  /** Follower event index (first piece of a note) -> leader event index of the note it answers. */
  readonly leaderOf: ReadonlyMap<number, number>;
  /** Every event of the follower that lies in its canonic part. */
  readonly followerCanonic: ReadonlySet<number>;
  readonly alterations: readonly Alteration[];
}

/** What the other canon rules need to know, available when the structure is right. */
export interface CanonContext {
  readonly spec: CanonSpec;
  /** The layout of the first follower (the whole layout is `layoutN`). */
  readonly layout: CanonLayout;
  readonly layoutN: CanonLayoutN;
  readonly leaderIndex: number;
  /** The voice of the first follower. */
  readonly followerIndex: number;
  /** Every follower, in the order of the setup. */
  readonly followers: readonly FollowerContext[];
  /** Follower event index (first piece of a note) -> leader event index of the note it answers (the first follower's; see `followers`). */
  readonly leaderOf: ReadonlyMap<number, number>;
  /** Every event of the first follower that lies in its canonic part. */
  readonly followerCanonic: ReadonlySet<number>;
  readonly alterations: readonly Alteration[];
}

export function mergedNotes(exercise: Exercise, voiceIndex: number): MergedNote[] {
  const events = exercise.voices[voiceIndex]?.events ?? [];
  const starts = eventStarts(exercise, voiceIndex);
  const notes: MergedNote[] = [];
  let open: { start: number; length: number; pitch: Pitch; eventIndex: number } | undefined;
  events.forEach((event: VoiceEvent, index) => {
    if (event.kind !== 'note') return;
    const length = lengthOf(event);
    if (open) open.length += length;
    else open = { start: starts[index] as number, length, pitch: event.pitch, eventIndex: index };
    if (!event.tiedToNext) {
      notes.push(open);
      open = undefined;
    }
  });
  if (open) notes.push(open);
  return notes;
}

interface Analysis {
  readonly problems: Violation[];
  readonly context?: CanonContext;
}

const ANALYSES = new WeakMap<Exercise, Analysis>();

/** Runs the structure checks once per exercise. */
export function analyse(exercise: Exercise): Analysis {
  let found = ANALYSES.get(exercise);
  if (!found) {
    found = analyseUncached(exercise);
    ANALYSES.set(exercise, found);
  }
  return found;
}

export const canonContext = (exercise: Exercise): CanonContext | undefined => analyse(exercise).context;

function timedEvents(exercise: Exercise, voiceIndex: number): TimedEvent[] {
  const BAR = barOfCanon(exercise);
  const starts = eventStarts(exercise, voiceIndex);
  return (exercise.voices[voiceIndex]?.events ?? []).map((event, index) => {
    const start = starts[index] as number;
    return { bar: Math.floor(start / BAR), offset: start % BAR, units: lengthOf(event) };
  });
}

const HALF_BAR_PATTERNS = ['4', '2,2', '2,1,1'];

/** The first event that breaks the rhythm of a voice in the bars from `fromBar` on (`bars`: the length that has a last bar at its end). */
function rhythmProblem(exercise: Exercise, spec: CanonSpec, voiceIndex: number, fromBar: number, bars: number): number | undefined {
  const voice = exercise.voices[voiceIndex];
  if (!voice) return undefined;
  const timed = timedEvents(exercise, voiceIndex);
  if (spec.metre === undefined) return floridBarProblems(voice, voiceIndex, timed, bars, 'tonal', fromBar, spec.bars, true, false, true)[0]?.notes[0]?.eventIndex;
  const BAR = barOfCanon(exercise);
  for (const [index, event] of voice.events.entries()) {
    const here = timed[index] as TimedEvent;
    if (here.bar < fromBar) continue;
    if (here.offset + here.units > BAR) return index;
    if (event.kind === 'rest' && !canonRestFits(spec, here.bar, here.offset, here.units, bars)) return index;
    if (event.kind === 'note' && event.tiedToNext && !canonTieFits(spec, here.bar, here.offset, here.units, timed[index + 1]?.units, bars)) return index;
  }
  for (let bar = fromBar; bar < spec.bars; bar++) {
    const pattern = timed.filter((t) => t.bar === bar).map((t) => t.units).join(',');
    if (!canonPatternsFor(spec, bar, bars).includes(pattern)) return timed.findIndex((t) => t.bar === bar);
  }
  return undefined;
}

function analyseUncached(exercise: Exercise): Analysis {
  const spec = exercise.canon;
  const fail = (reason: string, notes: readonly NoteRef[], params: Record<string, string | number> = {}): Analysis => ({
    problems: [violation('canonStructure', 'error', notes, { reason, ...params })],
  });
  const failEach = (reason: string, notes: readonly NoteRef[]): Analysis => ({
    problems: notes.map((note) => violation('canonStructure', 'error', [note], { reason })),
  });
  if (!spec) return fail('layout', [{ voiceIndex: 0, eventIndex: 0 }]);
  const layoutN = canonLayoutN(spec);
  if (!layoutN) return fail('layout', [{ voiceIndex: 0, eventIndex: 0 }]);
  const BAR = barOfCanon(exercise);
  const order = canonOrder(spec);
  const leaderIndex = order.leader;
  const leaderEvents = exercise.voices[leaderIndex]?.events ?? [];
  const leaderVoice = exercise.voices[leaderIndex];
  if (exercise.voices.length !== followerCount(spec) + (spec.cantus ? 2 : 1) || !leaderVoice) return fail('layout', [{ voiceIndex: 0, eventIndex: 0 }]);
  const layout = layoutView(layoutN, 0);

  // the time grid: every event a whole number of eighths, every voice as long as the piece
  for (const voiceIndex of [leaderIndex, ...order.followers]) {
    const events = exercise.voices[voiceIndex]?.events ?? [];
    const total = events.reduce((sum, event) => sum + lengthOf(event), 0);
    const offGrid = events.findIndex((event) => !Number.isInteger(lengthOf(event)));
    if (offGrid >= 0) return fail('rhythm', [{ voiceIndex, eventIndex: offGrid }]);
    if (total !== layoutN.total) return fail('rhythm', [{ voiceIndex, eventIndex: events.length - 1 }]);
  }

  if (!leaderEvents.some((event) => event.kind === 'note')) return fail('leaderRhythm', [{ voiceIndex: leaderIndex, eventIndex: 0 }]);

  // an infinite canon has no last bar: every bar follows the florid figures
  const rhythmBars = spec.infinite ? spec.bars + 1 : spec.bars;

  // the leader's rhythm, whole piece (the free tail included)
  const leaderStarts = eventStarts(exercise, leaderIndex);
  const wrong = rhythmProblem(exercise, spec, leaderIndex, 0, rhythmBars);
  if (wrong !== undefined) return fail('leaderRhythm', [{ voiceIndex: leaderIndex, eventIndex: wrong }]);

  // the leader's canonic part ends at the boundary
  const leader = mergedNotes(exercise, leaderIndex);
  const crossing = leader.filter((n) => n.start < layoutN.leaderCanonic && n.start + n.length > layoutN.leaderCanonic);
  if (crossing.length > 0) return failEach('boundary', crossing.map((n) => ({ voiceIndex: leaderIndex, eventIndex: n.eventIndex })));

  // a retrograde canon turns each stretch of the leader round: nothing may cross from one stretch into the next
  const stretched = leader.filter((n) => {
    const nextBarLine = (Math.floor(n.start / BAR) + 1) * BAR;
    for (let line = nextBarLine; line < n.start + n.length; line += BAR) if (isStretchEnd(spec, layoutN.leaderCanonic, line)) return true;
    return false;
  });
  if (stretched.length > 0) return failEach('stretch', stretched.map((n) => ({ voiceIndex: leaderIndex, eventIndex: n.eventIndex })));

  // a diminution halves every time value: a leader note off the quaver pair grid cannot be answered
  const canonicLeader = leader.filter((n) => n.start < layoutN.leaderCanonic);
  if (spec.scale === 0.5) {
    const odd = canonicLeader.filter((n) => n.start % 2 !== 0 || n.length % 2 !== 0);
    if (odd.length > 0) return failEach('quaverInDiminution', odd.map((n) => ({ voiceIndex: leaderIndex, eventIndex: n.eventIndex })));
  }

  const timedLeader = leaderNotes(leaderEvents, layout);
  const followers: FollowerContext[] = [];
  for (let k = 0; k < order.followers.length; k++) {
    const found = analyseFollower(exercise, spec, layoutN, k, order.followers[k] as number, leaderIndex, canonicLeader, timedLeader);
    if ('problems' in found) return found;
    followers.push(found);
  }
  if (spec.infinite) {
    const broken = brokenReturn(exercise, layoutN, leaderIndex, order.followers);
    if (broken) return fail('return', [broken]);
  }

  // the penultimate bar is the cadence: every voice sounds at its end (a rest of the leader may come there through the answer)
  const cadence = (spec.bars - 1) * BAR - 1;
  const silent = [leaderIndex, ...order.followers].flatMap((voiceIndex) => {
    const starts = eventStarts(exercise, voiceIndex);
    const events = exercise.voices[voiceIndex]?.events ?? [];
    const eventIndex = events.findIndex((event, i) => (starts[i] as number) <= cadence && cadence < (starts[i] as number) + lengthOf(event));
    return events[eventIndex]?.kind === 'rest' ? [{ voiceIndex, eventIndex }] : [];
  });
  if (!spec.infinite && silent.length > 0) return failEach('cadenceRest', silent);

  const first = followers[0] as FollowerContext;
  return {
    problems: [],
    context: { spec, layout, layoutN, leaderIndex, followerIndex: first.voiceIndex, followers, leaderOf: first.leaderOf, followerCanonic: first.followerCanonic, alterations: first.alterations },
  };
}

/** The first event of an infinite canon where a voice, having finished its round, does not sing its beginning again. */
function brokenReturn(exercise: Exercise, layoutN: CanonLayoutN, leaderIndex: number, followers: readonly number[]): NoteRef | undefined {
  const entries = [{ voiceIndex: leaderIndex, entry: 0 }, ...followers.map((voiceIndex, k) => ({ voiceIndex, entry: layoutN.followers[k]?.start ?? 0 }))];
  for (const { voiceIndex, entry } of entries) {
    const events = exercise.voices[voiceIndex]?.events ?? [];
    const sung = unrollVoice(events, entry, layoutN.leaderCanonic, layoutN.total).events;
    const eventIndex = events.findIndex((event, i) => {
      const want = sung[i];
      if (!want || want.kind !== event.kind || lengthOf(want) !== lengthOf(event)) return true;
      if (event.kind !== 'note' || want.kind !== 'note') return false;
      return event.tiedToNext !== want.tiedToNext || event.pitch.step !== want.pitch.step || event.pitch.alter !== want.pitch.alter || event.pitch.octave !== want.pitch.octave;
    });
    if (eventIndex >= 0) return { voiceIndex, eventIndex };
  }
  return undefined;
}

/** Gives an exercise made from a canon (the same canon sung on, `infinite.ts`) its context, so that the rules read it like any other. */
export const adoptContext = (exercise: Exercise, context: CanonContext): void => {
  ANALYSES.set(exercise, { problems: [], context });
};

/** One follower: the exact answer (only the accidental may differ), nothing before its entry, its free stretch. */
function analyseFollower(
  exercise: Exercise,
  spec: CanonSpec,
  layoutN: CanonLayoutN,
  k: number,
  followerIndex: number,
  leaderIndex: number,
  canonicLeader: readonly MergedNote[],
  timedLeader: readonly TimedPitch[],
): FollowerContext | Analysis {
  const fail = (reason: string, notes: readonly NoteRef[]): Analysis => ({ problems: [violation('canonStructure', 'error', notes, { reason })] });
  const view = followerView(spec, k);
  const layout = layoutView(layoutN, k);
  const followerVoice = exercise.voices[followerIndex];
  const derived = deriveFollower(timedLeader, view, exercise.tonality, layout);
  if (!derived.ok) {
    return {
      problems: derived.unrepresentable.map((index) => violation('canonStructure', 'error', [{ voiceIndex: leaderIndex, eventIndex: (canonicLeader[index] as MergedNote).eventIndex }], { reason: 'unrepresentable' })),
    };
  }
  const follower = mergedNotes(exercise, followerIndex);
  const early = follower.find((n) => n.start < layout.followerStart);
  if (early) return fail('follower', [{ voiceIndex: followerIndex, eventIndex: early.eventIndex }]);
  const actual = follower.filter((n) => n.start < layout.followerEnd);
  const wanted: readonly TimedPitch[] = derived.notes;
  const leaderRef = (sourceIndex: number): NoteRef => ({ voiceIndex: leaderIndex, eventIndex: (canonicLeader[sourceIndex] as MergedNote).eventIndex });
  for (let i = 0; i < Math.max(actual.length, wanted.length); i++) {
    const have = actual[i];
    const want = wanted[i];
    const same =
      have !== undefined &&
      want !== undefined &&
      have.start === want.start &&
      have.length === want.length &&
      have.pitch.step === want.pitch.step &&
      have.pitch.octave === want.pitch.octave;
    if (same) continue;
    if (have) return fail('follower', [{ voiceIndex: followerIndex, eventIndex: have.eventIndex }]);
    return fail('follower', [leaderRef((want as TimedPitch).source ?? 0)]);
  }

  // the free stretch of the follower
  const free = freeFollowerProblems(exercise, view, layout, followerIndex);
  if (free.length > 0) return { problems: free };

  const leaderOf = new Map<number, number>();
  const alterations: Alteration[] = [];
  actual.forEach((have, i) => {
    const want = wanted[i] as TimedPitch;
    const source = (canonicLeader[want.source ?? 0] as MergedNote).eventIndex;
    leaderOf.set(have.eventIndex, source);
    if (have.pitch.alter !== want.pitch.alter) {
      alterations.push({
        follower: { voiceIndex: followerIndex, eventIndex: have.eventIndex },
        leader: { voiceIndex: leaderIndex, eventIndex: source },
        derived: want.pitch,
        actual: have.pitch,
      });
    }
  });
  const followerStarts = eventStarts(exercise, followerIndex);
  const followerCanonic = new Set(
    (followerVoice?.events ?? []).flatMap((_, index) => {
      const start = followerStarts[index] as number;
      return start >= layout.followerStart && start < layout.followerEnd ? [index] : [];
    }),
  );
  return { k, voiceIndex: followerIndex, layout, leaderOf, followerCanonic, alterations };
}

/** The follower's own notes after its canonic part: florid bars, with a half bar first when it starts mid-bar. */
function freeFollowerProblems(exercise: Exercise, spec: CanonSpec, layout: CanonLayout, voiceIndex: number): Violation[] {
  const voice = exercise.voices[voiceIndex];
  if (!voice || spec.infinite) return []; // the return of the beginning, not free notes
  const BAR = barOfCanon(exercise);
  const starts = eventStarts(exercise, voiceIndex);
  const timed = timedEvents(exercise, voiceIndex);
  const fail = (eventIndex: number): Violation[] => [violation('canonStructure', 'error', [{ voiceIndex, eventIndex }], { reason: 'freeRhythm' })];
  const inFree = voice.events.flatMap((event, index) => ((starts[index] as number) >= layout.followerEnd ? [{ event, index }] : []));
  const half = layout.followerEnd % BAR === 0 ? 0 : BAR - (layout.followerEnd % BAR);
  const fullFrom = Math.ceil(layout.followerEnd / BAR);
  const halfPieces = inFree.filter(({ index }) => (starts[index] as number) < fullFrom * BAR);
  if (half > 0) {
    const pattern = halfPieces.map(({ index }) => timed[index]?.units).join(',');
    if (!HALF_BAR_PATTERNS.includes(pattern) || halfPieces.length === 0) return fail((halfPieces[0] ?? inFree[0])?.index ?? voice.events.length - 1);
    for (const { event, index } of halfPieces) {
      const here = timed[index] as TimedEvent;
      if (event.kind === 'rest') {
        if (!canonRestFits(spec, here.bar, here.offset, here.units, spec.bars)) return fail(index);
        continue;
      }
      if (event.tiedToNext && !canonTieFits(spec, here.bar, here.offset, here.units, timed[index + 1]?.units, spec.bars)) return fail(index);
    }
  }
  const wrong = rhythmProblem(exercise, spec, voiceIndex, fullFrom, spec.bars);
  return wrong === undefined ? [] : fail(wrong);
}

export const canonStructure: Rule = (exercise) => analyse(exercise).problems;

/** The tonic of the exercise, for the leader's first note. */
export const tonicStepOf = (exercise: Exercise): number => tonicOf(exercise.tonality).step;
