import { describe, expect, it } from 'vitest';
import {
  CUTOFF_MAX,
  CUTOFF_MIN,
  cutoffAt,
  cutoffPosition,
  DEFAULT_FILTER,
  DEFAULT_LFO,
  LFO_MAX_RATE,
  partialsOf,
  RESONANCE_MAX,
  usesFilter,
  DEFAULT_SOUND_SETTINGS,
  DEFAULT_EXTRA,
  HEADROOM_DB,
  MAX_SEMITONES,
  OSCILLATOR_COUNT,
  overlapDb,
  parseSoundSettings,
  semitoneRatio,
  SOUND_PRESETS,
  cleanPresetName,
  parseUserPresets,
  presetNameProblem,
  sameSound,
  MAX_PRESET_NAME_LENGTH,
  validateSoundSettings,
  vibratoDepth,
  VIBRATO_MAX_CENTS,
  VIBRATO_MAX_RATE,
  VIBRATO_MIN_RATE,
  DEFAULT_VIBRATO,
  volumeToDb,
  WAVEFORMS,
  type Oscillator,
  type SoundSettings,
} from './soundSettings';

const first = (settings: SoundSettings): Oscillator => settings.oscillators[0] as Oscillator;
const withFirst = (change: Partial<Oscillator>, base = DEFAULT_SOUND_SETTINGS): SoundSettings => ({
  ...base,
  oscillators: base.oscillators.map((o, i) => (i === 0 ? { ...o, ...change } : o)),
});
const withSecond = (change: Partial<Oscillator>): SoundSettings => ({
  ...DEFAULT_SOUND_SETTINGS,
  oscillators: DEFAULT_SOUND_SETTINGS.oscillators.map((o, i) => (i === 1 ? { ...o, ...change } : o)),
});

describe('validateSoundSettings', () => {
  it('accepts the default and every preset, which have four oscillators and at least one on', () => {
    expect(validateSoundSettings(DEFAULT_SOUND_SETTINGS)).toEqual([]);
    for (const preset of SOUND_PRESETS) {
      expect(validateSoundSettings(preset.settings), preset.id).toEqual([]);
      expect(preset.settings.oscillators).toHaveLength(OSCILLATOR_COUNT);
      expect(preset.settings.oscillators.some((o) => o.on)).toBe(true);
    }
  });

  it('accepts the limits of the ranges', () => {
    const edge: SoundSettings = {
      vibrato: { depthCents: VIBRATO_MAX_CENTS, rateHz: VIBRATO_MIN_RATE },
      filter: { cutoff: CUTOFF_MIN, resonance: RESONANCE_MAX },
      lfo: { target: 'cutoff', depth: 1, rateHz: LFO_MAX_RATE },
      oscillators: [
        { on: true, waveform: 'sine', envelope: { attack: 0.001, decay: 2, sustain: 0, release: 5 }, semitones: MAX_SEMITONES, cents: 100, volume: 0, harmonics: 0 },
        { on: true, waveform: 'pwm', envelope: { attack: 0.001, decay: 2, sustain: 1, release: 5 }, semitones: -MAX_SEMITONES, cents: -100, volume: 1, harmonics: 1 },
        DEFAULT_EXTRA,
        DEFAULT_EXTRA,
      ],
    };
    expect(validateSoundSettings(edge)).toEqual([]);
  });

  it('rejects all oscillators off and a wrong number of them', () => {
    expect(validateSoundSettings(withFirst({ on: false })).join()).toContain('at least one');
    expect(validateSoundSettings({ ...DEFAULT_SOUND_SETTINGS, oscillators: [first(DEFAULT_SOUND_SETTINGS)] }).join()).toContain('oscillators');
  });

  it.each([
    ['attack', { attack: 0 }],
    ['decay', { decay: 3 }],
    ['sustain', { sustain: 1.1 }],
    ['sustain', { sustain: -0.1 }],
    ['release', { release: Number.NaN }],
  ])('rejects an out-of-range %s', (field, change) => {
    const bad = withSecond({ envelope: { ...DEFAULT_EXTRA.envelope, ...change } });
    expect(validateSoundSettings(bad).join()).toContain(field);
  });

  it.each([[37], [-37], [1.5], [Number.NaN]])('rejects %d semitones', (semitones) => {
    expect(validateSoundSettings(withSecond({ semitones })).join()).toContain('semitones');
    expect(validateSoundSettings(withFirst({ semitones })).join()).toContain('semitones');
  });

  it.each([[101], [-101], [0.5], [Number.NaN]])('rejects a fine tuning of %d cents', (cents) => {
    expect(validateSoundSettings(withSecond({ cents })).join()).toContain('cents');
  });

  it.each([-0.1, 1.5, Number.NaN])('rejects a volume of %d', (volume) => {
    expect(validateSoundSettings(withSecond({ volume })).join()).toContain('volume');
  });

  it('rejects an unknown waveform', () => {
    expect(validateSoundSettings(withFirst({ waveform: 'noise' as never })).join()).toContain('waveform');
  });
});

describe('parseSoundSettings', () => {
  it('returns the default for missing or non-object data', () => {
    for (const data of [undefined, null, 42, 'x', []]) expect(parseSoundSettings(data)).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('keeps valid saved settings', () => {
    const saved = SOUND_PRESETS[1]?.settings;
    expect(parseSoundSettings(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it('replaces only the invalid fields', () => {
    const parsed = parseSoundSettings({ oscillators: [{ on: true, waveform: 'square', envelope: { attack: 99, decay: 0.5, sustain: 'loud' } }] });
    expect(first(parsed).waveform).toBe('square');
    expect(first(parsed).envelope).toEqual({ ...first(DEFAULT_SOUND_SETTINGS).envelope, decay: 0.5 });
    expect(parsed.oscillators).toHaveLength(OSCILLATOR_COUNT);
  });

  it('turns the removed supersaw into a sawtooth', () => {
    expect(first(parseSoundSettings({ oscillators: [{ waveform: 'supersaw' }] })).waveform).toBe('sawtooth');
    expect(first(parseSoundSettings({ waveform: 'supersaw' })).waveform).toBe('sawtooth');
  });

  it('is never silent: with every oscillator off the first is switched on', () => {
    const parsed = parseSoundSettings({ oscillators: [{ on: false }, { on: false }, { on: false }, { on: false }] });
    expect(parsed.oscillators.map((o) => o.on)).toEqual([true, false, false, false]);
  });

  it('loads settings saved with two oscillators (a first at the top and `second`)', () => {
    const old = {
      waveform: 'square',
      envelope: { attack: 0.01, decay: 0.05, sustain: 0.9, release: 0.15 },
      semitones: 2,
      volume: 0.8,
      second: { on: true, waveform: 'pulse', semitones: 12, cents: -30, volume: 0.25, envelope: { attack: 0.1 } },
    };
    const parsed = parseSoundSettings(old);
    expect(first(parsed)).toMatchObject({ on: true, waveform: 'square', semitones: 2, cents: 0, volume: 0.8 });
    expect(parsed.oscillators[1]).toMatchObject({ on: true, waveform: 'pulse', semitones: 12, cents: -30, volume: 0.25 });
    expect(parsed.oscillators[1]?.envelope.attack).toBe(0.1);
    expect(parsed.oscillators.slice(2).map((o) => o.on)).toEqual([false, false]);
  });

  it('loads settings saved before the second oscillator existed, with it off', () => {
    const parsed = parseSoundSettings({ waveform: 'square', envelope: { attack: 0.01, decay: 0.05, sustain: 0.9, release: 0.15 }, supersawWidth: 0.3 });
    expect(parsed.oscillators[1]).toEqual(DEFAULT_EXTRA);
    expect(first(parsed).waveform).toBe('square');
  });

  it('replaces invalid fields of an extra oscillator by its defaults', () => {
    const bad = parseSoundSettings({ second: { on: 'yes', semitones: 40, volume: 3 } });
    expect(bad.oscillators[1]).toEqual(DEFAULT_EXTRA);
  });

  it('always produces valid settings', () => {
    expect(validateSoundSettings(parseSoundSettings({ waveform: 1, envelope: { release: -3 } }))).toEqual([]);
    expect(validateSoundSettings(parseSoundSettings({ oscillators: 'x' }))).toEqual([]);
  });
});

describe('pitch, volume and headroom', () => {
  it('maps semitones and cents to a frequency ratio and a volume to decibels', () => {
    expect(semitoneRatio(0)).toBe(1);
    expect(semitoneRatio(12)).toBeCloseTo(2, 9);
    expect(semitoneRatio(-12)).toBeCloseTo(0.5, 9);
    expect(semitoneRatio(MAX_SEMITONES)).toBeCloseTo(2 ** (MAX_SEMITONES / 12), 9);
    expect(semitoneRatio(0, 100)).toBeCloseTo(semitoneRatio(1), 9);
    expect(semitoneRatio(7, -50)).toBeCloseTo(2 ** (6.5 / 12), 9);
    expect(volumeToDb(1)).toBe(0);
    expect(volumeToDb(0.5)).toBeCloseTo(-6.02, 1);
    expect(volumeToDb(0)).toBe(Number.NEGATIVE_INFINITY);
  });

  it('turns the oscillators down more as more of them sound', () => {
    expect(overlapDb(1)).toBe(0);
    expect(overlapDb(2)).toBeLessThan(overlapDb(1));
    expect(overlapDb(4)).toBeLessThanOrEqual(overlapDb(3));
    expect(overlapDb(3)).toBeLessThan(overlapDb(2));
  });
});

describe('HEADROOM_DB', () => {
  it('turns every waveform down, the bright ones (square, sawtooth) more than the soft ones', () => {
    for (const waveform of WAVEFORMS) expect(HEADROOM_DB[waveform], waveform).toBeLessThan(0);
    expect(HEADROOM_DB.square).toBeLessThan(HEADROOM_DB.sine);
    expect(HEADROOM_DB.sawtooth).toBeLessThan(HEADROOM_DB.triangle);
  });
});

describe('vibrato', () => {
  it('is off by default, and only the sounds that sing have it', () => {
    expect(DEFAULT_SOUND_SETTINGS.vibrato.depthCents).toBe(0);
    expect(SOUND_PRESETS.filter((p) => p.settings.vibrato.depthCents > 0).map((p) => p.id)).toEqual(['strings', 'flute', 'voice']);
  });
  it('validates its ranges', () => {
    const with_ = (depthCents: number, rateHz: number): SoundSettings => ({ ...DEFAULT_SOUND_SETTINGS, vibrato: { depthCents, rateHz } });
    expect(validateSoundSettings(with_(VIBRATO_MAX_CENTS, VIBRATO_MAX_RATE))).toEqual([]);
    expect(validateSoundSettings(with_(VIBRATO_MAX_CENTS + 1, 5)).join()).toContain('depthCents');
    expect(validateSoundSettings(with_(-1, 5)).join()).toContain('depthCents');
    expect(validateSoundSettings(with_(10, VIBRATO_MIN_RATE - 0.1)).join()).toContain('rateHz');
    expect(validateSoundSettings(with_(10, Number.NaN)).join()).toContain('rateHz');
  });
  it('is read from saved settings, and old settings without it have none', () => {
    expect(parseSoundSettings({ oscillators: [], vibrato: { depthCents: 20, rateHz: 6 } }).vibrato).toEqual({ depthCents: 20, rateHz: 6 });
    expect(parseSoundSettings({ oscillators: [] }).vibrato).toEqual(DEFAULT_VIBRATO);
    expect(parseSoundSettings({ vibrato: { depthCents: 999, rateHz: 'fast' } }).vibrato).toEqual(DEFAULT_VIBRATO);
  });
  it('maps cents and speed to the delay line depth: 0 when off, never above 1, and the cents come back from the depth', () => {
    expect(vibratoDepth(0, 5)).toBe(0);
    for (let rate = VIBRATO_MIN_RATE; rate <= VIBRATO_MAX_RATE; rate += 0.5) expect(vibratoDepth(VIBRATO_MAX_CENTS, rate)).toBeLessThanOrEqual(1);
    expect(vibratoDepth(VIBRATO_MAX_CENTS, VIBRATO_MIN_RATE)).toBeLessThan(1);
    // peak pitch ratio of the delay line = 1 + 2 pi r (depth x 0.005 / 2)
    const depth = vibratoDepth(20, 5);
    expect(1200 * Math.log2(1 + 2 * Math.PI * 5 * ((depth * 0.005) / 2))).toBeCloseTo(20, 6);
    expect(vibratoDepth(20, 8)).toBeLessThan(vibratoDepth(20, 4));
  });
});

describe('instrument presets', () => {
  it('are valid and have the expected names', () => {
    for (const id of ['piano', 'organ', 'guitar', 'voice']) {
      const found = SOUND_PRESETS.find((p) => p.id === id);
      expect(found, id).toBeDefined();
      expect(validateSoundSettings((found as (typeof SOUND_PRESETS)[number]).settings)).toEqual([]);
    }
  });
});

describe('user preset names', () => {
  it('accepts letters, digits, spaces, hyphens and underscores', () => {
    expect(presetNameProblem('Mio suono 2', [])).toBeNull();
    expect(presetNameProblem('Più-caldo_è', [])).toBeNull();
  });
  it('refuses empty, special characters, too long and taken names (capitals and extra spaces do not count)', () => {
    expect(presetNameProblem('   ', [])).toBe('empty');
    expect(presetNameProblem('a/b', [])).toBe('specialCharacters');
    expect(presetNameProblem('<b>x</b>', [])).toBe('specialCharacters');
    expect(presetNameProblem('x'.repeat(MAX_PRESET_NAME_LENGTH + 1), [])).toBe('tooLong');
    expect(presetNameProblem('piano', ['Piano'])).toBe('exists');
    expect(presetNameProblem(' mio   suono ', ['Mio suono'])).toBe('exists');
    expect(cleanPresetName('  a   b ')).toBe('a b');
  });
  it('parseUserPresets drops bad entries and repeated names, and repairs damaged settings', () => {
    const good = SOUND_PRESETS[3]?.settings ?? DEFAULT_SOUND_SETTINGS;
    const read = parseUserPresets([{ name: 'A', settings: good }, { name: 'a', settings: good }, { name: 'x$', settings: good }, { settings: good }, { name: 'B', settings: 5 }, 7]);
    expect(read.map((p) => p.name)).toEqual(['A', 'B']);
    expect(sameSound(read[0]?.settings as typeof good, good)).toBe(true);
    expect(parseUserPresets('nope')).toEqual([]);
  });
});

describe('harmonics, filter and LFO', () => {
  it('keeps the browser waveform while all its harmonics are there, and darkens it step by step', () => {
    expect(partialsOf('sawtooth', 1)).toBeUndefined();
    expect(partialsOf('sine', 0.3)).toBeUndefined();
    const upper = (harmonics: number): number => (partialsOf('sawtooth', harmonics) as number[]).slice(1).reduce((sum, x) => sum + Math.abs(x), 0);
    expect(upper(0.9)).toBeGreaterThan(upper(0.6));
    expect(upper(0.6)).toBeGreaterThan(upper(0.3));
    expect(partialsOf('sawtooth', 0)).toEqual([1]);
  });
  it('always builds the organ pipe and the string, whose fundamental is there', () => {
    for (const waveform of ['organ', 'string'] as const) for (const harmonics of [0, 0.5, 1]) expect(Math.abs((partialsOf(waveform, harmonics) as number[])[0] as number)).toBeGreaterThan(0.3);
  });
  it('reads a sound saved before they existed as the same sound', () => {
    const { filter: _f, lfo: _l, oscillators, vibrato } = DEFAULT_SOUND_SETTINGS;
    const old = { vibrato, oscillators: oscillators.map(({ harmonics: _h, ...o }) => o) };
    const read = parseSoundSettings(old);
    expect(sameSound(read, DEFAULT_SOUND_SETTINGS)).toBe(true);
    expect(usesFilter(read)).toBe(false);
  });
  it('reads every preset back unchanged, and drops bad values', () => {
    for (const { id, settings } of SOUND_PRESETS) expect(sameSound(parseSoundSettings(JSON.parse(JSON.stringify(settings))), settings), id).toBe(true);
    const bad = parseSoundSettings({ ...DEFAULT_SOUND_SETTINGS, filter: { cutoff: 5, resonance: 'x' }, lfo: { target: 'pitch', depth: 3, rateHz: 0 } });
    expect([bad.filter, bad.lfo]).toEqual([DEFAULT_FILTER, DEFAULT_LFO]);
  });
  it('gives the cutoff slider its whole range', () => {
    expect([cutoffAt(0), cutoffAt(1)]).toEqual([CUTOFF_MIN, CUTOFF_MAX]);
    expect(cutoffAt(cutoffPosition(1100))).toBe(1100);
  });
  it('keeps the presets light: at most three oscillators', () => {
    for (const { id, settings } of SOUND_PRESETS) expect(settings.oscillators.filter((o) => o.on).length, id).toBeLessThanOrEqual(3);
  });
});
