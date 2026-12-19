import { describe, expect, it } from 'vitest';
import { createFocusMemory, previousUsable } from './focus';

describe('focus memory', () => {
  it('gives a state its own focus back, and nothing when it had none', () => {
    const memory = createFocusMemory<object, string>();
    const first = {};
    const second = {};
    memory.remember(first, 'a');
    memory.remember(second, 'b');
    expect(memory.recall(first)).toBe('a');
    memory.remember(first, undefined);
    expect(memory.recall(first)).toBeUndefined();
    expect(memory.recall(second)).toBe('b');
    expect(memory.recall(undefined)).toBeUndefined();
  });
});

describe('previous usable cell', () => {
  const cells = ['note', 'empty', 'locked', 'note'];
  const refAt = (i: number) => (i >= 0 && i < cells.length ? i : undefined);
  const usable = (i: number) => cells[i] === 'note';

  it('skips the cells that cannot take the focus', () => {
    expect(previousUsable(3, refAt, usable)).toBe(0);
  });

  it('is undefined at the start', () => {
    expect(previousUsable(0, refAt, usable)).toBeUndefined();
  });
});
