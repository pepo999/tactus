/**
 * All the sounds in one row, to choose one or go from one to the next: the user's modified sound ("Custom", when there is one), the built-in
 * presets and the user's saved ones. Pure.
 */
import { SOUND_PRESETS, sameSound, type SoundSettings, type UserPreset } from '../core';

export const CUSTOM_KEY = 'c:';

export interface PresetEntry {
  /** `b:<id>` for a built-in preset, `u:<name>` for one of the user's, `c:` for the modified sound. */
  readonly key: string;
  readonly settings: SoundSettings;
}

export function presetEntries(own: readonly UserPreset[], custom?: SoundSettings): PresetEntry[] {
  return [
    ...(custom ? [{ key: CUSTOM_KEY, settings: custom }] : []),
    ...SOUND_PRESETS.map((p) => ({ key: `b:${p.id}`, settings: p.settings })),
    ...own.map((p) => ({ key: `u:${p.name}`, settings: p.settings })),
  ];
}

/** The modified sound to keep when `sound` comes into use: itself when no preset sounds like that, otherwise the one kept so far. */
export function customAfter(own: readonly UserPreset[], sound: SoundSettings, kept?: SoundSettings): SoundSettings | undefined {
  return presetIndex(presetEntries(own), sound) < 0 ? sound : kept;
}

/** The place of the sound in use, -1 when it is none of them. `last` (the key chosen last) decides between two presets that sound the same. */
export function presetIndex(entries: readonly PresetEntry[], sound: SoundSettings, last?: string): number {
  const chosen = entries.findIndex((entry) => entry.key === last && sameSound(entry.settings, sound));
  return chosen >= 0 ? chosen : entries.findIndex((entry) => sameSound(entry.settings, sound));
}

/** The next preset (`step` 1) or the one before (-1), round and round; from a sound that is no preset, the first or the last. */
export function presetBeside(entries: readonly PresetEntry[], sound: SoundSettings, step: 1 | -1, last?: string): PresetEntry {
  const at = presetIndex(entries, sound, last);
  const next = at < 0 ? (step > 0 ? 0 : entries.length - 1) : (at + step + entries.length) % entries.length;
  return entries[next] as PresetEntry;
}
