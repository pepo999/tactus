import { describe, expect, it } from 'vitest';
import { alreadyRecorded, appendEntry, dailyMeans, entriesOf, familyOf, hashText, initialCounterpointChoice, parseCounterpointChoice, MAX_ENTRIES, parseLog, recentSummary, weakSpots, type ProgressEntry } from './progress';

const entry = (over: Partial<ProgressEntry> = {}): ProgressEntry => ({
  t: new Date(2026, 0, 5, 10).getTime(), skill: 'counterpoint:1:2', score: 80, passed: true, items: [], errors: [], exercise: 'a', ...over,
});

describe('progress log', () => {
  it('parses what it wrote and drops damaged entries', () => {
    const good = entry();
    expect(parseLog([good, { t: 'x' }, null, { ...good, errors: [1] }, 5])).toEqual([good]);
    expect(parseLog('nonsense')).toEqual([]);
  });
  it('clamps a stored score', () => expect(parseLog([entry({ score: 250 })])[0]?.score).toBe(100));
  it('keeps at most MAX_ENTRIES, the newest', () => {
    let log: ProgressEntry[] = [];
    for (let i = 0; i < MAX_ENTRIES + 5; i++) log = appendEntry(log, entry({ t: i }));
    expect(log).toHaveLength(MAX_ENTRIES);
    expect(log.at(-1)?.t).toBe(MAX_ENTRIES + 4);
  });
  it('knows an exercise checked before, only for the same skill', () => {
    const log = [entry()];
    expect(alreadyRecorded(log, 'counterpoint:1:2', 'a')).toBe(true);
    expect(alreadyRecorded(log, 'counterpoint:2:2', 'a')).toBe(false);
    expect(alreadyRecorded(log, 'counterpoint:1:2', 'b')).toBe(false);
    expect(alreadyRecorded(log, 'counterpoint:1:2', '')).toBe(false);
  });
  it('hashes the same text to the same value', () => {
    expect(hashText('abc')).toBe(hashText('abc'));
    expect(hashText('abc')).not.toBe(hashText('abd'));
  });
});

describe('charts', () => {
  it('averages by day, oldest first', () => {
    const day1 = new Date(2026, 0, 5, 9).getTime();
    const day2 = new Date(2026, 0, 6, 9).getTime();
    const points = dailyMeans([entry({ t: day2, score: 100 }), entry({ t: day1, score: 60 }), entry({ t: day1 + 3600_000, score: 80 })]);
    expect(points.map((p) => [p.mean, p.count])).toEqual([[70, 2], [100, 1]]);
    expect(points[0]!.day).toBeLessThan(points[1]!.day);
  });
  it('summarises the last entries', () => {
    expect(recentSummary([])).toBeUndefined();
    expect(recentSummary([entry({ score: 50, passed: false }), entry({ score: 100 })])).toEqual({ count: 2, mean: 75, passed: 0.5 });
  });
});

describe('weak spots', () => {
  it('finds a rule that goes wrong often, in a family', () => {
    const log = Array.from({ length: 10 }, (_, i) => entry({ t: i, errors: i % 2 === 0 ? ['parallelFifths'] : ['dissonance'] , exercise: String(i) }));
    const spots = weakSpots(log);
    expect(spots.map((s) => s.tag).sort()).toEqual(['dissonance', 'parallelFifths']);
    expect(spots[0]).toMatchObject({ family: 'counterpoint', count: 5, of: 10 });
  });
  it('ignores a rare mistake', () => {
    const log = Array.from({ length: 20 }, (_, i) => entry({ t: i, errors: i === 0 ? ['cadence'] : [] }));
    expect(weakSpots(log)).toEqual([]);
  });
  it('judges an interval by the times it was asked', () => {
    const asked = (size: number, ok: boolean, i: number) =>
      entry({ t: i, skill: 'intervals:melodic', score: ok ? 100 : 0, passed: ok, items: [`melodic:${size}`], errors: ok ? [] : [`melodic:${size}`] });
    const log = [...Array.from({ length: 6 }, (_, i) => asked(6, i < 3, i)), ...Array.from({ length: 20 }, (_, i) => asked(7, i !== 0, 10 + i))];
    const spots = weakSpots(log);
    expect(spots).toEqual([{ family: 'intervals', tag: 'melodic:6', count: 3, of: 6 }]);
  });
});

describe('solfeggio extras', () => {
  it('reads the optional timing error and shortest note, and drops bad values', () => {
    const base = { t: 1, skill: 'solfeggio', score: 90, passed: true, items: [], errors: [], exercise: '' };
    const [good, bad] = parseLog([{ ...base, errorMs: 42, shortest: 2 }, { ...base, errorMs: -5, shortest: 'x' }]);
    expect(good).toMatchObject({ errorMs: 42, shortest: 2 });
    expect(bad?.errorMs).toBeUndefined();
    expect(bad?.shortest).toBeUndefined();
  });
  it('averages another value per day', () => {
    const day = new Date(2026, 5, 1, 10).getTime();
    const entries = [{ t: day, skill: 's', score: 0, passed: true, items: [], errors: [], exercise: '', errorMs: 40 }, { t: day + 1000, skill: 's', score: 0, passed: true, items: [], errors: [], exercise: '', errorMs: 60 }];
    expect(dailyMeans(entries, (entry) => entry.errorMs ?? 0)[0]?.mean).toBe(50);
  });
});

describe('the counterpoint card choice', () => {
  const choice = (t: number) => ({ family: 'tonal' as const, species: '3', voices: '4', t });
  const log = [entry({ t: 100, skill: 'counterpoint:2:2' }), entry({ t: 200, skill: 'tonal:5:3' })];

  it('shows the last exercise of the style in use when nothing was chosen', () => {
    expect(initialCounterpointChoice(log, undefined, 'counterpoint')).toEqual({ family: 'counterpoint', species: '2', voices: '2' });
    expect(initialCounterpointChoice([], undefined, 'tonal')).toEqual({ family: 'tonal', species: '1', voices: '2' });
  });

  it('shows what the user chose on the page, if no exercise was made after it', () => {
    expect(initialCounterpointChoice(log, choice(300), 'counterpoint')).toEqual({ family: 'tonal', species: '3', voices: '4' });
    expect(initialCounterpointChoice([], choice(1), 'counterpoint')).toEqual({ family: 'tonal', species: '3', voices: '4' });
  });

  it('gives way to an exercise made later', () => {
    expect(initialCounterpointChoice(log, choice(150), 'counterpoint')).toEqual({ family: 'counterpoint', species: '2', voices: '2' });
  });

  it('reads a saved choice strictly', () => {
    expect(parseCounterpointChoice(choice(5))).toEqual(choice(5));
    const mixed = { family: 'tonal' as const, species: 'mixed', voices: '3', t: 1 };
    expect(parseCounterpointChoice(mixed)).toEqual(mixed);
    expect(parseCounterpointChoice({ ...mixed, voices: '2' })).toBeUndefined();
    expect(parseCounterpointChoice({ ...mixed, family: 'counterpoint' })).toBeUndefined();
    expect(initialCounterpointChoice([entry({ skill: 'tonal:mixed:4', t: 9 })], mixed, 'tonal')).toEqual({ family: 'tonal', species: 'mixed', voices: '4' });
    for (const bad of [undefined, null, 'x', { ...choice(1), species: '6' }, { ...choice(1), voices: 2 }, { ...choice(1), family: 'canon' }, { ...choice(1), t: 'now' }, { ...choice(1), t: Infinity }]) {
      expect(parseCounterpointChoice(bad)).toBeUndefined();
    }
  });
});

describe('the decorated level of Armonia', () => {
  const e = (skill: string, errors: string[] = []) => ({ t: 1, skill, score: 50, passed: false, items: [], errors, exercise: 'x' });
  it('has its own skill, in the same family as plain Armonia, so the weak spots are shared', () => {
    expect(familyOf('harmony:ornaments')).toBe('harmony');
    const log = [e('harmony', ['unexplainedNote']), e('harmony:ornaments', ['unexplainedNote']), e('harmony:ornaments', ['unexplainedNote'])];
    expect(weakSpots(log).map((spot) => [spot.family, spot.tag, spot.count])).toEqual([['harmony', 'unexplainedNote', 3]]);
    expect(entriesOf(log, 'harmony')).toHaveLength(1);
  });
});
