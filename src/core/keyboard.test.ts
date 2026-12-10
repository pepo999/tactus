import { describe, expect, it } from 'vitest';
import { DEFAULT_KEY_WIDTH, DEFAULT_KEYBOARD_SETTINGS, MAX_KEY_WIDTH, MIN_KEY_WIDTH, isBlackKey, parseKeyboardSettings } from './keyboard';

describe('parseKeyboardSettings', () => {
  it('gives the defaults for nothing or junk', () => {
    expect(parseKeyboardSettings(undefined)).toEqual(DEFAULT_KEYBOARD_SETTINGS);
    expect(parseKeyboardSettings('x')).toEqual(DEFAULT_KEYBOARD_SETTINGS);
    expect(parseKeyboardSettings({ colors: 'pink', fullKeyWidth: 'wide', first: NaN, names: 1 })).toEqual(DEFAULT_KEYBOARD_SETTINGS);
  });
  it('keeps valid fields and clamps the numbers', () => {
    expect(parseKeyboardSettings({ colors: 'inverted', names: true, fast: true, fullKeyWidth: 90, first: 60 })).toMatchObject({ colors: 'inverted', names: true, fast: true, fullKeyWidth: 90, first: 60 });
    expect(parseKeyboardSettings({ fullKeyWidth: 5 }).fullKeyWidth).toBe(MIN_KEY_WIDTH);
    expect(parseKeyboardSettings({ fullKeyWidth: 500 }).fullKeyWidth).toBe(MAX_KEY_WIDTH);
    expect(parseKeyboardSettings({ first: 200 }).first).toBe(108);
    expect(parseKeyboardSettings({ first: 0 }).first).toBe(21);
  });
  it('ignores the old width and lock fields of earlier saves', () => {
    const old = parseKeyboardSettings({ keyWidth: 100, lock: true });
    expect(old).toEqual(DEFAULT_KEYBOARD_SETTINGS);
    expect(old.fullKeyWidth).toBe(DEFAULT_KEYBOARD_SETTINGS.fullKeyWidth);
  });
  it('loads the old real-size default (148) as the new default', () => {
    expect(parseKeyboardSettings({ fullKeyWidth: 148 }).fullKeyWidth).toBe(DEFAULT_KEY_WIDTH);
  });
  it('has "fast response" off unless a save says true', () => {
    expect(parseKeyboardSettings({}).fast).toBe(false);
    expect(parseKeyboardSettings({ fast: true }).fast).toBe(true);
    expect(parseKeyboardSettings({ fast: false }).fast).toBe(false);
  });
  it('moves a black key down to the white key below', () => {
    expect(isBlackKey(61)).toBe(true);
    expect(parseKeyboardSettings({ first: 61 }).first).toBe(60);
  });
});
