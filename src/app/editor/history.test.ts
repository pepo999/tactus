import { describe, expect, it } from 'vitest';
import { canRedo, canUndo, emptyHistory, record, redo, undo } from './history';

describe('editor history', () => {
  it('starts with nothing to undo or redo', () => {
    const h = emptyHistory<number>();
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
    expect(undo(h, 1)).toBeUndefined();
    expect(redo(h, 1)).toBeUndefined();
  });

  it('undoes and redoes step by step', () => {
    let h = record(emptyHistory<number>(), 1); // edit 1 -> 2
    h = record(h, 2); // edit 2 -> 3
    const back = undo(h, 3);
    expect(back?.state).toBe(2);
    const back2 = undo(back!.history, 2);
    expect(back2?.state).toBe(1);
    expect(undo(back2!.history, 1)).toBeUndefined();
    const fwd = redo(back2!.history, 1);
    expect(fwd?.state).toBe(2);
    expect(redo(fwd!.history, 2)?.state).toBe(3);
    expect(canRedo(redo(fwd!.history, 2)!.history)).toBe(false);
  });

  it('a new edit clears what could be redone', () => {
    let h = record(emptyHistory<string>(), 'a'); // a -> b
    const back = undo(h, 'b')!;
    expect(canRedo(back.history)).toBe(true);
    h = record(back.history, 'a'); // a -> c
    expect(canRedo(h)).toBe(false);
    expect(canUndo(h)).toBe(true);
  });
});
