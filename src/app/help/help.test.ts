import { describe, expect, it } from 'vitest';
import { missingBarsText, missingText } from '../checkBar';
import { openBars } from '../editor/openBars';
import * as english from './content.en';
import * as italian from './content.italian';
import type { HelpId } from './content.italian';

const shape = (help: typeof italian.HELP, id: HelpId) => help[id].map((section) => section.items.map((item) => (typeof item === 'string' ? 'text' : item[0])));

describe('the help pages', () => {
  it('say the same things, with the same icons, in both languages', () => {
    for (const id of Object.keys(italian.HELP) as HelpId[]) expect(shape(english.HELP, id), id).toEqual(shape(italian.HELP, id));
  });
});

describe('what the check button says', () => {
  it('counts what is missing, and says nothing when all is written', () => {
    expect(missingText(0)).toBe('');
    expect(missingText(7)).toContain('7');
    expect(missingText(7)).not.toBe(missingText(7, true));
    expect(missingText(1)).toContain('1');
  });
  it('counts bars where the user chooses the values: the empty ones first, a bar once for all its voices', () => {
    const cell = (voice: number, bar: number, isEmpty: boolean) => ({ voice, bar, isEmpty });
    const bars = openBars([cell(0, 0, true), cell(1, 0, true), cell(0, 1, false), cell(0, 1, true), cell(0, 2, false)]);
    expect(bars).toEqual({ empty: 1, unfinished: 1 });
    expect(missingBarsText(bars)).not.toBe(missingBarsText({ empty: 0, unfinished: 1 }));
    expect(missingBarsText({ empty: 4, unfinished: 1 })).toContain('4');
    expect(missingBarsText({ empty: 0, unfinished: 0 })).toBe('');
  });
});
