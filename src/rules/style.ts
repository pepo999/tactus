/**
 * Which body of counterpoint rules is used: Fux's modal rules, or the tonal
 * (18th-century) ones. It is always passed as an argument, never stored on the
 * exercise and never read from the tonality: a modal exercise can be written in a key.
 */
export type CounterpointStyle = 'modal' | 'tonal';

export const DEFAULT_STYLE: CounterpointStyle = 'modal';

export function isCounterpointStyle(value: unknown): value is CounterpointStyle {
  return value === 'modal' || value === 'tonal';
}

/** Thrown when a rule set of a style is asked for before it is built. */
export class UnsupportedStyleError extends Error {}
