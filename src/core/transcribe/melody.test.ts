import { describe, expect, it } from 'vitest';
import { parseMelody, type Melody } from './melody';

const good: Melody = { items: [{ start: 0, length: 2, midi: 60 }, { start: 2, length: 2 }, { start: 4, length: 4, midi: 62, uncertain: true }], bpm: 90, beats: 4, perBeat: 2, key: { tonic: 0, scale: 'major' } };

describe('parseMelody', () => {
  it('reads what it wrote, with or without a key', () => {
    expect(parseMelody(JSON.parse(JSON.stringify(good)))).toEqual(good);
    const { key: _key, ...none } = good;
    expect(parseMelody(JSON.parse(JSON.stringify(none)))).toEqual(none);
  });
  it('drops damaged data', () => {
    for (const bad of [null, 5, { ...good, bpm: 10 }, { ...good, beats: 13 }, { ...good, perBeat: 3 }, { ...good, key: { tonic: 12, scale: 'major' } }, { ...good, items: [{ start: 1, length: 2, midi: 60 }] }, { ...good, items: [{ start: 0, length: 2 }, { start: 2, length: 2 }] }, { ...good, items: [{ start: 0, length: 2, midi: 300 }] }])
      expect(parseMelody(bad)).toBeUndefined();
  });
});

describe('modal keys', () => {
  it('reads every scale of the key choice and refuses others', async () => {
    const { parseMelody } = await import('./melody');
    const base = { items: [{ start: 0, length: 8 }], bpm: 90, beats: 4, perBeat: 2 };
    for (const scale of ['major', 'minor', 'dorian', 'phrygian', 'lydian', 'mixolydian'])
      expect(parseMelody({ ...base, key: { tonic: 2, scale } })?.key?.scale).toBe(scale);
    expect(parseMelody({ ...base, key: { tonic: 2, scale: 'locrian' } })).toBeUndefined();
  });
});
