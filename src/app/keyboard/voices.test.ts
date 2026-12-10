import { describe, expect, it } from 'vitest';
import { createVoiceTable, heldKeys, release, take } from './voices';

describe('keyboard voices', () => {
  it('gives each key its own voice and releases exactly that one', () => {
    const table = createVoiceTable(4);
    const a = take(table, 64).voice;
    const b = take(table, 65).voice;
    expect(a).not.toBe(b);
    expect(release(table, 65)).toBe(b);
    expect(heldKeys(table)).toEqual([64]);
    expect(release(table, 65)).toBeUndefined();
  });
  it('reuses the free voice released longest ago before one released a moment ago', () => {
    const table = createVoiceTable(3);
    const a = take(table, 60).voice;
    const b = take(table, 62).voice;
    release(table, 60);
    release(table, 62);
    const next = take(table, 64);
    expect([a, b]).not.toContain(next.voice); // the never-used voice goes first
    expect(next.stolen).toBeUndefined();
    release(table, 64);
    expect(take(table, 65).voice).toBe(a);
  });
  it('steals the oldest held voice when all are busy', () => {
    const table = createVoiceTable(2);
    const first = take(table, 60).voice;
    take(table, 62);
    const third = take(table, 64);
    expect(third.voice).toBe(first);
    expect(third.stolen).toBe(60);
    expect(heldKeys(table).sort()).toEqual([62, 64]);
    expect(release(table, 60)).toBeUndefined();
  });
});
