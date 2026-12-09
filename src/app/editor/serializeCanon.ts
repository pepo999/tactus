/**
 * The canon editor state as plain data for saving, and the way back. Reading is strict, as in `serialize.ts`: anything that
 * is not exactly what the editor could have produced gives undefined, so a damaged slot is dropped and never a crash.
 */
import { canonLayout, deriveFollower, diatonicIndex, duration, leaderNotes, note, rest, type CanonSpec, type Tonality, type VoiceEvent } from '../../core';
import { floridTieAllowed } from '../../rules';
import { generateFollowerCheck, toExercise, type CanonEditorState } from './canon';
import { contentOf, isInt, isObject, tonalityOf, unitsOf, type Data } from './serialize';
import type { Cell, Track } from './model';

export const CANON_FORMAT_VERSION = 1;

export interface SavedCanon {
  readonly version: number;
  readonly spec: CanonSpec;
  readonly tonality: Tonality;
  readonly seed: number;
  readonly leader: Track;
  readonly follower: Track;
  readonly generated: boolean;
  readonly stale: boolean;
}

export function serializeCanon(state: CanonEditorState): SavedCanon {
  return {
    version: CANON_FORMAT_VERSION,
    spec: state.spec,
    tonality: state.tonality,
    seed: state.seed,
    leader: state.leader,
    follower: state.follower,
    generated: state.generated,
    stale: state.stale,
  };
}

function specOf(value: unknown): CanonSpec | undefined {
  if (!isObject(value)) return undefined;
  const { level, interval, transposition, inversion, retrograde, scale, delay, bars, coda } = value;
  if (level !== 'whole' && level !== 'florid') return undefined;
  if (!isInt(interval, -14, 14) || (transposition !== 'real' && transposition !== 'tonal') || typeof retrograde !== 'boolean') return undefined;
  if (scale !== 1 && scale !== 2 && scale !== 0.5) return undefined;
  if (!isInt(delay, 0, 112) || !isInt(bars, 8, 14) || (coda !== 0 && coda !== 1 && coda !== 2)) return undefined;
  let mirror: CanonSpec['inversion'];
  if (inversion !== undefined) {
    if (!isObject(inversion) || (inversion.axis !== 1 && inversion.axis !== 3 && inversion.axis !== 5) || (inversion.register !== 'above' && inversion.register !== 'below')) return undefined;
    mirror = { axis: inversion.axis, register: inversion.register };
  }
  return { level, interval, transposition, ...(mirror ? { inversion: mirror } : {}), retrograde, scale, delay, bars, coda };
}

function trackOf(value: unknown, bars: number): Track | undefined {
  if (!Array.isArray(value) || value.length !== bars) return undefined;
  const track: Cell[][] = [];
  for (const bar of value) {
    if (!Array.isArray(bar) || bar.length === 0) return undefined;
    const cells: Cell[] = [];
    let sum = 0;
    for (const cell of bar) {
      const units = isObject(cell) ? unitsOf(cell.duration) : undefined;
      const content = isObject(cell) ? contentOf(cell.content) : undefined;
      if (units === undefined || ![8, 4, 2, 1].includes(units) || !content) return undefined;
      sum += units;
      cells.push({ duration: duration(units, 8), content });
    }
    if (sum !== 8) return undefined;
    track.push(cells);
  }
  return track;
}

/** The saved structure, cell by cell, against what the layout allows. */
function shapeOk(state: CanonEditorState): boolean {
  const layout = canonLayout(state.spec);
  if (!layout) return false;
  const { spec } = state;
  const lengthOf = (cell: Cell): number => (cell.duration.numerator * 8) / cell.duration.denominator;
  const walk = (track: Track): { cell: Cell; start: number; bar: number; index: number }[] => {
    let start = 0;
    return track.flatMap((cells, bar) =>
      cells.map((cell, index) => {
        const here = { cell, start, bar, index };
        start += lengthOf(cell);
        return here;
      }),
    );
  };
  const leader = walk(state.leader);
  const follower = walk(state.follower);
  for (const { cell, start } of leader) {
    if (cell.content.kind === 'rest') return false;
    if (start < layout.leaderCanonic && start + lengthOf(cell) > layout.leaderCanonic) return false;
    if (spec.level === 'whole' && (lengthOf(cell) !== 8 || (cell.content.kind === 'note' && cell.content.tiedToNext))) return false;
  }
  for (const { cell, start } of follower) {
    const end = start + lengthOf(cell);
    if (start < layout.followerStart && (cell.content.kind !== 'rest' || end > layout.followerStart)) return false;
    if (start >= layout.followerStart && start < layout.followerEnd) {
      if (end > layout.followerEnd || cell.content.kind === 'rest') return false;
      if (!state.generated && cell.content.kind !== 'empty') return false;
      if (state.generated && cell.content.kind === 'empty') return false;
    }
    if (start >= layout.followerEnd && cell.content.kind === 'rest') return false;
    if (start < layout.followerEnd && start + lengthOf(cell) > layout.followerEnd) return false;
    if (spec.level === 'whole' && start >= layout.followerEnd && (cell.content.kind === 'note' && cell.content.tiedToNext)) return false;
  }
  // every tie joins a note to a note of the same pitch, from the last cell of a bar into the next bar, as the tonal fifth species allows
  for (const track of [state.leader, state.follower]) {
    for (const [bar, cells] of track.entries()) {
      for (const [index, cell] of cells.entries()) {
        if (cell.content.kind !== 'note' || !cell.content.tiedToNext) continue;
        const next = track[bar + 1]?.[0];
        if (index !== cells.length - 1 || next?.content.kind !== 'note') return false;
        if (diatonicIndex(next.content.pitch) !== diatonicIndex(cell.content.pitch) || next.content.pitch.alter !== cell.content.pitch.alter) return false;
        const units = lengthOf(cell);
        if (spec.level !== 'florid' || !floridTieAllowed(bar, 8 - units, units, lengthOf(next), spec.bars, 'tonal')) return false;
      }
    }
  }
  return true;
}

/** A follower that is not stale must be exactly the answer to the leader (only the accidentals may differ). */
function followerMatches(state: CanonEditorState): boolean {
  const layout = canonLayout(state.spec);
  if (!layout) return false;
  const events = (track: Track): VoiceEvent[] => track.flat().map((cell) => (cell.content.kind === 'note' ? note(cell.content.pitch, cell.duration, cell.content.tiedToNext) : rest(cell.duration)));
  const leader = leaderNotes(events(state.leader), layout);
  const derived = deriveFollower(leader, state.spec, state.tonality, layout);
  if (!derived.ok) return false;
  const actual = leaderNotes(events(state.follower), { ...layout, leaderCanonic: layout.total });
  const wanted = derived.notes;
  const have = actual.filter((n) => n.start < layout.followerEnd);
  return (
    have.length === wanted.length &&
    have.every((n, i) => {
      const w = wanted[i];
      return w !== undefined && n.start === w.start && n.length === w.length && diatonicIndex(n.pitch) === diatonicIndex(w.pitch);
    })
  );
}

/** The state from saved data, or undefined if the data is not a state the editor could have made. */
export function parseCanon(data: unknown): CanonEditorState | undefined {
  try {
    if (!isObject(data) || (data as Data).version !== CANON_FORMAT_VERSION) return undefined;
    const spec = specOf(data.spec);
    const tonality = tonalityOf(data.tonality);
    if (!spec || !tonality || tonality.kind !== 'key' || !isInt(data.seed, 0, Number.MAX_SAFE_INTEGER)) return undefined;
    if (typeof data.generated !== 'boolean' || typeof data.stale !== 'boolean' || (data.stale && !data.generated)) return undefined;
    const leader = trackOf(data.leader, spec.bars);
    const follower = trackOf(data.follower, spec.bars);
    if (!leader || !follower) return undefined;
    const state: CanonEditorState = { spec, tonality, seed: data.seed, leader, follower, generated: data.generated, stale: data.stale };
    if (!shapeOk(state)) return undefined;
    if (state.generated && !state.stale && !followerMatches(state)) return undefined;
    // the pure functions the screen uses must all work on it
    generateFollowerCheck(state);
    toExercise(state);
    return state;
  } catch {
    return undefined;
  }
}
