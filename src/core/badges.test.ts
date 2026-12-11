import { describe, expect, it } from 'vitest';
import { appendEntry, doingWell, type ProgressEntry } from './progress';
import { addThemeTime, awardBadges, counterpointPoints, PARNASSUM_POINTS, COUNTERPOINT_MAX_POINTS, HIPPIE_SECONDS, badgeSlots, currentStreak, dayStreak, intervalStreak, EMPTY_BADGES, isPerfect, parseBadgeState, streakAtEnd, tierKey, type BadgeState } from './badges';

const DAY = 24 * 3600_000;
const at = (day: number, hour = 10): number => new Date(2026, 0, 1 + day, hour).getTime();
const entry = (over: Partial<ProgressEntry> = {}): ProgressEntry => ({ t: at(0), skill: 'counterpoint:1:2', score: 100, passed: true, items: [], errors: [], exercise: 'x', ...over });

/** Records entries one by one as the app does, returning the log, the state and what was awarded in total. */
function play(entries: ProgressEntry[]): { log: ProgressEntry[]; state: BadgeState; awarded: string[] } {
  let log: ProgressEntry[] = [];
  let state = EMPTY_BADGES;
  const awarded: string[] = [];
  for (const e of entries) {
    log = appendEntry(log, e);
    const result = awardBadges(log, e, state, e.t);
    state = result.state;
    awarded.push(...result.awarded.map((a) => tierKey(a.slot.id, a.tier)));
  }
  return { log, state, awarded };
}

describe('perfect', () => {
  it('is a score of 100, or no errors and no suggestions', () => {
    expect(isPerfect(entry())).toBe(true);
    expect(isPerfect(entry({ score: 98, suggestions: 0 }))).toBe(true);
    expect(isPerfect(entry({ score: 98 }))).toBe(false); // old entry: suggestions unknown
    expect(isPerfect(entry({ score: 98, suggestions: 1 }))).toBe(false);
    expect(isPerfect(entry({ score: 98, suggestions: 0, errors: ['dissonance'] }))).toBe(false);
  });
});

describe('streaks', () => {
  it('counts the run at the end', () => {
    const list = [entry(), entry({ score: 50 }), entry(), entry()];
    expect(streakAtEnd(list, isPerfect)).toBe(2);
    expect(streakAtEnd([], isPerfect)).toBe(0);
  });
  it('awards bronze, silver and gold at 3, 5 and 10 perfect exercises in a row, each once', () => {
    const run = Array.from({ length: 12 }, (_, i) => entry({ skill: 'dictation', t: at(0, 8) + i * 1000 }));
    const { awarded } = play(run);
    const perfect = awarded.filter((k) => k.startsWith('perfect/dictation'));
    expect(perfect).toEqual(['perfect/dictation#bronze', 'perfect/dictation#silver', 'perfect/dictation#gold']);
  });
  it('a break starts the count again, and a streak of another kind does not mix in', () => {
    const run = [...Array.from({ length: 2 }, () => entry({ skill: 'dictation' })), entry({ skill: 'dictation', score: 40, passed: false, errors: ['dissonance'] }), entry({ skill: 'dictation' }), entry({ skill: 'dictation' }), entry({ skill: 'harmony' })];
    const { awarded } = play(run.map((e, i) => ({ ...e, t: at(0, 8) + i * 1000 })));
    expect(awarded.filter((k) => k.startsWith('perfect/'))).toEqual([]);
  });
  it('clean: passed with no errors, even with a score below 100', () => {
    const run = Array.from({ length: 3 }, (_, i) => entry({ score: 90, t: at(0, 8) + i * 1000 }));
    expect(play(run).awarded).toContain('clean/counterpoint:1:2#bronze');
  });
  it('intervals: right answers in a row', () => {
    const run = Array.from({ length: 10 }, (_, i) => entry({ skill: 'intervals:melodic', t: at(0, 8) + i * 1000, score: 100 }));
    expect(play(run).awarded).toContain('intervals/intervals:melodic#bronze');
    const withMiss = [...run.slice(0, 9), entry({ skill: 'intervals:melodic', score: 0, passed: false, t: at(0, 12) }), ...run.slice(0, 9).map((e, i) => ({ ...e, t: at(0, 13) + i }))];
    expect(play(withMiss).awarded.filter((k) => k.startsWith('intervals/'))).toEqual([]);
  });
  it('an earned badge is kept when the log forgets the entries', () => {
    const { state } = play(Array.from({ length: 3 }, (_, i) => entry({ t: at(0, 8) + i * 1000 })));
    const again = awardBadges([], entry(), state, at(1));
    expect(again.state.earned[tierKey('clean/counterpoint:1:2', 'bronze')]).toBeDefined();
    expect(again.awarded).toEqual([]);
  });
});

describe('days in a row', () => {
  it('counts consecutive days, alive until the end of the next day', () => {
    const days = [0, 1, 2].map((d) => new Date(2026, 0, 1 + d).getTime());
    expect(dayStreak(days, at(2))).toBe(3);
    expect(dayStreak(days, at(3))).toBe(3); // today not yet practised
    expect(dayStreak(days, at(4))).toBe(0);
    expect(dayStreak([days[0] as number, days[2] as number], at(2))).toBe(1);
  });
  it('awards the days badge at 7 days, from any exercise', () => {
    const { awarded, state } = play([0, 1, 2, 3, 4, 5, 6].map((d) => entry({ t: at(d), skill: d === 1 ? 'solfeggio' : 'harmony', score: 10, passed: false, errors: ['x'] })));
    expect(awarded).toEqual(['days/days#bronze']);
    expect(state.days).toHaveLength(7);
    expect(DAY).toBeGreaterThan(0);
  });
});

describe('storage', () => {
  it('reads a state and drops what is damaged', () => {
    const key = tierKey('perfect/dictation', 'gold');
    const state = parseBadgeState({ earned: { [key]: 9, 'nonsense#gold': 3, [tierKey('days/days', 'bronze')]: 'x', [tierKey('fun/trippy', 'special')]: 4 }, days: [3, 'a', 1], themeSeconds: { trippy: 7, bad: 'x', neg: -1 } });
    expect(state).toEqual({ earned: { [key]: 9, [tierKey('fun/trippy', 'special')]: 4 }, days: [1, 3], themeSeconds: { trippy: 7 } });
    expect(parseBadgeState('nope')).toEqual(EMPTY_BADGES);
  });
  it('counterpoint has only the no-errors badges, ordered by voices and then species', () => {
    const counterpoint = badgeSlots().filter((slot) => slot.skill.startsWith('counterpoint'));
    expect(counterpoint.every((slot) => slot.kind === 'clean')).toBe(true);
    expect(counterpoint.map((slot) => slot.skill).slice(0, 7)).toEqual(['counterpoint:1:2', 'counterpoint:2:2', 'counterpoint:3:2', 'counterpoint:4:2', 'counterpoint:5:2', 'counterpoint:1:3', 'counterpoint:2:3']);
    expect(counterpoint).toHaveLength(15);
  });
  it('Armonia with decorations has its own no-errors medal, counted apart from plain Armonia', () => {
    const slot = badgeSlots().find((s) => s.skill === 'harmony:ornaments');
    expect(slot).toMatchObject({ id: 'clean/harmony:ornaments', kind: 'clean' });
    const plain = play(Array.from({ length: 3 }, (_, i) => entry({ skill: 'harmony', t: at(0, 8) + i * 1000 })));
    expect(plain.awarded).toEqual(['clean/harmony#bronze']);
    const decorated = play(Array.from({ length: 3 }, (_, i) => entry({ skill: 'harmony:ornaments', t: at(0, 8) + i * 1000 })));
    expect(decorated.awarded).toEqual(['clean/harmony:ornaments#bronze']);
    // a plain exercise in the middle does not break the streak of the decorated ones
    const mixed = play([entry({ skill: 'harmony:ornaments' }), entry({ skill: 'harmony', score: 10, passed: false, errors: ['x'] }), entry({ skill: 'harmony:ornaments' }), entry({ skill: 'harmony:ornaments' })]);
    expect(mixed.awarded).toEqual(['clean/harmony:ornaments#bronze']);
  });
  it('lists every badge once', () => {
    const ids = badgeSlots().map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(currentStreak(badgeSlots()[0]!, [], EMPTY_BADGES, 0)).toBe(0);
  });
});

describe('the log cap and the dot', () => {
  it('a long run of interval answers does not push out counterpoint entries', () => {
    let log: ProgressEntry[] = [entry({ t: 1 }), entry({ t: 2 })];
    for (let i = 0; i < 2100; i++) log = appendEntry(log, entry({ skill: 'intervals:melodic', t: 10 + i }));
    expect(log.filter((e) => e.skill === 'counterpoint:1:2')).toHaveLength(2);
    expect(log).toHaveLength(2000);
  });
  it('shows only when the mean of the latest entries is above the pass mark, with enough entries', () => {
    const rule = { window: 10, min: 3, pass: 60 };
    const scores = (list: number[]): ProgressEntry[] => list.map((score, i) => entry({ score, t: i }));
    expect(doingWell(scores([90, 90]), 'counterpoint:1:2', rule)).toBeUndefined();
    expect(doingWell(scores([90, 70, 80]), 'counterpoint:1:2', rule)).toBeDefined();
    expect(doingWell(scores([60, 60, 60]), 'counterpoint:1:2', rule)).toBeUndefined();
    expect(doingWell(scores([...Array(10).fill(10), 100, 100, 100, 100, 100, 100, 100, 100, 100, 100]), 'counterpoint:1:2', rule)).toBeDefined();
  });
});

describe('fun badges', () => {
  it('Hippie: time with the Trippy theme adds up, only that theme counts, and it is earned once', () => {
    let state = EMPTY_BADGES;
    state = addThemeTime(state, 'no-badge-theme', HIPPIE_SECONDS * 2, 1).state;
    expect(Object.keys(state.earned)).toEqual([]);
    const almost = addThemeTime(state, 'trippy', HIPPIE_SECONDS - 30, 2);
    expect(almost.awarded).toEqual([]);
    const done = addThemeTime(almost.state, 'trippy', 30, 3);
    expect(done.awarded.map((a) => tierKey(a.slot.id, a.tier))).toEqual(['fun/trippy#special']);
    expect(addThemeTime(done.state, 'trippy', 30, 4).awarded).toEqual([]);
  });
  it('changing the theme starts the hours again (they must be in a row with one theme)', () => {
    const almost = addThemeTime(EMPTY_BADGES, 'trippy', HIPPIE_SECONDS - 30, 1).state;
    const away = addThemeTime(almost, 'dark', 60, 2).state; // changed theme: the Trippy count is lost
    expect(away.themeSeconds).toEqual({ dark: 60 });
    const back = addThemeTime(away, 'trippy', 30, 3);
    expect(back.awarded).toEqual([]);
    expect(back.state.themeSeconds).toEqual({ trippy: 30 });
    // the same theme keeps counting
    expect(addThemeTime(back.state, 'trippy', 30, 4).state.themeSeconds).toEqual({ trippy: 60 });
  });
  it('Nottambulo: the Night theme (id dark) has its own clock', () => {
    const done = addThemeTime(EMPTY_BADGES, 'dark', 5 * 3600, 1);
    expect(done.awarded.map((a) => tierKey(a.slot.id, a.tier))).toEqual(['fun/dark#special']);
    expect(addThemeTime(EMPTY_BADGES, 'trippy', 5 * 3600, 1).awarded.map((a) => a.slot.id)).toEqual(['fun/trippy']);
  });
  it('Ad Parnassum: points from the counterpoint badges (gold 3, silver 2, bronze 1), 40 of 45', () => {
    const skills = [1, 2, 3, 4, 5].flatMap((s) => [2, 3, 4].map((v) => `counterpoint:${s}:${v}`));
    const earnedWith = (tierOf: (index: number) => number): Record<string, number> =>
      Object.fromEntries(skills.flatMap((skill, i) => (['bronze', 'silver', 'gold'] as const).slice(0, tierOf(i)).map((tier) => [tierKey(`clean/${skill}`, tier), 1])));
    expect(COUNTERPOINT_MAX_POINTS).toBe(45);
    expect(counterpointPoints({})).toBe(0);
    expect(counterpointPoints(earnedWith(() => 1))).toBe(15);
    expect(counterpointPoints(earnedWith(() => 3))).toBe(45);
    // thirteen golds and two silvers: 43; ten golds and five silvers: 40; nine golds and six silvers: 39
    expect(counterpointPoints(earnedWith((i) => (i < 13 ? 3 : 2)))).toBe(43);
    expect(counterpointPoints(earnedWith((i) => (i < 10 ? 3 : 2)))).toBe(PARNASSUM_POINTS);
    expect(counterpointPoints(earnedWith((i) => (i < 9 ? 3 : 2)))).toBeLessThan(PARNASSUM_POINTS);
    // the badge is earned by the entry that brings the points to 40, with the tiers that entry has just earned counted
    const state: BadgeState = { ...EMPTY_BADGES, earned: earnedWith((i) => (i < 10 ? 3 : 2)) };
    const first = skills[0] as string;
    delete (state.earned as Record<string, number>)[tierKey(`clean/${first}`, 'gold')];
    expect(counterpointPoints(state.earned)).toBe(39);
    const log = Array.from({ length: 10 }, (_, i) => entry({ skill: first, t: at(0, 8) + i * 1000 }));
    const result = awardBadges(log, log[log.length - 1] as ProgressEntry, state, at(0, 9));
    expect(result.awarded.map((a) => tierKey(a.slot.id, a.tier))).toEqual(['clean/counterpoint:1:2#gold', 'fun/parnassum#special']);
    // 39 points earn nothing
    const short = awardBadges([entry({ skill: first })], entry({ skill: first }), state, at(0, 9));
    expect(short.awarded.map((a) => a.slot.id)).not.toContain('fun/parnassum');
  });
  it('tonal badges: 15 of their own, kept apart from the modal ones, and the tonal special at 40 points', () => {
    const ids = badgeSlots().map((slot) => slot.id);
    expect(ids.filter((id) => id.startsWith('clean/tonal:'))).toHaveLength(15);
    expect(ids).toContain('fun/astra');
    const skills = [1, 2, 3, 4, 5].flatMap((s) => [2, 3, 4].map((v) => `tonal:${s}:${v}`));
    const earned = Object.fromEntries(skills.flatMap((skill, i) => (['bronze', 'silver', 'gold'] as const).slice(0, i < 10 ? 3 : 2).map((tier) => [tierKey(`clean/${skill}`, tier), 1])));
    delete (earned as Record<string, number>)[tierKey(`clean/${skills[0]}`, 'gold')];
    const state: BadgeState = { ...EMPTY_BADGES, earned };
    // modal points do not count tonal badges
    expect(counterpointPoints(earned)).toBe(0);
    const log = Array.from({ length: 10 }, (_, i) => entry({ skill: skills[0] as string, t: at(0, 8) + i * 1000 }));
    const result = awardBadges(log, log[log.length - 1] as ProgressEntry, state, at(0, 9));
    expect(result.awarded.map((a) => tierKey(a.slot.id, a.tier))).toEqual([`clean/${skills[0]}#gold`, 'fun/astra#special']);
    // a modal exercise never earns it
    const modal = awardBadges([entry({ skill: 'counterpoint:1:2' })], entry({ skill: 'counterpoint:1:2' }), state, at(0, 9));
    expect(modal.awarded.map((a) => a.slot.id)).not.toContain('fun/astra');
  });
});

describe('canon badges', () => {
  const canon = (kind: string, over: Partial<ProgressEntry> = {}): ProgressEntry => entry({ skill: `canon:${kind}`, ...over });

  it('Inversio and Cancrizans have three tiers each, at 2, 4 and 6 canons without errors in a row', () => {
    const slots = badgeSlots().filter((slot) => slot.skill.startsWith('canon:'));
    expect(slots.map((slot) => slot.id)).toEqual(['clean/canon:inversion', 'clean/canon:retrograde']);
    expect(slots.map((slot) => slot.thresholds)).toEqual([[2, 4, 6], [2, 4, 6]]);
    const run = Array.from({ length: 7 }, (_, i) => canon('inversion', { t: at(0, 8) + i * 1000 }));
    const { awarded } = play(run);
    expect(awarded.filter((k) => k.startsWith('clean/canon:inversion'))).toEqual(['clean/canon:inversion#bronze', 'clean/canon:inversion#silver', 'clean/canon:inversion#gold']);
  });

  it('a canon with an error breaks the run, and the two kinds are counted apart', () => {
    const { awarded } = play([canon('retrograde'), canon('inversion'), canon('retrograde', { errors: ['dissonance'] }), canon('retrograde'), canon('inversion')]);
    expect(awarded.filter((k) => k.startsWith('clean/canon:'))).toEqual(['clean/canon:inversion#bronze']);
  });

  it('the other canon kinds and the species do not count', () => {
    const { awarded } = play([canon('simple'), canon('simple'), canon('augmentation'), canon('augmentation')]);
    expect(awarded).toEqual([]);
  });
});

describe('interval streak', () => {
  it('is the streak the intervals badge counts, one for each family', () => {
    const right = (skill: string) => entry({ skill, score: 100, passed: true });
    const wrong = (skill: string) => entry({ skill, score: 0, passed: false });
    const log = [right('intervals:melodic'), right('intervals:melodic'), wrong('intervals:melodic'), right('intervals:melodic'), right('intervals:melodic'), right('intervals:melodic'), right('intervals:harmonic')];
    expect(intervalStreak(log, 'melodic')).toBe(3);
    expect(intervalStreak(log, 'harmonic')).toBe(1);
    expect(intervalStreak([], 'melodic')).toBe(0);
    const slot = badgeSlots().find((s) => s.skill === 'intervals:melodic')!;
    expect(intervalStreak(log, 'melodic')).toBe(currentStreak(slot, log, EMPTY_BADGES, 0));
  });
});
