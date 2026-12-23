/**
 * While a solution (or the answer of a dictation) is on the sheet the sheet is locked: a faint layer lies over it and the
 * notes of the solution are drawn in the accent colour; "Annulla" gives the user's own work back (owner's request).
 */
import { h } from './dom';

/** The layer: put it after the sheet in a container that is `position: relative` (the class `sheet`). Hidden by default. */
export function createVeil(): HTMLElement {
  return h('div', { class: 'sheet-veil', hidden: '' });
}

/** The colour of the notes of a solution. */
export function solutionColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim();
}
