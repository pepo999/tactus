import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, modal, parseEvents } from '../core';
import { createEditor, placeNote } from './editor/model';
import type { KeyValueStorage } from './settings';
import { loadWork, parseWork, saveWorkSlot, slotKey, WORK_STORAGE_KEY } from './work';

const cantus = exercise({
  tonality: modal('dorian'),
  voices: [cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1 G4:1 F4:1 A4:1 G4:1 F4:1 E4:1 D4:1'))],
  source: { kind: 'generated', seed: 4 },
});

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

describe('saved work', () => {
  it('keeps a separate slot for the tonal style', () => {
    const storage = fakeStorage();
    const modalWork = createEditor(cantus, 1, 'above');
    const tonalWork = placeNote(createEditor(cantus, 1, { voices: 2, cantusVoice: 1, style: 'tonal' }), { bar: 1, cell: 0 }, 30);
    let { slots } = saveWorkSlot(storage, {}, { editor: modalWork });
    ({ slots } = saveWorkSlot(storage, slots, { editor: tonalWork }, 'tonal'));
    const loaded = loadWork(storage);
    expect(Object.keys(loaded).sort()).toEqual([slotKey(1, 2), 'tonal:1:2']);
    expect(loaded[slotKey(1, 2, 'tonal')]?.editor).toEqual(tonalWork);
    expect(loaded[slotKey(1, 2)]?.editor).toEqual(modalWork);
  });

  it('starts empty and remembers one slot for each species and number of voices', () => {
    const storage = fakeStorage();
    expect(loadWork(storage)).toEqual({});
    const first = placeNote(createEditor(cantus, 1, 'above'), { bar: 1, cell: 0 }, 30);
    let { slots, saved } = saveWorkSlot(storage, {}, { editor: first });
    expect(saved).toBe(true);
    const third = createEditor(cantus, 3, 'below');
    ({ slots } = saveWorkSlot(storage, slots, { editor: third }));
    const loaded = loadWork(storage);
    expect(Object.keys(loaded).sort()).toEqual([slotKey(1, 2), slotKey(3, 2)]);
    expect(loaded[slotKey(1, 2)]?.editor).toEqual(first);
    expect(loaded[slotKey(3, 2)]?.editor).toEqual(third);
  });

  it('replaces a slot when it is saved again', () => {
    const storage = fakeStorage();
    const editor = createEditor(cantus, 1, 'above');
    const { slots } = saveWorkSlot(storage, {}, { editor });
    const changed = placeNote(editor, { bar: 0, cell: 0 }, 29);
    saveWorkSlot(storage, slots, { editor: changed });
    const loaded = loadWork(storage)[slotKey(1, 2)];
    expect(loaded?.editor).toEqual(changed);
  });

  it('survives damaged data, dropping only the damaged slot', () => {
    expect(loadWork(fakeStorage('{not json'))).toEqual({});
    expect(parseWork(42)).toEqual({});
    const storage = fakeStorage();
    const { slots } = saveWorkSlot(storage, {}, { editor: createEditor(cantus, 1, 'above') });
    const raw = JSON.parse(storage.value as string);
    raw['2:2'] = { editor: { version: 1 } };
    raw['4:2'] = 'junk';
    expect(Object.keys(parseWork(raw))).toEqual([slotKey(1, 2)]);
    expect(slots).toBeDefined();
  });

  it('reports a storage that refuses to save, and keeps working', () => {
    const full: KeyValueStorage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    const result = saveWorkSlot(full, {}, { editor: createEditor(cantus, 1, 'above') });
    expect(result.saved).toBe(false);
    expect(Object.keys(result.slots)).toHaveLength(1);
  });

  it('uses one stable storage key', () => {
    expect(WORK_STORAGE_KEY).toBe('counterpoint-trainer.work');
  });
});
