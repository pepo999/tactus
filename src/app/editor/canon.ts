/**
 * The canon exercise being written (design: docs/canon-design.md, sections 6 and 12). A sibling of `model.ts`, not a
 * generalisation of it: a canon has no given voice. The user writes the leader (cells, as in the florid editor but with no
 * cantus), sets the options and presses "Genera" (`generateFollower`), which writes the follower's canonic notes; the
 * user may then change their accidentals, and writes the free cells of both voices. Any change to the leader's canonic
 * part marks the follower `stale`, and the exercise cannot be checked until `generateFollower` is applied again.
 * Pure and immutable: the screen keeps the undo history.
 */
import {
  canonExercise,
  canonLayout,
  canonVoices,
  counterpoint,
  deriveFollower,
  diatonicIndex,
  duration,
  leaderNotes,
  note,
  rest,
  toEvents,
  type Alter,
  type CanonLayout,
  type CanonSpec,
  type Exercise,
  type Pitch,
  type Tonality,
  type TimedPitch,
  type Voice,
  type VoiceEvent,
} from '../../core';
import type { CanonSolution } from '../../generator';
import { floridPatternsFor, floridTieAllowed } from '../../rules';
import { clefFor, type Clef, type NotationEvent } from '../notation/model';
import type { NotationGeometry } from '../notation/render';
import { hitTest } from './hit';
import { fillGap, fitsSomePattern, offsetsOf, overwrite, type Piece } from './metre';
import { spellIn, unitsOfCell, type AccidentalChoice, type Cell, type CellContent, type Track } from './model';

export type CanonVoice = 'leader' | 'follower';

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
   * Every bar of the follower: the entry rests, then the canonic cells (empty until "Genera", then the derived notes with the
   * user's accidentals), then the free cells the user writes.
   */
  readonly follower: Track;
  /** The canonic cells of the follower hold the answer of "Genera". */
  readonly generated: boolean;
  /** The leader or the options changed after "Genera": the follower is out of date. */
  readonly stale: boolean;
}

/** `entry` = the follower's rests before it enters; `canonic` = imitated (leader) or derived (follower); `free` = written by the user. */
export type CanonRegion = 'entry' | 'canonic' | 'free';

const BAR = 8;

// ---------------------------------------------------------------- small helpers

const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const layoutOf = (state: CanonEditorState): CanonLayout => canonLayout(state.spec) as CanonLayout;

const trackOf = (state: CanonEditorState, voice: CanonVoice): Track => (voice === 'leader' ? state.leader : state.follower);

function withTrack(state: CanonEditorState, voice: CanonVoice, track: Track): CanonEditorState {
  return voice === 'leader' ? { ...state, leader: track } : { ...state, follower: track };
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

/** The cells of a follower from time 0 to `followerEnd`: the entry rests, then `canonic` (empty cells, or the answer). */
function followerHead(layout: CanonLayout, canonic: readonly Cell[] | undefined): Cell[] {
  const rests = fillGap(0, layout.followerStart).map((units): Cell => ({ duration: duration(units, 8), content: { kind: 'rest' } }));
  return [...rests, ...(canonic ?? fillGap(layout.followerStart, layout.followerEnd).map(emptyCell))];
}

/** The follower's empty free cells: a half bar when the canonic part ends inside a bar, then semibreve bars. */
function followerFree(spec: CanonSpec, layout: CanonLayout): Cell[] {
  return fillGap(layout.followerEnd, spec.bars * BAR).map(emptyCell);
}

/** A new empty exercise, or `undefined` when the setup has no layout. */
export function newCanonState(spec: CanonSpec, tonality: Tonality, seed: number): CanonEditorState | undefined {
  const layout = canonLayout(spec);
  if (!layout) return undefined;
  return {
    spec,
    tonality,
    seed,
    leader: emptyLeader(spec, layout),
    follower: barsFromCells([...followerHead(layout, undefined), ...followerFree(spec, layout)]),
    generated: false,
    stale: false,
  };
}

// ---------------------------------------------------------------- regions

export function regionOf(state: CanonEditorState, ref: CanonCellRef): CanonRegion | undefined {
  const located = locate(state, ref);
  if (!located) return undefined;
  const layout = layoutOf(state);
  if (ref.voice === 'leader') return located.start < layout.leaderCanonic ? 'canonic' : 'free';
  if (located.start < layout.followerStart) return 'entry';
  return located.start < layout.followerEnd ? 'canonic' : 'free';
}

/** The cells the user writes: every cell of the leader and the follower's free cells. */
export function isWritable(state: CanonEditorState, ref: CanonCellRef): boolean {
  if (!cellAt(state, ref)) return false;
  return ref.voice === 'leader' || regionOf(state, ref) === 'free';
}

/** A note of the follower's canonic part whose accidental can be changed (after "Genera", while the follower is up to date). */
function isAlterable(state: CanonEditorState, ref: CanonCellRef): boolean {
  return ref.voice === 'follower' && state.generated && !state.stale && regionOf(state, ref) === 'canonic' && cellAt(state, ref)?.content.kind === 'note';
}

// ---------------------------------------------------------------- keeping the follower honest

function canonicSignature(state: CanonEditorState): string {
  const { leaderCanonic } = layoutOf(state);
  return JSON.stringify(flat(state, 'leader').filter((l) => l.start < leaderCanonic).map((l) => [l.start, unitsOfCell(l.cell), l.cell.content]));
}

/** After an edit: a change inside the leader's canonic part makes the follower stale. */
function finish(before: CanonEditorState, after: CanonEditorState): CanonEditorState {
  if (after.generated && !after.stale && canonicSignature(before) !== canonicSignature(after)) return { ...after, stale: true };
  return after;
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
  const end = layoutOf(state).followerEnd;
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
  if (state.spec.level !== 'florid' || !isWritable(state, ref)) return undefined;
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
 * Writes a note in a cell. An empty cell of the florid level takes a note of the value `units`, or, if that value is not
 * possible there, the length of the empty cell or the longest value that is. A note already there just moves (a tied note
 * with its tie). Only the user's cells: not the follower's canonic part.
 */
export function placeNote(state: CanonEditorState, ref: CanonCellRef, diatonic: number, units?: number): CanonEditorState {
  const cell = cellAt(state, ref);
  if (!cell || !isWritable(state, ref)) return state;
  const pitch = spellIn(state.tonality, diatonic);
  if (cell.content.kind === 'note') return finish(state, setChainPitch(state, ref, pitch));
  if (state.spec.level !== 'florid') return finish(state, replaceCell(state, ref, { kind: 'note', pitch, tiedToNext: false }));
  const content: CellContent = { kind: 'note', pitch, tiedToNext: false };
  for (const value of [units ?? unitsOfCell(cell), unitsOfCell(cell), 8, 4, 2, 1]) {
    const changed = rewrite(state, ref, value, content);
    if (changed) return finish(state, changed);
  }
  return state;
}

export const placeNoteWithValue = placeNote;

/** Moves a note one step up (1) or down (-1). */
export function shiftNote(state: CanonEditorState, ref: CanonCellRef, delta: 1 | -1): CanonEditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note' || !isWritable(state, ref)) return state;
  return finish(state, setChainPitch(state, ref, spellIn(state.tonality, diatonicIndex(content.pitch) + delta)));
}

/**
 * Sharp and flat switch between the sign and the note the key gives, natural makes the note natural. On a writable cell
 * it is the user's note; on a canonic note of the follower it changes that answer note (a remark of the check, not a fault).
 */
export function setAccidental(state: CanonEditorState, ref: CanonCellRef, choice: AccidentalChoice): CanonEditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note' || !(isWritable(state, ref) || isAlterable(state, ref))) return state;
  const normal = spellIn(state.tonality, diatonicIndex(content.pitch)).alter;
  const alter: Alter = choice === 'natural' ? 0 : choice === 'sharp' ? (content.pitch.alter === 1 ? normal : 1) : content.pitch.alter === -1 ? normal : -1;
  return finish(state, setChainPitch(state, ref, { ...content.pitch, alter }));
}

export const setAlteration = setAccidental;

/** Empties a cell (a tie into it is cut); in the florid level the empty time becomes plain cells again. */
export function clearCell(state: CanonEditorState, ref: CanonCellRef): CanonEditorState {
  if (!isWritable(state, ref)) return state;
  const all = flat(state, ref.voice);
  const at = all.findIndex((l) => l.ref.bar === ref.bar && l.ref.cell === ref.cell);
  const before = all[at - 1];
  const beforeContent = before?.cell.content;
  const cut =
    before && beforeContent?.kind === 'note' && beforeContent.tiedToNext ? replaceCell(state, before.ref, { ...beforeContent, tiedToNext: false }) : state;
  const cleared = replaceCell(cut, ref, { kind: 'empty' });
  if (state.spec.level !== 'florid') return finish(state, cleared);
  const from = windowStart(state, ref.voice, ref.bar) as number;
  const cells = trackOf(cleared, ref.voice)[ref.bar] as Cell[];
  const prefix = offsetsOf(piecesOf(cells)).filter((start) => start < from).length;
  const gap = overwriteFree(piecesOf(cells.slice(prefix)), BAR - from);
  const bar = [...cells.slice(0, prefix), ...fromPieces(splitAtCut(gap, ref.voice === 'leader' ? leaderCut(state, ref.bar) : undefined))];
  return finish(state, withTrack(cleared, ref.voice, trackOf(cleared, ref.voice).map((b, i) => (i === ref.bar ? bar : b))));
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
  if (state.spec.level !== 'florid') return false;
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
  if (content.tiedToNext) return finish(state, replaceCell(state, ref, { ...content, tiedToNext: false }));
  const nextRef: CanonCellRef = { voice: ref.voice, bar: ref.bar + 1, cell: 0 };
  let prepared = state;
  if (cellAt(state, nextRef)?.content.kind === 'empty') {
    prepared = rewrite(state, nextRef, unitsOfCell(cell), { kind: 'note', pitch: content.pitch, tiedToNext: false }) ?? state;
  }
  const tied = replaceCell(prepared, ref, { ...content, tiedToNext: true });
  return finish(state, setChainPitch(tied, nextRef, content.pitch));
}

/** Florid level: whether a note or an empty cell can take this value now. */
export function canSetValue(state: CanonEditorState, ref: CanonCellRef, units: number): boolean {
  const content = cellAt(state, ref)?.content;
  if (!content || state.spec.level !== 'florid' || !isWritable(state, ref) || content.kind === 'rest') return false;
  if (content.kind === 'note' && (content.tiedToNext || chainOf(state, ref).length > 1)) return false; // untie first
  const probe: CellContent = content.kind === 'empty' ? { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: false } : content;
  return rewrite(state, ref, units, probe) !== undefined;
}

/** Gives a note another length (florid level); an empty cell is not changed. */
export function setValue(state: CanonEditorState, ref: CanonCellRef, units: number): CanonEditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note' || !canSetValue(state, ref, units)) return state;
  const changed = rewrite(state, ref, units, { ...content, tiedToNext: false });
  return changed ? finish(state, changed) : state;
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
  return { pitch: isNote, accidental: isNote, tie: canTie(state, ref), value: state.spec.level === 'florid', clear: cell.content.kind !== 'empty' };
}

// ---------------------------------------------------------------- "Genera"

export type GenerateError = 'incomplete' | 'unrepresentable' | 'off-grid';

export type GenerateResult =
  | { readonly ok: true; readonly state: CanonEditorState }
  /** `cells`: the leader cells that are empty ('incomplete') or whose answer needs a double accidental ('unrepresentable'). */
  | { readonly ok: false; readonly error: GenerateError; readonly cells: readonly CanonCellRef[] };

const fail = (error: GenerateError, cells: readonly CanonCellRef[] = []): GenerateResult => ({ ok: false, error, cells });

/**
 * Writes the follower's canonic notes from the leader (resetting any accidentals the user changed); the follower's free
 * cells stay as they are. Leaves nothing changed when it cannot: the leader's canonic part is not
 * all written, or an answer needs a double accidental.
 */
export function generateFollower(state: CanonEditorState): GenerateResult {
  const { spec } = state;
  const layout = layoutOf(state);
  const leader = flat(state, 'leader');
  const empty = leader.filter((l) => l.start < layout.leaderCanonic && l.cell.content.kind !== 'note').map((l) => l.ref);
  if (empty.length > 0) return fail('incomplete', empty);
  const events = leader.map((l) => eventOf(l.cell, true) as VoiceEvent);
  const timed = leaderNotes(events, layout);
  let derived: ReturnType<typeof deriveFollower>;
  try {
    derived = deriveFollower(timed, spec, state.tonality, layout);
  } catch (error) {
    if (error instanceof RangeError) return fail('off-grid');
    throw error;
  }
  if (!derived.ok) {
    const refs = derived.unrepresentable.map((i) => leader.find((l) => l.start === (timed[i] as TimedPitch).start)?.ref).filter((r): r is CanonCellRef => r !== undefined);
    return fail('unrepresentable', refs);
  }
  const head = toEvents(derived.notes, 0, layout.followerEnd).map(cellOfEvent);
  const free = flat(state, 'follower').filter((l) => l.start >= layout.followerEnd).map((l) => l.cell);
  return { ok: true, state: { ...state, follower: barsFromCells([...head, ...free]), generated: true, stale: false } };
}

/** Runs every pure function of the screen on the state, so a state that cannot be used throws (used when reading saved data). */
export function generateFollowerCheck(state: CanonEditorState): void {
  canonNotationEvents(state, 'leader');
  canonNotationEvents(state, 'follower');
  playbackVoices(state, false);
  boundaryMarks(state);
  canonClefs(state);
}

// ---------------------------------------------------------------- results

export function isComplete(state: CanonEditorState): boolean {
  return (['leader', 'follower'] as const).every((voice) => flat(state, voice).every((l) => l.cell.content.kind !== 'empty'));
}

export function filledCount(state: CanonEditorState): number {
  return (['leader', 'follower'] as const).reduce((sum, voice) => sum + flat(state, voice).filter((l) => l.cell.content.kind !== 'empty').length, 0);
}

/** Whether "Correggi" may be pressed: the follower is generated and up to date and every cell is written. */
export function canCheck(state: CanonEditorState): boolean {
  return state.generated && !state.stale && isComplete(state);
}

function eventsOf(state: CanonEditorState, voice: CanonVoice, emptyAsRest: boolean): VoiceEvent[] | undefined {
  const events = flat(state, voice).map((l) => eventOf(l.cell, emptyAsRest));
  return events.every((e) => e !== undefined) ? (events as VoiceEvent[]) : undefined;
}

/** The checkable exercise, when `canCheck`. */
export function toExercise(state: CanonEditorState): Exercise | undefined {
  if (!canCheck(state)) return undefined;
  const leader = eventsOf(state, 'leader', false);
  const follower = eventsOf(state, 'follower', false);
  return leader && follower ? canonExercise(state.spec, state.tonality, leader, follower, { kind: 'generated', seed: state.seed }) : undefined;
}

const speciesOf = (spec: CanonSpec): 1 | 5 => (spec.level === 'whole' ? 1 : 5);

/** The staff (0 = the higher voice, as in the exercise) of a voice, and the other way round. */
export function staffOfVoice(spec: CanonSpec, voice: CanonVoice): 0 | 1 {
  return canonVoices(spec)[voice];
}

export function voiceOfStaff(spec: CanonSpec, staff: number): CanonVoice {
  return canonVoices(spec).leader === staff ? 'leader' : 'follower';
}

/** The voices to play, higher first: empty cells are silent. `indexes` are all of them, or the leader only. */
export function playbackVoices(state: CanonEditorState, leaderOnly: boolean): { voices: Voice[]; indexes: number[] } {
  const make = (voice: CanonVoice): Voice => counterpoint(speciesOf(state.spec), eventsOf(state, voice, true) as VoiceEvent[]);
  const staffs = canonVoices(state.spec);
  const voices = staffs.leader === 0 ? [make('leader'), make('follower')] : [make('follower'), make('leader')];
  return { voices, indexes: leaderOnly ? [staffs.leader] : [0, 1] };
}

// ---------------------------------------------------------------- for the notation and the taps

/** A voice as the notation shows it: empty cells are placeholders. */
export function canonNotationEvents(state: CanonEditorState, voice: CanonVoice): NotationEvent[] {
  return flat(state, voice).map((l): NotationEvent => eventOf(l.cell, false) ?? { kind: 'ghost', duration: l.cell.duration });
}

export interface CanonClefs {
  readonly leader: Clef;
  readonly follower: Clef;
}

/** Each staff by its notes; an empty follower is in bass when it is an octave or more below the leader. */
export function canonClefs(state: CanonEditorState): CanonClefs {
  const leader = clefFor(canonNotationEvents(state, 'leader'));
  const followerEvents = canonNotationEvents(state, 'follower');
  const hasNotes = followerEvents.some((e) => e.kind === 'note');
  const below = !state.spec.inversion && state.spec.interval <= -7;
  return { leader, follower: hasNotes ? clefFor(followerEvents) : below ? 'bass' : leader };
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
}

export function boundaryMarks(state: CanonEditorState): CanonBoundaries {
  const layout = layoutOf(state);
  const mark = (voice: CanonVoice, time: number): BoundaryMark => {
    const cell = flat(state, voice).find((l) => l.start === time)?.ref;
    return { time, bar: Math.floor(time / BAR), offset: time % BAR, ...(cell ? { cell } : {}) };
  };
  return { leaderEnd: mark('leader', layout.leaderCanonic), followerStart: mark('follower', layout.followerStart), followerEnd: mark('follower', layout.followerEnd) };
}

/** What a tap on the staff `staff` means: the cell and the tapped line or space. */
export function hitCell(state: CanonEditorState, geometry: NotationGeometry, staff: number, x: number, y: number): { ref: CanonCellRef; diatonic: number } | undefined {
  const hit = hitTest(geometry, staff, x, y);
  if (!hit) return undefined;
  const ref = refOfEventIndex(state, voiceOfStaff(state.spec, staff), hit.eventIndex);
  return ref ? { ref, diatonic: hit.diatonic } : undefined;
}

// ---------------------------------------------------------------- changing the options

function leaderBarValid(cells: readonly Cell[], bar: number, spec: CanonSpec, layout: CanonLayout): boolean {
  if (cells.some((cell) => cell.content.kind === 'rest')) return false;
  if (spec.level === 'whole') return cells.length === 1 && unitsOfCell(cells[0] as Cell) === BAR && !tied(cells[0] as Cell);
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
      const crosses = voice === 'leader' && start < layout.leaderCanonic && layout.leaderCanonic < (bar + 1) * BAR + (next ? unitsOfCell(next) : 0);
      const ok =
        spec.level === 'florid' && isLast && next?.content.kind === 'note' && !crosses && floridTieAllowed(bar, BAR - units, units, unitsOfCell(next), spec.bars, 'tonal') && sameNote(next, content.pitch);
      return ok ? cell : { ...cell, content: { ...content, tiedToNext: false } };
    }),
  );
}

function sameNote(cell: Cell, pitch: Pitch): boolean {
  return cell.content.kind === 'note' && sameJson(cell.content.pitch, pitch);
}

/**
 * Changes the options (and, if given, the key). The leader stays where it still fits: a bar that is still valid under the new
 * layout keeps its notes, the others become empty cells. A different level or key starts an empty sheet. When the layout is the
 * same the follower stays and is marked stale (if it had been generated); otherwise it is rebuilt empty and the user's free cells
 * that sit at the same place and length are kept. `undefined` when the setup has no layout (the caller keeps the old state).
 */
/** A change of options: a field given as `undefined` is removed (the inversion). */
export type SpecChange = { readonly [K in keyof CanonSpec]?: CanonSpec[K] | undefined };

export function setSpec(state: CanonEditorState, change: SpecChange, tonality: Tonality = state.tonality): CanonEditorState | undefined {
  const merged: Record<string, unknown> = { ...state.spec, ...change };
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
  const spec = merged as unknown as CanonSpec;
  const layout = canonLayout(spec);
  if (!layout) return undefined;
  if (sameJson(spec, state.spec) && sameJson(tonality, state.tonality)) return state;
  if (spec.level !== state.spec.level || !sameJson(tonality, state.tonality)) return newCanonState(spec, tonality, state.seed);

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
  const next: CanonEditorState = { ...state, spec, tonality, leader };
  if (sameJson(layout, layoutOf(state))) return { ...next, stale: state.generated || state.stale };

  // a new layout: the follower is rebuilt empty, keeping the user's free notes that sit in the same place and length
  const fresh = barsFromCells([...followerHead(layout, undefined), ...followerFree(spec, layout)]);
  const old = new Map(flat(state, 'follower').filter((l) => l.cell.content.kind === 'note').map((l) => [`${l.start}:${unitsOfCell(l.cell)}`, l.cell]));
  let start = 0;
  const follower = cleanTies(
    fresh.map((cells) =>
      cells.map((cell) => {
        const here = start;
        start += unitsOfCell(cell);
        const before = old.get(`${here}:${unitsOfCell(cell)}`);
        return here >= layout.followerEnd && before ? before : cell;
      }),
    ),
    spec,
    layout,
    'follower',
  );
  return { ...next, follower, generated: false, stale: false };
}

// ---------------------------------------------------------------- loading a generated canon

/** A state with both voices written from a generator's solution (for "Mostra soluzione"), or `undefined` if it does not fit. */
export function fromGenerated(solution: CanonSolution): CanonEditorState | undefined {
  try {
    const { exercise } = solution;
    const spec = exercise.canon;
    if (!spec || !canonLayout(spec)) return undefined;
    const seed = exercise.source.kind === 'generated' ? exercise.source.seed : 0;
    const fresh = newCanonState(spec, exercise.tonality, seed);
    if (!fresh) return undefined;
    const leader = barsFromCells(solution.leader.map(cellOfEvent));
    const follower = barsFromCells(solution.follower.map(cellOfEvent));
    if (leader.length !== spec.bars || follower.length !== spec.bars) return undefined;
    return { ...fresh, leader, follower, generated: true, stale: false };
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}

/**
 * A new exercise from a generated canon: the leader's canonic part is the solution's (a leader to start from, which the
 * user may change); the leader's free bars, the follower and its free bars are empty, and "Genera" has not been pressed.
 */
export function leaderFrom(solution: CanonSolution): CanonEditorState | undefined {
  const full = fromGenerated(solution);
  if (!full) return undefined;
  const fresh = newCanonState(full.spec, full.tonality, full.seed) as CanonEditorState;
  const cut = layoutOf(full).leaderCanonic;
  let start = 0;
  const leader = full.leader.map((cells, bar) => {
    const kept = cells.filter((cell) => {
      const here = start;
      start += unitsOfCell(cell);
      return here < cut;
    });
    // the blank cells of the free part are the fresh sheet's (the bar that holds the cut is already split there)
    const blank = fresh.leader[bar] as Cell[];
    const offsets = offsetsOf(piecesOf(blank));
    const blanks = blank.filter((_, index) => bar * BAR + (offsets[index] as number) >= cut);
    return [...kept, ...blanks];
  });
  return { ...fresh, leader };
}
