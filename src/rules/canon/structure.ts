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
  layoutView,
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
import { floridBarProblems, floridTieAllowed, type TimedEvent } from '../species5';
import type { NoteRef, Rule, Violation } from '../types';
import { BAR, eventStarts, lengthOf } from './clock';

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
  const starts = eventStarts(exercise, voiceIndex);
  return (exercise.voices[voiceIndex]?.events ?? []).map((event, index) => {
    const start = starts[index] as number;
    return { bar: Math.floor(start / BAR), offset: start % BAR, units: lengthOf(event) };
  });
}

const HALF_BAR_PATTERNS = ['4', '2,2', '2,1,1'];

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
  const order = canonOrder(spec);
  const leaderIndex = order.leader;
  const leaderEvents = exercise.voices[leaderIndex]?.events ?? [];
  const leaderVoice = exercise.voices[leaderIndex];
  if (exercise.voices.length !== followerCount(spec) + 1 || !leaderVoice) return fail('layout', [{ voiceIndex: 0, eventIndex: 0 }]);
  const layout = layoutView(layoutN, 0);

  // the time grid: every event a whole number of eighths, every voice as long as the piece
  for (const voiceIndex of [leaderIndex, ...order.followers]) {
    const events = exercise.voices[voiceIndex]?.events ?? [];
    const total = events.reduce((sum, event) => sum + lengthOf(event), 0);
    const offGrid = events.findIndex((event) => !Number.isInteger(lengthOf(event)));
    if (offGrid >= 0) return fail('rhythm', [{ voiceIndex, eventIndex: offGrid }]);
    if (total !== layoutN.total) return fail('rhythm', [{ voiceIndex, eventIndex: events.length - 1 }]);
  }

  // the leader never rests
  const rests = leaderEvents.flatMap((event, eventIndex) => (event.kind === 'rest' ? [{ voiceIndex: leaderIndex, eventIndex }] : []));
  if (rests.length > 0) return failEach('leaderRest', rests);

  // the leader's rhythm, whole piece (the free tail included)
  const leaderStarts = eventStarts(exercise, leaderIndex);
  if (spec.level === 'whole') {
    const bad = leaderEvents.flatMap((event, eventIndex) =>
      lengthOf(event) !== BAR || (leaderStarts[eventIndex] as number) % BAR !== 0 || (event.kind === 'note' && event.tiedToNext) ? [{ voiceIndex: leaderIndex, eventIndex }] : [],
    );
    if (bad.length > 0) return failEach('leaderRhythm', bad);
  } else {
    const problems = floridBarProblems(leaderVoice, leaderIndex, timedEvents(exercise, leaderIndex), spec.bars, 'tonal');
    if (problems.length > 0) return { problems: problems.map((p) => violation('canonStructure', 'error', p.notes, { reason: 'leaderRhythm' })) };
  }

  // the leader's canonic part ends at the boundary
  const leader = mergedNotes(exercise, leaderIndex);
  const crossing = leader.filter((n) => n.start < layoutN.leaderCanonic && n.start + n.length > layoutN.leaderCanonic);
  if (crossing.length > 0) return failEach('boundary', crossing.map((n) => ({ voiceIndex: leaderIndex, eventIndex: n.eventIndex })));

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
  const first = followers[0] as FollowerContext;
  return {
    problems: [],
    context: { spec, layout, layoutN, leaderIndex, followerIndex: first.voiceIndex, followers, leaderOf: first.leaderOf, followerCanonic: first.followerCanonic, alterations: first.alterations },
  };
}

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

/** The follower's own notes after its canonic part: semibreves (level whole) or the florid bars, with a half bar first when it starts mid-bar. */
function freeFollowerProblems(exercise: Exercise, spec: CanonSpec, layout: CanonLayout, voiceIndex: number): Violation[] {
  const voice = exercise.voices[voiceIndex];
  if (!voice) return [];
  const starts = eventStarts(exercise, voiceIndex);
  const timed = timedEvents(exercise, voiceIndex);
  const fail = (eventIndex: number): Violation[] => [violation('canonStructure', 'error', [{ voiceIndex, eventIndex }], { reason: 'freeRhythm' })];
  const inFree = voice.events.flatMap((event, index) => ((starts[index] as number) >= layout.followerEnd ? [{ event, index }] : []));
  const half = layout.followerEnd % BAR === 0 ? 0 : BAR - (layout.followerEnd % BAR);
  const fullFrom = Math.ceil(layout.followerEnd / BAR);
  if (spec.level === 'whole') {
    for (const { event, index } of inFree) {
      const start = starts[index] as number;
      const expected = start === layout.followerEnd && half > 0 ? half : BAR;
      if (event.kind !== 'note' || event.tiedToNext || lengthOf(event) !== expected) return fail(index);
    }
    return [];
  }
  const halfPieces = inFree.filter(({ index }) => (starts[index] as number) < fullFrom * BAR);
  if (half > 0) {
    const pattern = halfPieces.map(({ index }) => timed[index]?.units).join(',');
    if (!HALF_BAR_PATTERNS.includes(pattern) || halfPieces.length === 0) return fail((halfPieces[0] ?? inFree[0])?.index ?? voice.events.length - 1);
    for (const { event, index } of halfPieces) {
      const here = timed[index] as TimedEvent;
      if (event.kind !== 'note') return fail(index);
      if (event.tiedToNext && !floridTieAllowed(here.bar, here.offset, here.units, timed[index + 1]?.units, spec.bars, 'tonal')) return fail(index);
    }
  }
  const problems = floridBarProblems(voice, voiceIndex, timed, spec.bars, 'tonal', fullFrom, spec.bars);
  return problems.map((p) => violation('canonStructure', 'error', p.notes, { reason: 'freeRhythm' }));
}

export const canonStructure: Rule = (exercise) => analyse(exercise).problems;

/** The tonic of the exercise, for the leader's first note. */
export const tonicStepOf = (exercise: Exercise): number => tonicOf(exercise.tonality).step;
