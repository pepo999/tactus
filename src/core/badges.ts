/**
 * Badges (owner's design): medals for streaks. Pure: what a badge is, how a streak is counted and which medals a new log entry earns.
 * Where the earned medals are kept is `app/badgeStore.ts`; the medals outlive the progress log (which is capped), so they are stored
 * with their date.
 *
 * - `perfect`: a streak of perfect exercises of one kind (a score of 100, or a check without errors and without suggestions).
 * - `clean`: a streak of exercises that passed with no errors at all.
 * - `intervals`: a streak of right answers in melodic or harmonic interval recognition.
 * - `days`: days of practice in a row (any exercise).
 * - `fun`: single medals for something playful: the theme ones (Hippie, Nottambulo...: time spent with a theme) and `parnassum` (Ad Parnassum:
 *   points from the counterpoint badges, bronze 1, silver 2, gold 3 each, 40 of the 45 there are) and `ouroboros` (infinite canons).
 * Every other badge has three tiers, bronze, silver and gold, that need longer streaks.
 */
import type { ProgressEntry } from './progress';

export const TIERS = ['bronze', 'silver', 'gold'] as const;
export type Tier = (typeof TIERS)[number];

export type BadgeKind = 'perfect' | 'clean' | 'intervals' | 'days' | 'fun';

/** The tier of a fun badge, which has only one. */
export type BadgeTier = Tier | 'special';

/** Seconds with the Trippy theme for the Hippie badge (owner: 10 hours, or less; cumulative, only while the app is in view). */
export const HIPPIE_SECONDS = 5 * 3600;
export const HIPPIE_THEME = 'trippy';

/** The badges earned by time spent with a theme: the theme's id and the seconds it takes. To add one, add a line here (and its texts and picture). */
export const THEME_BADGES: readonly { readonly theme: string; readonly seconds: number }[] = [
  { theme: 'light', seconds: 5 * 3600 }, // Amanuense
  { theme: 'dark', seconds: 5 * 3600 }, // Nottambulo
  { theme: 'dreamy', seconds: 5 * 3600 }, // Sognatore
  { theme: HIPPIE_THEME, seconds: HIPPIE_SECONDS },
  { theme: 'wood', seconds: 5 * 3600 }, // Liutaio
  { theme: 'dracula', seconds: 5 * 3600 }, // Vampiro
  { theme: 'marble', seconds: 5 * 3600 }, // Scultore
  { theme: 'slate', seconds: 5 * 3600 }, // Maestro
  { theme: 'aurora', seconds: 5 * 3600 }, // Esploratore
];

/** The streak each tier asks for, by kind. */
export const THRESHOLDS: Readonly<Record<Exclude<BadgeKind, 'fun'>, readonly [number, number, number]>> = {
  perfect: [3, 5, 10],
  clean: [3, 5, 10],
  intervals: [10, 25, 50],
  days: [7, 15, 30],
};

export interface BadgeSlot {
  /** `kind/skill` (`days/days` for the days). */
  readonly id: string;
  readonly kind: BadgeKind;
  readonly skill: string;
  /** The streak each tier asks for (three), or the one goal of a fun badge (seconds with the theme, or the points of Ad Parnassum). */
  readonly thresholds: readonly number[];
}

/** The 15 counterpoint exercises in the order of the badge page: all the species in two voices, then in three, then in four. */
const COUNTERPOINT_SKILLS: readonly string[] = [2, 3, 4].flatMap((voices) => [1, 2, 3, 4, 5].map((species) => `counterpoint:${species}:${voices}`));

/** The same 15 exercises in the tonal setting (skills `tonal:<species>:<voices>`), with their own badges. */
const TONAL_SKILLS: readonly string[] = COUNTERPOINT_SKILLS.map((skill) => skill.replace('counterpoint:', 'tonal:'));

/** Points of a counterpoint badge tier, for Ad Parnassum (owner's idea: gold 3, silver 2, bronze 1; 15 badges, 45 points at most). */
const TIER_POINTS: Readonly<Record<Tier, number>> = { bronze: 1, silver: 2, gold: 3 };
export const COUNTERPOINT_MAX_POINTS = 3 * 15;
/** The points that earn Ad Parnassum (Claude's choice: the owner suggested about 40 of 45, e.g. all golds but a few silvers). */
export const PARNASSUM_POINTS = 40;

/** The kinds of canon, each with a "without errors" badge. A canon of any number of voices counts (skills `canon:<kind>`, `canon:<kind>:3`, `:4`). */
export const CANON_SKILLS: readonly string[] = ['simple', 'inversion', 'retrograde', 'augmentation', 'diminution', 'countertime'].map((kind) => `canon:${kind}`);
/** Shorter streaks than the other exercises: a canon takes longer to write. */
export const CANON_THRESHOLDS: readonly [number, number, number] = [2, 4, 6];
/** The fun badge of the infinite canon: this many of them without errors, not in a row (eight: the sign of infinity standing up). */
export const CANON_SPECIAL = 'ouroboros';
export const OUROBOROS_CANONS = 8;

/** Whether an entry counts for a badge's skill. */
const countsFor = (skill: string, entry: ProgressEntry): boolean => entry.skill === skill || (skill.startsWith('canon:') && entry.skill.startsWith(`${skill}:`)) || (skill === 'harmony' && entry.skill === HARMONY_ORNAMENTS_SKILL);

/** The progress skill of Armonia with decorations (quavers, suspensions); it counts for the Armonia badge like the plain one. */
export const HARMONY_ORNAMENTS_SKILL = 'harmony:ornaments';

/** Every badge there is, grouped as the badge screen shows them. */
export function badgeSlots(): BadgeSlot[] {
  const slot = (kind: Exclude<BadgeKind, 'fun'>, skill: string, thresholds: readonly number[] = THRESHOLDS[kind]): BadgeSlot => ({ id: `${kind}/${skill}`, kind, skill, thresholds });
  return [
    // counterpoint has only the no-errors badges (owner: the 100 ones made the page too long)
    ...COUNTERPOINT_SKILLS.map((skill) => slot('clean', skill)),
    ...TONAL_SKILLS.map((skill) => slot('clean', skill)),
    ...CANON_SKILLS.map((skill) => slot('clean', skill, CANON_THRESHOLDS)),
    slot('perfect', 'dictation'),
    slot('clean', 'harmony'),
    slot('intervals', 'intervals:melodic'),
    slot('intervals', 'intervals:harmonic'),
    slot('days', 'days'),
    ...THEME_BADGES.map(({ theme, seconds }): BadgeSlot => ({ id: `fun/${theme}`, kind: 'fun', skill: theme, thresholds: [seconds] })),
    { id: 'fun/parnassum', kind: 'fun', skill: 'parnassum', thresholds: [PARNASSUM_POINTS] },
    { id: `fun/${CANON_SPECIAL}`, kind: 'fun', skill: CANON_SPECIAL, thresholds: [OUROBOROS_CANONS] },
  ];
}

/** The tiers a badge has: three, or one for a fun badge. */
export const tiersOf = (slot: BadgeSlot): readonly BadgeTier[] => (slot.kind === 'fun' ? ['special'] : TIERS);

/** The key of one tier of a badge in the earned list. */
export const tierKey = (slotId: string, tier: BadgeTier): string => `${slotId}#${tier}`;

/** A perfect exercise: a score of 100, or no errors and no suggestions (the entries from before suggestions were counted need the 100). */
export const isPerfect = (entry: ProgressEntry): boolean => entry.score >= 100 || (entry.errors.length === 0 && entry.suggestions === 0);

/** An exercise that passed and had no errors. */
export const isClean = (entry: ProgressEntry): boolean => entry.passed && entry.errors.length === 0;

/** How many entries at the end of the list satisfy the test, without a break. */
export function streakAtEnd(entries: readonly ProgressEntry[], test: (entry: ProgressEntry) => boolean): number {
  let count = 0;
  for (let i = entries.length - 1; i >= 0 && test(entries[i] as ProgressEntry); i--) count += 1;
  return count;
}

export interface BadgeState {
  /** Tier key -> when it was earned (ms). */
  readonly earned: Readonly<Record<string, number>>;
  /** The latest days of practice, as the local midnight of each (ms), oldest first. */
  readonly days: readonly number[];
  /** Seconds the app was in view with the theme in use, since it was last changed (theme id -> seconds; a change of theme starts it again from 0). */
  readonly themeSeconds: Readonly<Record<string, number>>;
  /** The theme the clock last counted for (absent in saves from before the clock restarted on a change). */
  readonly theme?: string;
}

export const EMPTY_BADGES: BadgeState = { earned: {}, days: [], themeSeconds: {} };

const MAX_DAYS = 40;

export function startOfDay(t: number): number {
  const date = new Date(t);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Days of practice in a row that end today or yesterday (a streak is still alive until the end of the next day). */
export function dayStreak(days: readonly number[], now: number): number {
  const have = new Set(days);
  const cursor = new Date(startOfDay(now));
  if (!have.has(cursor.getTime())) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (have.has(cursor.getTime())) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

/** Reads a stored state of unknown shape; anything damaged is dropped. */
export function parseBadgeState(data: unknown): BadgeState {
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const valid = new Set(badgeSlots().flatMap((slot) => tiersOf(slot).map((tier) => tierKey(slot.id, tier))));
  const earned: Record<string, number> = {};
  if (typeof source.earned === 'object' && source.earned !== null) {
    for (const [key, t] of Object.entries(source.earned)) if (valid.has(key) && typeof t === 'number' && Number.isFinite(t)) earned[key] = t;
  }
  const days = Array.isArray(source.days) ? source.days.filter((d): d is number => typeof d === 'number' && Number.isFinite(d)).sort((a, b) => a - b).slice(-MAX_DAYS) : [];
  const themeSeconds: Record<string, number> = {};
  if (typeof source.themeSeconds === 'object' && source.themeSeconds !== null) {
    for (const [theme, seconds] of Object.entries(source.themeSeconds)) if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0) themeSeconds[theme] = seconds;
  }
  return typeof source.theme === 'string' ? { earned, days, themeSeconds, theme: source.theme } : { earned, days, themeSeconds };
}

/** The points of the counterpoint badges earned so far: the best tier of each of the 15 counts 1 (bronze), 2 (silver) or 3 (gold). */
export function counterpointPoints(earned: Readonly<Record<string, number>>, skills: readonly string[] = COUNTERPOINT_SKILLS): number {
  return skills.reduce((sum, skill) => {
    const best = TIERS.filter((tier) => earned[tierKey(`clean/${skill}`, tier)] !== undefined).length;
    return sum + (best === 0 ? 0 : TIER_POINTS[TIERS[best - 1] as Tier]);
  }, 0);
}

/** How far a badge is: the current streak, the seconds with the theme, or the points of Ad Parnassum. What the next tier is counted against. */
export function currentStreak(slot: BadgeSlot, log: readonly ProgressEntry[], state: BadgeState, now: number): number {
  if (slot.kind === 'days') return dayStreak(state.days, now);
  if (slot.skill === CANON_SPECIAL) return log.filter((entry) => entry.infinite === true && isClean(entry)).length;
  if (slot.kind === 'fun') return slot.skill === 'parnassum' ? counterpointPoints(state.earned) : (state.themeSeconds[slot.skill] ?? 0);
  const entries = log.filter((entry) => countsFor(slot.skill, entry));
  return streakAtEnd(entries, slot.kind === 'perfect' ? isPerfect : slot.kind === 'clean' ? isClean : (entry) => entry.passed);
}

/** The current streak of right answers in melodic or harmonic interval recognition: the very number the `intervals` badge counts (one streak for each family). */
export function intervalStreak(log: readonly ProgressEntry[], family: 'melodic' | 'harmonic'): number {
  const slot = badgeSlots().find((candidate) => candidate.kind === 'intervals' && candidate.skill === `intervals:${family}`) as BadgeSlot;
  return currentStreak(slot, log, EMPTY_BADGES, 0);
}

export interface Earned {
  readonly slot: BadgeSlot;
  readonly tier: BadgeTier;
}

/**
 * What a new entry earns. `log` already contains the entry. The state gets the day of practice and, the first time, the start date;
 * every tier whose streak is now long enough and is not yet earned is earned at `now`.
 */
export function awardBadges(log: readonly ProgressEntry[], entry: ProgressEntry, state: BadgeState, now: number): { state: BadgeState; awarded: Earned[] } {
  const today = startOfDay(now);
  const days = state.days.includes(today) ? state.days : [...state.days, today].slice(-MAX_DAYS);
  let next: BadgeState = { ...state, days };
  const awarded: Earned[] = [];
  const earned: Record<string, number> = { ...state.earned };
  for (const slot of badgeSlots()) {
    // the theme time has its own clock (`addThemeTime`); Ad Parnassum is checked after a counterpoint exercise, with the tiers it has just earned
    const relevant = slot.kind === 'days' || (slot.kind === 'fun' ? (slot.skill === 'parnassum' && entry.skill.startsWith('counterpoint:')) || (slot.skill === CANON_SPECIAL && entry.infinite === true) : countsFor(slot.skill, entry));
    if (relevant) grant(slot, currentStreak(slot, log, { ...next, earned }, now), earned, awarded, now);
  }
  next = { ...next, earned };
  return { state: next, awarded };
}

/** Earns every tier of a badge whose goal is reached and that is not earned yet. */
function grant(slot: BadgeSlot, progress: number, earned: Record<string, number>, awarded: Earned[], now: number): void {
  tiersOf(slot).forEach((tier, index) => {
    if (progress >= (slot.thresholds[index] as number) && earned[tierKey(slot.id, tier)] === undefined) {
      earned[tierKey(slot.id, tier)] = now;
      awarded.push({ slot, tier });
    }
  });
}

/** Adds seconds spent with a theme; the Hippie badge is earned when the Trippy theme has had enough. */
export function addThemeTime(state: BadgeState, theme: string, seconds: number, now: number): { state: BadgeState; awarded: Earned[] } {
  // owner's rule: the hours must be in a row with one theme, so changing the theme starts the count again
  const kept = state.theme !== undefined && state.theme !== theme ? {} : state.themeSeconds;
  const themeSeconds = { ...kept, [theme]: (kept[theme] ?? 0) + seconds };
  const earned: Record<string, number> = { ...state.earned };
  const awarded: Earned[] = [];
  const slot = badgeSlots().find((candidate) => candidate.kind === 'fun' && candidate.skill === theme);
  if (slot) grant(slot, themeSeconds[theme] as number, earned, awarded, now);
  return { state: { ...state, themeSeconds, earned, theme }, awarded };
}
