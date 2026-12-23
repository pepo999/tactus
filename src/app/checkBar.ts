/**
 * The bar at the bottom of an exercise: listening on the left, "Correggi" on the right, always within the thumb's reach. While
 * the check cannot be made, the button itself says why.
 */
import { h } from './dom';
import type { OpenBars } from './editor/openBars';
import { it } from './strings.it';

/** "mancano 7 note"; `cells` where an empty place is not a note yet (the user chooses the values there). */
export function missingText(count: number, cells = false): string {
  const text = it.exercise.missing;
  if (count <= 0) return '';
  if (count === 1) return cells ? text.oneCell : text.oneNote;
  return (cells ? text.cells : text.notes).replace('{n}', String(count));
}

/** The same where the user chooses the note values: bars with nothing in them, then the ones not finished yet. */
export function missingBarsText({ empty, unfinished }: OpenBars): string {
  const text = it.exercise.missing;
  if (empty > 0) return empty === 1 ? text.oneBar : text.bars.replace('{n}', String(empty));
  if (unfinished > 0) return unfinished === 1 ? text.oneUnfinished : text.unfinished.replace('{n}', String(unfinished));
  return '';
}

export interface CheckBar {
  readonly element: HTMLElement;
  /** `reason`: why the check cannot be made now; empty = it can. */
  show(reason: string): void;
}

export function createCheckBar(transport: readonly HTMLElement[], label: string, check: () => void): CheckBar {
  const note = h('small', {});
  const button = h('button', { class: 'primary big check-button', onclick: check }, h('span', {}, label), note);
  return {
    element: h('div', { class: 'bottom-bar check-bar' }, h('div', { class: 'chips play' }, ...transport), button),
    show(reason) {
      note.textContent = reason;
      note.hidden = reason === '';
      button.disabled = reason !== '';
    },
  };
}

/** Brings the result into view after a check: the button is in the bar, the result further down the page. */
export function showResult(result: HTMLElement): void {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => result.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }));
}
