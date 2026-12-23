/**
 * The state of an exercise being written, and the only ways to change it. The
 * editor is deliberately constrained (not a general score editor): the rhythm of
 * every bar is fixed by the species, the user fills the cells with notes, and
 * ties and rests exist only where the species allows them. Everything here is
 * pure and immutable, so it can be tested and undone.
 */
import { openBars, type OpenBars } from './openBars';
import {
  cantusFirmus as cantusFirmusVoice,
  cantusFirmusOf,
  counterpoint,
  diatonicIndex,
  duration,
  exercise,
  longestNoteFrom,
  midi,
  note,
  placeCantus,
  rest,
  slotPosition,
  type Alter,
  type Duration,
  type Exercise,
  type Pitch,
  type Species,
  type Step,
  type Tonality,
  tonalityAt,
  type Voice,
  type VoiceEvent,
} from '../../core';
import type { CounterpointPosition } from '../../generator';
import { floridPatternsFor, floridRestAllowed, floridTieAllowed, type CounterpointStyle } from '../../rules';
import { fitsSomePattern, offsetsOf, overwrite, normalize, type Piece } from './metre';
import { clefFor, counterpointClefFor, keyAlterations, type Clef, type NotationEvent } from '../notation/model';

export type CellContent =
  | { readonly kind: 'empty' }
  | { readonly kind: 'rest' }
  | { readonly kind: 'note'; readonly pitch: Pitch; readonly tiedToNext: boolean };

export interface Cell {
  readonly duration: Duration;
  readonly content: CellContent;
}

/** The bars of one counterpoint voice. */
export type Track = readonly (readonly Cell[])[];

/** How many voices, and which one (0 = highest) sings the cantus firmus. */
export interface Arrangement {
  readonly voices: 2 | 3 | 4;
  readonly cantusVoice: number;
  /**
   * With three or four voices and a species after the first: the voice that moves in the species,
   * the other counterpoint voices being in semibreves (Fux's model). Left out, the first voice being written.
   */
  readonly active?: number;
  /** Keep the given melody where it is instead of moving it by octaves to the register of its voice (harmony: the generator placed it). */
  readonly keepRegister?: boolean;
  /** The rules the exercise follows; it changes what the fifth species allows (bar patterns, ties). Left out = modal. */
  readonly style?: CounterpointStyle;
  /** Armonia with decorations ("Fioriture"): every written voice may split a beat into two quavers and tie into the next beat. Left out = off. */
  readonly ornaments?: true;
  /**
   * Mixed species (tonal, three or four voices): the species of every voice of the exercise, highest first (the cantus firmus voice
   * has 1). Two or more voices move; `species` and `active` then say nothing more than the first moving voice. Left out = not mixed.
   */
  readonly mixed?: readonly Species[];
}

export interface EditorState {
  /** The species of the active voice (with two voices, of the only voice; all voices in first species otherwise if it is 1). */
  readonly species: Species;
  /** The voice (of the exercise, 0 = highest) that is in `species`; the other voices being written are in semibreves. */
  readonly active: number;
  readonly voices: 2 | 3 | 4;
  /** The voice that sings the cantus firmus, 0 = highest (the others are written by the user). */
  readonly cantusVoice: number;
  /** The exercise with only the cantus firmus. */
  readonly cantus: Exercise;
  /** The counterpoint voices, highest first (the cantus firmus voice is skipped), each bar by bar. */
  readonly tracks: readonly Track[];
  /** See `Arrangement.keepRegister`. */
  readonly keepRegister?: boolean;
  /** See `Arrangement.style`; only set when tonal. */
  readonly style?: CounterpointStyle;
  /** See `Arrangement.ornaments`; only set when on. */
  readonly ornaments?: true;
  /** See `Arrangement.mixed`; only set for mixed species. */
  readonly mixed?: readonly Species[];
  /** The clef of every voice of the exercise (0 = highest) when the user has changed one; left out, `defaultClefs` decides. Display only. */
  readonly clefs?: readonly Clef[];
}

/**
 * A cell: the bar and its place in the bar. `voice` is the voice of the exercise
 * (0 = highest); left out, it means the first voice being written, which is the
 * only one with two voices.
 */
export interface CellRef {
  readonly voice?: number;
  readonly bar: number;
  readonly cell: number;
}

export type AccidentalChoice = 'sharp' | 'flat' | 'natural';

// ---------------------------------------------------------------- creating

/** Bar rhythms in eighths: 8 = semibreve, 4 = minim, 2 = crotchet, 1 = quaver. */
function defaultPattern(species: Species, bar: number, bars: number): number[] {
  if (species === 1 || species === 5 || bar === bars - 1) return [8]; // species 5: an empty bar, filled by choosing note values
  if (species === 3) return [2, 2, 2, 2];
  return [4, 4];
}

function cellsOf(pattern: readonly number[]): Cell[] {
  return pattern.map((units) => ({ duration: duration(units, 8), content: { kind: 'empty' } }));
}

/** With two voices, the counterpoint above the cantus firmus means the cantus firmus is the lower voice. */
export function arrangementOf(where: CounterpointPosition | Arrangement): Arrangement {
  return typeof where === 'string' ? { voices: 2, cantusVoice: where === 'above' ? 1 : 0 } : where;
}

export function createEditor(cantus: Exercise, species: Species, where: CounterpointPosition | Arrangement): EditorState {
  const { voices, cantusVoice, active: chosen, keepRegister, style, ornaments, mixed } = arrangementOf(where);
  if (!keepRegister) cantus = placeCantus(cantus, voices, cantusVoice);
  const written = Array.from({ length: voices }, (_, voice) => voice).filter((voice) => voice !== cantusVoice);
  const active = chosen ?? (written[0] as number);
  if (!written.includes(active)) throw new RangeError('The active voice must be a voice that is written, not the cantus firmus');
  const barCount = cantusFirmusOf(cantus).events.length;
  // with real measures (harmony) every event of the melody is a slot of its own length: a beat, the last the whole bar
  const slotUnits = (bar: number): number => {
    const event = cantusFirmusOf(cantus).events[bar] as VoiceEvent;
    return (event.duration.numerator * 8) / event.duration.denominator;
  };
  const trackIn = (kind: Species): Track =>
    Array.from({ length: barCount }, (_, bar) => (cantus.metre ? cellsOf([slotUnits(bar)]) : cellsOf(defaultPattern(kind, bar, barCount))));
  const state: EditorState = { species, active, voices, cantusVoice, cantus, tracks: written.map((voice) => trackIn(mixed ? (mixed[voice] ?? 1) : voice === active ? species : 1)), ...(keepRegister ? { keepRegister } : {}), ...(style === 'tonal' ? { style } : {}), ...(ornaments ? { ornaments } : {}), ...(mixed ? { mixed } : {}) };
  return withFixedRest(state);
}

/**
 * In the tonal setting the second, third and fourth species must open with a rest (Dubois): it is part of the exercise, on the sheet
 * from the start, and nothing the user does can change it.
 */
export function isFixedRest(state: EditorState, ref: CellRef): boolean {
  const species = speciesOfVoice(state, ref.voice);
  return state.style === 'tonal' && ref.bar === 0 && ref.cell === 0 && species >= 2 && species <= 4;
}

/** The exercise with its fixed opening rest, if it has one (also for a saved exercise that had something else there). */
export function withFixedRest(state: EditorState): EditorState {
  return counterpointVoices(state).reduce((current, voice) => {
    const ref: CellRef = { voice, bar: 0, cell: 0 };
    return isFixedRest(current, ref) ? putContent(current, ref, { kind: 'rest' }) : current;
  }, state);
}

/** The species a voice being written is in: the species of the exercise for the active voice, the first for the others. */
export function speciesOfVoice(state: EditorState, voice?: number): Species {
  const written = voice ?? (state.voices === 2 ? state.active : (counterpointVoices(state)[0] as number));
  if (state.mixed) return state.mixed[written] ?? 1;
  return written === state.active ? state.species : 1;
}

const speciesAt = (state: EditorState, ref: CellRef): Species => speciesOfVoice(state, ref.voice);

/** The voices the user writes, highest first, as voices of the exercise. */
export function counterpointVoices(state: EditorState): number[] {
  return Array.from({ length: state.voices }, (_, voice) => voice).filter((voice) => voice !== state.cantusVoice);
}

/** The position of a voice of the exercise among the voices being written. */
function trackIndex(state: EditorState, voice: number | undefined): number {
  if (voice === undefined) return 0;
  return voice < state.cantusVoice ? voice : voice - 1;
}

function voiceOf(ref: CellRef | undefined, state: EditorState): number {
  return ref?.voice ?? (counterpointVoices(state)[0] as number);
}

const trackOf = (state: EditorState, ref: CellRef): Track => state.tracks[trackIndex(state, ref.voice)] ?? [];

/** The number of bars (the length of the cantus firmus). */
export function barCount(state: EditorState): number {
  return state.tracks[0]?.length ?? 0;
}

// ---------------------------------------------------------------- positions

interface Located {
  readonly ref: CellRef;
  readonly cell: Cell;
}

function flat(state: EditorState, voice?: number): Located[] {
  const v = voice ?? voiceOf(undefined, state);
  return (state.tracks[trackIndex(state, v)] ?? []).flatMap((cells, bar) =>
    cells.map((cell, index) => ({ ref: { voice: v, bar, cell: index }, cell })),
  );
}

/** The index of the cell among all the cells, which is also the index of its event in the voice. */
export function eventIndexOf(state: EditorState, ref: CellRef): number {
  let index = 0;
  const track = trackOf(state, ref);
  for (let bar = 0; bar < ref.bar; bar++) index += track[bar]?.length ?? 0;
  return index + ref.cell;
}

export function refOfEventIndex(state: EditorState, eventIndex: number, voice?: number): CellRef | undefined {
  return flat(state, voice)[eventIndex]?.ref;
}

export function cellAt(state: EditorState, ref: CellRef): Cell | undefined {
  return trackOf(state, ref)[ref.bar]?.[ref.cell];
}

function neighbour(state: EditorState, ref: CellRef, delta: 1 | -1): CellRef | undefined {
  return refOfEventIndex(state, eventIndexOf(state, ref) + delta, voiceOf(ref, state));
}

function replaceTrack(state: EditorState, ref: CellRef, change: (track: Track) => Track): EditorState {
  const index = trackIndex(state, ref.voice);
  return { ...state, tracks: state.tracks.map((track, i) => (i === index ? change(track) : track)) };
}

/** Every edit of a cell goes through here: the fixed rest stays as it is. */
function replaceCell(state: EditorState, ref: CellRef, content: CellContent): EditorState {
  return isFixedRest(state, ref) ? state : putContent(state, ref, content);
}

function putContent(state: EditorState, ref: CellRef, content: CellContent): EditorState {
  return replaceTrack(state, ref, (track) =>
    track.map((cells, bar) =>
      bar === ref.bar ? cells.map((cell, index) => (index === ref.cell ? { ...cell, content } : cell)) : cells,
    ),
  );
}

/** The cells joined by ties with this one, in order (just this one if it is not tied). */
function chainOf(state: EditorState, ref: CellRef): CellRef[] {
  const chain = [ref];
  for (let current = ref; ; ) {
    const before = neighbour(state, current, -1);
    const content = before && cellAt(state, before)?.content;
    if (!before || content?.kind !== 'note' || !content.tiedToNext) break;
    chain.unshift(before);
    current = before;
  }
  for (let current = ref; ; ) {
    const content = cellAt(state, current)?.content;
    const after = neighbour(state, current, 1);
    if (!after || content?.kind !== 'note' || !content.tiedToNext) break;
    chain.push(after);
    current = after;
  }
  return chain;
}

// ---------------------------------------------------------------- pitches

/** The pitch on this line or space of the staff, spelled as the mode or key does (the raised notes are chosen with ♯). */
export function spell(state: EditorState, diatonic: number, bar?: number): Pitch {
  // in a bar of another key (modulation) the note is spelled as that key does
  return spellIn(bar === undefined ? state.cantus.tonality : tonalityAt(state.cantus, bar), diatonic);
}

/** The same for a bare tonality (the canon editor has no cantus firmus). */
export function spellIn(tonality: Tonality, diatonic: number): Pitch {
  const step = (((diatonic % 7) + 7) % 7) as Step;
  const alter = (keyAlterations(tonality)[step] ?? 0) as Alter;
  return { step, alter, octave: Math.floor(diatonic / 7) };
}

/** Gives the same pitch to a whole chain of tied cells. */
function setChainPitch(state: EditorState, ref: CellRef, pitch: Pitch): EditorState {
  return chainOf(state, ref).reduce((current, link) => {
    const content = cellAt(current, link)?.content;
    const tiedToNext = content?.kind === 'note' ? content.tiedToNext : false;
    return replaceCell(current, link, { kind: 'note', pitch, tiedToNext });
  }, state);
}

/** Puts a note on a line or space in a cell (a note in a tie moves with the whole tie). */
export function placeNote(state: EditorState, ref: CellRef, diatonic: number): EditorState {
  if (!cellAt(state, ref)) return state;
  return setChainPitch(state, ref, spell(state, diatonic, ref.bar));
}

/** Moves a note one step up (1) or down (-1) the staff. */
export function shiftNote(state: EditorState, ref: CellRef, delta: 1 | -1): EditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note') return state;
  return setChainPitch(state, ref, spell(state, diatonicIndex(content.pitch) + delta, ref.bar));
}

/**
 * Sharp and flat switch between the sign and the note the mode or key gives;
 * natural makes the note natural.
 */
export function setAccidental(state: EditorState, ref: CellRef, choice: AccidentalChoice): EditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note') return state;
  const normal = spell(state, diatonicIndex(content.pitch), ref.bar).alter;
  const alter: Alter =
    choice === 'natural' ? 0 : choice === 'sharp' ? (content.pitch.alter === 1 ? normal : 1) : content.pitch.alter === -1 ? normal : -1;
  return setChainPitch(state, ref, { ...content.pitch, alter });
}

// ---------------------------------------------------------------- rests, ties, clearing

/**
 * Only the very first cell may be a rest (a minim or crotchet rest), and not in first species. Tonal florid voice with three or four voices:
 * also a crotchet rest on the first or third crotchet of a bar, between two notes (Dubois, fifth species in three voices; `midRest`).
 */
export function canRest(state: EditorState, ref: CellRef): boolean {
  const cell = cellAt(state, ref);
  if (!cell || isFixedRest(state, ref) || speciesAt(state, ref) === 1) return false;
  if (speciesAt(state, ref) === 5 && midRest(state, ref)) return rewrite(state, ref, 2, { kind: 'rest' }) !== undefined;
  if (ref.bar !== 0 || ref.cell !== 0) return false;
  if (speciesAt(state, ref) === 5) return REST_UNITS.some((units) => rewrite(state, ref, units, { kind: 'rest' }) !== undefined);
  return cell.duration.numerator * 8 / cell.duration.denominator <= 4;
}

/** Tonal, three or four voices, a florid cell that is not the very first one and has no rest next to it. */
function midRest(state: EditorState, ref: CellRef): boolean {
  if (state.style !== 'tonal' || state.tracks.length < 2 || (ref.bar === 0 && ref.cell === 0)) return false;
  const isRest = (other: CellRef | undefined) => other !== undefined && cellAt(state, other)?.content.kind === 'rest';
  return !isRest(neighbour(state, ref, -1)) && !isRest(neighbour(state, ref, 1));
}

/** The rest values of species 5, longest first. */
const REST_UNITS = [4, 2] as const;

/**
 * Makes the first cell a rest. In species 5 `units` (4 or 2) is the value wanted, the other
 * one is used if it is not possible; in the other species the cell keeps its length.
 */
export function setRest(state: EditorState, ref: CellRef, units?: number): EditorState {
  if (speciesAt(state, ref) === 5) {
    if (midRest(state, ref)) return rewrite(state, ref, 2, { kind: 'rest' }) ?? state;
    if (ref.bar !== 0 || ref.cell !== 0) return state;
    const wanted = units === 2 ? [2, 4] : [4, 2];
    for (const value of wanted) {
      const changed = rewrite(state, ref, value, { kind: 'rest' });
      if (changed) return changed;
    }
    return state;
  }
  return canRest(state, ref) ? replaceCell(state, ref, { kind: 'rest' }) : state;
}

/** Empties a cell; a tie into it is cut. */
export function clearCell(state: EditorState, ref: CellRef): EditorState {
  const before = neighbour(state, ref, -1);
  const beforeContent = before && cellAt(state, before)?.content;
  const cut =
    before && beforeContent?.kind === 'note' && beforeContent.tiedToNext
      ? replaceCell(state, before, { ...beforeContent, tiedToNext: false })
      : state;
  const cleared = replaceCell(cut, ref, { kind: 'empty' });
  return valuePolicy(state, ref) ? replaceTrack(cleared, ref, (track) => track.map((cells, bar) => (bar === ref.bar ? fromPieces(normalize(piecesOf(cells))) : cells))) : cleared;
}

function minims(cell: Cell | undefined): boolean {
  return cell !== undefined && cell.duration.numerator * 2 === cell.duration.denominator;
}

/**
 * A tie (syncopation) joins the second minim of a bar to the first minim of the
 * next bar, and never goes into the last bar: fourth and fifth species only (and second species into the penultimate bar:
 * with more than two voices in the modal setting, with the counterpoint above in two-voice tonal).
 * In species 5 the next bar may still be empty: the tie then makes the minim.
 */
export function canTie(state: EditorState, ref: CellRef): boolean {
  const cell = cellAt(state, ref);
  if (!cell || cell.content.kind !== 'note') return false;
  if (cell.content.tiedToNext) return true; // an existing tie can always be removed
  if (state.ornaments) return canTieOrnament(state, ref);
  const species = speciesAt(state, ref);
  const track = trackOf(state, ref);
  const cells = track[ref.bar] ?? [];
  const isLastOfBar = ref.cell === cells.length - 1;
  // species 2: only the tie into the penultimate bar, the cadence's syncopation: with more voices in the modal setting (Fux p. 96),
  // with two voices in the tonal one when the counterpoint is above the cantus firmus (Dubois, rule-check.md S2-5)
  if (species === 2) {
    const allowed = state.style === 'tonal' ? state.voices === 2 && !state.mixed && state.cantusVoice === 1 : state.voices > 2;
    return allowed && isLastOfBar && minims(cell) && ref.bar === track.length - 3 && minims(track[ref.bar + 1]?.[0]);
  }
  if (species !== 4 && species !== 5) return false;
  if (species === 5) return canTieFlorid(state, ref, cell, isLastOfBar, track);
  if (!(isLastOfBar && minims(cell) && ref.bar < track.length - 2)) return false;
  return minims(track[ref.bar + 1]?.[0]);
}

/**
 * Armonia with decorations: the last cell of a beat may be tied into the first cell of the next beat (also into the final bar), which
 * is empty or a note: it then takes the pitch of the tied note. A tie chain may run over several beats (a held note).
 */
export function canTieOrnament(state: EditorState, ref: CellRef): boolean {
  const cell = cellAt(state, ref);
  if (!state.ornaments || !cell || cell.content.kind !== 'note') return false;
  if (cell.content.tiedToNext) return true;
  const track = trackOf(state, ref);
  if (ref.cell !== (track[ref.bar]?.length ?? 0) - 1 || ref.bar >= track.length - 1) return false;
  const next = track[ref.bar + 1]?.[0];
  return next !== undefined && (next.content.kind === 'note' || next.content.kind === 'empty');
}

/**
 * Fifth species: a minim (second half) may be tied to a minim or crotchet beginning the next bar, in the tonal setting also the fourth
 * crotchet to a crotchet (`floridTieAllowed`); an empty next cell takes the same value as the tied note.
 */
function canTieFlorid(state: EditorState, ref: CellRef, cell: Cell, isLastOfBar: boolean, track: Track): boolean {
  if (!isLastOfBar) return false;
  const units = unitsOfCell(cell);
  const bars = track.length;
  const next = track[ref.bar + 1]?.[0];
  if (!next) return false;
  if (next.content.kind === 'note') return floridTieAllowed(ref.bar, 8 - units, units, unitsOfCell(next), bars, state.style);
  return (
    next.content.kind === 'empty' &&
    floridTieAllowed(ref.bar, 8 - units, units, units, bars, state.style) &&
    rewrite(state, cellOf(ref, ref.bar + 1, 0), units, tiePlaceholder(cell)) !== undefined
  );
}

/** A cell of the same voice as `ref`. */
function cellOf(ref: CellRef, bar: number, cell: number): CellRef {
  return ref.voice === undefined ? { bar, cell } : { voice: ref.voice, bar, cell };
}

function tiePlaceholder(cell: Cell): CellContent {
  return cell.content.kind === 'note' ? { kind: 'note', pitch: cell.content.pitch, tiedToNext: false } : { kind: 'empty' };
}

/** Adds the tie (the next cell takes the same note) or removes it (the next note stays). */
export function toggleTie(state: EditorState, ref: CellRef): EditorState {
  const content = cellAt(state, ref)?.content;
  if (content?.kind !== 'note' || !canTie(state, ref)) return state;
  if (content.tiedToNext) return replaceCell(state, ref, { ...content, tiedToNext: false });
  let prepared = state;
  const firstOfNext = cellOf(ref, ref.bar + 1, 0);
  if (cellAt(state, firstOfNext)?.content.kind === 'empty' && speciesAt(state, ref) === 5) {
    prepared = rewrite(state, firstOfNext, unitsOfCell(cellAt(state, ref) as Cell), { kind: 'note', pitch: content.pitch, tiedToNext: false }) ?? state;
  } else if (state.ornaments && cellAt(state, firstOfNext)?.content.kind === 'empty') {
    // the empty cell after the tie becomes a note of the same pitch and its own length
    prepared = replaceCell(state, firstOfNext, { kind: 'note', pitch: content.pitch, tiedToNext: false });
  }
  const next = neighbour(prepared, ref, 1);
  if (!next) return state;
  const tied = replaceCell(prepared, ref, { ...content, tiedToNext: true });
  return setChainPitch(tied, next, content.pitch);
}

// ---------------------------------------------------------------- note values (species 5, and the decorations of Armonia)

/** What a voice may write inside a bar (species 5) or a beat (Armonia with decorations) when the user chooses the note values. */
export interface ValuePolicy {
  /** The ways the bar (or beat) may be cut, in eighths. */
  readonly patterns: readonly (readonly number[])[];
  /** The length of the bar (or beat) in eighths. */
  readonly slotUnits: number;
  /** Whether a rest of `units` may start `start` eighths into the bar. */
  readonly restAllowed: (start: number, units: number) => boolean;
  /** Whether the last note of bar `fromBar` (starting at `fromStart`, `fromUnits` long) may be tied into a note `toUnits` long at the start of the next one (undefined: nothing there). */
  readonly tieAllowed: (fromBar: number, fromStart: number, fromUnits: number, toUnits: number | undefined) => boolean;
}

/**
 * The note values a cell's bar lets the user choose: the florid patterns for the active voice of species 5, a crotchet or two
 * quavers for a written voice of Armonia with decorations (not in the final bar), none otherwise (the rhythm is fixed).
 */
export function valuePolicy(state: EditorState, ref: CellRef): ValuePolicy | undefined {
  const bars = barCount(state);
  if (speciesAt(state, ref) === 5) {
    return {
      // the dotted minim only with more voices: in two voices Dubois forbids it (rule-check.md, severity audit)
      patterns: [
        ...floridPatternsFor(ref.bar, bars, state.style, state.tracks.length >= 2).map((pattern) => pattern.split(',').map(Number)),
        // with two florid voices one of them may hold a semibreve (`floridSemibreves` judges where)
        ...(ref.bar < bars - 1 && (state.mixed ?? []).filter((s) => s === 5).length >= 2 ? [[8]] : []),
      ],
      slotUnits: 8,
      restAllowed: (start, units) =>
        floridRestAllowed(ref.bar, start, units) || (state.style === 'tonal' && state.tracks.length >= 2 && units === 2 && (start === 0 || start === 4)),
      tieAllowed: (fromBar, fromStart, fromUnits, toUnits) => floridTieAllowed(fromBar, fromStart, fromUnits, toUnits, bars, state.style),
    };
  }
  if (state.ornaments && state.cantus.metre && ref.bar < bars - 1) {
    return { patterns: [[2], [1, 1]], slotUnits: 2, restAllowed: () => false, tieAllowed: (_bar, _start, _units, toUnits) => toUnits !== undefined };
  }
  return undefined;
}

/** The cells of a bar as pieces for `metre.ts`: the length in eighths and what is in the cell. */
function piecesOf(cells: readonly Cell[]): Piece<CellContent>[] {
  return cells.map((cell) => ({
    units: (cell.duration.numerator * 8) / cell.duration.denominator,
    value: cell.content.kind === 'empty' ? undefined : cell.content,
  }));
}

function fromPieces(pieces: readonly Piece<CellContent>[]): Cell[] {
  return pieces.map((piece) => ({ duration: duration(piece.units, 8), content: piece.value ?? { kind: 'empty' } }));
}

/** The length of a cell in eighths of a semibreve. */
export function unitsOfCell(cell: Cell): number {
  return (cell.duration.numerator * 8) / cell.duration.denominator;
}

/**
 * Species 5: puts `content` with the length `units` (8, 4, 2 or 1) at a cell. What it covers is
 * overwritten and a shorter length frees time, as empty cells. Undefined when the bar could no longer
 * be completed into one of the allowed patterns, or a rest would be where it is not allowed.
 * A tie into the changed bar is cut if its minim is no longer there.
 */
function rewrite(state: EditorState, ref: CellRef, units: number, content: CellContent): EditorState | undefined {
  const policy = valuePolicy(state, ref);
  if (!policy) return undefined;
  const cells = trackOf(state, ref)[ref.bar];
  if (!cells || !cells[ref.cell]) return undefined;
  const pieces = overwrite(piecesOf(cells), ref.cell, units, content, policy.slotUnits);
  if (!pieces) return undefined;
  if (!fitsSomePattern(pieces, policy.patterns)) return undefined;
  const starts = offsetsOf(pieces);
  const badRest = pieces.some((piece, i) => piece.value?.kind === 'rest' && !policy.restAllowed(starts[i] as number, piece.units));
  if (badRest) return undefined;
  const changed = replaceTrack(state, ref, (track) => track.map((bar, index) => (index === ref.bar ? fromPieces(pieces) : bar)));
  return keepTiesValid(changed, ref, policy);
}

/** A tie into a bar needs the bar to start with a minim note: otherwise the tie is cut. */
function keepTiesValid(state: EditorState, voiceRef: CellRef, policy: ValuePolicy): EditorState {
  const bar = voiceRef.bar;
  const track = trackOf(state, voiceRef);
  const before = track[bar - 1];
  const last = before?.[before.length - 1];
  const first = track[bar]?.[0];
  if (!before || last?.content.kind !== 'note' || !last.content.tiedToNext) return state;
  const stillThere = first?.content.kind === 'note';
  const lastUnits = unitsOfCell(last);
  const allowed = policy.tieAllowed(bar - 1, policy.slotUnits - lastUnits, lastUnits, stillThere ? unitsOfCell(first) : undefined);
  return stillThere && allowed ? state : replaceCell(state, cellOf(voiceRef, bar - 1, before.length - 1), { ...last.content, tiedToNext: false });
}

/** Where a note of this value could go: the cell as it is when a note can be put there, in species 5. */
export function canSetValue(state: EditorState, ref: CellRef, units: number): boolean {
  const content = cellAt(state, ref)?.content;
  if (!content || !valuePolicy(state, ref)) return false;
  if (content.kind === 'note' && content.tiedToNext) return false; // untie first
  const probe: CellContent = content.kind === 'empty' ? { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: false } : content;
  const changed = rewrite(state, ref, units, probe);
  // a note tied from the bar before may change length only if that tie can stay with the new one
  return changed !== undefined && (content.kind !== 'note' || chainOf(state, ref).length === 1 || chainOf(changed, ref).length > 1);
}

/** Gives a note or a rest another length (species 5). An empty cell is not changed. */
export function setValue(state: EditorState, ref: CellRef, units: number): EditorState {
  const content = cellAt(state, ref)?.content;
  if (!content || content.kind === 'empty' || !canSetValue(state, ref, units)) return state;
  return rewrite(state, ref, units, content.kind === 'note' ? { ...content, tiedToNext: false } : content) ?? state;
}

/**
 * Writes a note in a cell. In species 5 an empty cell takes a note of the value `units`, or, if
 * that value is not possible there, the length of the empty cell, or the longest value that is.
 * A cell that already has a note just moves the note (keeping its value).
 */
export function placeNoteWithValue(state: EditorState, ref: CellRef, diatonic: number, units: number): EditorState {
  const cell = cellAt(state, ref);
  if (!cell) return state;
  if (!valuePolicy(state, ref) || cell.content.kind !== 'empty') return placeNote(state, ref, diatonic);
  const content: CellContent = { kind: 'note', pitch: spell(state, diatonic, ref.bar), tiedToNext: false };
  for (const value of [units, unitsOfCell(cell), 8, 4, 2, 1]) {
    const changed = rewrite(state, ref, value, content);
    if (changed) return changed;
  }
  return state;
}

/** The first empty cell after this one, in the same voice. */
export function nextEmptyCell(state: EditorState, ref: CellRef): CellRef | undefined {
  const cells = flat(state, voiceOf(ref, state));
  const from = eventIndexOf(state, ref);
  return cells.slice(from + 1).find(({ cell }) => cell.content.kind === 'empty')?.ref;
}

// ---------------------------------------------------------------- long notes (Armonia with real measures)

/*
 * A minim, a dotted minim or a semibreve of a written voice is one note held over several beats: every beat keeps its own cell (each has a
 * chord), and the cells are tied; the notation draws them as one note (`longestNoteFrom`). A dotted crotchet is a beat tied to the first
 * quaver of the next one. They stay inside the bar.
 */

const beatOf = (state: EditorState, slot: number) => (state.cantus.metre ? slotPosition(state.cantus.metre, slot, barCount(state)) : undefined);

function sameWrittenBar(state: EditorState, a: number, b: number): boolean {
  const [first, second] = [beatOf(state, a), beatOf(state, b)];
  return b < barCount(state) && first !== undefined && second !== undefined && !first.final && !second.final && first.bar === second.bar;
}

/** Whether the only note of a beat is tied into the next beat. */
function tiedInto(state: EditorState, ref: CellRef): boolean {
  const content = cellAt(state, ref)?.content;
  return content?.kind === 'note' && content.tiedToNext;
}

/**
 * The cells of the written note this cell belongs to: one, the beats a minim, dotted minim or semibreve is held for, or the beat and the
 * quaver of a dotted crotchet.
 */
export function heldCells(state: EditorState, ref: CellRef): CellRef[] {
  const { metre } = state.cantus;
  const whole = (slot: number): boolean => trackOf(state, ref)[slot]?.length === 1;
  if (!metre) return [ref];
  if (!whole(ref.bar)) {
    // the first quaver of a beat may be the end of a dotted crotchet begun on the beat before
    const before = cellOf(ref, ref.bar - 1, 0);
    if (ref.cell !== 0 || !whole(before.bar) || !tiedInto(state, before)) return [ref];
    const held = heldCells(state, before);
    return held.some((link) => link.bar === ref.bar) ? held : [ref];
  }
  const run = chainOf(state, ref).filter((link) => link.bar === ref.bar || (whole(link.bar) && sameWrittenBar(state, Math.min(link.bar, ref.bar), Math.max(link.bar, ref.bar))));
  // a quaver between two beats breaks the run
  const first = run.findIndex((link) => link.bar === ref.bar);
  let from = first;
  while (from > 0 && (run[from - 1] as CellRef).bar === (run[from] as CellRef).bar - 1) from--;
  let to = first;
  while (to < run.length - 1 && (run[to + 1] as CellRef).bar === (run[to] as CellRef).bar + 1) to++;
  let rest = run.slice(from, to + 1);
  for (;;) {
    const beat = (beatOf(state, (rest[0] as CellRef).bar)?.beat ?? 1) - 1;
    const length = longestNoteFrom(metre.beats, beat, rest.length);
    if (rest.slice(0, length).some((link) => link.bar === ref.bar)) {
      const alone = rest[0] as CellRef;
      const next = cellOf(ref, alone.bar + 1, 0);
      const dotted = rest.length === 1 && trackOf(state, ref)[next.bar]?.length === 2 && sameWrittenBar(state, alone.bar, next.bar) && tiedInto(state, alone);
      return dotted ? [alone, next] : rest.slice(0, length);
    }
    rest = rest.slice(length);
  }
}

/** The length in eighths of the written note at a cell (4 for a minim held over two beats, 3 for a dotted crotchet). */
export function writtenUnits(state: EditorState, ref: CellRef): number {
  if (!cellAt(state, ref)) return 0;
  return heldCells(state, ref).reduce((sum, link) => sum + unitsOfCell(cellAt(state, link) as Cell), 0);
}

/** Whether a note `beats` beats long (1 to 4) can start where the written note at `ref` starts. */
export function canHold(state: EditorState, ref: CellRef, beats: number): boolean {
  const { metre } = state.cantus;
  const start = heldCells(state, ref)[0] as CellRef;
  const position = beatOf(state, start.bar);
  if (!metre || !position || position.final || start.cell !== 0) return false;
  return beats === 1 || (position.beat - 1 + beats <= metre.beats && longestNoteFrom(metre.beats, position.beat - 1, beats) === beats);
}

/** Whether a dotted crotchet can start where the written note at `ref` starts: on a beat, with another beat after it in the bar. */
function canDotCrotchet(state: EditorState, ref: CellRef): boolean {
  const start = heldCells(state, ref)[0] as CellRef;
  return state.ornaments === true && start.cell === 0 && sameWrittenBar(state, start.bar, start.bar + 1);
}

/**
 * Gives the note at `ref` (or a new one, `pitch`) the length of `beats` beats (1.5 is a dotted crotchet): it covers what follows, a shorter
 * length leaves empty beats.
 */
export function holdNote(state: EditorState, ref: CellRef, beats: number, pitch?: Pitch): EditorState {
  const held = heldCells(state, ref);
  const start = held[0] as CellRef;
  const content = cellAt(state, start)?.content;
  const sound = pitch ?? (content?.kind === 'note' ? content.pitch : undefined);
  if (!sound || !(beats === 1.5 ? canDotCrotchet(state, ref) : canHold(state, ref, beats))) return state;
  if (!pitch && writtenUnits(state, ref) === beats * 2) return state;
  const empty = (units: number): Cell => ({ duration: duration(units, 8), content: { kind: 'empty' } });
  return replaceTrack(state, ref, (track) =>
    track.map((cells, slot): Cell[] => {
      const at = slot - start.bar;
      if (at < 0 || at >= Math.max(Math.ceil(beats), held.length)) return [...cells];
      // the second quaver of the beat where a dotted crotchet ends is another note: it stays
      const second = cells.length === 2 && cells[1]?.content.kind !== 'empty' ? cells[1] : undefined;
      if (at + 0.5 === beats) return [{ duration: duration(1, 8), content: { kind: 'note', pitch: sound, tiedToNext: false } }, second ?? empty(1)];
      if (at < beats) return [{ duration: duration(2, 8), content: { kind: 'note', pitch: sound, tiedToNext: at < beats - 1 } }];
      return second ? [empty(1), second] : [empty(2)];
    }),
  );
}

/** Whether the written note (or the empty cell) at `ref` can last `units` eighths: 1, 2, 3 (dotted crotchet), 4, 6 or 8. */
export function canWriteUnits(state: EditorState, ref: CellRef, units: number): boolean {
  if (units === 3) return canDotCrotchet(state, ref);
  if (units > 2) return canHold(state, ref, units / 2);
  const held = heldCells(state, ref);
  if (held.length > 1) return units === 2 || canSetValue(holdNote(state, ref, 1), held[0] as CellRef, units);
  return units === writtenUnits(state, ref) || canSetValue(state, ref, units);
}

/** The exercise with the written note at `ref` lasting `units` eighths (see `canWriteUnits`). */
export function withUnits(state: EditorState, ref: CellRef, units: number): EditorState {
  if (units > 2) return holdNote(state, ref, units / 2);
  const held = heldCells(state, ref);
  const single = held.length > 1 ? holdNote(state, ref, 1) : state;
  return writtenUnits(single, held[0] as CellRef) === units ? single : setValue(single, held[0] as CellRef, units);
}

/** Writes a note of `units` eighths in an empty cell of an Armonia voice, or of the longest value under it that fits there. */
export function placeHeld(state: EditorState, ref: CellRef, diatonic: number, units: number): EditorState {
  if (units === 3 && canDotCrotchet(state, ref)) return holdNote(state, ref, 1.5, spell(state, diatonic, ref.bar));
  for (const beats of [4, 3, 2]) {
    if (beats * 2 <= units && canHold(state, ref, beats)) return holdNote(state, ref, beats, spell(state, diatonic, ref.bar));
  }
  return state.ornaments ? placeNoteWithValue(state, ref, diatonic, Math.min(units, 2)) : placeNote(state, ref, diatonic);
}

/** Empties the written note at a cell, all the beats it is held for. */
export function clearHeld(state: EditorState, ref: CellRef): EditorState {
  return heldCells(state, ref).reduceRight((current, link) => clearCell(current, link), state);
}

/** Notes repeated inside a bar become one held note, as Dubois advises for a finished exercise (used for the solutions). */
export function joinRepeated(state: EditorState): EditorState {
  let current = state;
  for (const voice of counterpointVoices(state)) {
    for (let slot = 0; slot < barCount(state); ) {
      const sound = (at: number): Pitch | undefined => {
        const cells = trackOf(current, cellOf({ bar: at, cell: 0, voice }, at, 0))[at];
        return cells?.length === 1 && cells[0]?.content.kind === 'note' ? cells[0].content.pitch : undefined;
      };
      const pitch = sound(slot);
      let run = 1;
      while (pitch && sameWrittenBar(current, slot, slot + run) && sound(slot + run) && sameSound(pitch, sound(slot + run) as Pitch)) run++;
      const { metre } = current.cantus;
      const beats = metre ? longestNoteFrom(metre.beats, (beatOf(current, slot)?.beat ?? 1) - 1, run) : 1;
      if (pitch && beats > 1) current = holdNote(current, { bar: slot, cell: 0, voice }, beats, pitch);
      slot += Math.max(1, beats);
    }
  }
  return current;
}

/** An exercise with real measures saved before quavers and ties were always offered: it takes them now (what is written stays). */
export function withOrnaments(state: EditorState): EditorState {
  return state.ornaments || !state.cantus.metre ? state : { ...state, ornaments: true };
}

// ---------------------------------------------------------------- writing a whole voice

const sameSound = (a: Pitch, b: Pitch): boolean => a.step === b.step && a.alter === b.alter && a.octave === b.octave;

/**
 * Writes a finished voice (for example a solution from the solver) into the cells of a voice
 * being written, left to right. In species 5 each event gets its own value, so the bars take the
 * rhythm of the voice. Anything already written in that voice is replaced.
 */
export function writeVoice(state: EditorState, voice: Voice, voiceIndex?: number): EditorState {
  let current = state;
  voice.events.forEach((event, index) => {
    const ref = refOfEventIndex(current, index, voiceIndex);
    if (!ref) return;
    const units = (event.duration.numerator * 8) / event.duration.denominator;
    if (event.kind === 'rest') {
      current = setRest(current, ref, units);
      return;
    }
    const diatonic = diatonicIndex(event.pitch);
    current = valuePolicy(current, ref) ? placeNoteWithValue(current, ref, diatonic, units) : placeNote(current, ref, diatonic);
    const written = cellAt(current, ref)?.content;
    if (written?.kind === 'note' && !sameSound(written.pitch, event.pitch)) {
      current = setAccidental(current, ref, event.pitch.alter === 1 ? 'sharp' : event.pitch.alter === -1 ? 'flat' : 'natural');
    }
    const after = cellAt(current, ref)?.content;
    if (event.tiedToNext && after?.kind === 'note' && !after.tiedToNext) current = toggleTie(current, ref);
  });
  return current;
}

// ---------------------------------------------------------------- results

export function isComplete(state: EditorState): boolean {
  return counterpointVoices(state).every((voice) => flat(state, voice).every(({ cell }) => cell.content.kind !== 'empty'));
}

/** The cells still to be filled. */
export function emptyCount(state: EditorState): number {
  return counterpointVoices(state).reduce((sum, voice) => sum + flat(state, voice).filter(({ cell }) => cell.content.kind === 'empty').length, 0);
}

/** The bars still to be written. */
export function barsToWrite(state: EditorState): OpenBars {
  return openBars(counterpointVoices(state).flatMap((voice) => flat(state, voice).filter(({ ref }) => !isFixedRest(state, ref)).map(({ ref, cell }) => ({ voice, bar: ref.bar, isEmpty: cell.content.kind === 'empty' }))));
}

/** The cells the user has filled (the fixed rest is not one of them). */
export function filledCount(state: EditorState): number {
  return counterpointVoices(state).reduce(
    (sum, voice) => sum + flat(state, voice).filter(({ ref, cell }) => cell.content.kind !== 'empty' && !isFixedRest(state, ref)).length,
    0,
  );
}

function eventOf(cell: Cell, emptyAsRest: boolean): VoiceEvent | undefined {
  const { content } = cell;
  if (content.kind === 'note') return note(content.pitch, cell.duration, content.tiedToNext);
  if (content.kind === 'rest' || emptyAsRest) return rest(cell.duration);
  return undefined;
}

/** A counterpoint voice, for checking: every cell must be filled. Without `voice`, the first one. */
export function toVoice(state: EditorState, voice?: number): Voice | undefined {
  const events = flat(state, voice).map(({ cell }) => eventOf(cell, false));
  return events.every((event) => event !== undefined) ? counterpoint(speciesOfVoice(state, voice), events as VoiceEvent[]) : undefined;
}

/** All the voices in the order of an exercise (highest first), the counterpoint voices made by `make`. */
function orderVoices(state: EditorState, make: (voice: number) => Voice | undefined): Voice[] | undefined {
  const cantus = cantusFirmusVoice(cantusFirmusOf(state.cantus).events);
  const voices = Array.from({ length: state.voices }, (_, voice) => (voice === state.cantusVoice ? cantus : make(voice)));
  return voices.every((voice) => voice !== undefined) ? (voices as Voice[]) : undefined;
}

/** The whole exercise, ready for the rules engine, when it is complete. */
export function toExercise(state: EditorState): Exercise | undefined {
  const voices = orderVoices(state, (voice) => toVoice(state, voice));
  return voices ? exercise({ tonality: state.cantus.tonality, voices, source: state.cantus.source, ...(state.cantus.metre ? { metre: state.cantus.metre } : {}), ...(state.cantus.sections ? { sections: state.cantus.sections } : {}) }) : undefined;
}

/**
 * The voices to play: empty cells are silent, so the notes written so far keep
 * their place in time. With `withCantus` false only the counterpoint voices are heard.
 */
export function playbackVoices(state: EditorState, withCantus: boolean): { voices: Voice[]; indexes: number[] } {
  const voices = orderVoices(state, (voice) =>
    counterpoint(speciesOfVoice(state, voice), flat(state, voice).map(({ cell }) => eventOf(cell, true) as VoiceEvent)),
  ) as Voice[];
  return { voices, indexes: withCantus ? voices.map((_, index) => index) : counterpointVoices(state) };
}

// ---------------------------------------------------------------- for the notation

/** The first voice being written: the only one with two voices (0 above the cantus firmus, 1 below). */
export function counterpointVoiceIndex(state: EditorState): number {
  return counterpointVoices(state)[0] as number;
}

/** A counterpoint voice as the notation shows it: empty cells are placeholders. */
export function notationEvents(state: EditorState, voice?: number): NotationEvent[] {
  return flat(state, voice).map(({ cell }): NotationEvent => {
    const event = eventOf(cell, false);
    return event ?? { kind: 'ghost', duration: cell.duration };
  });
}

export interface EditorClefs {
  readonly counterpoint: Clef;
  readonly cantus: Clef;
}

/** Treble for a counterpoint above the cantus firmus, bass below it; the cantus firmus by its range. */
export function clefsFor(state: EditorState): EditorClefs {
  return {
    counterpoint: counterpointVoiceIndex(state) < state.cantusVoice ? 'treble' : 'bass',
    cantus: clefFor(cantusFirmusOf(state.cantus).events),
  };
}

/**
 * The clef every voice starts with: with two voices the cantus firmus by its range and the counterpoint by where it will probably lie
 * (see `counterpointClefFor`); with more voices the upper half in treble, the lower half in bass.
 */
export function defaultClefs(state: EditorState): Clef[] {
  return Array.from({ length: state.voices }, (_, voice) => {
    if (state.voices === 2) {
      return voice === state.cantusVoice
        ? clefFor(cantusFirmusOf(state.cantus).events)
        : counterpointClefFor(cantusFirmusOf(state.cantus).events, state.cantusVoice === 1 ? 'above' : 'below');
    }
    return voice < state.voices / 2 || (state.voices === 3 && voice === 1) ? 'treble' : 'bass';
  });
}

/** The clef of every voice of the exercise: the user's choice, else the default. */
export function voiceClefs(state: EditorState): Clef[] {
  return state.clefs && state.clefs.length === state.voices ? [...state.clefs] : defaultClefs(state);
}

/** The exercise with the clef of one voice swapped (treble <-> bass). Only the drawing changes: every pitch stays. */
export function flipClef(state: EditorState, voice: number): EditorState {
  if (voice < 0 || voice >= state.voices) return state;
  return { ...state, clefs: voiceClefs(state).map((clef, index) => (index === voice ? (clef === 'treble' ? 'bass' : 'treble') : clef)) };
}

/** `next` with the clefs the user has chosen in `from` (undo and redo do not touch the clefs). */
export function keepClefs(next: EditorState, from: EditorState): EditorState {
  return from.clefs ? { ...next, clefs: from.clefs } : next;
}
