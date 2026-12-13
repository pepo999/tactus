import { canonLayoutN, type CanonLevel, type CanonSpec, type FollowerSpec, type InversionAxis, type Register } from './canon';

/**
 * The canon setups the app offers (design: docs/canon-design.md, 5.5). Only setups the generator solved every time in the
 * measurement of stage 6 are listed (a grid of setups, major on C and minor on A, two seeds each, 20 s limit; typical times
 * 0.1-1 s for semibreves, 0.3-5 s for florid, the worst solved case 13 s). The runtime search stays the guarantee: this table
 * only keeps the setup screen from offering what is known to fail or to be slow.
 *
 * Measured and NOT offered: coda 0 (the follower's last notes are answers, the cadence is rarely reachable: no solution in
 * 20 s); a second below the leader in semibreves (half the runs fail); a diminution whose delay is exactly half the length
 * (delay 36 in ten bars) and, in florid, a diminution at the fifth above or with delay 48; a florid augmentation at the fifth
 * above (up to 19 s); a florid fifth above after three bars of delay (one run in four fails); real inversion in semibreves
 * (minor keys fail). Delays other than one bar (8) were measured only where the table lists them.
 *
 * Retrograde (stage 9; measured in C major, A minor, G major and D minor, 6 seeds each, 20 s limit): a setup is listed only when
 * every run found a canon and none took over 8 s. Semibreves only, tonal answers (and the real ones at three intervals), two
 * free bars (with one free bar only the three or five entries of `RETROGRADE_CODA_ONE`: the follower's note before its final is
 * the answer to the leader's first note, on the 1st, 3rd or 5th degree, so the cadence is rarely reachable), ten bars (eight at
 * three intervals). Delay 0 is a crab canon (both voices start together). NOT offered: retrograde in florid, with an
 * augmentation or a diminution, with half a bar of delay (at best 10 of 16 runs), coda 0, delay 0 at the sixth above, sixth
 * below and third below (9-18 s), delay one bar at the fifth above (one run in eight failed), fourteen bars at the sixth above
 * (4 of 16 fail), and every setup not in the tables below.
 *
 * Intervals are signed diatonic steps from the leader (0 unison, +4 fifth above, -7 octave below); delays are in eighths of a
 * semibreve (8 = one bar).
 */
type Delays = Readonly<Record<number, readonly number[]>>;

const STRAIGHT: Readonly<Record<CanonLevel, Delays>> = {
  whole: { [-7]: [4, 8, 16, 24], [-6]: [8], [-5]: [8], [-4]: [8], [-3]: [8], [-2]: [8], 0: [8, 16], 1: [8], 2: [8], 3: [8], 4: [4, 8, 24], 5: [8], 6: [8], 7: [8] },
  florid: { [-7]: [4, 8, 16, 24], [-6]: [8], [-5]: [8], [-4]: [8], [-3]: [8], [-2]: [8], [-1]: [8], 0: [8, 16], 1: [8], 2: [8], 3: [8], 4: [4, 8], 5: [8], 6: [8], 7: [8] },
};

/** Real answers (the same interval in semitones): measured at one bar of delay only. */
const REAL: Delays = { [-7]: [8], [-3]: [8], 4: [8] };

const AUGMENTATION: Readonly<Record<CanonLevel, Delays>> = {
  whole: { [-7]: [8, 16], 0: [8], 4: [8] },
  florid: { [-7]: [8, 16], 0: [8] },
};

const DIMINUTION: Readonly<Record<CanonLevel, Delays>> = {
  whole: { [-7]: [40, 48], 4: [40] },
  florid: { [-7]: [40] },
};

/** Retrograde in semibreves, tonal answers, ten bars and two free bars: the measured intervals for each delay. */
const RETROGRADE_WHOLE: Delays = {
  [-7]: [0, 8, 16, 24],
  [-6]: [0, 8, 16],
  [-5]: [8, 16, 24],
  [-4]: [8, 16],
  [-3]: [8, 16],
  [-2]: [8, 16],
  [-1]: [0, 8, 16],
  0: [0, 8, 16, 24],
  1: [0, 8, 16],
  2: [0, 8, 16, 24],
  3: [8, 16],
  4: [16, 24],
  5: [8, 16],
  6: [8, 16],
  7: [0, 8, 16],
};

/** Retrograde with one free bar: only these (interval -> delays). */
const RETROGRADE_CODA_ONE: Delays = { [-7]: [8, 16], [-5]: [8, 16], 4: [16] };

/** Retrograde with eight bars (delay one bar, two free bars). */
const RETROGRADE_EIGHT_BARS: readonly number[] = [-7, 0, 5];

/** Real answers in a retrograde canon (delay one bar). */
const RETROGRADE_REAL: readonly number[] = [-7, -3, 4];

function isRetrogradeOffered(spec: CanonSpec): boolean {
  if (spec.level !== 'whole' || spec.scale !== 1 || spec.coda === 0) return false;
  const listed = (table: Delays): boolean => table[spec.interval]?.includes(spec.delay) === true;
  if (spec.coda === 1) return spec.bars === 10 && !spec.inversion && spec.transposition === 'tonal' && listed(RETROGRADE_CODA_ONE);
  if (spec.inversion) return spec.bars === 10 && spec.transposition === 'tonal' && (spec.delay === 0 || spec.delay === 8);
  if (spec.transposition === 'real') return spec.bars === 10 && spec.delay === 8 && RETROGRADE_REAL.includes(spec.interval);
  if (spec.bars === 8) return spec.delay === 8 && RETROGRADE_EIGHT_BARS.includes(spec.interval);
  return spec.bars === 10 && listed(RETROGRADE_WHOLE);
}

const straight = (interval: number, delay: number): FollowerSpec => ({ interval, delay });
const inverted = (axis: InversionAxis, register: Register, delay: number): FollowerSpec => ({ interval: 0, inversion: { axis, register }, delay });

/**
 * Canons in three and four voices (semibreves, tonal answers, entries on whole bars, no retrograde, augmentation or diminution):
 * the followers (interval or inversion, and entry in eighths from the leader's start) that the generator (`generateMultiCanon`)
 * found canons for in the measurement (`docs/canon-multivoice-design.md`: C and G major in every run, F major too; minor keys
 * only in some runs, a weak search and no proof that none exists: the leader is written by the user and the rules judge it).
 * Bars 8-14 and a coda of 1-4 bars are allowed wherever the layout exists.
 */
export const MULTI_PLANS: readonly (readonly FollowerSpec[])[] = [
  // three voices
  [straight(-3, 8), straight(-7, 24)],
  [straight(4, 8), straight(7, 24)],
  [straight(4, 8), straight(-7, 24)],
  // three voices with inversions (measured: C and G major in every run; U2 also in A and D minor)
  [inverted(1, 'below', 8), inverted(3, 'above', 24)],
  [inverted(3, 'below', 8), inverted(5, 'above', 24)],
  [inverted(3, 'below', 8), inverted(3, 'above', 24)],
  [inverted(3, 'below', 8), straight(0, 16)],
  // four voices with inversions (measured in C and G major only)
  [straight(0, 8), inverted(3, 'below', 16), inverted(3, 'above', 24)],
  // four voices: rounds at the unison, a bar or two bars apart
  [straight(0, 8), straight(0, 16), straight(0, 24)],
  [straight(0, 16), straight(0, 32), straight(0, 48)],
];

const sameFollower = (a: FollowerSpec, b: FollowerSpec): boolean =>
  a.delay === b.delay && (a.inversion || b.inversion ? a.inversion?.axis === b.inversion?.axis && a.inversion?.register === b.inversion?.register : a.interval === b.interval);

function isMultiOffered(spec: CanonSpec): boolean {
  if (!spec.more || spec.more.length < 1 || spec.more.length > 2) return false;
  if (spec.level !== 'whole' || spec.transposition !== 'tonal' || spec.retrograde || spec.scale !== 1) return false;
  if (spec.bars < 8 || spec.bars > 14 || spec.coda < 1) return false;
  const followers: FollowerSpec[] = [{ interval: spec.interval, ...(spec.inversion ? { inversion: spec.inversion } : {}), delay: spec.delay }, ...spec.more];
  return MULTI_PLANS.some((plan) => plan.length === followers.length && plan.every((f, i) => sameFollower(f, followers[i] as FollowerSpec)));
}

/** True when the setup is one the generator is known to solve reliably (and its layout exists). */
export function isCanonOffered(spec: CanonSpec): boolean {
  if (!canonLayoutN(spec)) return false;
  if (spec.more?.length) return isMultiOffered(spec);
  if (spec.coda > 2) return false;
  if (spec.retrograde) return isRetrogradeOffered(spec);
  if (spec.coda === 0 || spec.bars < 8 || spec.bars > 14) return false;
  const listed = (table: Delays): boolean => table[spec.interval]?.includes(spec.delay) === true;
  if (spec.scale === 2 || spec.scale === 0.5) {
    // measured with ten bars and one free bar only; a transformation in the same canon as an inversion was not measured
    if (spec.bars !== 10 || spec.coda !== 1 || spec.inversion || spec.transposition !== 'tonal') return false;
    return listed((spec.scale === 2 ? AUGMENTATION : DIMINUTION)[spec.level]);
  }
  if (spec.inversion) return spec.transposition === 'tonal' && spec.delay === 8;
  return listed(spec.transposition === 'real' ? REAL : STRAIGHT[spec.level]);
}
