/**
 * The rests of a canon. Dubois' imitations rest often (they begin on a rest, stop and enter again, PDF 85-86), with two limits that
 * none of his 38 examples breaks: some voice is always sounding once the canon has begun, and no voice is silent for more than two
 * bars and a half inside its line. The opening rest of the leader is at most a bar.
 */
import type { Exercise } from '../../core';
import { violation } from '../helpers';
import type { NoteRef, Rule } from '../types';
import { barOfCanon, eventStarts, lengthOf } from './clock';
import { canonContext } from './structure';

export const MAX_REST_BARS = 2.5;

interface Silence {
  readonly start: number;
  readonly end: number;
  readonly refs: readonly NoteRef[];
}

/** The silences of a voice: neighbouring rests are one. */
function silences(exercise: Exercise, voiceIndex: number): Silence[] {
  const starts = eventStarts(exercise, voiceIndex);
  const found: { start: number; end: number; refs: NoteRef[] }[] = [];
  (exercise.voices[voiceIndex]?.events ?? []).forEach((event, eventIndex) => {
    if (event.kind !== 'rest') return;
    const start = starts[eventIndex] as number;
    const last = found.at(-1);
    const ref = { voiceIndex, eventIndex };
    if (last && last.end === start) {
      last.end = start + lengthOf(event);
      last.refs.push(ref);
    } else found.push({ start, end: start + lengthOf(event), refs: [ref] });
  });
  return found;
}

/** All the voices are silent together after the first note. */
const generalSilence: Rule = (exercise) => {
  const all = exercise.voices.map((_voice, i) => silences(exercise, i));
  const begins = Math.min(...all.map((voice) => (voice[0]?.start === 0 ? voice[0].end : 0)));
  return (all[0] ?? []).flatMap((own) => {
    // cut the silence of the first voice by those of the others
    let parts: Silence[] = [{ ...own, start: Math.max(own.start, begins) }];
    for (const other of all.slice(1)) {
      parts = parts.flatMap((part) =>
        other.flatMap((s) => {
          const [start, end] = [Math.max(part.start, s.start), Math.min(part.end, s.end)];
          return start < end ? [{ start, end, refs: [...part.refs, ...s.refs] }] : [];
        }),
      );
    }
    return parts.filter((part) => part.start < part.end).map((part) => violation('canonRest', 'error', part.refs, { reason: 'silence' }));
  });
};

/** Too long a silence in what the user writes: the leader, and the free part of a follower. */
const longRest: Rule = (exercise) => {
  const context = canonContext(exercise);
  if (!context) return [];
  const leader = silences(exercise, context.leaderIndex)
    .filter((s) => s.end - s.start > (s.start === 0 ? 1 : MAX_REST_BARS) * barOfCanon(exercise))
    .map((s) => violation('canonRest', 'error', s.refs, { reason: s.start === 0 ? 'opening' : 'long' }));
  const free = context.followers.flatMap((f) =>
    silences(exercise, f.voiceIndex)
      // a free voice (it imitates nothing) enters when it likes
      .filter((s) => s.start > 0 || f.layout.followerEnd > 0)
      .filter((s) => s.end - Math.max(s.start, f.layout.followerEnd) > MAX_REST_BARS * barOfCanon(exercise))
      .map((s) => violation('canonRest', 'error', s.refs, { reason: 'long' })),
  );
  return [...leader, ...free];
};

export const canonRests: Rule = (exercise) => [...generalSilence(exercise), ...longRest(exercise)];
