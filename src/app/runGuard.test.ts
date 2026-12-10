import { describe, expect, it } from 'vitest';
import { createRunGuard } from './runGuard';

describe('createRunGuard', () => {
  it('keeps the latest run current', () => {
    const guard = createRunGuard();
    const first = guard.begin();
    expect(guard.isCurrent(first)).toBe(true);
    const second = guard.begin();
    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
  });

  it('a stop that comes while a start is waiting cancels that start', () => {
    const guard = createRunGuard();
    const token = guard.begin();
    guard.cancel();
    expect(guard.isCurrent(token)).toBe(false);
    expect(guard.isCurrent(guard.begin())).toBe(true);
  });
});
