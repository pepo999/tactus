import { describe, expect, it } from 'vitest';
import { SOUND_PRESETS } from '../core';
import {
  DEFAULT_APP_SETTINGS,
  loadSettings,
  parseAppSettings,
  saveSettings,
  STORAGE_KEY,
  type KeyValueStorage,
} from './settings';
import { THEME_IDS, THEME_VARIABLES, THEMES } from './theme';

function fakeStorage(initial?: string): KeyValueStorage & { value: string | null } {
  const store = { value: initial ?? null };
  return {
    get value() {
      return store.value;
    },
    getItem: () => store.value,
    setItem: (_key, value) => {
      store.value = value;
    },
  };
}

describe('themes', () => {
  it('define every variable, for every theme', () => {
    for (const id of THEME_IDS) {
      expect(Object.keys(THEMES[id].variables).sort(), id).toEqual([...THEME_VARIABLES].sort());
    }
  });
});

describe('app settings', () => {
  it('start from the defaults when nothing is saved', () => {
    expect(loadSettings(fakeStorage())).toEqual(DEFAULT_APP_SETTINGS);
  });

  it('save and load back', () => {
    const storage = fakeStorage();
    const settings = { theme: 'dark' as const, sound: SOUND_PRESETS[2]?.settings ?? DEFAULT_APP_SETTINGS.sound, tempo: 96, tempoUnits: { species1: 'semibreve' as const, harmony: 'minim' as const }, tempos: { species1: 50, 'tonal:3:2': 120 }, intervalTempo: 80, tapOffset: 20, tuning: 442, sheetView: 'full' as const, counterpointStyle: 'tonal' as const, metronome: { ...DEFAULT_APP_SETTINGS.metronome, bpm: 132, flash: true }, language: 'en' as const, playhead: false, soundOpen: false, harmonyNumerals: true, choraleNumerals: false, choraleOrder: 'bwv' as const, audioBuffer: 'large' as const, masterVolume: 0.9, temperament: { id: 'meantone' as const, tonic: { step: 3 as const, alter: 0 as const }, followExercise: false }, keyboard: { ...DEFAULT_APP_SETTINGS.keyboard, colors: 'inverted' as const, names: true, fullKeyWidth: 60, first: 60 }, userPresets: [{ name: 'Mio suono', settings: SOUND_PRESETS[3]?.settings ?? DEFAULT_APP_SETTINGS.sound }], tuner: { colors: true, noteColors: DEFAULT_APP_SETTINGS.tuner.noteColors.map((color, index) => (index === 0 ? '#123456' : color)) } };
    expect(saveSettings(storage, settings)).toBe(true);
    expect(loadSettings(storage)).toEqual(settings);
  });

  it('the tempo units are read key by key; a wrong unit is dropped', () => {
    expect(parseAppSettings({ tempoUnits: { species1: 'minim', species2: 'quaver', harmony: 3 } }).tempoUnits).toEqual({ species1: 'minim' });
    expect(parseAppSettings({}).tempoUnits).toEqual({});
  });

  it('old saves have equal temperament and the default keyboard; junk is repaired', () => {
    expect(parseAppSettings({}).temperament).toEqual({ id: 'equal', tonic: { step: 0, alter: 0 }, followExercise: true });
    expect(parseAppSettings({}).keyboard).toEqual(DEFAULT_APP_SETTINGS.keyboard);
    expect(parseAppSettings({ temperament: { id: 'nope', tonic: { step: 3, alter: 1 } } }).temperament).toEqual({ id: 'equal', tonic: { step: 3, alter: 1 }, followExercise: true });
    expect(parseAppSettings({ temperament: { id: 'just', tonic: { step: 1, alter: 1 } } }).temperament.tonic).toEqual({ step: 0, alter: 0 });
  });

  it('the language is saved, and a wrong one falls back to the default', () => {
    expect(parseAppSettings({ language: 'en' }).language).toBe('en');
    expect(parseAppSettings({ language: 'fr' }).language).toBe('it'); // no window in the tests: Italian
  });

  it('survive damaged data', () => {
    expect(loadSettings(fakeStorage('{not json'))).toEqual(DEFAULT_APP_SETTINGS);
    expect(parseAppSettings({ theme: 'neon', sound: 7 })).toEqual(DEFAULT_APP_SETTINGS);
  });

  it('show the sheet scrolling sideways unless the user chose the whole sheet', () => {
    expect(DEFAULT_APP_SETTINGS.sheetView).toBe('scroll');
    expect(parseAppSettings({}).sheetView).toBe('scroll');
    expect(parseAppSettings({ sheetView: 'full' }).sheetView).toBe('full');
    expect(parseAppSettings({ sheetView: 'huge' }).sheetView).toBe('scroll');
  });

  it('read the pink theme saved under its old name', () => {
    expect(parseAppSettings({ theme: 'special' }).theme).toBe('dreamy');
  });

  it('keep the tempo within its range and default to the standard one', () => {
    expect(parseAppSettings({ tempo: 5 }).tempo).toBe(30);
    expect(parseAppSettings({ tempo: 500 }).tempo).toBe(240);
    expect(parseAppSettings({ tempo: 'fast' }).tempo).toBe(60);
    expect(parseAppSettings({}).tempo).toBe(60);
  });

  it('report a storage that refuses to save', () => {
    const full: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(saveSettings(full, DEFAULT_APP_SETTINGS)).toBe(false);
  });

  it('use one stable storage key', () => {
    expect(STORAGE_KEY).toBe('counterpoint-trainer.settings');
  });
});

describe('master volume setting', () => {
  it('has a louder default and loads old saves with it', () => {
    expect(DEFAULT_APP_SETTINGS.masterVolume).toBe(0.7);
    expect(parseAppSettings({ theme: 'dark' }).masterVolume).toBe(0.7);
  });

  it('is kept within 0..1 and bad values fall back to the default', () => {
    expect(parseAppSettings({ masterVolume: 0.25 }).masterVolume).toBe(0.25);
    expect(parseAppSettings({ masterVolume: 5 }).masterVolume).toBe(1);
    expect(parseAppSettings({ masterVolume: 'loud' }).masterVolume).toBe(0.7);
  });

  it('keeps the progress page choice only when it is valid', () => {
    const choice = { family: 'tonal', species: '2', voices: '3', t: 5 };
    expect(parseAppSettings({ progressChoice: choice }).progressChoice).toEqual(choice);
    expect(parseAppSettings({ progressChoice: { ...choice, species: '9' } }).progressChoice).toBeUndefined();
    expect(parseAppSettings({}).progressChoice).toBeUndefined();
  });
});

describe('tuning setting', () => {
  it('defaults to 440 Hz, is kept when valid and limited otherwise', () => {
    expect(parseAppSettings({}).tuning).toBe(440);
    expect(parseAppSettings({ tuning: 432 }).tuning).toBe(432);
    expect(parseAppSettings({ tuning: 5000 }).tuning).toBe(480);
    expect(parseAppSettings({ tuning: 'x' }).tuning).toBe(440);
  });

  it('keeps the interval tempo apart from the general one', () => {
    expect(parseAppSettings({ tempo: 100 }).intervalTempo).toBe(60);
    expect(parseAppSettings({ intervalTempo: 90 }).intervalTempo).toBe(90);
    expect(parseAppSettings({ intervalTempo: 'x' }).intervalTempo).toBe(60);
  });

  it('keeps the tap delay within plus or minus 300 ms', () => {
    expect(parseAppSettings({}).tapOffset).toBe(0);
    expect(parseAppSettings({ tapOffset: -40 }).tapOffset).toBe(-40);
    expect(parseAppSettings({ tapOffset: 999 }).tapOffset).toBe(300);
    expect(parseAppSettings({ tapOffset: 'x' }).tapOffset).toBe(0);
  });
});
