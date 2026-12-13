/**
 * The transcribed melody as it is kept and saved: items on a grid (see `score.ts`), the tempo, the metre, the grid and the key
 * (none = no key signature). Reading is strict: anything that is not what the editor could have produced gives undefined, so a
 * damaged save is dropped and never a crash.
 */
import { KEY_SCALES, type GuessedKey, type KeyScaleName } from './key';
import type { GridItem, PerBeat } from './rhythm';
import { MAX_BPM, MIN_BPM } from './rhythm';
import { normalizeItems } from './score';

export interface Melody {
  readonly items: readonly GridItem[];
  readonly bpm: number;
  /** The upper number of the time signature (2-12); the lower one is `unit`. */
  readonly beats: number;
  /** The lower number of the time signature; 4 when absent. */
  readonly unit?: 2 | 8;
  readonly perBeat: PerBeat;
  /** No measures: the sheet shows no bar lines, numbers or time signature (`beats` is then only the grid the notes are cut on). */
  readonly free?: true;
  /** undefined = no key signature */
  readonly key?: GuessedKey;
}

export const MAX_ITEMS = 2000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isInt = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

export function parseMelody(data: unknown): Melody | undefined {
  if (!isObject(data)) return undefined;
  const { items, bpm, beats, perBeat, key, free, unit } = data;
  if (!Array.isArray(items) || items.length > MAX_ITEMS) return undefined;
  if (typeof bpm !== 'number' || !(bpm >= MIN_BPM && bpm <= MAX_BPM)) return undefined;
  if (!isInt(beats, 2, 12)) return undefined;
  if (unit !== undefined && unit !== 2 && unit !== 4 && unit !== 8) return undefined;
  if (unit === 8 && perBeat === 1) return undefined;
  if (unit === 2 && beats > 4) return undefined;
  if (perBeat !== 1 && perBeat !== 2 && perBeat !== 4) return undefined;
  let tonality: GuessedKey | undefined;
  if (key !== undefined && key !== null) {
    if (!isObject(key) || !isInt(key.tonic, 0, 11) || !KEY_SCALES.includes(key.scale as KeyScaleName)) return undefined;
    tonality = { tonic: key.tonic, scale: key.scale as KeyScaleName };
  }
  const list: GridItem[] = [];
  let at = 0;
  for (const item of items) {
    if (!isObject(item) || !isInt(item.start, 0, 1_000_000) || !isInt(item.length, 1, 1_000_000) || item.start !== at) return undefined;
    if (item.midi !== undefined && !isInt(item.midi, 0, 127)) return undefined;
    list.push({ start: item.start, length: item.length, ...(item.midi !== undefined ? { midi: item.midi as number } : {}), ...(item.uncertain === true ? { uncertain: true } : {}) });
    at += item.length;
  }
  if (JSON.stringify(normalizeItems(list)) !== JSON.stringify(list)) return undefined;
  return { items: list, bpm: Math.round(bpm), beats, perBeat, ...(unit === 2 || unit === 8 ? { unit } : {}), ...(free === true ? { free: true as const } : {}), ...(tonality ? { key: tonality } : {}) };
}
