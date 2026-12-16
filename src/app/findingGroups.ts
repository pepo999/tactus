import type { Violation } from '../rules/types';

/** Words for the places of the Armonia findings. */
export interface PlaceWords {
  bar: string;
  bars: string;
  beat: string;
  secondQuaver: string;
}

/**
 * Where the findings of one Armonia row are: in full for one place ("Bar 3, beat 2"), as bar.beat for several
 * ("Bars 3.2, 5.1"). The final bar has beat 0 and is just its number; a finding with no bar and no note has no place.
 */
export function harmonyPlaces(violations: readonly Violation[], words: PlaceWords): string {
  const places = new Map<string, { bar: number; beat: number; half: boolean }>();
  for (const { params, notes } of violations) {
    const note = notes[0];
    if (params.bar === undefined && !note) continue;
    const bar = params.bar === undefined ? (note?.eventIndex ?? 0) + 1 : Number(params.bar);
    const beat = Number(params.beat) || 0;
    const half = Number(params.half) === 2;
    places.set(`${bar}.${beat}.${half}`, { bar, beat, half });
  }
  const sorted = [...places.values()].sort((a, b) => a.bar - b.bar || a.beat - b.beat || Number(a.half) - Number(b.half));
  const [first] = sorted;
  if (!first) return '';
  if (sorted.length === 1) {
    return `${words.bar} ${first.bar}${first.beat > 0 ? `, ${words.beat} ${first.beat}` : ''}${first.half ? `, ${words.secondQuaver}` : ''}`;
  }
  const short = sorted.map(({ bar, beat, half }) => `${bar}${beat > 0 ? `.${beat}` : ''}${half ? ` (${words.secondQuaver})` : ''}`);
  return `${words.bars} ${short.join(', ')}`;
}

/** Findings that read the same, shown as one row with all their bars. */
export interface FindingGroup {
  severity: Violation['severity'];
  message: string;
  violations: Violation[];
}

/** Merges findings with the same severity and the same text, keeping the order of their first appearance. */
export function groupFindings(violations: readonly Violation[], message: (violation: Violation) => string): FindingGroup[] {
  const groups = new Map<string, FindingGroup>();
  for (const violation of violations) {
    const text = message(violation);
    const key = `${violation.severity} ${text}`;
    const group = groups.get(key);
    if (group) group.violations.push(violation);
    else groups.set(key, { severity: violation.severity, message: text, violations: [violation] });
  }
  return [...groups.values()];
}
