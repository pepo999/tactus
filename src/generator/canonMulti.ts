/**
 * Generator of canons in three (or four) voices at the level whole (semibreves), for the "?" examples and for measuring which
 * setups can be offered (docs/canon-multivoice-design.md, section 7). It is NOT in the user's flow: the user writes the leader
 * and the followers are derived. The leader and the free notes of every voice are searched bar by bar (depth first, with restarts),
 * every follower being the derived answer of the leader written so far; a beginning is pruned with the pair rules and the chord
 * rules of the canon rule book (nothing is re-implemented here), and the result is accepted only if the full tonal check finds no errors.
 */
import {
  canonExerciseN,
  canonLayoutN,
  deriveFollowers,
  followerCount,
  scalePitchClasses,
  seededRandom,
  tonicOf,
  toEvents,
  type CanonSpec,
  type Exercise,
  type Pitch,
  type TimedPitch,
  type Tonality,
  type VoiceEvent,
} from '../core';
import { checkExercise, raisedLeadingTone } from '../rules';
import { raisedSixth } from '../rules/tonal/cantusFirmus';
import { canonChordsPrefix } from '../rules/canon/chords';
import { canonPairs } from '../rules/canon/pairs';

export interface MultiCanonOptions {
  readonly spec: CanonSpec;
  readonly tonality: Tonality;
  readonly seed: number;
  /** Time limit as a `Date.now()` value (default: 20 s from the call). */
  readonly deadline?: number;
}

export interface MultiCanonSolution {
  readonly exercise: Exercise;
  readonly leader: VoiceEvent[];
  readonly followers: VoiceEvent[][];
  /** No suggestions either. */
  readonly strict: boolean;
}

const SOURCE_SEED = (seed: number) => ({ kind: 'generated', seed }) as const;
const NODES_PER_ATTEMPT = 500;
/** The leader's notes stay within this window around the tonic (diatonic steps below and above). */
const BELOW = 8;
const ABOVE = 10;
const MOVES = [-4, -3, -2, -1, 1, 2, 3, 4];


export const multiStats = { attempts: 0, nodes: 0 };

/** A canon of the setup (levels: whole only), or `undefined` if none is found before the deadline. */
export function generateMultiCanon(options: MultiCanonOptions): MultiCanonSolution | undefined {
  const { spec, tonality } = options;
  const layout = canonLayoutN(spec);
  if (!layout || spec.level !== 'whole' || !spec.more || spec.more.length === 0) return undefined;
  const deadline = options.deadline ?? Date.now() + 20_000;
  const count = followerCount(spec);
  const bars = spec.bars;
  const tonic = tonicOf(tonality);
  const tonicIndex = 4 * 7 + tonic.step;
  // a note is a code: twice the diatonic index, plus one for the raised sixth / seventh of a minor key
  const scale = scalePitchClasses(tonality);
  const raisedOf = [raisedLeadingTone(tonality), raisedSixth(tonality)].filter((p): p is NonNullable<typeof p> => p !== undefined && p !== null);
  const indexOf = (code: number): number => code >> 1;
  const pitchAt = (code: number): Pitch => {
    const index = indexOf(code);
    const step = (((index % 7) + 7) % 7) as Pitch['step'];
    const raised = (code & 1) === 1 ? raisedOf.find((p) => p.step === step) : undefined;
    const alter = raised ? raised.alter : ((scale.find((pc) => pc.step === step) ?? { alter: 0 }) as { alter: Pitch['alter'] }).alter;
    return { step, alter, octave: Math.floor(index / 7) };
  };
  const variants = (index: number): number[] => {
    const step = (((index % 7) + 7) % 7) as Pitch['step'];
    return raisedOf.some((p) => p.step === step) ? [index * 2, index * 2 + 1] : [index * 2];
  };
  multiStats.attempts = 0;
  multiStats.nodes = 0;

  /** The decisions, bar by bar: the leader's note, then the free note of each follower whose canonic part is over. */
  const slots: { who: number }[] = [];
  for (let bar = 0; bar < bars; bar++) {
    slots.push({ who: -1 });
    for (let k = 0; k < count; k++) if (bar >= (layout.followers[k] as { end: number }).end / 8) slots.push({ who: k });
  }

  let strictFound: MultiCanonSolution | undefined;
  let plainFound: MultiCanonSolution | undefined;

  for (let attempt = 0; Date.now() < deadline && !strictFound; attempt++) {
    multiStats.attempts++;
    const random = seededRandom(options.seed * 1000 + attempt);
    const leaderIdx: number[] = [];
    const freeIdx: number[][] = Array.from({ length: count }, () => []);
    let nodes = 0;

    const build = (): { exercise: Exercise; leader: VoiceEvent[]; followers: VoiceEvent[][] } | undefined => {
      const canonic: TimedPitch[] = leaderIdx.slice(0, layout.leaderCanonic / 8).map((idx, i) => ({ start: i * 8, length: 8, pitch: pitchAt(idx) }));
      const leaderEvents = [...toEvents(leaderIdx.map((idx, i) => ({ start: i * 8, length: 8, pitch: pitchAt(idx) })), 0, leaderIdx.length * 8), ...toEvents([], leaderIdx.length * 8, layout.total)];
      const derived = deriveFollowers(canonic, spec, tonality, layout);
      const followers: VoiceEvent[][] = [];
      for (let k = 0; k < count; k++) {
        const answer = derived[k];
        if (!answer || !answer.ok) return undefined;
        const f = layout.followers[k] as { start: number; end: number };
        const notes: TimedPitch[] = [...answer.notes, ...(freeIdx[k] as number[]).map((idx, i) => ({ start: f.end + i * 8, length: 8, pitch: pitchAt(idx) }))];
        const last = notes[notes.length - 1];
        const end = last ? last.start + last.length : 0;
        followers.push([...toEvents(notes, 0, end), ...toEvents([], end, layout.total)]);
      }
      try {
        return { exercise: canonExerciseN(spec, tonality, leaderEvents, followers, SOURCE_SEED(options.seed)), leader: leaderEvents, followers };
      } catch {
        return undefined;
      }
    };

    /** The last two chords are the dominant and the tonic: the notes already known there must belong to them (the chord rules see this only at the end). */
    const offCadence = (ex: Exercise): boolean => {
      const root = tonic.step;
      const wanted = [[4, 6, 1], [0, 2, 4]];
      return [bars - 2, bars - 1].some((bar, n) =>
        ex.voices.some((voice) => {
          let time = 0;
          for (const event of voice.events) {
            const length = (event.duration.numerator * 8) / event.duration.denominator;
            if (time === bar * 8) return event.kind === 'note' && !(wanted[n] as number[]).includes((((event.pitch.step - root) % 7) + 7) % 7);
            time += length;
          }
          return false;
        }),
      );
    };

    const pruned = (): boolean => {
      const ex = build();
      if (!ex) return true;
      if (offCadence(ex.exercise)) return true;
      return [...canonPairs(ex.exercise), ...canonChordsPrefix(ex.exercise)].some((v) => v.severity === 'error');
    };

    const dfs = (i: number): boolean => {
      if (nodes > NODES_PER_ATTEMPT || Date.now() > deadline) return false;
      if (i === slots.length) {
        const ex = build();
        if (!ex) return false;
        const found = checkExercise(ex.exercise, 'tonal');
        if (found.some((v) => v.severity === 'error')) return false;
        const strict = !found.some((v) => v.severity === 'suggestion');
        const result: MultiCanonSolution = { exercise: ex.exercise, leader: ex.leader, followers: ex.followers, strict };
        plainFound ??= result;
        if (strict) strictFound = result;
        return strict;
      }
      const slot = slots[i] as { who: number };
      const line = slot.who === -1 ? leaderIdx : (freeIdx[slot.who] as number[]);
      const previous = line[line.length - 1];
      const around = previous === undefined ? (slot.who === -1 ? [0, 2, 4].map((d) => (tonicIndex + d) * 2) : Array.from({ length: 15 }, (_, j) => tonicIndex - 4 + j).flatMap(variants)) : MOVES.flatMap((d) => variants(indexOf(previous) + d));
      const options2 = around
        .filter((c) => indexOf(c) >= tonicIndex - BELOW && indexOf(c) <= tonicIndex + ABOVE)
        .map((c) => ({ c, r: random.next() }))
        .sort((a, b) => a.r - b.r)
        .map((x) => x.c);
      for (const c of options2) {
        nodes++;
        multiStats.nodes++;
        line.push(c);
        if (!pruned() && dfs(i + 1)) return true;
        line.pop();
        if (strictFound) return true;
      }
      return false;
    };
    dfs(0);
    if (plainFound && attempt >= 3) break;
  }
  return strictFound ?? plainFound;
}
