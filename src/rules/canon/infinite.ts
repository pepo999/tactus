/**
 * An infinite canon is judged as it is sung: the drawn sheet, whose last bars are already the leader's beginning again, goes on for a
 * few bars more, so the passage from the end back to the repeat is heard by every rule. The findings are then brought back to the
 * drawn notes, each passage counted once. No rule about an ending applies, because there is none.
 */
import { unrollVoice, type Exercise } from '../../core';
import type { NoteRef, Rule, Violation } from '../types';
import { barOfCanon, eventStarts } from './clock';
import { licensed } from './licences';
import { canonLineFindings } from './lines';
import { adoptContext, canonContext, type CanonContext } from './structure';

/** How far the canon is sung on after the drawn sheet, and how much of the next round a line is judged with, in bars. */
const EXTRA_BARS = 3;
const SEAM_BARS = 2;

interface SungVoice {
  /** The events of the sheet; the first of the round; the events of a round; the entry in eighths. */
  readonly drawn: number;
  readonly entryIndex: number;
  readonly roundCount: number;
  readonly entry: number;
}

interface Sung {
  readonly exercise: Exercise;
  readonly context: CanonContext;
  readonly voices: readonly SungVoice[];
  readonly period: number;
}

const SUNG = new WeakMap<Exercise, Sung | undefined>();

function sing(exercise: Exercise): Sung | undefined {
  const context = canonContext(exercise);
  if (!context) return undefined;
  const { layoutN, leaderIndex } = context;
  const period = layoutN.leaderCanonic;
  const until = layoutN.total + EXTRA_BARS * barOfCanon(exercise);
  const entryOf = (voiceIndex: number): number => context.followers.find((f) => f.voiceIndex === voiceIndex)?.layout.followerStart ?? 0;
  const sung = exercise.voices.map((voice, v) => ({ ...unrollVoice(voice.events, entryOf(v), period, until), drawn: voice.events.length, entry: entryOf(v) }));
  const longer: Exercise = { ...exercise, voices: exercise.voices.map((voice, v) => ({ ...voice, events: (sung[v] as (typeof sung)[number]).events })) };
  const leader = sung[leaderIndex] as (typeof sung)[number];
  // who answers whom, for the rounds after the first
  const followers = context.followers.map((f) => {
    const own = sung[f.voiceIndex] as (typeof sung)[number];
    const leaderOf = new Map<number, number>();
    for (let i = own.entryIndex; i < own.events.length; i++) {
      const round = Math.floor((i - own.entryIndex) / own.roundCount);
      const source = f.leaderOf.get(i - round * own.roundCount);
      if (source !== undefined) leaderOf.set(i, source + round * leader.roundCount);
    }
    const followerCanonic = new Set(own.events.flatMap((_, i) => (i >= own.entryIndex ? [i] : [])));
    return { ...f, layout: { ...f.layout, followerEnd: until }, leaderOf, followerCanonic };
  });
  const first = followers[0];
  const next: CanonContext = { ...context, followers, ...(first ? { layout: first.layout, leaderOf: first.leaderOf, followerCanonic: first.followerCanonic } : {}) };
  adoptContext(longer, next);
  return { exercise: longer, context: next, voices: sung, period };
}

function sungOf(exercise: Exercise): Sung | undefined {
  if (!SUNG.has(exercise)) SUNG.set(exercise, sing(exercise));
  return SUNG.get(exercise);
}

/** Brings findings on the sung canon back to the sheet: each passage in the first round where all its voices sing it, and once. */
function toSheet(sung: Sung, findings: readonly Violation[]): Violation[] {
  const voiceOf = (n: NoteRef): SungVoice => sung.voices[n.voiceIndex] as SungVoice;
  const seen = new Set<string>();
  return findings.flatMap((v) => {
    // wholly after the sheet: the same passage is on the sheet too
    if (v.notes.length > 0 && v.notes.every((n) => n.eventIndex >= voiceOf(n).drawn)) return [];
    let notes = v.notes;
    while (notes.length > 0 && notes.every((n) => n.eventIndex - voiceOf(n).roundCount >= voiceOf(n).entryIndex)) {
      notes = notes.map((n) => ({ ...n, eventIndex: n.eventIndex - voiceOf(n).roundCount }));
    }
    notes = notes.map((n) => (n.eventIndex >= voiceOf(n).drawn ? { ...n, eventIndex: n.eventIndex - voiceOf(n).roundCount } : n));
    const places = [...new Set(notes.map((n) => `${n.voiceIndex}.${n.eventIndex}`))].sort();
    const id = `${v.ruleId}:${String(v.params.reason ?? '')}:${places.join(',')}`;
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ ...v, notes }];
  });
}

/** A rule of the canon, judged on the canon sung on. */
export const endless = (rule: Rule): Rule => (exercise) => {
  const sung = sungOf(exercise);
  return sung ? toSheet(sung, rule(sung.exercise)) : [];
};

/** The same voices with only what each sings from its entry for `length` eighths: silence elsewhere, the events in their places. */
function only(sung: Sung, length: number): Exercise {
  const exercise: Exercise = {
    ...sung.exercise,
    voices: sung.exercise.voices.map((voice, v) => {
      const starts = eventStarts(sung.exercise, v);
      const { entry } = sung.voices[v] as SungVoice;
      const inside = (i: number): boolean => (starts[i] ?? Infinity) >= entry && (starts[i] ?? Infinity) < entry + length;
      return {
        ...voice,
        events: voice.events.map((event, i) => {
          if (event.kind !== 'note') return event;
          if (!inside(i)) return { kind: 'rest' as const, duration: event.duration };
          return event.tiedToNext && !inside(i + 1) ? { ...event, tiedToNext: false } : event;
        }),
      };
    }),
  };
  adoptContext(exercise, sung.context);
  return exercise;
}

/** The melodies: what a whole line must be on one round, the rest also across the return to the beginning. */
export const endlessLines: Rule = (exercise) => {
  const sung = sungOf(exercise);
  if (!sung) return [];
  const judge = (view: Exercise, scope: 'local' | 'whole'): Violation[] => licensed(() => canonLineFindings(view, sung.context, scope))(view);
  const secondRound = (n: NoteRef): boolean => {
    const { entryIndex, roundCount } = sung.voices[n.voiceIndex] as SungVoice;
    return n.eventIndex >= entryIndex + roundCount;
  };
  const local = judge(only(sung, sung.period + SEAM_BARS * barOfCanon(exercise)), 'local').filter((v) => !v.notes.every(secondRound));
  return toSheet(sung, [...judge(only(sung, sung.period), 'whole'), ...local]);
};

/** A crossing in the first or last bar is an error only where the piece begins or ends. */
export const endlessCrossing = (rule: Rule): Rule => (exercise) => rule(exercise).map((v) => (v.severity === 'error' ? { ...v, severity: 'suggestion' as const } : v));
