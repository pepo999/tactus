import { describe, expect, it } from 'vitest';
import { DEFAULT_KEYBOARD_SETTINGS, MAX_KEY_WIDTH, MIN_KEY_WIDTH, isBlackKey, parseKeyboardSettings } from './keyboard';

describe('parseKeyboardSettings', () => {
  it('gives the defaults for nothing or junk', () => {
    expect(parseKeyboardSettings(undefined)).toEqual(DEFAULT_KEYBOARD_SETTINGS);
    expect(parseKeyboardSettings('x')).toEqual(DEFAULT_KEYBOARD_SETTINGS);
    expect(parseKeyboardSettings({ colors: 'pink', keyWidth: 'wide', first: NaN, names: 1 })).toEqual(DEFAULT_KEYBOARD_SETTINGS);
  });
  it('keeps valid fields and clamps the numbers', () => {
    expect(parseKeyboardSettings({ colors: 'inverted', names: true, lock: true, fast: false, keyWidth: 90, first: 60 })).toMatchObject({ colors: 'inverted', names: true, lock: true, fast: false, keyWidth: 90, first: 60 });
    expect(parseKeyboardSettings({ keyWidth: 5 }).keyWidth).toBe(MIN_KEY_WIDTH);
    expect(parseKeyboardSettings({ keyWidth: 500 }).keyWidth).toBe(MAX_KEY_WIDTH);
    expect(parseKeyboardSettings({ first: 200 }).first).toBe(108);
    expect(parseKeyboardSettings({ first: 0 }).first).toBe(21);
  });
  it('loads an old save with the old default width as the new default', () => {
    expect(parseKeyboardSettings({ keyWidth: 46 }).keyWidth).toBe(DEFAULT_KEYBOARD_SETTINGS.keyWidth);
    expect(parseKeyboardSettings({ keyWidth: 100 }).keyWidth).toBe(100);
  });
  it('has "fast response" on unless a save says false', () => {
    expect(parseKeyboardSettings({}).fast).toBe(true);
    expect(parseKeyboardSettings({ fast: false }).fast).toBe(false);
  });
  it('moves a black key down to the white key below', () => {
    expect(isBlackKey(61)).toBe(true);
    expect(parseKeyboardSettings({ first: 61 }).first).toBe(60);
  });
});
