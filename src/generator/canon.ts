/**
 * Generator of forward canons (design: docs/canon-design.md, section 5): straight, inversion, augmentation and diminution
 * (and retrograde, searched outside in). The rhythm is drawn first; then the leader (and the follower's free notes) are searched in
 * time order, the follower being derived from the leader on the fly. A beginning is pruned with the rule functions of the
 * canon rule book (nothing is re-implemented here); the result is accepted only if the full tonal check finds no errors.
 */
import {
  canonExercise,
  canonLayout,
  canonVoices,
  counterpoint,
  deriveFollower,
  intervalBetween,
  duration,
  exercise as makeExercise,
  note,
  diatonicIndex,
  leaderNotes,
  scalePitchClasses,
  seededRandom,
  tonicOf,
  toEvents,
  type CanonLayout,
  type CanonSpec,
  type Exercise,
  type Pitch,
  type Random,
  type Step,
  type TimedPitch,
  type Tonality,
  type VoiceEvent,
} from '../core';
import { checkExercise, isConsonance } from '../rules';
import { tonalCadenceWith } from '../rules/tonal/species1';
import { canonPendingRules, canonPrefixHard, canonPrefixLines, canonPrefixSoft } from '../rules/canon/book';
import { eventStarts } from '../rules/canon/clock';
import { canonStructure } from '../rules/canon/structure';
import { raisedLeadingTone } from '../rules';
import { raisedSixth } from '../rules/tonal/cantusFirmus';
import type { RuleId, Violation } from '../rules/types';
import { makeSkeleton } from './solver5';

export interface CanonOptions {
  readonly spec: CanonSpec;
  readonly tonality: Tonality;
  readonly seed: number;
  /** Time limit as a `Date.now()` value (default: 20 s from the call). */
  readonly deadline?: number;
}

export interface CanonSolution {
  readonly exercise: Exercise;
  readonly leader: VoiceEvent[];
  /** The follower with its free cells. */
  readonly follower: VoiceEvent[];
  /** No suggestions either. */
  readonly strict: boolean;
}

/** Search limits (measured in stage 6). */
export const CANON_LIMITS = {
  strictAttempts: 3,
  floridStrictAttempts: 0,
  strictSteps: 600,
  restartAttempts: 80,
  restartNodes: 450,
  seconds: 20,
};

/** What the last search did (for the measurement). */
export const canonStats = { attempts: 0, strictFound: false, nodes: 0, depth: [] as string[], finalErrors: {} as Record<string, number> };

interface Note {
  readonly start: number;
  readonly length: number;
}

interface Slot extends Note {
  readonly voice: 'leader' | 'free';
  /** Index among the notes of its voice. */
  readonly index: number;
}

const SOURCE = (seed: number) => ({ kind: 'generated', seed }) as const;

// ---------------------------------------------------------------- rhythm

function mergeTies(slots: ReturnType<typeof makeSkeleton>, firstBar = 0): Note[] {
  const notes: Note[] = [];
  let open: { start: number; length: number } | undefined;
  for (const slot of slots) {
    const start = (slot.bar + firstBar) * 8 + slot.offset;
    if (open) open.length += slot.units;
    else open = { start, length: slot.units };
    if (!slot.tiedOut) {
      notes.push(open);
      open = undefined;
    }
  }
  return notes;
}

function drawLeader(spec: CanonSpec, layout: CanonLayout, random: Random): Note[] | undefined {
  if (spec.level === 'whole') return Array.from({ length: spec.bars }, (_, bar) => ({ start: bar * 8, length: 8 }));
  for (let attempt = 0; attempt < 80; attempt++) {
    const notes = mergeTies(makeSkeleton(spec.bars, false, random, 'tonal'));
    const crossing = notes.some((n) => n.start < layout.leaderCanonic && n.start + n.length > layout.leaderCanonic);
    // a diminution halves every value: the leader cannot have quavers
    const quaver = spec.scale === 0.5 && notes.some((n) => n.start < layout.leaderCanonic && (n.start % 2 !== 0 || n.length % 2 !== 0));
    if (!crossing && !quaver) return notes;
  }
  return undefined;
}

/** The follower's own notes after its canonic part. */
function drawFollowerFree(spec: CanonSpec, layout: CanonLayout, random: Random): Note[] {
  const notes: Note[] = [];
  const half = layout.followerEnd % 8 === 0 ? 0 : 8 - (layout.followerEnd % 8);
  if (half > 0) {
    if (spec.level === 'whole' || random.next() < 0.7) notes.push({ start: layout.followerEnd, length: half });
    else notes.push({ start: layout.followerEnd, length: 2 }, { start: layout.followerEnd + 2, length: 2 });
  }
  const fullFrom = Math.ceil(layout.followerEnd / 8);
  const bars = spec.bars - fullFrom;
  if (bars <= 0) return notes;
  if (spec.level === 'whole') {
    for (let bar = fullFrom; bar < spec.bars; bar++) notes.push({ start: bar * 8, length: 8 });
    return notes;
  }
  return [...notes, ...mergeTies(makeSkeleton(bars, false, random, 'tonal'), fullFrom)];
}

// ---------------------------------------------------------------- pitches

interface Context {
  readonly spec: CanonSpec;
  readonly tonality: Tonality;
  readonly layout: CanonLayout;
  readonly seed: number;
  readonly leaderIndex: number;
  readonly followerIndex: number;
  readonly pool: readonly Pitch[];
  readonly tonic: Pitch;
  readonly inflecting: boolean;
  readonly deadline: number;
}

function isMinor(tonality: Tonality): boolean {
  return tonality.kind === 'key' ? tonality.scale === 'minor' : tonality.mode === 'aeolian';
}

/** Every diatonic pitch (the minor's raised sixth and seventh too) from `low` to `high` diatonic indexes. */
function makePool(tonality: Tonality, low: number, high: number): Pitch[] {
  const scale = scalePitchClasses(tonality);
  const raised = [raisedLeadingTone(tonality), raisedSixth(tonality)];
  const pool: Pitch[] = [];
  for (let index = low; index <= high; index++) {
    const step = (((index % 7) + 7) % 7) as Step;
    const octave = Math.floor(index / 7);
    const natural = scale.find((pc) => pc.step === step);
    if (natural) pool.push({ step, alter: natural.alter, octave });
    for (const r of raised) if (r && r.step === step) pool.push({ step, alter: r.alter, octave });
  }
  return pool;
}

const semitonesAboveTonic = (p: Pitch, tonic: Pitch): number => {
  const st = [0, 2, 4, 5, 7, 9, 11];
  return ((((st[p.step] ?? 0) + p.alter - ((st[tonic.step] ?? 0) + tonic.alter)) % 12) + 12) % 12;
};

const isTonic = (p: Pitch, tonic: Pitch): boolean => p.step === tonic.step && p.alter === tonic.alter;

/** Can these two penultimate notes (upper voice first) be followed by finals on the tonic that make the cadence? Asks the real rule. */
const CADENCES = new Map<string, boolean>();
function cadenceReachable(context: Context, upper: Pitch, lower: Pitch): boolean {
  const { spec, tonality, tonic } = context;
  const id = `${upper.step}${upper.alter}${upper.octave}|${lower.step}${lower.alter}${lower.octave}|${tonality.kind === 'key' ? `${tonality.tonic.step}${tonality.tonic.alter}${tonality.scale}` : 'mode'}`;
  const known = CADENCES.get(id);
  if (known !== undefined) return known;
  const species = spec.level === 'whole' ? 1 : 5;
  const finals = (from: Pitch): Pitch[] => [from.octave - 1, from.octave, from.octave + 1].map((octave) => ({ ...tonic, octave })).filter((p) => Math.abs(diatonicIndex(p) - diatonicIndex(from)) <= 7);
  const rule = tonalCadenceWith({ bass: 'pitch' });
  const ok = finals(upper).some((fu) =>
    finals(lower).some((fl) => {
      const tiny = makeExercise({
        tonality,
        voices: [counterpoint(species, [note(upper, duration(1, 1)), note(fu, duration(1, 1))]), counterpoint(species, [note(lower, duration(1, 1)), note(fl, duration(1, 1))])],
        source: SOURCE(0),
        canon: spec,
      });
      return rule(tiny).every((v) => v.severity === 'remark');
    }),
  );
  CADENCES.set(id, ok);
  return ok;
}

// ---------------------------------------------------------------- the search

interface Attempt {
  readonly leader: readonly Note[];
  readonly free: readonly Note[];
  readonly strict: boolean;
}

/** One search over a drawn rhythm: the pitches of the leader and of the follower's free notes, or undefined. */
function search(context: Context, attempt: Attempt, random: Random): { exercise: Exercise; strict: boolean } | undefined {
  const { spec, tonality, layout, leaderIndex, followerIndex, tonic } = context;
  const { leader: leaderRhythm, free: freeRhythm, strict } = attempt;
  const slots: Slot[] = [
    ...leaderRhythm.map((n, index): Slot => ({ ...n, voice: 'leader', index })),
    ...freeRhythm.map((n, index): Slot => ({ ...n, voice: 'free', index })),
  ].sort((a, b) => a.start - b.start || (a.voice === 'leader' ? -1 : 1));
  const canonicCount = leaderRhythm.filter((n) => n.start < layout.leaderCanonic).length;
  const lag = context.inflecting ? 2 : 0;
  const c = 4 * 7 + tonic.step;
  const rulesHard = [...canonPrefixHard];
  const written = (voiceIndex: number, eventIndex: number, ex: Exercise) =>
    voiceIndex === leaderIndex || (eventStarts(ex, voiceIndex)[eventIndex] as number) >= layout.followerEnd;
  const derivedNote = (voiceIndex: number, eventIndex: number, ex: Exercise) =>
    voiceIndex === followerIndex && (eventStarts(ex, voiceIndex)[eventIndex] as number) < layout.followerEnd;

  const leaderPitches: Pitch[] = [];
  const freePitches: Pitch[] = [];
  let nodes = 0;
  let steps = 0;
  let aborted = false;
  let deepest = 0;
  const deadEnds = new Set<string>();

  const timed = (pitches: readonly Pitch[], notes: readonly Note[]): TimedPitch[] => pitches.map((pitch, i) => ({ ...(notes[i] as Note), pitch }));

  /** The prefix exercise after the slot at `slotIndex` was given its pitch, or undefined when the answer cannot be written. */
  function prefix(slotIndex: number): { exercise: Exercise; followerRange: boolean } | undefined {
    const slot = slots[slotIndex] as Slot;
    // the follower's answers are known as far as the end of the note just written (they come from earlier leader notes)
    const horizon = slot.start + slot.length;
    const leaderTimed = timed(leaderPitches, leaderRhythm);
    const canonicTimed = leaderTimed.filter((n) => n.start < layout.leaderCanonic);
    const derived = deriveFollower(canonicTimed, spec, tonality, layout);
    if (!derived.ok) return undefined;
    const all = canonicTimed.length === canonicCount;
    const kept = derived.notes.filter((n) => n.start < horizon && (n.source ?? 0) < (all ? canonicTimed.length : canonicTimed.length - lag));
    const follower = [...kept, ...timed(freePitches, freeRhythm)];
    const end = Math.max(...leaderTimed.map((n) => n.start + n.length), ...follower.map((n) => n.start + n.length));
    const exercise = canonExercise(spec, tonality, toEvents(leaderTimed, 0, end), toEvents(follower, 0, end), SOURCE(context.seed));
    const lowest = Math.min(...kept.map((n) => diatonicIndex(n.pitch)), 1e9);
    const highest = Math.max(...kept.map((n) => diatonicIndex(n.pitch)), -1e9);
    return { exercise, followerRange: lowest >= c - 12 && highest <= c + 11 };
  }

  /** Once both voices' last notes before the final bar are written, the cadence must be possible. */
  function cadenceKnownOk(): boolean {
    if (freeRhythm.length === 1 && leaderPitches.length >= canonicCount) {
      // the follower's note before its final is the last answer: it is fixed as soon as the canonic part is written
      const answer = lastDerived();
      if (answer && ![2, 7, 11].includes(semitonesAboveTonic(answer, tonic))) return false;
    }
    if (freeRhythm.length === 0 || leaderPitches.length < leaderRhythm.length - 1) return true;
    const leaderPenult = leaderPitches[leaderRhythm.length - 2];
    const followerPenult = freeRhythm.length >= 2 ? freePitches[freeRhythm.length - 2] : leaderPitches.length >= canonicCount ? lastDerived() : undefined;
    if (!leaderPenult || !followerPenult) return true;
    return leaderIndex === 0 ? cadenceReachable(context, leaderPenult, followerPenult) : cadenceReachable(context, followerPenult, leaderPenult);
  }

  const pendingFrom = (notes: readonly TimedPitch[]): number => notes.at(-2)?.start ?? 0;

  function acceptable(slotIndex: number): boolean {
    const built = prefix(slotIndex);
    if (!built || !built.followerRange) return false;
    const { exercise } = built;
    const leaderTimed = timed(leaderPitches, leaderRhythm);
    if (!cadenceKnownOk()) return false;
    const limit = [0, 0];
    limit[leaderIndex] = pendingFrom(leaderTimed);
    // the follower's second-to-last note: the notes of its voice that start before the end
    const starts = eventStarts(exercise, followerIndex);
    const followerStarts = [...new Set((exercise.voices[followerIndex]?.events ?? []).flatMap((e, i) => (e.kind === 'note' ? [starts[i] as number] : [])))];
    limit[followerIndex] = followerStarts.at(-2) ?? 0;
    const startOf = (ref: { voiceIndex: number; eventIndex: number }): number => eventStarts(exercise, ref.voiceIndex)[ref.eventIndex] as number;
    const bad = (v: Violation): boolean => v.severity === 'error' || (strict && v.severity === 'suggestion');
    // a dissonance between two struck notes, or struck on a downbeat with no preparation, is final; the rest waits for the next notes
    const settled = (v: Violation): boolean => v.ruleId === 'dissonance' || !v.notes.some((ref) => startOf(ref) >= (limit[ref.voiceIndex] as number));
    for (const rule of canonPendingRules) if (rule(exercise).some((v) => bad(v) && settled(v))) return false;
    const lines = canonPrefixLines(
      spec.level,
      (voiceIndex, eventIndex) => written(voiceIndex, eventIndex, exercise),
      (voiceIndex, eventIndex) => derivedNote(voiceIndex, eventIndex, exercise),
    );
    for (const rule of [...rulesHard, lines, ...(strict ? canonPrefixSoft : [])]) if (rule(exercise).some(bad)) return false;
    return true;
  }

  const candidatesFor = (slotIndex: number): Pitch[] => {
    const slot = slots[slotIndex] as Slot;
    const mine = slot.voice === 'leader' ? leaderPitches : freePitches;
    const previous = slot.voice === 'leader' ? mine.at(-1) : (mine.at(-1) ?? lastDerived());
    const isFinal = slot.index === (slot.voice === 'leader' ? leaderRhythm.length : freeRhythm.length) - 1;
    const isBeforeFinal = slot.index === (slot.voice === 'leader' ? leaderRhythm.length : freeRhythm.length) - 2;
    let low = c - 3;
    let high = c + 9;
    if (slot.voice === 'leader' && leaderPitches[0]) {
      const first = diatonicIndex(leaderPitches[0]);
      low = Math.max(low, first - 5);
      high = Math.min(high, first + 7);
    }
    let pool = context.pool.filter((p) => diatonicIndex(p) >= low && diatonicIndex(p) <= high);
    if (slot.voice === 'free') pool = context.pool.filter((p) => diatonicIndex(p) >= c - 12 && diatonicIndex(p) <= c + 11);
    if (slot.voice === 'leader' && slot.index === 0) {
      const degrees = [0, 2, 4].map((d) => (tonic.step + d) % 7);
      pool = pool.filter((p) => degrees.includes(p.step) && p.alter === (scalePitchClasses(tonality)[(p.step - tonic.step + 7) % 7] as { alter: number }).alter);
    }
    if (isFinal && slot.voice !== undefined) pool = pool.filter((p) => isTonic(p, tonic));
    if (isBeforeFinal) pool = pool.filter((p) => [2, 7, 11].includes(semitonesAboveTonic(p, tonic)));
    // two notes struck together must be consonant (the rule would reject it anyway; this saves building the beginning)
    const together = struckTogether(slot);
    if (together) pool = pool.filter((p) => isConsonance(intervalBetween(p, together)));
    const mineIdx = mine.map(diatonicIndex);
    const top = Math.max(...mineIdx, -99);
    const bottom = Math.min(...mineIdx, 99);
    const weight = (p: Pitch): number => {
      // a second visit to the highest or lowest note (of this voice, so of the other one too) is usually a repeated high point
      const edge = diatonicIndex(p) === top || diatonicIndex(p) === bottom ? 0.15 : 1;
      if (!previous) return edge;
      const number = Math.abs(diatonicIndex(p) - diatonicIndex(previous)) + 1;
      return edge * ([0.15, 4, 2.5, 1, 1, 0.4, 0.2, 0.5][number - 1] ?? 0.05) * (diatonicIndex(p) === diatonicIndex(previous) ? 0.5 : 1);
    };
    return random.weightedOrder(pool, weight);
  };

  /** The note of the other voice that starts exactly when this slot does, when it is already known for certain. */
  function struckTogether(slot: Slot): Pitch | undefined {
    if (slot.voice === 'free') {
      const at = leaderRhythm.findIndex((n) => n.start === slot.start);
      return at >= 0 ? leaderPitches[at] : undefined;
    }
    const canonicTimed = timed(leaderPitches, leaderRhythm).filter((n) => n.start < layout.leaderCanonic);
    if (canonicTimed.length === 0) return undefined;
    const derived = deriveFollower(canonicTimed, spec, tonality, layout);
    if (!derived.ok) return undefined;
    const safe = canonicTimed.length === canonicCount ? canonicTimed.length : canonicTimed.length - lag;
    return derived.notes.find((n) => n.start === slot.start && (n.source ?? 0) < safe)?.pitch;
  }

  /** The last pitch of the follower's canonic part (before its free notes), when it is complete. */
  function lastDerived(): Pitch | undefined {
    if (leaderPitches.length < canonicCount) return undefined;
    const derived = deriveFollower(timed(leaderPitches, leaderRhythm).filter((n) => n.start < layout.leaderCanonic), spec, tonality, layout);
    return derived.ok ? derived.notes.at(-1)?.pitch : undefined;
  }

  const keyAt = (slotIndex: number): string => {
    const leader = leaderPitches.slice(Math.max(0, leaderPitches.length - 12)).map(fmt).join(',');
    const free = freePitches.slice(-6).map(fmt).join(',');
    const idx = leaderPitches.map(diatonicIndex);
    const top = Math.max(...idx, -99);
    const bottom = Math.min(...idx, 99);
    const freeIdx = freePitches.map(diatonicIndex);
    const ftop = Math.max(...freeIdx, -99);
    const fbottom = Math.min(...freeIdx, 99);
    const count = (list: number[], v: number) => Math.min(list.filter((x) => x === v).length, 2);
    return `${slotIndex}|${leader}|${free}|${top}:${count(idx, top)}|${bottom}:${count(idx, bottom)}|${ftop}:${count(freeIdx, ftop)}|${fbottom}:${count(freeIdx, fbottom)}|${leaderPitches.length}`;
  };

  const fmt = (p: Pitch): string => `${p.step}${p.alter}${p.octave}`;

  function extend(slotIndex: number): Exercise | undefined {
    if (aborted) return undefined;
    if (slotIndex === slots.length) return finalCheck();
    if (!strict) {
      if (deadEnds.has(keyAt(slotIndex))) return undefined;
      if (++nodes > CANON_LIMITS.restartNodes) return undefined;
    }
    if ((nodes + steps) % 64 === 0 && Date.now() > context.deadline) {
      aborted = true;
      return undefined;
    }
    deepest = Math.max(deepest, slotIndex);
    const slot = slots[slotIndex] as Slot;
    const mine = slot.voice === 'leader' ? leaderPitches : freePitches;
    for (const pitch of candidatesFor(slotIndex)) {
      if (strict && ++steps > CANON_LIMITS.strictSteps) return undefined;
      mine.push(pitch);
      const found = acceptable(slotIndex) ? extend(slotIndex + 1) : undefined;
      if (found) return found;
      mine.pop();
      if (aborted) return undefined;
    }
    if (!strict) deadEnds.add(keyAt(slotIndex));
    return undefined;
  }

  function finalCheck(): Exercise | undefined {
    const leaderTimed = timed(leaderPitches, leaderRhythm);
    const canonic = leaderTimed.filter((n) => n.start < layout.leaderCanonic);
    const derived = deriveFollower(canonic, spec, tonality, layout);
    if (!derived.ok) return undefined;
    const follower = [...derived.notes, ...timed(freePitches, freeRhythm)];
    const exercise = canonExercise(spec, tonality, toEvents(leaderTimed, 0, layout.total), toEvents(follower, 0, layout.total), SOURCE(context.seed));
    const found = checkExercise(exercise, 'tonal');
    for (const v of found) if (v.severity === 'error') canonStats.finalErrors[v.ruleId] = (canonStats.finalErrors[v.ruleId] ?? 0) + 1;
    return found.every((v) => v.severity === 'remark' || (!strict && v.severity === 'suggestion')) ? exercise : undefined;
  }

  const exercise = extend(0);
  canonStats.nodes += nodes + steps;
  canonStats.depth.push(`${strict ? 'S' : 'R'}${deepest}/${slots.length}`);
  return exercise ? { exercise, strict } : undefined;
}


// ---------------------------------------------------------------- retrograde

/** Merges touching or overlapping intervals. */
function mergeIntervals(items: readonly (readonly [number, number])[]): [number, number][] {
  const sorted = items.map(([a, b]): [number, number] => [a, b]).sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const item of sorted) {
    const last = merged.at(-1);
    if (last && item[0] <= last[1]) last[1] = Math.max(last[1], item[1]);
    else merged.push(item);
  }
  return merged;
}

function intersectIntervals(a: readonly (readonly [number, number])[], b: readonly (readonly [number, number])[]): [number, number][] {
  const result: [number, number][] = [];
  for (const [a0, a1] of a) {
    for (const [b0, b1] of b) {
      const from = Math.max(a0, b0);
      const to = Math.min(a1, b1);
      if (from < to) result.push([from, to]);
    }
  }
  return mergeIntervals(result);
}

/** A drawn rhythm is usable when the answer to it (every note on the tonic) passes the structure rule: the reversal of a florid bar is not always a florid bar. */
function retroRhythmValid(context: Context, leader: readonly Note[], free: readonly Note[]): boolean {
  const { spec, tonality, layout, tonic } = context;
  const leaderTimed: TimedPitch[] = leader.map((n) => ({ ...n, pitch: tonic }));
  const derived = deriveFollower(
    leaderTimed.filter((n) => n.start < layout.leaderCanonic),
    spec,
    tonality,
    layout,
  );
  if (!derived.ok) return false;
  const follower = [...derived.notes, ...free.map((n) => ({ ...n, pitch: tonic }))];
  const exercise = canonExercise(spec, tonality, toEvents(leaderTimed, 0, layout.total), toEvents(follower, 0, layout.total), SOURCE(context.seed));
  return canonStructure(exercise).length === 0;
}

/**
 * The search of a retrograde canon. The follower's note at time t answers the leader at the mirror time, so the leader's notes are
 * written outside in (the cadence stretch first, then first, last, second, second-last...): after each note the two ends of the
 * texture are known, and each end is judged as a window of its own (a two-voice exercise cut at a bar line, the notes whose
 * neighbour is not known yet being left unjudged at the cut).
 */
function searchRetrograde(context: Context, attempt: Attempt, random: Random): { exercise: Exercise; strict: boolean } | undefined {
  const { spec, tonality, layout, leaderIndex, followerIndex, tonic } = context;
  const { leader: leaderRhythm, free: freeRhythm, strict } = attempt;
  const canonicCount = leaderRhythm.filter((n) => n.start < layout.leaderCanonic).length;
  const leaderPitch: (Pitch | undefined)[] = leaderRhythm.map(() => undefined);
  const freePitch: (Pitch | undefined)[] = freeRhythm.map(() => undefined);
  const c = 4 * 7 + tonic.step;
  const delay = spec.delay;

  // the order of the slots
  interface RSlot {
    readonly voice: 'leader' | 'free';
    readonly index: number;
  }
  const order: RSlot[] = [{ voice: 'leader', index: 0 }];
  if (canonicCount > 1) order.push({ voice: 'leader', index: canonicCount - 1 });
  for (let i = canonicCount; i < leaderRhythm.length; i++) order.push({ voice: 'leader', index: i });
  for (let j = 0; j < freeRhythm.length; j++) order.push({ voice: 'free', index: j });
  let front = 1;
  let back = canonicCount > 1 ? canonicCount - 1 : canonicCount;
  while (front < back) {
    const u = (leaderRhythm[front] as Note).start;
    const v = layout.leaderCanonic - (leaderRhythm[back] as Note).start;
    if (u <= delay + v) order.push({ voice: 'leader', index: front++ });
    else order.push({ voice: 'leader', index: --back });
  }

  const leaderTimed = (): TimedPitch[] => leaderRhythm.flatMap((n, i) => (leaderPitch[i] ? [{ ...n, pitch: leaderPitch[i] as Pitch }] : []));
  const freeTimed = (): TimedPitch[] => freeRhythm.flatMap((n, i) => (freePitch[i] ? [{ ...n, pitch: freePitch[i] as Pitch }] : []));

  /** The known notes of both voices: the follower's answers are only those that cannot change when the notes before their source are written. */
  function known(): { leader: TimedPitch[]; follower: TimedPitch[] } | undefined {
    const leader = leaderTimed();
    const canonic = leader.filter((n) => n.start < layout.leaderCanonic);
    const ids = leaderRhythm.flatMap((n, i) => (leaderPitch[i] && n.start < layout.leaderCanonic ? [i] : []));
    const derived = deriveFollower(canonic, spec, tonality, layout);
    if (!derived.ok) return undefined;
    const has = (i: number): boolean => i < 0 || leaderPitch[i] !== undefined;
    const safe = derived.notes.filter((n) => {
      const id = ids[n.source ?? 0] as number;
      return !context.inflecting || (has(id - 1) && has(id - 2));
    });
    return { leader, follower: [...safe, ...freeTimed()] };
  }

  /** The windows (maximal stretches where both voices are known), as exercises with the flags of their cuts. */
  function windows(k: { leader: TimedPitch[]; follower: TimedPitch[] }): { exercise: Exercise; shift: number; leftCut: boolean; rightCut: boolean }[] {
    const leaderSpans = mergeIntervals(k.leader.map((n): [number, number] => [n.start, n.start + n.length]));
    const followerSpans = mergeIntervals([...(delay > 0 ? [[0, delay] as [number, number]] : []), ...k.follower.map((n): [number, number] => [n.start, n.start + n.length])]);
    return intersectIntervals(leaderSpans, followerSpans).flatMap(([a, b]) => {
      const inside = (n: TimedPitch): boolean => n.start >= a && n.start + n.length <= b;
      const leader = k.leader.filter(inside);
      const follower = k.follower.filter(inside);
      if (leader.length === 0 || follower.length === 0) return [];
      const shift = Math.floor(a / 8) * 8;
      const move = (n: TimedPitch): TimedPitch => ({ ...n, start: n.start - shift });
      const end = Math.max(...[...leader, ...follower].map((n) => n.start + n.length)) - shift;
      const exercise = canonExercise(spec, tonality, toEvents(leader.map(move), 0, end), toEvents(follower.map(move), 0, end), SOURCE(context.seed));
      return [{ exercise, shift, leftCut: a > 0, rightCut: b < layout.total }];
    });
  }

  /** For every event of a voice: how many struck notes of the voice come before it and after it. */
  function ranks(exercise: Exercise, voiceIndex: number): { before: number[]; after: number[] } {
    const events = exercise.voices[voiceIndex]?.events ?? [];
    const struck: number[] = [];
    const strikeOf: number[] = [];
    events.forEach((event, i) => {
      const previous = events[i - 1];
      const continued = event.kind === 'note' && previous?.kind === 'note' && previous.tiedToNext;
      if (event.kind === 'note' && !continued) struck.push(i);
      strikeOf.push(struck.length - 1);
    });
    return { before: strikeOf, after: strikeOf.map((r) => struck.length - 1 - r) };
  }

  function windowOk(w: { exercise: Exercise; shift: number; leftCut: boolean; rightCut: boolean }): boolean {
    const { exercise, shift, leftCut, rightCut } = w;
    const bad = (v: Violation): boolean => v.severity === 'error' || (strict && v.severity === 'suggestion');
    const rank = [ranks(exercise, 0), ranks(exercise, 1)];
    const settled = (v: Violation): boolean => {
      if (v.ruleId === 'dissonance' && (!leftCut || v.params.reason === 'together')) return true;
      return v.notes.every((ref) => {
        const r = rank[ref.voiceIndex] as { before: number[]; after: number[] };
        return !((leftCut && (r.before[ref.eventIndex] as number) < 2) || (rightCut && (r.after[ref.eventIndex] as number) < 2));
      });
    };
    for (const rule of canonPendingRules) if (rule(exercise).some((v) => bad(v) && settled(v))) return false;
    const timeOf = (voiceIndex: number, eventIndex: number): number => (eventStarts(exercise, voiceIndex)[eventIndex] as number) + shift;
    const lines = canonPrefixLines(
      spec.level,
      (voiceIndex, eventIndex) => voiceIndex === leaderIndex || timeOf(voiceIndex, eventIndex) >= layout.followerEnd,
      (voiceIndex, eventIndex) => voiceIndex === followerIndex && timeOf(voiceIndex, eventIndex) < layout.followerEnd,
    );
    for (const rule of [...canonPrefixHard, lines, ...(strict ? canonPrefixSoft : [])]) if (rule(exercise).some(bad)) return false;
    return true;
  }

  /** The follower's last canonic note and the final cadence: the real cadence rule must be reachable once both penultimate notes are known. */
  function cadenceOk(k: { leader: TimedPitch[]; follower: TimedPitch[] }): boolean {
    const lastAnswer = k.follower.filter((n) => n.start < layout.followerEnd).at(-1);
    const followerPenult = freeRhythm.length >= 2 ? freePitch[freeRhythm.length - 2] : lastAnswer?.pitch;
    // with one free note the follower's last answer is its note before the final: it must be 2, 7 or the leading tone
    if (freeRhythm.length === 1 && lastAnswer && ![2, 7, 11].includes(semitonesAboveTonic(lastAnswer.pitch, tonic))) return false;
    const leaderPenult = leaderPitch[leaderRhythm.length - 2];
    if (!leaderPenult || !followerPenult) return true;
    return leaderIndex === 0 ? cadenceReachable(context, leaderPenult, followerPenult) : cadenceReachable(context, followerPenult, leaderPenult);
  }

  function acceptable(): boolean {
    const k = known();
    if (!k) return false;
    for (const n of k.follower) {
      const idx = diatonicIndex(n.pitch);
      if (n.start < layout.followerEnd && (idx < c - 12 || idx > c + 11)) return false;
    }
    if (!cadenceOk(k)) return false;
    return windows(k).every(windowOk);
  }

  function candidatesFor(slot: RSlot, k: { leader: TimedPitch[]; follower: TimedPitch[] } | undefined): Pitch[] {
    const isLeader = slot.voice === 'leader';
    const total = isLeader ? leaderRhythm.length : freeRhythm.length;
    const mine = isLeader ? leaderPitch : freePitch;
    const rhythm = isLeader ? leaderRhythm : freeRhythm;
    let low = c - 3;
    let high = c + 9;
    if (isLeader && leaderPitch[0]) {
      const first = diatonicIndex(leaderPitch[0]);
      low = Math.max(low, first - 5);
      high = Math.min(high, first + 7);
    }
    let pool = context.pool.filter((p) => diatonicIndex(p) >= low && diatonicIndex(p) <= high);
    if (!isLeader) pool = context.pool.filter((p) => diatonicIndex(p) >= c - 12 && diatonicIndex(p) <= c + 11);
    if (isLeader && slot.index === 0) {
      const degrees = [0, 2, 4].map((d) => (tonic.step + d) % 7);
      pool = pool.filter((p) => degrees.includes(p.step) && p.alter === (scalePitchClasses(tonality)[(p.step - tonic.step + 7) % 7] as { alter: number }).alter);
    }
    if (slot.index === total - 1) pool = pool.filter((p) => isTonic(p, tonic));
    if (slot.index === total - 2) pool = pool.filter((p) => [2, 7, 11].includes(semitonesAboveTonic(p, tonic)));
    // two notes struck together must be consonant (the rule would reject it anyway; this saves building the windows)
    const start = (rhythm[slot.index] as Note).start;
    const other = k ? (isLeader ? k.follower : k.leader) : [];
    const partner = other.find((n) => n.start === start);
    if (partner) pool = pool.filter((p) => isConsonance(intervalBetween(p, partner.pitch)));
    const neighbour = mine[slot.index - 1] ?? mine[slot.index + 1] ?? (!isLeader && slot.index === 0 ? k?.follower.filter((n) => n.start < layout.followerEnd).at(-1)?.pitch : undefined);
    const own = mine.flatMap((p) => (p ? [diatonicIndex(p)] : []));
    const top = Math.max(...own, -99);
    const bottom = Math.min(...own, 99);
    const weight = (p: Pitch): number => {
      const edge = diatonicIndex(p) === top || diatonicIndex(p) === bottom ? 0.15 : 1;
      if (!neighbour) return edge;
      const number = Math.abs(diatonicIndex(p) - diatonicIndex(neighbour)) + 1;
      return edge * ([0.15, 4, 2.5, 1, 1, 0.4, 0.2, 0.5][number - 1] ?? 0.05) * (diatonicIndex(p) === diatonicIndex(neighbour) ? 0.5 : 1);
    };
    return random.weightedOrder(pool, weight);
  }

  let nodes = 0;
  let steps = 0;
  let aborted = false;
  let deepest = 0;

  function extend(position: number): Exercise | undefined {
    if (aborted) return undefined;
    if (position === order.length) return finalCheck();
    if (!strict && ++nodes > CANON_LIMITS.restartNodes) return undefined;
    if ((nodes + steps) % 32 === 0 && Date.now() > context.deadline) {
      aborted = true;
      return undefined;
    }
    deepest = Math.max(deepest, position);
    const slot = order[position] as RSlot;
    const mine = slot.voice === 'leader' ? leaderPitch : freePitch;
    for (const pitch of candidatesFor(slot, known())) {
      if (strict && ++steps > CANON_LIMITS.strictSteps) return undefined;
      mine[slot.index] = pitch;
      const found = acceptable() ? extend(position + 1) : undefined;
      if (found) return found;
      mine[slot.index] = undefined;
      if (aborted) return undefined;
    }
    return undefined;
  }

  function finalCheck(): Exercise | undefined {
    const leader = leaderTimed();
    const derived = deriveFollower(leader.filter((n) => n.start < layout.leaderCanonic), spec, tonality, layout);
    if (!derived.ok) return undefined;
    const follower = [...derived.notes, ...freeTimed()];
    const exercise = canonExercise(spec, tonality, toEvents(leader, 0, layout.total), toEvents(follower, 0, layout.total), SOURCE(context.seed));
    const found = checkExercise(exercise, 'tonal');
    for (const v of found) if (v.severity === 'error') canonStats.finalErrors[v.ruleId] = (canonStats.finalErrors[v.ruleId] ?? 0) + 1;
    return found.every((v) => v.severity === 'remark' || (!strict && v.severity === 'suggestion')) ? exercise : undefined;
  }

  const exercise = extend(0);
  canonStats.nodes += nodes + steps;
  canonStats.depth.push(`${strict ? 'S' : 'R'}${deepest}/${order.length}`);
  return exercise ? { exercise, strict } : undefined;
}

// ---------------------------------------------------------------- public

/** A canon without errors (and, if the search allows it, without suggestions) for the setup, or undefined. Deterministic for a seed (unless the time limit is hit). */
export function generateCanon(options: CanonOptions): CanonSolution | undefined {
  const { spec, tonality, seed } = options;
  const layout = canonLayout(spec);
  if (!layout) return undefined;
  const { leader: leaderIndex, follower: followerIndex } = canonVoices(spec);
  const tonic: Pitch = { ...tonicOf(tonality), octave: 4 };
  const c = 4 * 7 + tonic.step;
  const context: Context = {
    spec,
    tonality,
    layout,
    seed,
    leaderIndex,
    followerIndex,
    pool: makePool(tonality, c - 14, c + 14),
    tonic,
    inflecting: spec.transposition === 'tonal' && isMinor(tonality),
    deadline: options.deadline ?? Date.now() + CANON_LIMITS.seconds * 1000,
  };
  const random = seededRandom(seed);
  const rounds: boolean[] = [
    ...Array.from({ length: spec.level === 'whole' ? CANON_LIMITS.strictAttempts : CANON_LIMITS.floridStrictAttempts }, () => true),
    ...Array.from({ length: CANON_LIMITS.restartAttempts }, () => false),
  ];
  canonStats.attempts = 0;
  canonStats.depth = [];
  canonStats.finalErrors = {};
  canonStats.nodes = 0;
  for (const strict of rounds) {
    canonStats.attempts++;
    if (Date.now() > context.deadline) return undefined;
    const leader = drawLeader(spec, layout, random);
    if (!leader) continue;
    const free = drawFollowerFree(spec, layout, random);
    if (spec.retrograde && !retroRhythmValid(context, leader, free)) continue;
    const found = (spec.retrograde ? searchRetrograde : search)(context, { leader, free, strict }, random);
    if (found) {
      const voices = found.exercise.voices;
      return {
        exercise: found.exercise,
        leader: [...(voices[leaderIndex]?.events ?? [])],
        follower: [...(voices[followerIndex]?.events ?? [])],
        strict: found.strict && checkExercise(found.exercise, 'tonal').every((v) => v.severity === 'remark'),
      };
    }
  }
  return undefined;
}

// ---------------------------------------------------------------- deliberate mistake

/**
 * The canon with one leader note changed so that the check finds exactly one error of `target` (it may mark two places: the
 * note and its answer) and no new suggestion, for the theory page. The first note (seeded order), the first pitch that does it.
 */
export function canonWithMistake(
  solution: CanonSolution,
  options: CanonOptions,
  target: RuleId,
  seed: number,
): { exercise: Exercise; errors: { voiceIndex: number; eventIndex: number }[] } | undefined {
  const { spec, tonality } = options;
  const layout = canonLayout(spec);
  if (!layout) return undefined;
  const { leader: leaderIndex } = canonVoices(spec);
  const random = seededRandom(seed);
  const base = solution.exercise;
  const baseSuggestions = checkExercise(base, 'tonal').filter((v) => v.severity === 'suggestion').length;
  const events = base.voices[leaderIndex]?.events ?? [];
  // the first pieces of the notes in the canonic part, not the first and not the last bars (the opening and the cadence stay)
  const spots = events.flatMap((event, index) => (event.kind === 'note' && index > 0 && index < events.length - 2 ? [index] : []));
  const pool = makePool(tonality, 14, 56);
  /** The canon with this leader: the follower is derived again, its free notes stay. */
  const rebuild = (leader: readonly VoiceEvent[]): Exercise | undefined => {
    const derived = deriveFollower(leaderNotes(leader, layout), spec, tonality, layout);
    if (!derived.ok) return undefined;
    const old = base.voices[canonVoices(spec).follower]?.events ?? [];
    let time = 0;
    const tail = old.filter((e) => {
      const keep = time >= layout.followerEnd;
      time += (e.duration.numerator * 8) / e.duration.denominator;
      return keep;
    });
    return canonExercise(spec, tonality, leader, [...toEvents(derived.notes, 0, layout.followerEnd), ...tail], base.source);
  };
  for (const index of random.weightedOrder(spots, () => 1)) {
    const event = events[index] as VoiceEvent;
    const previous = events[index - 1];
    if (previous?.kind === 'note' && previous.tiedToNext) continue; // the second half of a tie keeps the pitch of the first
    if (event.kind !== 'note') continue;
    const around = diatonicIndex(event.pitch);
    for (const pitch of random.weightedOrder(pool.filter((p) => Math.abs(diatonicIndex(p) - around) <= 4 && diatonicIndex(p) !== around), (p) => 1 / Math.abs(diatonicIndex(p) - around))) {
      // a tied group moves together
      let last = index;
      while ((events[last] as VoiceEvent & { tiedToNext?: boolean }).tiedToNext && last + 1 < events.length) last++;
      const changed = events.map((e, i) => (i >= index && i <= last && e.kind === 'note' ? { ...e, pitch } : e));
      const wrong = rebuild(changed);
      if (!wrong) continue;
      const found = checkExercise(wrong, 'tonal');
      const errors = found.filter((v) => v.severity === 'error');
      if (errors.length !== 1 || errors[0]?.ruleId !== target) continue;
      if (found.filter((v) => v.severity === 'suggestion').length > baseSuggestions) continue;
      return { exercise: wrong, errors: errors[0].notes.map((n) => ({ voiceIndex: n.voiceIndex, eventIndex: n.eventIndex })) };
    }
  }
  return undefined;
}
