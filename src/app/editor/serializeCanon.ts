/**
 * The canon editor state as plain data for saving, and the way back. Reading is strict, as in `serialize.ts`: anything that
 * is not exactly what the editor could have produced gives undefined, so a damaged slot is dropped and never a crash.
 */
import { barLength, CANTUS_PARTS, canonLayoutN, diatonicIndex, duration, isStretchEnd, layoutView, MAX_CODA, type CanonSpec, type FollowerSpec, type Pitch, type Tonality } from '../../core';
import { canonRestFits, canonTieFits } from '../../rules';
import { adoptFollowers, assertUsable, voicesOf, followLeader, toExercise, type CanonEditorState, type ClefChoices } from './canon';
import { contentOf, isInt, isObject, pitchOf, tonalityOf, unitsOf, type Data } from './serialize';
import type { Cell, Track } from './model';

/** Version 1: one follower. Version 2 adds `more` (the other followers) and a longer coda; a two-voice canon is still written as version 1. */
export const CANON_FORMAT_VERSION = 1;
export const CANON_FORMAT_VERSION_MORE = 2;

export interface SavedCanon {
  readonly version: number;
  readonly spec: CanonSpec;
  readonly tonality: Tonality;
  readonly seed: number;
  readonly leader: Track;
  /** The follower as drawn: the derived answer with the user's accidentals, and the free cells. */
  readonly follower: Track;
  /** The other followers, version 2 only. */
  readonly more?: readonly Track[];
  /** The given cantus firmus, a note for each bar; only with `spec.cantus`. */
  readonly cantus?: readonly Pitch[];
  /** The clefs the user changed (display only). */
  readonly clefs?: ClefChoices;
}

export function serializeCanon(state: CanonEditorState): SavedCanon {
  return {
    version: state.more.length > 0 ? CANON_FORMAT_VERSION_MORE : CANON_FORMAT_VERSION,
    ...(state.more.length > 0 ? { more: state.more } : {}),
    ...(state.cantus ? { cantus: state.cantus } : {}),
    ...(state.clefs ? { clefs: state.clefs } : {}),
    spec: state.spec,
    tonality: state.tonality,
    seed: state.seed,
    leader: state.leader,
    follower: state.follower,
  };
}

const CLEF_VOICES = ['leader', 'follower', 'follower2', 'follower3', 'cantus'];
const clefsOk = (value: unknown): value is ClefChoices => isObject(value) && Object.entries(value).every(([voice, clef]) => CLEF_VOICES.includes(voice) && (clef === 'treble' || clef === 'bass'));

function specOf(value: unknown): CanonSpec | undefined {
  if (!isObject(value)) return undefined;
  const { level, interval, transposition, inversion, retrograde, scale, delay, bars, coda } = value;
  // older saves carried a level and a retrograde flag: a semibreve canon or a crab canon no longer exists, a florid one loads
  if (level === 'whole' || retrograde === true) return undefined;
  if (retrograde !== undefined && retrograde !== false && retrograde !== 1 && retrograde !== 2) return undefined;
  if (!isInt(interval, -14, 14) || (transposition !== 'real' && transposition !== 'tonal')) return undefined;
  if (scale !== 1 && scale !== 2 && scale !== 0.5) return undefined;
  if (!isInt(delay, 0, 112) || !isInt(bars, 8, 14) || !isInt(coda, 0, MAX_CODA)) return undefined;
  let mirror: CanonSpec['inversion'];
  if (inversion !== undefined) {
    if (!isObject(inversion) || (inversion.axis !== 1 && inversion.axis !== 3 && inversion.axis !== 5) || (inversion.register !== 'above' && inversion.register !== 'below')) return undefined;
    mirror = { axis: inversion.axis, register: inversion.register };
  }
  let more: FollowerSpec[] | undefined;
  if (value.more !== undefined) {
    if (!Array.isArray(value.more) || value.more.length < 1 || value.more.length > 2) return undefined;
    more = [];
    for (const item of value.more) {
      if (!isObject(item) || !isInt(item.interval, -14, 14) || !isInt(item.delay, 0, 112)) return undefined;
      let own: FollowerSpec['inversion'];
      if (item.inversion !== undefined) {
        const inv = item.inversion;
        if (!isObject(inv) || (inv.axis !== 1 && inv.axis !== 3 && inv.axis !== 5) || (inv.register !== 'above' && inv.register !== 'below')) return undefined;
        own = { axis: inv.axis, register: inv.register };
      }
      more.push({ interval: item.interval, ...(own ? { inversion: own } : {}), delay: item.delay, ...(item.free === true ? { free: true as const } : {}) });
    }
  }
  if (value.infinite !== undefined && value.infinite !== true) return undefined;
  if (value.metre !== undefined && value.metre !== '3/4') return undefined;
  const cantus = CANTUS_PARTS.find((part) => part === value.cantus);
  if (value.cantus !== undefined && !cantus) return undefined;
  return { ...(cantus ? { cantus } : {}), ...(value.modulate === true ? { modulate: true as const } : {}), ...(value.infinite === true ? { infinite: true as const } : {}), ...(value.metre === '3/4' ? { metre: '3/4' as const } : {}), interval, transposition, ...(mirror ? { inversion: mirror } : {}), ...(retrograde === 1 || retrograde === 2 ? { retrograde } : {}), scale, delay, bars, coda, ...(more ? { more } : {}) };
}

/** The length of a cell in eighths; a bar of three also has the dotted crotchet, and no semibreve. */
function lengthIn(value: unknown, barUnits: number): number | undefined {
  if (barUnits === 6 && isObject(value) && value.numerator === 3 && value.denominator === 8) return 3;
  const units = unitsOf(value);
  return units !== undefined && units <= barUnits ? units : undefined;
}

function trackOf(value: unknown, bars: number, barUnits: number): Track | undefined {
  if (!Array.isArray(value) || value.length !== bars) return undefined;
  const track: Cell[][] = [];
  for (const bar of value) {
    if (!Array.isArray(bar) || bar.length === 0) return undefined;
    const cells: Cell[] = [];
    let sum = 0;
    for (const cell of bar) {
      const units = isObject(cell) ? lengthIn(cell.duration, barUnits) : undefined;
      const content = isObject(cell) ? contentOf(cell.content) : undefined;
      if (units === undefined || !content) return undefined;
      sum += units;
      cells.push({ duration: duration(units, 8), content });
    }
    if (sum !== barUnits) return undefined;
    track.push(cells);
  }
  return track;
}

/** The saved structure, cell by cell, against what the layout allows. */
function shapeOk(state: CanonEditorState): boolean {
  const layoutN = canonLayoutN(state.spec);
  if (!layoutN) return false;
  const { spec } = state;
  const barUnits = barLength(spec);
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
  const rhythmBars = spec.infinite ? spec.bars + 1 : spec.bars; // an infinite canon has no last bar
  // a rest never comes just before the last note; an infinite canon has none, and its rests may reach the end of the sheet
  const restOk = (start: number, units: number): boolean => canonRestFits(spec, Math.floor(start / barUnits), start % barUnits, units, rhythmBars) && (spec.infinite === true || start + units < (rhythmBars - 1) * barUnits);
  const leader = walk(state.leader);
  const layout = layoutView(layoutN, 0);
  for (const { cell, start } of leader) {
    if (cell.content.kind === 'rest' && !restOk(start, lengthOf(cell))) return false;
    if (start < layout.leaderCanonic && start + lengthOf(cell) > layout.leaderCanonic) return false;
  }
  const tracks = [state.follower, ...state.more];
  for (const [k, track] of tracks.entries()) for (const { cell, start } of walk(track)) {
    const layout = layoutView(layoutN, k);
    const end = start + lengthOf(cell);
    if (start < layout.followerStart && (cell.content.kind !== 'rest' || end > layout.followerStart)) return false;
    if (start >= layout.followerStart && start < layout.followerEnd) {
      if (end > layout.followerEnd) return false; // that its rests are the leader's is checked with the answer (`adoptFollowers`)
    }
    if (start >= layout.followerEnd && cell.content.kind === 'rest' && !restOk(start, lengthOf(cell))) return false;
    if (start < layout.followerEnd && start + lengthOf(cell) > layout.followerEnd) return false;
  }
  // every tie the user wrote joins a note to a note of the same pitch, from the last cell of a bar into the next bar; the answer's own ties
  // (a long note entering inside a bar) are checked with the answer
  for (const [t, track] of [state.leader, ...tracks].entries()) {
    const from = t === 0 ? 0 : layoutView(layoutN, t - 1).followerEnd;
    let start = 0;
    for (const [bar, cells] of track.entries()) {
      const last = cells[cells.length - 1];
      if (track === state.leader && last?.content.kind === 'note' && last.content.tiedToNext && isStretchEnd(spec, layout.leaderCanonic, (bar + 1) * barUnits)) return false;
      for (const [index, cell] of cells.entries()) {
        const here = start;
        start += lengthOf(cell);
        if (here < from || cell.content.kind !== 'note' || !cell.content.tiedToNext) continue;
        const next = track[bar + 1]?.[0];
        if (index !== cells.length - 1 || next?.content.kind !== 'note') return false;
        if (diatonicIndex(next.content.pitch) !== diatonicIndex(cell.content.pitch) || next.content.pitch.alter !== cell.content.pitch.alter) return false;
        const units = lengthOf(cell);
        if (!canonTieFits(spec, bar, barUnits - units, units, lengthOf(next), rhythmBars)) return false;
      }
    }
  }
  return true;
}

/** The state from saved data, or undefined if the data is not a state the editor could have made. */
export function parseCanon(data: unknown): CanonEditorState | undefined {
  try {
    if (!isObject(data) || ((data as Data).version !== CANON_FORMAT_VERSION && (data as Data).version !== CANON_FORMAT_VERSION_MORE)) return undefined;
    const spec = specOf(data.spec);
    const tonality = tonalityOf(data.tonality);
    if (!spec || !tonality || tonality.kind !== 'key' || !isInt(data.seed, 0, Number.MAX_SAFE_INTEGER)) return undefined;
    const leader = trackOf(data.leader, spec.bars, barLength(spec));
    const follower = trackOf(data.follower, spec.bars, barLength(spec));
    if (!leader || !follower) return undefined;
    const wanted = (spec.more?.length ?? 0);
    const rawMore = data.more === undefined ? [] : data.more;
    if (!Array.isArray(rawMore) || rawMore.length !== wanted || (data.version === CANON_FORMAT_VERSION) !== (wanted === 0)) return undefined;
    const more = rawMore.map((track) => trackOf(track, spec.bars, barLength(spec)));
    if (more.some((track) => !track)) return undefined;
    let cantus: Pitch[] | undefined;
    if (spec.cantus) {
      if (!Array.isArray(data.cantus) || data.cantus.length !== spec.bars) return undefined;
      const pitches = data.cantus.map(pitchOf);
      if (pitches.some((pitch) => !pitch)) return undefined;
      cantus = pitches as Pitch[];
    }
    if (data.clefs !== undefined && !clefsOk(data.clefs)) return undefined;
    const base: CanonEditorState = { ...(data.clefs ? { clefs: data.clefs as ClefChoices } : {}), spec, tonality, seed: data.seed, leader, follower, more: more as Track[], overrides: [], ...(cantus ? { cantus } : {}) };
    if (!shapeOk(base)) return undefined;
    // saves of the time when a button generated the follower: a follower that was never generated or was out of date is derived again
    const old = data.generated === false || data.stale === true;
    const state = old ? followLeader(base) : adoptFollowers(base, [follower, ...(more as Track[])]);
    if (!state) return undefined;
    // the pure functions the screen uses must all work on it
    assertUsable(state);
    toExercise(state);
    return state;
  } catch {
    return undefined;
  }
}
