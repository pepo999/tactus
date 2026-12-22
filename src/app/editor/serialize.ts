/**
 * The editor state as plain data for saving, and the way back. Reading is strict:
 * anything that is not exactly what the editor could have produced (damaged storage,
 * an older format) gives undefined, so a bad save is dropped instead of crashing the app.
 */
import {
  cantusFirmus,
  cantusFirmusOf,
  duration,
  exercise,
  parseMetre,
  slotDuration,
  barsOfSlots,
  asKey,
  type Alter,
  type KeySection,
  type Metre,
  type Pitch,
  type Source,
  type Species,
  type Step,
  type Tonality,
  type VoiceEvent,
} from '../../core';
import type { Clef } from '../notation/model';
import { counterpointVoices, createEditor, notationEvents, playbackVoices, toExercise, withFixedRest, type Cell, type CellContent, type EditorState } from './model';

export const FORMAT_VERSION = 1;

/** What is stored: the exercise's cantus firmus and the written cells, nothing derived. */
export interface SavedEditor {
  readonly version: number;
  readonly species: Species;
  readonly voices: 2 | 3 | 4;
  readonly cantusVoice: number;
  /** The voice in the species (more than two voices); older saves do not have it. */
  readonly active?: number;
  /** Harmony: the melody keeps its own register. */
  readonly keepRegister?: boolean;
  /** Tonal exercises only (it changes what the fifth species allows); absent = modal, as in every older save. */
  readonly style?: 'tonal';
  /** Armonia with decorations ("Fioriture"); absent = off, as in every older save. */
  readonly ornaments?: true;
  /** Mixed species: the species of every voice (the cantus firmus voice has 1); absent = not mixed. */
  readonly mixed?: readonly number[];
  /** The clef of every voice when the user changed one (display only); absent = the default clefs. */
  readonly clefs?: readonly ('treble' | 'bass')[];
  /** Modulation: the key from each bar on (`Exercise.sections`); absent = one key. */
  readonly sections?: readonly { readonly bar: number; readonly tonality: Tonality }[];
  readonly tonality: Tonality;
  readonly source: Source;
  /** Harmony with real measures: one chord per beat (see `core/timeSignature.ts`); absent in every other exercise. */
  readonly metre?: Metre;
  readonly cantus: readonly VoiceEvent[];
  readonly tracks: readonly (readonly (readonly Cell[])[])[];
}

export function serializeEditor(state: EditorState): SavedEditor {
  return {
    version: FORMAT_VERSION,
    species: state.species,
    voices: state.voices,
    cantusVoice: state.cantusVoice,
    active: state.active,
    ...(state.keepRegister ? { keepRegister: true } : {}),
    ...(state.style === 'tonal' ? { style: 'tonal' as const } : {}),
    ...(state.ornaments ? { ornaments: true as const } : {}),
    ...(state.mixed ? { mixed: state.mixed } : {}),
    ...(state.clefs ? { clefs: state.clefs } : {}),
    ...(state.cantus.sections ? { sections: state.cantus.sections } : {}),
    tonality: state.cantus.tonality,
    source: state.cantus.source,
    ...(state.cantus.metre ? { metre: state.cantus.metre } : {}),
    cantus: cantusFirmusOf(state.cantus).events,
    tracks: state.tracks,
  };
}

// ---------------------------------------------------------------- checking the shape

export type Data = Record<string, unknown>;
export const isObject = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value);
export const isInt = (value: unknown, min: number, max: number): value is number => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

export function pitchOf(value: unknown): Pitch | undefined {
  if (!isObject(value) || !isInt(value.step, 0, 6) || !isInt(value.alter, -1, 1) || !isInt(value.octave, 0, 9)) return undefined;
  return { step: value.step as Step, alter: value.alter as Alter, octave: value.octave };
}

function pitchClassOk(value: unknown): boolean {
  return isObject(value) && isInt(value.step, 0, 6) && isInt(value.alter, -1, 1);
}

const samePitch = (a: Pitch, b: Pitch): boolean => a.step === b.step && a.alter === b.alter && a.octave === b.octave;

const MODES = ['dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'ionian'];

export function tonalityOf(value: unknown): Tonality | undefined {
  if (!isObject(value)) return undefined;
  if (value.kind === 'mode' && typeof value.mode === 'string' && MODES.includes(value.mode) && pitchClassOk(value.final)) return value as unknown as Tonality;
  if (value.kind === 'key' && (value.scale === 'major' || value.scale === 'minor') && pitchClassOk(value.tonic)) return value as unknown as Tonality;
  return undefined;
}

export function sourceOf(value: unknown): Source | undefined {
  if (!isObject(value)) return undefined;
  if (value.kind === 'generated' && typeof value.seed === 'number') return { kind: 'generated', seed: value.seed };
  if (value.kind === 'published' && typeof value.author === 'string' && typeof value.work === 'string') {
    return { kind: 'published', author: value.author, work: value.work, ...(typeof value.location === 'string' ? { location: value.location } : {}) };
  }
  return undefined;
}

/** A length in eighths of a semibreve: 8, 6 (a dotted minim, the last bar of 3/4), 4, 2 or 1. */
export function unitsOf(value: unknown): number | undefined {
  if (!isObject(value) || !isInt(value.numerator, 1, 8) || !isInt(value.denominator, 1, 8)) return undefined;
  const units = (8 * value.numerator) / value.denominator;
  return [8, 6, 4, 2, 1].includes(units) ? units : undefined;
}

export function contentOf(value: unknown): CellContent | undefined {
  if (!isObject(value)) return undefined;
  if (value.kind === 'empty' || value.kind === 'rest') return { kind: value.kind };
  const pitch = value.kind === 'note' ? pitchOf(value.pitch) : undefined;
  return pitch && typeof value.tiedToNext === 'boolean' ? { kind: 'note', pitch, tiedToNext: value.tiedToNext } : undefined;
}

function cantusOf(value: unknown, metre: Metre | undefined): VoiceEvent[] | undefined {
  if (!Array.isArray(value) || value.length < 3 || value.length > 24) return undefined;
  // with real measures every event is a beat (the last the whole bar) and the notes the melody holds are tied
  if (metre && barsOfSlots(metre, value.length) === undefined) return undefined;
  const events: VoiceEvent[] = [];
  for (const [index, item] of value.entries()) {
    const pitch = isObject(item) && item.kind === 'note' ? pitchOf(item.pitch) : undefined;
    if (!pitch) return undefined;
    const units = unitsOf((item as Data).duration);
    if (metre) {
      const wanted = slotDuration(metre, index, value.length);
      if (units === undefined || units !== (8 * wanted.numerator) / wanted.denominator) return undefined;
      const tied = (item as Data).tiedToNext;
      if (typeof tied !== 'boolean' || (tied && index === value.length - 1)) return undefined;
      events.push({ kind: 'note', pitch, duration: wanted, tiedToNext: tied });
    } else {
      if (units !== 8) return undefined;
      events.push({ kind: 'note', pitch, duration: duration(1, 1), tiedToNext: false });
    }
  }
  return events;
}

/** The editor state from saved data, or undefined if the data is not a state the editor could have made. */
export function parseEditorState(data: unknown): EditorState | undefined {
  try {
    if (!isObject(data) || data.version !== FORMAT_VERSION) return undefined;
    const { species, voices, cantusVoice } = data;
    if (!isInt(species, 1, 5) || !isInt(voices, 2, 4) || !isInt(cantusVoice, 0, voices - 1)) return undefined;
    const active = data.active === undefined ? undefined : isInt(data.active, 0, voices - 1) && data.active !== cantusVoice ? data.active : null;
    if (active === null) return undefined;
    if (data.style !== undefined && data.style !== 'tonal') return undefined;
    if (data.ornaments !== undefined && data.ornaments !== true) return undefined;
    const ornaments = data.ornaments === true;
    let mixed: Species[] | undefined;
    if (data.mixed !== undefined) {
      // mixed species: tonal, three or four voices, one species per voice, the cantus firmus voice 1, at least two voices that move
      const list = data.mixed;
      if (data.style !== 'tonal' || voices < 3 || ornaments || !Array.isArray(list) || list.length !== voices) return undefined;
      if (!list.every((value) => isInt(value, 1, 5)) || list[cantusVoice] !== 1 || list.filter((value) => value !== 1).length < 2) return undefined;
      mixed = list as Species[];
    }
    const tonality = tonalityOf(data.tonality);
    const source = sourceOf(data.source);
    const metre = data.metre === undefined ? undefined : parseMetre(data.metre);
    if (data.metre !== undefined && !metre) return undefined;
    const events = cantusOf(data.cantus, metre);
    if (!tonality || !source || !events) return undefined;
    // decorations exist only in Armonia: four voices, first species, real measures
    if (ornaments && (!metre || voices !== 4 || species !== 1)) return undefined;
    // modulation: only in tonal exercises with a key; `exercise` refuses sections that are not related keys
    let sections: KeySection[] | undefined;
    if (data.sections !== undefined) {
      if (data.style !== 'tonal' || !asKey(tonality) || !Array.isArray(data.sections)) return undefined;
      sections = data.sections.map((item) => {
        const sectionTonality = isObject(item) ? tonalityOf(item.tonality) : undefined;
        if (!isObject(item) || !isInt(item.bar, 0, events.length - 1) || !sectionTonality) throw new RangeError('section');
        return { bar: item.bar, tonality: sectionTonality };
      });
    }
    const cantus = exercise({ tonality, voices: [cantusFirmus(events)], source, ...(metre ? { metre } : {}), ...(sections ? { sections } : {}) });

    // the cells must be the shape the editor makes for this species, or (species 5) bars of plain values filling the bar
    const template = createEditor(cantus, species as Species, { voices: voices as 2 | 3 | 4, cantusVoice, ...(active === undefined ? {} : { active }), ...(data.keepRegister === true ? { keepRegister: true } : {}), ...(data.style === 'tonal' ? { style: 'tonal' as const } : {}), ...(ornaments ? { ornaments: true as const } : {}), ...(mixed ? { mixed } : {}) });
    if (!Array.isArray(data.tracks) || data.tracks.length !== template.tracks.length) return undefined;
    const tracks = data.tracks.map((track, trackIndex) => {
      if (!Array.isArray(track) || track.length !== events.length) throw new RangeError('bars');
      return track.map((bar, barIndex): Cell[] => {
        if (!Array.isArray(bar) || bar.length === 0) throw new RangeError('cells');
        const cells = bar.map((cell): Cell => {
          const units = isObject(cell) ? unitsOf(cell.duration) : undefined;
          const content = isObject(cell) ? contentOf(cell.content) : undefined;
          if (units === undefined || !content) throw new RangeError('cell');
          return { duration: duration(units, 8), content };
        });
        const lengths = cells.map((cell) => (cell.duration.numerator * 8) / cell.duration.denominator);
        const fixed = (template.tracks[trackIndex]?.[barIndex] ?? []).map((cell) => (cell.duration.numerator * 8) / cell.duration.denominator);
        const sum = lengths.reduce((a, b) => a + b, 0);
        // only the active voice of the fifth species chooses its note values: the others are semibreves
        const chooses = (mixed ? mixed[counterpointVoices(template)[trackIndex] as number] === 5 : species === 5 && counterpointVoices(template)[trackIndex] === template.active);
        // decorations: a beat is one crotchet or two quavers (the final bar is as the template makes it)
        const decorated = ornaments && barIndex < events.length - 1;
        if (decorated ? !['2', '1,1'].includes(lengths.join()) : chooses ? sum !== 8 : lengths.join() !== fixed.join()) throw new RangeError('bar');
        if (ornaments && cells.some((cell) => cell.content.kind === 'rest')) throw new RangeError('rest');
        return cells;
      });
    });
    // with real measures a tie joins the last cell of a beat to a note of the same pitch at the start of the next beat, and only there
    if (ornaments || metre) {
      for (const track of tracks) {
        track.forEach((cells, barIndex) =>
          cells.forEach((cell, cellIndex) => {
            if (cell.content.kind !== 'note' || !cell.content.tiedToNext) return;
            const next = cellIndex === cells.length - 1 ? track[barIndex + 1]?.[0]?.content : undefined;
            if (next?.kind !== 'note' || !samePitch(cell.content.pitch, next.pitch)) throw new RangeError('tie');
          }),
        );
      }
    }
    let clefs: Clef[] | undefined;
    if (data.clefs !== undefined) {
      if (!Array.isArray(data.clefs) || data.clefs.length !== voices || !data.clefs.every((clef) => clef === 'treble' || clef === 'bass')) return undefined;
      clefs = data.clefs as Clef[];
    }
    const state = withFixedRest({ ...template, tracks, ...(clefs ? { clefs } : {}) });
    // the pure functions the screen uses must all work on it
    for (let voice = 0; voice < voices; voice++) if (voice !== cantusVoice) notationEvents(state, voice);
    playbackVoices(state, true);
    toExercise(state);
    return state;
  } catch {
    return undefined;
  }
}
