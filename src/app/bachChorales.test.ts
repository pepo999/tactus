import { describe, expect, it } from 'vitest';
import { barDuration, compareDurations, eventOffsets, midi, totalDuration, type Voice } from '../core';
import { numeralParts } from './notation/numerals';
import data from './assets/bachChorales.json';
import { findChorales, homeKey, modeOf, readChorale, signatureKey, sortChorales, type ChoraleData } from './bachChorales';
import { buildNotation } from './notation/model';

const chorales = data as readonly ChoraleData[];
const read = (chorale: ChoraleData) => readChorale(chorale, (key) => key);
const number = (n: number): ChoraleData => chorales.find((chorale) => chorale.n === n) as ChoraleData;

describe('the Bach chorales', () => {
  it('are 369, and every one can be drawn whole', () => {
    expect(chorales).toHaveLength(369);
    for (const chorale of chorales) {
      const { voices, barLengths, barNumbers, fermatas, repeats, timeChanges, numerals } = read(chorale);
      expect(voices, chorale.title).toHaveLength(4);
      const lengths = voices.map((voice) => totalDuration(voice as Voice));
      for (const length of lengths) expect(compareDurations(length, lengths[0]!), `${chorale.n}`).toBe(0);
      const model = buildNotation(voices, signatureKey(chorale), { measureLengths: barLengths, numberMeasures: barNumbers, fermatas, repeats, timeChanges, numerals });
      expect(model.measureCount, `${chorale.n}`).toBe(barLengths.length);
      for (const voice of model.voices) expect(voice.measures.every((bar) => bar.length > 0), `${chorale.n}`).toBe(true);
    }
  });

  it('have ties only between notes of the same pitch', () => {
    for (const chorale of chorales) {
      for (const { events } of read(chorale).voices) {
        events.forEach((event, index) => {
          const next = events[index + 1];
          if (event.kind === 'note' && event.tiedToNext) expect(next?.kind === 'note' && midi(next.pitch) === midi(event.pitch), `${chorale.n}:${index}`).toBe(true);
        });
      }
    }
  });

  it('have numerals from the first beat to the last chord, all of a form that can be drawn', () => {
    for (const chorale of chorales) {
      const { numerals, voices } = read(chorale);
      expect(numerals[0]?.key, `${chorale.n}`).toBeTruthy();
      const last = numerals.at(-1)!;
      const starts = eventOffsets(voices[3] as Voice);
      // the last numeral belongs to the last bar or so: nothing of the end is left without a name
      const end = totalDuration(voices[3] as Voice);
      const at = last.notes[0] && last.notes[0].voiceIndex === 3 ? starts[last.notes[0].eventIndex]! : end;
      expect(end.numerator / end.denominator - at.numerator / at.denominator, `${chorale.n}`).toBeLessThanOrEqual(2);
      for (const label of numerals.flatMap(({ label, pivot }) => [label, ...(pivot ? [pivot] : [])])) {
        expect(numeralParts(label).degree, `${chorale.n} ${label}`).toMatch(/^♭?(?:[ivIV]+|N|It|Fr|Ger)(?:[°ø+]|maj|\+maj)*$/);
      }
    }
  });

  it('read the first one as Bach wrote it', () => {
    const first = number(1);
    const chorale = read(first);
    expect(first.title).toBe('Aus meines Herzens Grunde');
    expect(modeOf(first)).toBe('ionian');
    expect(chorale.barNumbers.slice(0, 3)).toEqual([null, 1, 2]);
    expect(chorale.repeats).toEqual([{ to: 8 }]);
    expect(chorale.numerals.slice(0, 3).map(({ key, label }) => [key, label])).toEqual([['G:', 'I'], [undefined, 'IV6'], [undefined, 'V6']]);
    expect(barDuration({ beats: 3, upbeat: 0 })).toEqual(chorale.barLengths[1]);
  });

  it('breathe between the phrases, not at the end', () => {
    // the first phrase ends on the second beat of bar 4
    expect(read(number(1)).breaths[0]).toBe(0.25 + 3 * 0.75 + 0.5);
    for (const chorale of chorales) {
      const { breaths, voices, repeats, barLengths } = read(chorale);
      const wholes = (bars: number) => barLengths.slice(0, bars).reduce((sum, bar) => sum + bar.numerator / bar.denominator, 0);
      // after a repeated part too, unless all the voices rest there anyway
      const struck = new Set(voices.flatMap((voice) => eventOffsets(voice as Voice).filter((_, index) => voice.events[index]?.kind === 'note').map((at) => at.numerator / at.denominator)));
      for (const { to } of repeats) expect(breaths.includes(wholes(to)), `${chorale.n}`).toBe(struck.has(wholes(to)));
      const end = totalDuration(voices[0] as Voice);
      expect(breaths.every((at, index) => at < end.numerator / end.denominator && at > (breaths[index - 1] ?? 0)), `${chorale.n}`).toBe(true);
    }
  });

  it('give two names to a chord that joins two keys', () => {
    expect(read(number(5)).numerals.find(({ pivot }) => pivot)).toMatchObject({ label: 'IV', pivot: 'I', pivotKey: 'C:' });
  });

  it('keep the old key signatures, one flat less than the key', () => {
    const dorian = chorales.find((chorale) => chorale.key === 'g:dor')!;
    expect(dorian.sig).toBe(-1);
    expect(signatureKey(dorian)).toMatchObject({ tonic: { step: 3, alter: 0 } });
    expect(homeKey(dorian)).toMatchObject({ tonic: { step: 4, alter: 0 }, scale: 'minor' });
  });
});

describe('the order of the list', () => {
  const numbers = (order: Parameters<typeof sortChorales>[1]) => sortChorales(chorales, order).map(({ n }) => n);
  it('keeps every chorale, by number, by title and by BWV', () => {
    expect(numbers('number')).toEqual(chorales.map(({ n }) => n));
    for (const order of ['title', 'bwv'] as const) expect([...numbers(order)].sort((a, b) => a - b)).toEqual(numbers('number'));
  });
  it('sorts titles without accents and commas, equal ones by number', () => {
    const titles = sortChorales(chorales, 'title').map(({ title }) => title);
    expect(titles[0]).toMatch(/^Ach bleib/);
    expect(titles.at(-1)).toMatch(/^Zeuch ein/);
    const jesu = sortChorales(chorales, 'title').filter(({ title }) => title === 'Jesu, meine Freude').map(({ n }) => n);
    expect(jesu).toEqual([...jesu].sort((a, b) => a - b));
  });
  it('sorts BWV numbers as numbers, then by movement', () => {
    const works = sortChorales(chorales, 'bwv').map(({ bwv }) => bwv);
    expect(works.slice(0, 3)).toEqual(['2/6', '3/6', '3/6']);
    expect(works.indexOf('64/8')).toBeGreaterThan(works.indexOf('64/2'));
    expect(works.indexOf('102/7')).toBeGreaterThan(works.indexOf('64/8'));
    for (const { n, bwv } of chorales) expect(bwv, `${n}`).toMatch(/^\d+/);
  });
});

describe('finding a chorale', () => {
  it('by words without accents, by BWV and by number', () => {
    expect(findChorales(chorales, 'hochsten noten', 'all').length).toBeGreaterThan(0);
    expect(findChorales(chorales, 'liebster jesu wir sind hier', 'all').map(({ n }) => n)).toEqual([131, 328]);
    expect(findChorales(chorales, 'BWV 269', 'all').map(({ n }) => n)).toContain(1);
    expect(findChorales(chorales, '371', 'all').some(({ bwv }) => bwv.startsWith('371'))).toBe(true);
    expect(findChorales(chorales, 'herzens  AUS', 'all').map(({ n }) => n)).toContain(1);
    expect(findChorales(chorales, 'herzens', 'minor').map(({ n }) => n)).not.toContain(1);
  });
  it('divides them all into major and minor', () => {
    expect(findChorales(chorales, '', 'major').length + findChorales(chorales, '', 'minor').length).toBe(369);
  });
});
