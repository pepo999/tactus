/**
 * Exact fractions of a whole note (semibreve). No floating point.
 * - `Duration`: a positive length. 1/1 = semibreve, 1/2 = minim, 1/4 = semiminim.
 * - `Offset`: a point in time from the start of the piece; may be zero.
 * Both are always stored in lowest terms, so structural equality works.
 */
export interface Fraction {
  readonly numerator: number;
  readonly denominator: number;
}

export type Duration = Fraction;
export type Offset = Fraction;

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function reduce(numerator: number, denominator: number): Fraction {
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

/** Creates a duration in lowest terms. Both parts must be positive integers. */
export function duration(numerator: number, denominator: number): Duration {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || numerator <= 0 || denominator <= 0) {
    throw new RangeError(`Duration needs positive integers, got ${numerator}/${denominator}`);
  }
  return reduce(numerator, denominator);
}

export const ZERO: Offset = { numerator: 0, denominator: 1 };
export const BREVE = duration(2, 1);
export const WHOLE = duration(1, 1);
export const HALF = duration(1, 2);
export const QUARTER = duration(1, 4);
export const EIGHTH = duration(1, 8);

/** Sum of two fractions (durations or offsets). */
export function addDurations(a: Fraction, b: Fraction): Fraction {
  return reduce(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator);
}

/** Negative if a < b, positive if a > b, 0 if equal. */
export function compareDurations(a: Fraction, b: Fraction): number {
  return a.numerator * b.denominator - b.numerator * a.denominator;
}

export function durationEquals(a: Fraction, b: Fraction): boolean {
  return compareDurations(a, b) === 0;
}

/** Parses "1/2" or "1" (= 1/1). Throws on invalid input. */
export function parseDuration(text: string): Duration {
  const match = /^(\d+)(?:\/(\d+))?$/.exec(text.trim());
  if (!match) {
    throw new SyntaxError(`Invalid duration: "${text}"`);
  }
  return duration(Number(match[1]), Number(match[2] ?? 1));
}

export function formatDuration(d: Fraction): string {
  return d.denominator === 1 ? `${d.numerator}` : `${d.numerator}/${d.denominator}`;
}
