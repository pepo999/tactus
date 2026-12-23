import { describe, expect, it } from 'vitest';
import { SOUND_PRESETS, type SoundSettings } from '../core';
import { CUSTOM_KEY, customAfter, presetBeside, presetEntries, presetIndex } from './presetCycle';

const first = SOUND_PRESETS[0]!.settings;
const mine: SoundSettings = { ...first, vibrato: { depthCents: 13, rateHz: 3 } };

describe('going round the presets', () => {
  // the second of the user's presets sounds exactly like a built-in one
  const entries = presetEntries([{ name: 'Mio', settings: mine }, { name: 'Copia', settings: first }]);

  it('visits every one, the user’s included, and comes back, in both directions', () => {
    for (const step of [1, -1] as const) {
      let entry = entries[0]!;
      const seen: string[] = [];
      for (let i = 0; i < entries.length; i++) {
        entry = presetBeside(entries, entry.settings, step, entry.key);
        seen.push(entry.key);
      }
      expect(new Set(seen).size).toBe(entries.length);
      expect(entry.key).toBe(entries[0]!.key);
    }
  });

  it('keeps the modified sound among the others, until another one is made', () => {
    const own = [{ name: 'Mio', settings: mine }];
    const other: SoundSettings = { ...first, filter: { ...first.filter, cutoff: 900 } };
    const kept = customAfter(own, other);
    expect(kept).toEqual(other);
    // a preset is chosen: the modified sound stays, and going round finds it again
    expect(customAfter(own, first, kept)).toEqual(other);
    const all = presetEntries(own, kept);
    expect(presetBeside(all, mine, 1).key).toBe(CUSTOM_KEY);
    expect(presetBeside(all, first, -1).key).toBe(CUSTOM_KEY);
    expect(customAfter(own, first)).toBeUndefined();
  });

  it('starts from an end when the sound is no preset', () => {
    const other: SoundSettings = { ...first, vibrato: { depthCents: 31, rateHz: 7 } };
    expect(presetIndex(entries, other, 'b:soft')).toBe(-1);
    expect(presetBeside(entries, other, 1)).toBe(entries[0]);
    expect(presetBeside(entries, other, -1)).toBe(entries.at(-1));
  });
});
