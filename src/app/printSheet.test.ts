import { describe, expect, it } from 'vitest';
import { pagesOf } from './printSheet';

describe('the pages of a printed sheet', () => {
  it('have eight staves of a chorale', () => expect(pagesOf(5, 4)).toEqual([[0, 2], [2, 4], [4, 5]]));
  it('take more systems when there are fewer voices', () => {
    expect(pagesOf(3, 2)).toEqual([[0, 3]]);
    expect(pagesOf(3, 3)).toEqual([[0, 2], [2, 3]]);
  });
});
