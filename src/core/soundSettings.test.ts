import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SOUND_SETTINGS,
  DEFAULT_SUPERSAW_WIDTH,
  HEADROOM_DB,
  WAVEFORMS,
  parseSoundSettings,
  SOUND_PRESETS,
  SUPERSAW_MAX_SPREAD_CENTS,
  supersawSpreadCents,
  validateSoundSettings,
  type SoundSettings,
} from './soundSettings';

describe('validateSoundSettings', () => {
  it('accepts the default and every preset', () => {
    expect(validateSoundSettings(DEFAULT_SOUND_SETTINGS)).toEqual([]);
    for (const preset of SOUND_PRESETS) expect(validateSoundSettings(preset.settings), preset.id).toEqual([]);
  });

  it('accepts the limits of the ranges', () => {
    const edge: SoundSettings = { waveform: 'sine', envelope: { attack: 0.001, decay: 2, sustain: 0, release: 5 }, supersawWidth: 1 };
    expect(validateSoundSettings(edge)).toEqual([]);
  });

  it.each([
    ['attack', { attack: 0 }],
    ['decay', { decay: 3 }],
    ['sustain', { sustain: 1.1 }],
    ['sustain', { sustain: -0.1 }],
    ['release', { release: Number.NaN }],
  ])('rejects an out-of-range %s', (field, change) => {
    const bad = { ...DEFAULT_SOUND_SETTINGS, envelope: { ...DEFAULT_SOUND_SETTINGS.envelope, ...change } };
    expect(validateSoundSettings(bad).join()).toContain(field);
  });

  it.each([-0.1, 1.5, Number.NaN])('rejects a supersaw width of %d', (supersawWidth) => {
    expect(validateSoundSettings({ ...DEFAULT_SOUND_SETTINGS, supersawWidth }).join()).toContain('supersawWidth');
  });

  it('rejects an unknown waveform', () => {
    const bad = { ...DEFAULT_SOUND_SETTINGS, waveform: 'noise' } as unknown as SoundSettings;
    expect(validateSoundSettings(bad).join()).toContain('waveform');
  });
});

describe('parseSoundSettings', () => {
  it('returns the default for missing or non-object data', () => {
    for (const data of [undefined, null, 42, 'x', []]) expect(parseSoundSettings(data)).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('keeps valid saved settings', () => {
    const saved = SOUND_PRESETS[2]?.settings;
    expect(parseSoundSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it('replaces only the invalid fields', () => {
    const parsed = parseSoundSettings({ waveform: 'square', envelope: { attack: 99, decay: 0.5, sustain: 'loud' } });
    expect(parsed.waveform).toBe('square');
    expect(parsed.envelope).toEqual({ ...DEFAULT_SOUND_SETTINGS.envelope, decay: 0.5 });
  });

  it('keeps a valid supersaw width and replaces an invalid one', () => {
    expect(parseSoundSettings({ supersawWidth: 0.8 }).supersawWidth).toBe(0.8);
    expect(parseSoundSettings({ supersawWidth: 3 }).supersawWidth).toBe(DEFAULT_SOUND_SETTINGS.supersawWidth);
  });

  it('maps the width to a detune spread', () => {
    expect(supersawSpreadCents(0)).toBe(0);
    expect(supersawSpreadCents(1)).toBe(SUPERSAW_MAX_SPREAD_CENTS);
    expect(supersawSpreadCents(DEFAULT_SUPERSAW_WIDTH)).toBeLessThan(SUPERSAW_MAX_SPREAD_CENTS / 2);
  });

  it('always produces valid settings', () => {
    expect(validateSoundSettings(parseSoundSettings({ waveform: 1, envelope: { release: -3 } }))).toEqual([]);
  });
});

describe('HEADROOM_DB', () => {
  it('turns every waveform down, the bright ones (square, sawtooth) more than the soft ones', () => {
    for (const waveform of WAVEFORMS) expect(HEADROOM_DB[waveform], waveform).toBeLessThan(0);
    expect(HEADROOM_DB.square).toBeLessThan(HEADROOM_DB.sine);
    expect(HEADROOM_DB.sawtooth).toBeLessThan(HEADROOM_DB.triangle);
  });
});
