/**
 * The canon in three (3/4). Dubois writes his canons in three in 3/2 (PDF 81, 82, 87) and once in 3/4 (PDF 88), where his quavers do
 * what the crotchets do in 3/2. So a 3/4 canon is judged in doubled values: the crotchet beat becomes the minim of every other rule, the
 * quaver the crotchet, and a bar is three minims with only the first one strong. The findings point at the same notes.
 * The figures of a bar of three are in `figures.ts`.
 */
import { duration, type CanonSpec, type Exercise } from '../../core';
import type { Rule, RuleBook } from '../ruleBook';
import type { Violation } from '../types';
import { adoptContext, canonContext } from './structure';

const DOUBLED = new WeakMap<Exercise, Exercise>();

/** Every number of a layout twice as large. */
const twice = <T extends object>(layout: T): T =>
  Object.fromEntries(Object.entries(layout).map(([name, value]) => [name, typeof value === 'number' ? value * 2 : Array.isArray(value) ? value.map((item: object) => twice(item)) : value])) as T;

/** A 3/4 canon in 3/2, with the context of the original. */
export function doubled(exercise: Exercise): Exercise {
  let made = DOUBLED.get(exercise);
  if (!made) {
    const spec = exercise.canon as CanonSpec;
    const inThree: CanonSpec = { ...spec, metre: '3/2', delay: spec.delay * 2, ...(spec.more ? { more: spec.more.map((f) => ({ ...f, delay: f.delay * 2 })) } : {}) };
    made = {
      ...exercise,
      canon: inThree,
      voices: exercise.voices.map((voice) => ({ ...voice, events: voice.events.map((event) => ({ ...event, duration: duration(event.duration.numerator * 2, event.duration.denominator) })) })),
    };
    const context = canonContext(exercise);
    if (context) {
      adoptContext(made, {
        ...context,
        spec: inThree,
        layout: twice(context.layout),
        layoutN: twice(context.layoutN),
        followers: context.followers.map((f) => ({ ...f, layout: twice(f.layout) })),
      });
    }
    DOUBLED.set(exercise, made);
  }
  return made;
}

/**
 * The place in the bar a message names, back in crotchets of the sheet; `triple` tells the messages that the values they name are half
 * as long there (`halvedNames`).
 */
const onSheet = (v: Violation): Violation => ({ ...v, params: { ...v.params, triple: 1, ...(typeof v.params.beat === 'number' ? { beat: Math.floor((v.params.beat + 1) / 2) } : {}) } });

/** The names of the note values, each before the next shorter one. */
const NAMES: readonly (readonly string[])[] = [
  ['semibreve', 'minima', 'semiminima', 'croma', 'semicroma'],
  ['semibrevi', 'minime', 'semiminime', 'crome', 'semicrome'],
  ['semibreve', 'minim', 'crotchet', 'quaver', 'semiquaver'],
  ['semibreves', 'minims', 'crotchets', 'quavers', 'semiquavers'],
];

/** A message about a canon in three with every note value named one step shorter, as it is on the sheet. */
export function halvedNames(text: string, language: 'it' | 'en'): string {
  const next = new Map(NAMES.slice(language === 'it' ? 0 : 2, language === 'it' ? 2 : 4).flatMap((names) => names.slice(0, -1).map((name, i) => [name, names[i + 1] as string] as const)));
  return text.replace(/\p{L}+/gu, (word) => {
    const shorter = next.get(word.toLowerCase());
    if (!shorter) return word;
    return word[0] === word[0]?.toUpperCase() ? shorter[0]?.toUpperCase() + shorter.slice(1) : shorter;
  });
}

/** A canon rule book for a canon in three: the same rules on the doubled values. */
export const inThree = (book: RuleBook): RuleBook => ({ ...book, rules: book.rules.map((rule): Rule => (exercise) => rule(doubled(exercise)).map(onSheet)) });
