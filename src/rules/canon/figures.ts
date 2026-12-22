/**
 * The figures of a bar of a canon, by its metre, in eighths: which note values may fill a bar, where a rest may stand and which notes may
 * be tied over the bar line. Shared by the structure rule, the editor and the reading of saved work. In four they are those of
 * the florid species; in three, those Dubois writes (3/2 on PDF 81, 82, 87 and 3/4 on PDF 88), at the values of 3/4.
 */
import { barLength, type CanonSpec } from '../../core';
import { canonRestAllowed, floridPatternsFor, floridTieAllowed } from '../species5';

type Metred = Pick<CanonSpec, 'metre'>;

/** What may begin on a beat: how many beats it takes, and its note values. */
const GROUPS: readonly (readonly number[])[] = [[6], [4], [3, 1], [1, 2, 1], [2], [1, 1]];

/** Every bar of three beats made of the groups, as "2,1,1,2". */
const TRIPLE_PATTERNS: readonly string[] = (function fill(left: number): number[][] {
  if (left === 0) return [[]];
  return GROUPS.flatMap((group) => {
    const length = group.reduce((sum, units) => sum + units, 0);
    return length <= left ? fill(left - length).map((rest) => [...group, ...rest]) : [];
  });
})(6).map((pattern) => pattern.join(','));

const inThree = (spec: Metred): boolean => spec.metre === '3/4';

/** The patterns a bar may have; the last bar of the piece is one note. */
export function canonPatternsFor(spec: Metred, bar: number, bars: number): readonly string[] {
  if (!inThree(spec)) return floridPatternsFor(bar, bars, 'tonal', true);
  return bar === bars - 1 ? [String(barLength(spec))] : TRIPLE_PATTERNS;
}

/** A rest of a crotchet on a beat or of a whole bar (in four also a minim), never in the last bar. */
export function canonRestFits(spec: Metred, bar: number, offset: number, units: number, bars: number): boolean {
  if (!inThree(spec)) return canonRestAllowed(bar, offset, units, bars);
  return bar < bars - 1 && ((units === 2 && offset % 2 === 0) || (units === 6 && offset === 0));
}

/** A tie joins the end of a bar to the next bar, never the last one; in three, any note of a crotchet or more. */
export function canonTieFits(spec: Metred, bar: number, offset: number, units: number, nextUnits: number | undefined, bars: number): boolean {
  if (!inThree(spec)) return floridTieAllowed(bar, offset, units, nextUnits, bars, 'tonal');
  return bar < bars - 2 && units >= 2 && offset + units === barLength(spec) && nextUnits !== undefined;
}
