/** The reference pitch input of the settings: the Hz of A4, a number box with - and + buttons and a reset. */
import { clampTuning, DEFAULT_TUNING, MAX_TUNING, MIN_TUNING } from '../core';
import type { AppContext } from './context';
import { h } from './dom';
import { it } from './strings.it';

export function tuningControl(context: AppContext): HTMLElement {
  const input = h('input', {
    type: 'number',
    min: String(MIN_TUNING),
    max: String(MAX_TUNING),
    step: '1',
    inputmode: 'numeric',
    class: 'tempo-input',
    'aria-label': it.tuning.reference,
    onchange: () => set(Number(input.value)),
  });

  function set(value: number): void {
    const tuning = clampTuning(value);
    input.value = String(tuning);
    if (tuning !== context.settings().tuning) context.update({ tuning });
  }
  input.value = String(context.settings().tuning);

  return h(
    'div',
    { class: 'tempo tuning' },
    h('span', {}, it.tuning.reference),
    h('button', { class: 'tool', 'aria-label': it.tuning.lower, onclick: () => set(context.settings().tuning - 1) }, '−'),
    input,
    h('button', { class: 'tool', 'aria-label': it.tuning.higher, onclick: () => set(context.settings().tuning + 1) }, '+'),
    h('span', { class: 'muted small' }, it.tuning.unit),
    h('button', { class: 'chip', onclick: () => set(DEFAULT_TUNING) }, it.tuning.reset),
  );
}
