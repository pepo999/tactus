/**
 * The canon exercise being written (design: docs/canon-design.md, sections 6 and 12). A sibling of `model.ts`, not a
 * generalisation of it: a canon has no given voice. The user writes the leader (cells, as in the florid editor but with no
 * cantus) and the follower is LIVE: after every edit and every change of the options `followLeader` derives the follower's canonic
 * notes from the leader (`deriveFollower`, pure and cheap). The user may change the accidentals of the follower's canonic notes
 * (kept as overrides) and writes the free cells of both voices. Pure and immutable: the screen keeps the undo history.
 */
import {
  canonExerciseN,
  cantusFirmus,
  cantusIndex,
  canonLayoutN,
  canonOrder,
  counterpoint,
  deriveFollower,
  followerCount,
  followerView,
  isStretchEnd,
  layoutView,
  mapTime,
  placeCantus,
  diatonicIndex,
  duration,
  leaderNotes,
  note,
  rest,
  toEvents,
  type Alter,
  type CanonLayout,
  type CanonLayoutN,
  type CanonSpec,
  type CantusPart,
  type Exercise,
  type Pitch,
  type Tonality,
  type TimedPitch,
  type Voice,
  type VoiceEvent,
} from '../../core';
import { generateCantus } from '../../generator/jobs';
import { floridPatternsFor, floridTieAllowed } from '../../rules';
import { clefFor, type Clef, type NotationEvent } from '../notation/model';
import type { NotationGeometry } from '../notation/render';
import { hitTest } from './hit';
import { fillGap, fitsSomePattern, offsetsOf, overwrite, type Piece } from './metre';
import { spellIn, unitsOfCell, type AccidentalChoice, type Cell, type CellContent, type Track } from './model';

export type CanonVoice = 'leader' | 'follower' | 'follower2' | 'follower3';

const FOLLOWER_VOICES: readonly CanonVoice[] = ['follower', 'follower2', 'follower3'];

/** 0 for the first follower, 1 and 2 for the others; -1 for the leader. */
export const followerIndexOf = (voice: CanonVoice): number => FOLLOWER_VOICES.indexOf(voice);

/** Every voice of the setup, the leader first. */
export const voicesOf = (spec: CanonSpec): CanonVoice[] => ['leader', ...FOLLOWER_VOICES.slice(0, followerCount(spec))];

export interface CanonCellRef {
  readonly voice: CanonVoice;
  readonly bar: number;
  readonly cell: number;
}

export interface CanonEditorState {
  readonly spec: CanonSpec;
  readonly tonality: Tonality;
  /** The session seed: the fingerprint of the exercise for the progress, and the generator's seed for a solution. */
  readonly seed: number;
  /** Every bar of the leader; a bar that holds the end of the canonic part is split there. */
  readonly leader: Track;
  /**
   * Every bar of the follower: the entry rests, then the canonic cells (the derived notes with the user's accidentals, and empty
   * cells where there is no answer yet), then the free cells the user writes. Always in step with the leader (`followLeader`).
   */
  readonly follower: Track;
  /** The other followers (the second and third voice answering), when the canon has more than one. */
  readonly more: readonly Track[];
  /** Accidentals the user set on notes of the follower's canonic part, by the start of the note. */
  readonly overrides: readonly AccidentalOverride[];
  /** The given cantus firmus, a note for each bar, already in the register of its voice; only when the setup has one. */
  readonly cantus?: readonly Pitch[];
  /** Why a leader note has no answer (a double accidental, a quaver in a diminution), if any does. */
  readonly issue?: FollowerIssue;
}

/** A pitch the user gave to a derived note; it lasts while the note derived from the leader has the pitch `base`. */
export interface AccidentalOverride {
  /** The follower the note belongs to: 0 or absent for the first. */
  readonly follower?: number;
  /** Start of the follower's note, in eighths. */
  readonly start: number;
  readonly base: Pitch;
  readonly pitch: Pitch;
}

export type FollowerProblem = 'unrepresentable' | 'off-grid';

export interface FollowerIssue {
  readonly error: FollowerProblem;
  /** The leader cells whose answer cannot be written. */
  readonly cells: readonly CanonCellRef[];
}

/** `entry` = the follower's rests before it enters; `canonic` = imitated (leader) or derived (follower); `free` = written by the user. */
export type CanonRegion = 'entry' | 'canonic' | 'free';

const BAR = 8;

// ---------------------------------------------------------------- small helpers

const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const layoutNOf = (state: CanonEditorState): CanonLayoutN => canonLayoutN(state.spec) as CanonLayoutN;

/** The layout seen from the leader and the first follower (the only one of a two-voice canon). */
const layoutOf = (state: CanonEditorState): CanonLayout => layoutView(layoutNOf(state), 0);

/** The layout seen from the leader and the follower `voice` (the first one for the leader). */
const viewOf = (state: CanonEditorState, voice: CanonVoice): CanonLayout => layoutView(layoutNOf(state), Math.max(0, followerIndexOf(voice)));

const trackOf = (state: CanonEditorState, voice: CanonVoice): Track => {
  if (voice === 'leader') return state.leader;
  const k = followerIndexOf(voice);
  return (k === 0 ? state.follower : state.more[k - 1]) ?? [];
};

function withTrack(state: CanonEditorState, voice: CanonVoice, track: Track): CanonEditorState {
  if (voice === 'leader') return { ...state, leader: track };
  const k = followerIndexOf(voice);
  if (k === 0) return { ...state, follower: track };
  return { ...state, more: state.more.map((t, i) => (i === k - 1 ? track : t)) };
}

const emptyCell = (units: number): Cell => ({ duration: duration(units, 8), content: { kind: 'empty' } });

function barsFromCells(cells: readonly Cell[]): Track {
  const bars: Cell[][] = [];
  let fill = 0;
  for (const cell of cells) {
    if (fill === 0) bars.push([]);
    (bars[bars.length - 1] as Cell[]).push(cell);
    fill = (fill + unitsOfCell(cell)) % BAR;
  }
  return bars;
}

function cellOfEvent(event: VoiceEvent): Cell {
  const units = (event.duration.numerator * 8) / event.duration.denominator;
  if (!Number.isInteger(units)) throw new RangeError('A canon cell is a whole number of eighths');
  const content: CellContent = event.kind === 'note' ? { kind: 'note', pitch: event.pitch, tiedToNext: event.tiedToNext } : { kind: 'rest' };
  return { duration: duration(units, 8), content };
}

function eventOf(cell: Cell, emptyAsRest: boolean): VoiceEvent | undefined {
  const { content } = cell;
  if (content.kind === 'note') return note(content.pitch, cell.duration, content.tiedToNext);
  if (content.kind === 'rest' || emptyAsRest) return rest(cell.duration);
  return undefined;
}

interface Located {
  readonly ref: CanonCellRef;
  readonly cell: Cell;
  readonly start: number;
}

function flat(state: CanonEditorState, voice: CanonVoice): Located[] {
  const out: Located[] = [];
  let start = 0;
  trackOf(state, voice).forEach((cells, bar) =>
    cells.forEach((cell, index) => {
      out.push({ ref: { voice, bar, cell: index }, cell, start });
      start += unitsOfCell(cell);
    }),
  );
  return out;
}

function locate(state: CanonEditorState, ref: CanonCellRef): Located | undefined {
  const cell = trackOf(state, ref.voice)[ref.bar]?.[ref.cell];
  if (!cell) return undefined;
  return flat(state, ref.voice).find((l) => l.ref.bar === ref.bar && l.ref.cell === ref.cell);
}

export function cellAt(state: CanonEditorState, ref: CanonCellRef): Cell | undefined {
  return trackOf(state, ref.voice)[ref.bar]?.[ref.cell];
}

/** The index of the cell among all the cells of its voice, which is also the index of its event. */
export function eventIndexOf(state: CanonEditorState, ref: CanonCellRef): number {
  const track = trackOf(state, ref.voice);
  let index = ref.cell;
  for (let bar = 0; bar < ref.bar; bar++) index += track[bar]?.length ?? 0;
  return index;
}

export function refOfEventIndex(state: CanonEditorState, voice: CanonVoice, eventIndex: number): CanonCellRef | undefined {
  return flat(state, voice)[eventIndex]?.ref;
}

const piecesOf = (cells: readonly Cell[]): Piece<CellContent>[] =>
  cells.map((cell) => ({ units: unitsOfCell(cell), value: cell.content.kind === 'empty' ? undefined : cell.content }));

const fromPieces = (pieces: readonly Piece<CellContent>[]): Cell[] =>
  pieces.map((piece) => ({ duration: duration(piece.units, 8), content: piece.value ?? { kind: 'empty' } }));

/** Splits the empty pieces that cross `cut` (an offset in the window), so no cell lies across the end of a canonic part. */
function splitAtCut(pieces: readonly Piece<CellContent>[], cut: number | undefined): Piece<CellContent>[] {
  if (cut === undefined) return [...pieces];
  const result: Piece<CellContent>[] = [];
  let at = 0;
  for (const piece of pieces) {
    const end = at + piece.units;
    if (piece.value === undefined && at < cut && cut < end) {
      for (const units of fillGap(at, cut)) result.push({ units, value: undefined });
      for (const units of fillGap(cut, end)) result.push({ units, value: undefined });
    } else result.push(piece);
    at = end;
  }
  return result;
}

// ---------------------------------------------------------------- creating

/** The leader's empty bars: one semibreve cell each, split where the canonic part ends inside a bar. */
function emptyLeader(spec: CanonSpec, layout: CanonLayout): Track {
  return Array.from({ length: spec.bars }, (_, bar) => {
    const cut = layout.leaderCanonic - bar * BAR;
    return (cut > 0 && cut < BAR ? [...fillGap(0, cut), ...fillGap(cut, BAR)] : [BAR]).map(emptyCell);
  });
}

/** The follower's empty free cells: a half bar when the canonic part ends inside a bar, then semibreve bars. */
function followerFree(spec: CanonSpec, layout: CanonLayout): Cell[] {
  return fillGap(layout.followerEnd, spec.bars * BAR).map(emptyCell);
}

/** The follower tracks after the first: entry rests, empty canonic cells, empty free cells. */
function emptyMore(spec: CanonSpec, layoutN: CanonLayoutN): Track[] {
  return layoutN.followers.slice(1).map((_, i) => {
    const layout = layoutView(layoutN, i + 1);
    return barsFromCells([...followerHead(layout, []), ...followerFree(spec, layout)]);
  });
}

// ---------------------------------------------------------------- the given cantus firmus

const PART_INDEX: Readonly<Record<CantusPart, number>> = { soprano: 0, alto: 1, tenor: 2, bass: 3 };

/** The melody moved by octaves to the register of the singer. */
function placed(pitches: readonly Pitch[], part: CantusPart, tonality: Tonality): Pitch[] {
  const alone: Exercise = { tonality, voices: [cantusFirmus(pitches.map((p) => note(p, duration(1, 1))))], source: { kind: 'generated', seed: 0 } };
  return placeCantus(alone, 4, PART_INDEX[part]).voices[0]!.events.flatMap((event) => (event.kind === 'note' ? [event.pitch] : []));
}

/** A cantus firmus for the setup (a note for each bar, the same for the same seed), or `undefined` when the setup has none. */
export function cantusFor(spec: CanonSpec, tonality: Tonality, seed: number): Pitch[] | undefined {
  if (!spec.cantus) return undefined;
  const made = generateCantus(tonality, spec.bars, seed, 'tonal');
  return placed(made.voices[0]!.events.flatMap((event) => (event.kind === 'note' ? [event.pitch] : [])), spec.cantus, tonality);
}

/** Another cantus firmus under the same canon: the leader stays. */
export function newCantusFirmus(state: CanonEditorState, seed: number): CanonEditorState {
  const cantus = cantusFor(state.spec, state.tonality, seed);
  return cantus ? { ...state, seed, cantus } : state;
}

/** The given voice as events, a semibreve for each bar. */
export function cantusEvents(state: CanonEditorState): VoiceEvent[] {
  return (state.cantus ?? []).map((pitch) => note(pitch, duration(1, 1)));
}

/** A new empty exercise, or `undefined` when the setup has no layout. */
export function newCanonState(spec: CanonSpec, tonality: Tonality, seed: number): CanonEditorState | undefined {
  const layoutN = canonLayoutN(spec);
  if (!layoutN) return undefined;
  const layout = layoutView(layoutN, 0);
  const cantus = cantusFor(spec, tonality, seed);
  return {
    spec,
    tonality,
    seed,
    ...(cantus ? { cantus } : {}),
    leader: emptyLeader(spec, layout),
    follower: barsFromCells([...followerHead(layout, []), ...followerFree(spec, layout)]),
    more: emptyMore(spec, layoutN),
    overrides: [],
  };
}

// ---------------------------------------------------------------- regions

export function regionOf(state: CanonEditorState, ref: CanonCellRef): CanonRegion | undefined {
  const located = locate(state, ref);
  if (!located) return undefined;
  const layout = viewOf(state, ref.voice);
  if (ref.voice === 'leader') return located.start < layout.leaderCanonic ? 'canonic' : 'free';
  if (located.start < layout.followerStart) return 'entry';
  return located.start < layout.followerEnd ? 'canonic' : 'free';
}

/** The cells the user writes: every cell of the leader and the follower's free cells. */
export function isWritable(state: CanonEditorState, ref: CanonCellRef): boolean {
  if (!cellAt(state, ref)) return false;
  return ref.voice === 'leader' || regionOf(state, ref) === 'free';
}

/** A note of the follower's canonic part whose accidental can be changed. */
function isAlterable(state: CanonEditorState, ref: CanonCellRef): boolean {
  return ref.voice !== 'leader' && regionOf(state, ref) === 'canonic' && cellAt(state, ref)?.content.kind === 'note';
}

// ---------------------------------------------------------------- the live follower

const samePitch = (a: Pitch, b: Pitch): boolean => a.step === b.step && a.alter === b.alter && a.octave === b.octave;

interface Answer {
  readonly notes: readonly TimedPitch[];
  readonly issue?: FollowerIssue;
}

/**
 * The follower's canonic notes for the leader as written so far: only the answers whose leader note exists; an inversion
 * has none until the leader's first note is written. A leader note whose answer would need a double accidental, or fall off the eighth grid, has no answer and is reported.
 */
function answerTo(state: CanonEditorState, k = 0): Answer {
  const { tonality } = state;
  const spec = followerView(state.spec, k);
  const layout = layoutView(layoutNOf(state), k);
  const leader = flat(state, 'leader');
  const timed = leaderNotes(leader.map((l) => eventOf(l.cell, true) as VoiceEvent), layout);
  const refOf = (item: TimedPitch): CanonCellRef[] => leader.filter((l) => l.start === item.start).map((l) => l.ref);
  const offGrid = timed.filter((item) => {
    const time = mapTime(spec, item.start, item.length);
    return !Number.isInteger(time.start) || !Number.isInteger(time.length);
  });
  let usable = timed.filter((item) => !offGrid.includes(item));
  const unrepresentable: TimedPitch[] = [];
  let derived: ReturnType<typeof deriveFollower> = { ok: true, notes: [] };
  while (usable.length > 0) {
    derived = deriveFollower(usable, spec, tonality, layout);
    if (derived.ok) break;
    const drop = new Set(derived.unrepresentable);
    unrepresentable.push(...usable.filter((_, index) => drop.has(index)));
    usable = usable.filter((_, index) => !drop.has(index));
  }
  const missing = [...unrepresentable, ...offGrid];
  const issue: FollowerIssue | undefined =
    missing.length > 0 ? { error: unrepresentable.length > 0 ? 'unrepresentable' : 'off-grid', cells: (unrepresentable.length > 0 ? unrepresentable : offGrid).flatMap(refOf) } : undefined;
  // an inversion hangs on the leader's first note: without it (or without an answer to it) there is nothing to show
  if (spec.inversion && (usable[0]?.start !== 0 || missing.some((item) => item.start === 0))) return { notes: [], ...(issue ? { issue } : {}) };
  return { notes: derived.ok ? derived.notes : [], ...(issue ? { issue } : {}) };
}

/** The follower's cells up to the end of its canonic part: the entry rests, the answers, empty cells in the gaps. */
function followerHead(layout: CanonLayout, notes: readonly TimedPitch[]): Cell[] {
  const cells: Cell[] = fillGap(0, layout.followerStart).map((units): Cell => ({ duration: duration(units, 8), content: { kind: 'rest' } }));
  let time = layout.followerStart;
  for (const item of [...notes].sort((a, b) => a.start - b.start)) {
    for (const units of fillGap(time, item.start)) cells.push(emptyCell(units));
    cells.push(...toEvents([item], item.start, item.start + item.length).map(cellOfEvent));
    time = item.start + item.length;
  }
  for (const units of fillGap(time, layout.followerEnd)) cells.push(emptyCell(units));
  return cells;
}

/**
 * Makes the follower follow the leader: the canonic part is derived again, the user's accidentals stay on the notes whose
 * derived pitch is unchanged (the others are dropped), the free cells are left as they are.
 */
export function followLeader(state: CanonEditorState): CanonEditorState {
  const layoutN = layoutNOf(state);
  const kept: AccidentalOverride[] = [];
  const tracks: Track[] = [];
  let issue: FollowerIssue | undefined;
  voicesOf(state.spec).slice(1).forEach((voice, k) => {
    const layout = layoutView(layoutN, k);
    const answer = answerTo(state, k);
    issue ??= answer.issue;
    const shown = answer.notes.map((item): TimedPitch => {
      const override = state.overrides.find((o) => (o.follower ?? 0) === k && o.start === item.start && samePitch(o.base, item.pitch));
      if (!override) return item;
      kept.push(override);
      return { ...item, pitch: override.pitch };
    });
    const free = flat(state, voice).filter((l) => l.start >= layout.followerEnd).map((l) => l.cell);
    tracks.push(barsFromCells([...followerHead(layout, shown), ...free]));
  });
  const { issue: _old, ...rest } = state;
  return { ...rest, follower: tracks[0] as Track, more: tracks.slice(1), overrides: kept, ...(issue ? { issue } : {}) };
}

// ---------------------------------------------------------------- tied chains and pitches

function chainOf(state: CanonEditorState, ref: CanonCellRef): CanonCellRef[] {
  const all = flat(state, ref.voice);
  let index = all.findIndex((l) => l.ref.bar === ref.bar && l.ref.cell === ref.cell);
  if (index < 0) return [ref];
  const tiedAt = (i: number): boolean => {
    const content = all[i]?.cell.content;
    return content?.kind === 'note' && content.tiedToNext;
  };
  let from = index;
  while (from > 0 && tiedAt(from - 1)) from--;
  let to = index;
  while (to < all.length - 1 && tiedAt(to)) to++;
  index = from;
  return all.slice(index, to + 1).map((l) => l.ref);
}

function replaceCell(state: CanonEditorState, ref: CanonCellRef, content: CellContent): CanonEditorState {
  return withTrack(
    state,
    ref.voice,
    trackOf(state, ref.voice).map((cells, bar) => (bar === ref.bar ? cells.map((cell, index) => (index === ref.cell ? { ...cell, content } : cell)) : cells)),
  );
}

function setChainPitch(state: CanonEditorState, ref: CanonCellRef, pitch: Pitch): CanonEditorState {
  return chainOf(state, ref).reduce((current, link) => {
    const content = cellAt(current, link)?.content;
    return replaceCell(current, link, { kind: 'note', pitch, tiedToNext: content?.kind === 'note' ? content.tiedToNext : false });
  }, state);
}

// ---------------------------------------------------------------- bar windows and florid values

/** The offset in the bar from which the voice's cells are the user's, or `undefined` for a bar that is all locked. */
function windowStart(state: CanonEditorState, voice: CanonVoice, bar: number): number | undefined {
  if (voice === 'leader') return 0;
  const end = viewOf(state, voice).followerEnd;
  return end >= (bar + 1) * BAR ? undefined : Math.max(0, end - bar * BAR);
}

/** The offset inside the bar where the leader's canonic part ends, when it ends inside the bar. */
function leaderCut(state: CanonEditorState, bar: number): number | undefined {
  const cut = layoutOf(state).leaderCanonic - bar * BAR;
  return cut > 0 && cut < BAR ? cut : undefined;
}

const HALF_PATTERNS: readonly (readonly number[])[] = [[4], [2, 2], [2, 1, 1]];

function patternsFor(spec: CanonSpec, layout: CanonLayout, voice: CanonVoice, bar: number, from: number): number[][] {
  if (from === 0) {
    const all = floridPatternsFor(bar, spec.bars, 'tonal').map((pattern) => pattern.split(',').map(Number));
    const cut = voice === 'leader' ? layout.leaderCanonic - bar * BAR : 0;
    if (cut <= 0 || cut >= BAR) return all;
    return all.filter((pattern) => {
      let at = 0;
      return pattern.some((units) => {
        at += units;
        return at === cut;
      });
    });
  }
  if (from === 4) return (bar === spec.bars - 1 ? [[4]] : HALF_PATTERNS).map((pattern) => [...pattern]);
  return [];
}

/**
 * The florid editing step: puts `content` of length `units` where the cell is. Undefined when the bar could no longer be
 * completed into an allowed pattern, or a note would cross the end of the canonic part.
 */
function rewrite(state: CanonEditorState, ref: CanonCellRef, units: number, content: CellContent): CanonEditorState | undefined {
  if (!isWritable(state, ref)) return undefined;
  const from = windowStart(state, ref.voice, ref.bar);
  const cells = trackOf(state, ref.voice)[ref.bar];
  if (from === undefined || !cells) return undefined;
  const starts = offsetsOf(piecesOf(cells));
  const prefix = starts.filter((start) => start < from).length;
  const index = ref.cell - prefix;
  if (index < 0) return undefined;
  const pieces = overwrite(piecesOf(cells.slice(prefix)), index, units, content, BAR - from);
  if (!pieces) return undefined;
  if (!fitsSomePattern(pieces, patternsFor(state.spec, layoutOf(state), ref.voice, ref.bar, from))) return undefined;
  const cut = ref.voice === 'leader' ? leaderCut(state, ref.bar) : undefined;
  const bar = [...cells.slice(0, prefix), ...fromPieces(splitAtCut(pieces, cut))];
  const changed = withTrack(state, ref.voice, trackOf(state, ref.voice).map((b, i) => (i === ref.bar ? bar : b)));
  return keepTiesValid(changed, ref.voice, ref.bar);
}

/** A tie into a bar needs a note there that the tie rule allows: otherwise it is cut. */
function keepTiesValid(state: CanonEditorState, voice: CanonVoice, bar: number): CanonEditorState {
  const track = trackOf(state, voice);
  const before = track[bar - 1];
  const last = before?.[before.length - 1];
  const first = track[bar]?.[0];
  if (!before || !last || last.content.kind !== 'note' || !last.content.tiedToNext) return state;
  const lastUnits = unitsOfCell(last);
  const stillThere = first?.content.kind === 'note';
  if (stillThere && floridTieAllowed(bar - 1, BAR - lastUnits, lastUnits, unitsOfCell(first as Cell), state.spec.bars, 'tonal')) return state;
  return replaceCell(state, { voice, bar: bar - 1, cell: before.length - 1 }, { ...last.content, tiedToNext: false });
}

// ---------------------------------------------------------------- editing

/**
 * Writes a note in a cell. An empty cell takes a note of the value `units`, or, if that value is not
 * possible there, the length of the empty cell or the longest value that is. A note already there just moves (a tied note
 * with its tie). Only the user's cells: not the follower's canonic part.
 */
export function placeNote(state: CanonEditorState, ref: CanonCellRef, diatonic: number, units?: number): CanonEditorState {
  const cell = cellAt(state, ref);
  if (!cell || !isWritable(state, ref)) return state;
  const pitch = spellIn(state.tonality, diatonic);
  if (cell.content.kind === 'note') return followLeader(setChainPitch(state, ref, pitch));
  const content: CellContent = { kind: 'note', pitch, tiedToNext: false };
  for (const value of [units ?? unitsOfCell(cell), unitsOfCell(cell), 8, 4, 2, 1]) {
    const changed = rewrite(state, ref, value, content);
    if (changed) return followLeader(changed);
  }
  return state;
}

export const placeNoteWithValue = placeNote;

/** Moves a note one step up (1) or down (-1). */
export function shiftNote(state: CanonEditorState, ref: CanonCellRef, delta: 1 | -1): CanonEditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note' || !isWritable(state, ref)) return state;
  return followLeader(setChainPitch(state, ref, spellIn(state.tonality, diatonicIndex(content.pitch) + delta)));
}

/**
 * Sharp and flat switch between the sign and the note the key gives, natural makes the note natural. On a writable cell
 * it is the user's note; on a canonic note of the follower it changes that answer note (a remark of the check, not a fault).
 */
export function setAccidental(state: CanonEditorState, ref: CanonCellRef, choice: AccidentalChoice): CanonEditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note') return state;
  const alterable = isAlterable(state, ref);
  if (!alterable && !isWritable(state, ref)) return state;
  const normal = spellIn(state.tonality, diatonicIndex(content.pitch)).alter;
  const alter: Alter = choice === 'natural' ? 0 : choice === 'sharp' ? (content.pitch.alter === 1 ? normal : 1) : content.pitch.alter === -1 ? normal : -1;
  const pitch = { ...content.pitch, alter };
  const changed = setChainPitch(state, ref, pitch);
  if (!alterable) return followLeader(changed);
  // a derived note: the change is an override, dropped again when the note gets back the pitch it was derived with
  const first = chainOf(state, ref)[0] as CanonCellRef;
  const start = (locate(state, first) as Located).start;
  const old = state.overrides.find((o) => o.start === start);
  const base = old?.base ?? content.pitch;
  const others = state.overrides.filter((o) => o.start !== start);
  return { ...changed, overrides: samePitch(pitch, base) ? others : [...others, { start, base, pitch }] };
}

export const setAlteration = setAccidental;

/** Empties a cell (a tie into it is cut); the empty time becomes plain cells again. */
export function clearCell(state: CanonEditorState, ref: CanonCellRef): CanonEditorState {
  if (!isWritable(state, ref)) return state;
  const all = flat(state, ref.voice);
  const at = all.findIndex((l) => l.ref.bar === ref.bar && l.ref.cell === ref.cell);
  const before = all[at - 1];
  const beforeContent = before?.cell.content;
  const cut =
    before && beforeContent?.kind === 'note' && beforeContent.tiedToNext ? replaceCell(state, before.ref, { ...beforeContent, tiedToNext: false }) : state;
  const cleared = replaceCell(cut, ref, { kind: 'empty' });
  const from = windowStart(state, ref.voice, ref.bar) as number;
  const cells = trackOf(cleared, ref.voice)[ref.bar] as Cell[];
  const prefix = offsetsOf(piecesOf(cells)).filter((start) => start < from).length;
  const gap = overwriteFree(piecesOf(cells.slice(prefix)), BAR - from);
  const bar = [...cells.slice(0, prefix), ...fromPieces(splitAtCut(gap, ref.voice === 'leader' ? leaderCut(state, ref.bar) : undefined))];
  return followLeader(withTrack(cleared, ref.voice, trackOf(cleared, ref.voice).map((b, i) => (i === ref.bar ? bar : b))));
}

/** Merges neighbouring empty pieces and cuts the empty time into plain values again. */
function overwriteFree(pieces: readonly Piece<CellContent>[], length: number): Piece<CellContent>[] {
  const result: Piece<CellContent>[] = [];
  let at = 0;
  let gap: number | undefined;
  const close = (): void => {
    if (gap !== undefined) for (const units of fillGap(gap, at)) result.push({ units, value: undefined });
    gap = undefined;
  };
  for (const piece of pieces) {
    if (piece.value === undefined) gap ??= at;
    else {
      close();
      result.push(piece);
    }
    at += piece.units;
  }
  close();
  if (at !== length) throw new RangeError('The pieces do not fill the window');
  return result;
}

/** A tie joins the last cell of a bar (a weak-half minim or the fourth crotchet) to the first of the next, as in the tonal fifth species. */
export function canTie(state: CanonEditorState, ref: CanonCellRef): boolean {
  const cell = cellAt(state, ref);
  if (!cell || cell.content.kind !== 'note' || !isWritable(state, ref)) return false;
  if (cell.content.tiedToNext) return true; // an existing tie can always be removed
  const track = trackOf(state, ref.voice);
  if (ref.cell !== (track[ref.bar]?.length ?? 0) - 1) return false;
  const next = track[ref.bar + 1]?.[0];
  if (!next) return false;
  const units = unitsOfCell(cell);
  const start = (locate(state, ref) as Located).start;
  const end = (ref.bar + 1) * BAR;
  if (ref.voice === 'leader') {
    const cutAt = layoutOf(state).leaderCanonic;
    if (start < cutAt && cutAt < end + unitsOfCell(next)) return false; // a note never crosses the end of the canonic part
    if (isStretchEnd(state.spec, cutAt, end)) return false; // nor from one retrograde stretch into the next
  }
  const bars = state.spec.bars;
  if (next.content.kind === 'note') return floridTieAllowed(ref.bar, BAR - units, units, unitsOfCell(next), bars, 'tonal');
  const nextRef: CanonCellRef = { voice: ref.voice, bar: ref.bar + 1, cell: 0 };
  return (
    next.content.kind === 'empty' &&
    floridTieAllowed(ref.bar, BAR - units, units, units, bars, 'tonal') &&
    rewrite(state, nextRef, units, { kind: 'note', pitch: cell.content.pitch, tiedToNext: false }) !== undefined
  );
}

/** Adds the tie (the next cell takes the same note) or removes it (the next note stays). */
export function toggleTie(state: CanonEditorState, ref: CanonCellRef): CanonEditorState {
  const cell = cellAt(state, ref);
  if (cell?.content.kind !== 'note' || !canTie(state, ref)) return state;
  const content = cell.content;
  if (content.tiedToNext) return followLeader(replaceCell(state, ref, { ...content, tiedToNext: false }));
  const nextRef: CanonCellRef = { voice: ref.voice, bar: ref.bar + 1, cell: 0 };
  let prepared = state;
  if (cellAt(state, nextRef)?.content.kind === 'empty') {
    prepared = rewrite(state, nextRef, unitsOfCell(cell), { kind: 'note', pitch: content.pitch, tiedToNext: false }) ?? state;
  }
  const tied = replaceCell(prepared, ref, { ...content, tiedToNext: true });
  return followLeader(setChainPitch(tied, nextRef, content.pitch));
}

/** Whether a note or an empty cell can take this value now. */
export function canSetValue(state: CanonEditorState, ref: CanonCellRef, units: number): boolean {
  const content = cellAt(state, ref)?.content;
  if (!content || !isWritable(state, ref) || content.kind === 'rest') return false;
  if (content.kind === 'note' && content.tiedToNext) return false; // untie first
  const probe: CellContent = content.kind === 'empty' ? { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: false } : content;
  const changed = rewrite(state, ref, units, probe);
  // a note tied from the bar before may change length only if that tie can stay with the new one
  return changed !== undefined && (content.kind !== 'note' || chainOf(state, ref).length === 1 || chainOf(changed, ref).length > 1);
}

/** Gives a note another length; an empty cell is not changed. */
export function setValue(state: CanonEditorState, ref: CanonCellRef, units: number): CanonEditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note' || !canSetValue(state, ref, units)) return state;
  const changed = rewrite(state, ref, units, { ...content, tiedToNext: false });
  return changed ? followLeader(changed) : state;
}

/** The next empty cell after `ref` in the same voice, or the first one if there is none after it. */
export function nextEmptyCell(state: CanonEditorState, ref: CanonCellRef): CanonCellRef | undefined {
  const all = flat(state, ref.voice).filter((l) => isWritable(state, l.ref) && l.cell.content.kind === 'empty');
  const here = locate(state, ref)?.start ?? 0;
  return (all.find((l) => l.start > here) ?? all[0])?.ref;
}

/** What the toolbar may offer for the selected cell. */
export interface CanonToolbar {
  readonly pitch: boolean;
  readonly accidental: boolean;
  readonly tie: boolean;
  readonly value: boolean;
  readonly clear: boolean;
}

export function toolbarFor(state: CanonEditorState, ref: CanonCellRef | undefined): CanonToolbar {
  const none = { pitch: false, accidental: false, tie: false, value: false, clear: false };
  const cell = ref && cellAt(state, ref);
  if (!ref || !cell) return none;
  if (isAlterable(state, ref)) return { ...none, accidental: true };
  if (!isWritable(state, ref)) return none;
  const isNote = cell.content.kind === 'note';
  return { pitch: isNote, accidental: isNote, tie: canTie(state, ref), value: true, clear: cell.content.kind !== 'empty' };
}

/** Runs every pure function of the screen on the state, so a state that cannot be used throws (used when reading saved data). */
export function assertUsable(state: CanonEditorState): void {
  for (const voice of voicesOf(state.spec)) canonNotationEvents(state, voice);
  playbackVoices(state, false);
  boundaryMarks(state);
  canonClefs(state);
}

/**
 * A state whose followers are the saved ones, when each saved canonic part is exactly the answer to the leader (the accidentals
 * may differ: they become overrides) and the free cells are the saved ones; `undefined` otherwise.
 */
export function adoptFollowers(state: CanonEditorState, saved: readonly Track[]): CanonEditorState | undefined {
  const voices = voicesOf(state.spec).slice(1);
  if (saved.length !== voices.length) return undefined;
  const layoutN = layoutNOf(state);
  const withSaved: CanonEditorState = { ...state, follower: saved[0] as Track, more: saved.slice(1), overrides: [] };
  const plain = followLeader(withSaved);
  const overrides: AccidentalOverride[] = [];
  for (const [k, voice] of voices.entries()) {
    const layout = layoutView(layoutN, k);
    const want = flat(plain, voice).filter((l) => l.start < layout.followerEnd);
    const have = flat(withSaved, voice).filter((l) => l.start < layout.followerEnd);
    if (want.length !== have.length) return undefined;
    let chain: number | undefined;
    for (const [index, w] of want.entries()) {
      const h = have[index] as Located;
      if (w.start !== h.start || w.cell.content.kind !== h.cell.content.kind) return undefined;
      const before = want[index - 1]?.cell.content;
      if (!(before?.kind === 'note' && before.tiedToNext)) chain = w.start;
      if (w.cell.content.kind === 'note' && h.cell.content.kind === 'note' && !samePitch(w.cell.content.pitch, h.cell.content.pitch)) {
        if (diatonicIndex(w.cell.content.pitch) !== diatonicIndex(h.cell.content.pitch)) return undefined;
        if (!overrides.some((o) => (o.follower ?? 0) === k && o.start === chain)) {
          overrides.push({ ...(k > 0 ? { follower: k } : {}), start: chain as number, base: w.cell.content.pitch, pitch: h.cell.content.pitch });
        }
      }
    }
  }
  const result = followLeader({ ...withSaved, overrides });
  const same = (a: Cell, b: Cell): boolean =>
    unitsOfCell(a) === unitsOfCell(b) &&
    a.content.kind === b.content.kind &&
    (a.content.kind !== 'note' || (b.content.kind === 'note' && a.content.tiedToNext === b.content.tiedToNext && samePitch(a.content.pitch, b.content.pitch)));
  for (const voice of voices) {
    const got = flat(result, voice);
    const all = flat(withSaved, voice);
    if (got.length !== all.length || !got.every((l, index) => same(l.cell, (all[index] as Located).cell))) return undefined;
  }
  return result;
}

/** One follower: `adoptFollowers` for a two-voice canon. */
export const adoptFollower = (state: CanonEditorState, saved: Track): CanonEditorState | undefined => adoptFollowers(state, [saved]);

// ---------------------------------------------------------------- results

export function isComplete(state: CanonEditorState): boolean {
  return voicesOf(state.spec).every((voice) => flat(state, voice).every((l) => l.cell.content.kind !== 'empty'));
}

export function filledCount(state: CanonEditorState): number {
  return voicesOf(state.spec).reduce((sum, voice) => sum + flat(state, voice).filter((l) => l.cell.content.kind !== 'empty').length, 0);
}

/** Whether "Correggi" may be pressed: every cell is written and every leader note has its answer. */
export function canCheck(state: CanonEditorState): boolean {
  return state.issue === undefined && isComplete(state);
}

function eventsOf(state: CanonEditorState, voice: CanonVoice, emptyAsRest: boolean): VoiceEvent[] | undefined {
  const events = flat(state, voice).map((l) => eventOf(l.cell, emptyAsRest));
  return events.every((e) => e !== undefined) ? (events as VoiceEvent[]) : undefined;
}

/** The checkable exercise, when `canCheck`. */
export function toExercise(state: CanonEditorState): Exercise | undefined {
  if (!canCheck(state)) return undefined;
  const leader = eventsOf(state, 'leader', false);
  const followers = voicesOf(state.spec).slice(1).map((voice) => eventsOf(state, voice, false));
  if (!leader || followers.some((f) => !f)) return undefined;
  return canonExerciseN(state.spec, state.tonality, leader, followers as VoiceEvent[][], { kind: 'generated', seed: state.seed }, state.spec.cantus ? cantusEvents(state) : undefined);
}

/** The staff (0 = the higher voice, as in the exercise) of a voice, and the other way round. */
export function staffOfVoice(spec: CanonSpec, voice: CanonVoice): number {
  const order = canonOrder(spec);
  return voice === 'leader' ? order.leader : (order.followers[followerIndexOf(voice)] as number);
}

/** The voice written on a staff, or `undefined` for the staff of the given cantus firmus. */
export function voiceOfStaff(spec: CanonSpec, staff: number): CanonVoice | undefined {
  return voicesOf(spec).find((voice) => staffOfVoice(spec, voice) === staff);
}

/** The voices to play, higher first: empty cells are silent. `indexes` are all of them, or the leader only. */
export function playbackVoices(state: CanonEditorState, leaderOnly: boolean): { voices: Voice[]; indexes: number[] } {
  const all = voicesOf(state.spec);
  const given = cantusIndex(state.spec);
  const voices = new Array<Voice>(all.length + (given === undefined ? 0 : 1));
  for (const voice of all) voices[staffOfVoice(state.spec, voice)] = counterpoint(5, eventsOf(state, voice, true) as VoiceEvent[]);
  if (given !== undefined) voices[given] = cantusFirmus(cantusEvents(state));
  return { voices, indexes: leaderOnly ? [staffOfVoice(state.spec, 'leader')] : voices.map((_, i) => i) };
}

// ---------------------------------------------------------------- for the notation and the taps

/** A voice as the notation shows it: empty cells are placeholders. */
export function canonNotationEvents(state: CanonEditorState, voice: CanonVoice): NotationEvent[] {
  return flat(state, voice).map((l): NotationEvent => eventOf(l.cell, false) ?? { kind: 'ghost', duration: l.cell.duration });
}

export interface CanonClefs {
  readonly leader: Clef;
  readonly follower: Clef;
  /** The clefs of the second and third voice answering, when there are any. */
  readonly more: readonly Clef[];
  /** The clef of the given voice, by its register. */
  readonly cantus?: Clef;
}

/** Each staff by its notes; an empty follower is in bass when it is an octave or more below the leader. */
export function canonClefs(state: CanonEditorState): CanonClefs {
  const leader = clefFor(canonNotationEvents(state, 'leader'));
  const followerEvents = canonNotationEvents(state, 'follower');
  const hasNotes = followerEvents.some((e) => e.kind === 'note');
  const below = !state.spec.inversion && state.spec.interval <= -7;
  const more = voicesOf(state.spec).slice(2).map((voice, i): Clef => {
    const events = canonNotationEvents(state, voice);
    const extra = state.spec.more?.[i];
    const low = !!extra && !extra.inversion && extra.interval <= -7;
    return events.some((e) => e.kind === 'note') ? clefFor(events) : low ? 'bass' : leader;
  });
  const part = state.spec.cantus;
  const cantus: Clef | undefined = part ? (part === 'soprano' || part === 'alto' ? 'treble' : 'bass') : undefined;
  return { leader, follower: hasNotes ? clefFor(followerEvents) : below ? 'bass' : leader, more, ...(cantus ? { cantus } : {}) };
}

export interface BoundaryMark {
  /** In eighths from the start. */
  readonly time: number;
  readonly bar: number;
  readonly offset: number;
  /** The cell that starts there, to put the marker at; none at the end of the piece. */
  readonly cell?: CanonCellRef;
}

export interface CanonBoundaries {
  /** Where the leader's canonic part ends. */
  readonly leaderEnd: BoundaryMark;
  /** Where the follower enters. */
  readonly followerStart: BoundaryMark;
  /** Where the follower's canonic part ends. */
  readonly followerEnd: BoundaryMark;
  /** The same for the second and third voice answering. */
  readonly more: readonly { readonly voice: CanonVoice; readonly start: BoundaryMark; readonly end: BoundaryMark }[];
}

export function boundaryMarks(state: CanonEditorState): CanonBoundaries {
  const layoutN = layoutNOf(state);
  const layout = layoutOf(state);
  const mark = (voice: CanonVoice, time: number): BoundaryMark => {
    const cell = flat(state, voice).find((l) => l.start === time)?.ref;
    return { time, bar: Math.floor(time / BAR), offset: time % BAR, ...(cell ? { cell } : {}) };
  };
  const more = voicesOf(state.spec)
    .slice(2)
    .flatMap((voice, i) => {
      // a free voice has no canonic part to mark
      if (state.spec.more?.[i]?.free) return [];
      const view = layoutView(layoutN, i + 1);
      return [{ voice, start: mark(voice, view.followerStart), end: mark(voice, view.followerEnd) }];
    });
  return { leaderEnd: mark('leader', layout.leaderCanonic), followerStart: mark('follower', layout.followerStart), followerEnd: mark('follower', layout.followerEnd), more };
}

/** What a tap on the staff `staff` means: the cell and the tapped line or space. */
export function hitCell(state: CanonEditorState, geometry: NotationGeometry, staff: number, x: number, y: number): { ref: CanonCellRef; diatonic: number } | undefined {
  const hit = hitTest(geometry, staff, x, y);
  if (!hit) return undefined;
  const voice = voiceOfStaff(state.spec, staff);
  const ref = voice && refOfEventIndex(state, voice, hit.eventIndex);
  return ref ? { ref, diatonic: hit.diatonic } : undefined;
}

// ---------------------------------------------------------------- changing the options

function leaderBarValid(cells: readonly Cell[], bar: number, spec: CanonSpec, layout: CanonLayout): boolean {
  if (cells.some((cell) => cell.content.kind === 'rest')) return false;
  const pieces = piecesOf(cells);
  if (pieces.reduce((sum, p) => sum + p.units, 0) !== BAR) return false;
  return fitsSomePattern(pieces, patternsFor(spec, layout, 'leader', bar, 0)) && cells.every((cell) => [8, 4, 2, 1].includes(unitsOfCell(cell)));
}

function tied(cell: Cell): boolean {
  return cell.content.kind === 'note' && cell.content.tiedToNext;
}

/** Cuts a tie that has no note after it, or that the tie rule or the end of the canonic part does not allow. */
function cleanTies(track: Track, spec: CanonSpec, layout: CanonLayout, voice: CanonVoice): Track {
  return track.map((cells, bar) =>
    cells.map((cell, index) => {
      if (!tied(cell)) return cell;
      const content = cell.content as Extract<CellContent, { kind: 'note' }>;
      const isLast = index === cells.length - 1;
      const next = track[bar + 1]?.[0];
      const units = unitsOfCell(cell);
      const start = track.slice(0, bar).length * BAR + cells.slice(0, index).reduce((sum, c) => sum + unitsOfCell(c), 0);
      const crosses =
        voice === 'leader' &&
        ((start < layout.leaderCanonic && layout.leaderCanonic < (bar + 1) * BAR + (next ? unitsOfCell(next) : 0)) || isStretchEnd(spec, layout.leaderCanonic, (bar + 1) * BAR));
      const ok =
        isLast && next?.content.kind === 'note' && !crosses && floridTieAllowed(bar, BAR - units, units, unitsOfCell(next), spec.bars, 'tonal') && sameNote(next, content.pitch);
      return ok ? cell : { ...cell, content: { ...content, tiedToNext: false } };
    }),
  );
}

function sameNote(cell: Cell, pitch: Pitch): boolean {
  return cell.content.kind === 'note' && sameJson(cell.content.pitch, pitch);
}

/**
 * Changes the options (and, if given, the key). The leader stays where it still fits: a bar that is still valid under the new
 * layout keeps its notes, the others become empty cells. A different key starts an empty sheet. When the layout is the
 * same the follower stays; otherwise its free cells are rebuilt empty and the user's notes that sit at the same place and length are kept. In every
 * case the follower is derived again from the leader (`followLeader`; the user's accidentals stay where the derived note is unchanged). `undefined` when the setup has no layout (the caller keeps the old state).
 */
/** A change of options: a field given as `undefined` is removed (the inversion). */
export type SpecChange = { readonly [K in keyof CanonSpec]?: CanonSpec[K] | undefined };

export function setSpec(state: CanonEditorState, change: SpecChange, tonality: Tonality = state.tonality): CanonEditorState | undefined {
  const merged: Record<string, unknown> = { ...state.spec, ...change };
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
  const spec = merged as unknown as CanonSpec;
  const layoutN = canonLayoutN(spec);
  if (!layoutN) return undefined;
  const layout = layoutView(layoutN, 0);
  if (sameJson(spec, state.spec) && sameJson(tonality, state.tonality)) return state;
  if (!sameJson(tonality, state.tonality)) return newCanonState(spec, tonality, state.seed);

  const leader = cleanTies(
    emptyLeader(spec, layout).map((blank, bar) => {
      const old = state.leader[bar];
      if (!old || !leaderBarValid(old, bar, spec, layout)) return blank;
      const cut = layout.leaderCanonic - bar * BAR;
      return fromPieces(splitAtCut(overwriteFree(piecesOf(old), BAR), cut > 0 && cut < BAR ? cut : undefined));
    }),
    spec,
    layout,
    'leader',
  );
  // the given voice: another one when the length changes, the same moved when its register does
  const cantus = !spec.cantus
    ? undefined
    : spec.bars !== state.spec.bars || !state.cantus
      ? cantusFor(spec, tonality, state.seed)
      : placed(state.cantus, spec.cantus, tonality);
  const { cantus: _cantus, ...kept } = state;
  const next: CanonEditorState = { ...kept, spec, tonality, leader, ...(cantus ? { cantus } : {}) };
  if (followerCount(spec) === followerCount(state.spec) && sameJson(layoutN, layoutNOf(state))) return followLeader(next);

  // a new layout: every follower is rebuilt, keeping the user's free notes that sit in the same place and length
  const rebuilt = voicesOf(spec)
    .slice(1)
    .map((voice, k) => {
      const view = layoutView(layoutN, k);
      const fresh = barsFromCells([...followerHead(view, []), ...followerFree(spec, view)]);
      const old = new Map(
        (voicesOf(state.spec).includes(voice) ? flat(state, voice) : []).filter((l) => l.cell.content.kind === 'note').map((l) => [`${l.start}:${unitsOfCell(l.cell)}`, l.cell]),
      );
      let start = 0;
      return cleanTies(
        fresh.map((cells) =>
          cells.map((cell) => {
            const here = start;
            start += unitsOfCell(cell);
            const before = old.get(`${here}:${unitsOfCell(cell)}`);
            return here >= view.followerEnd && before ? before : cell;
          }),
        ),
        spec,
        view,
        voice,
      );
    });
  return followLeader({ ...next, follower: rebuilt[0] as Track, more: rebuilt.slice(1) });
}
