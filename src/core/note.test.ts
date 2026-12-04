import { describe, expect, it } from 'vitest';
import { HALF, WHOLE } from './duration';
import { formatEvent, note, parseEvent, parseNote, rest } from './note';
import { parsePitch } from './pitch';

describe('note / rest', () => {
  it('creates an untied note by default', () => {
    expect(note(parsePitch('D4'), WHOLE)).toEqual({
      kind: 'note',
      pitch: parsePitch('D4'),
      duration: WHOLE,
      tiedToNext: false,
    });
  });

  it('creates a rest', () => {
    expect(rest(HALF)).toEqual({ kind: 'rest', duration: HALF });
  });
});

describe('parseEvent / formatEvent', () => {
  it.each(['C4:1', 'F#3:1/2', 'Bb5:1/4', 'A4:1/2~', 'R:1/2', 'R:1'])('round-trips %s', (text) => {
    expect(formatEvent(parseEvent(text))).toBe(text);
  });

  it('parses a tied note', () => {
    expect(parseEvent('E4:1/2~')).toEqual(note(parsePitch('E4'), HALF, true));
  });

  it('parses a rest', () => {
    expect(parseEvent('R:1/2')).toEqual(rest(HALF));
  });

  it.each(['', 'C4', 'C4:', ':1', 'C4:1:2', 'H4:1', 'C4:x', 'R:1/2~', 'C4:~'])('rejects "%s"', (text) => {
    expect(() => parseEvent(text)).toThrow();
  });
});

describe('parseNote', () => {
  it('parses a note', () => {
    expect(parseNote('E4:1/2')).toEqual(note(parsePitch('E4'), HALF));
  });

  it('rejects a rest', () => {
    expect(() => parseNote('R:1/2')).toThrow(SyntaxError);
  });
});
