import { describe, expect, it } from 'vitest';
import { missingText } from '../checkBar';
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
});
