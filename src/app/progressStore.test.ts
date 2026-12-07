import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, modal, parseEvents } from '../core';
import { createEditor, placeNote } from './editor/model';
import { clearProgress, errorRules, fingerprintOf, loadProgress, recordAnswer, recordFirstCheck } from './progressStore';
import type { KeyValueStorage } from './settings';

function fakeStorage(): KeyValueStorage {
  const values = new Map<string, string>();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, next) => { values.set(key, next); } };
}

const cantus = exercise({
  tonality: modal('dorian'),
  voices: [cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1 G4:1 F4:1 A4:1 G4:1 F4:1 E4:1 D4:1'))],
  source: { kind: 'generated', seed: 4 },
});

describe('progress store', () => {
  it('records only the first check of an exercise, and answers every time', () => {
    const storage = fakeStorage();
    const fields = { skill: 'counterpoint:1:2', score: 70, passed: true };
    expect(recordFirstCheck(fields, 'x', storage)).toBe(true);
    expect(recordFirstCheck({ ...fields, score: 100 }, 'x', storage)).toBe(false);
    recordAnswer({ skill: 'intervals:melodic', score: 100, passed: true, items: ['melodic:7'] }, storage);
    recordAnswer({ skill: 'intervals:melodic', score: 100, passed: true, items: ['melodic:7'] }, storage);
    const log = loadProgress(storage);
    expect(log.map((entry) => entry.score)).toEqual([70, 100, 100]);
    clearProgress(storage);
    expect(loadProgress(storage)).toEqual([]);
  });
  it('survives a damaged store', () => {
    const storage: KeyValueStorage = { getItem: () => '{not json', setItem: () => { throw new Error('full'); } };
    expect(loadProgress(storage)).toEqual([]);
    expect(() => recordAnswer({ skill: 'a', score: 0, passed: false }, storage)).not.toThrow();
  });
  it('fingerprints the exercise, not the notes written in it', () => {
    const empty = createEditor(cantus, 1, 'above');
    const written = placeNote(empty, { bar: 1, cell: 0 }, 30);
    expect(fingerprintOf(written)).toBe(fingerprintOf(empty));
    expect(fingerprintOf(createEditor(cantus, 1, 'below'))).not.toBe(fingerprintOf(empty));
  });
  it('lists the broken rules once', () => {
    const violation = (ruleId: string, severity: string) => ({ ruleId, severity, notes: [], params: {} }) as never;
    expect(errorRules([violation('cadence', 'error'), violation('cadence', 'error'), violation('tooManyLeaps', 'suggestion')])).toEqual(['cadence']);
  });
});

describe('badges from the store', () => {
  it('a third check without errors in a row earns the bronze badge, once, and keeps it', async () => {
    const { loadBadges } = await import('./badgeStore');
    const storage = fakeStorage();
    for (let i = 0; i < 4; i++) recordFirstCheck({ skill: 'counterpoint:1:2', score: 100, passed: true }, `ex${i}`, storage);
    const earned = loadBadges(storage).earned;
    expect(Object.keys(earned).filter((k) => k.startsWith('clean/counterpoint:1:2'))).toEqual(['clean/counterpoint:1:2#bronze']);
    clearProgress(storage);
    expect(loadBadges(storage).earned['clean/counterpoint:1:2#bronze']).toBeDefined();
  });
});
