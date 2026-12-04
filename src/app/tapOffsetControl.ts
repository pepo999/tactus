/** The tap delay input of the settings (milliseconds, for the solfeggio): a number box that can go below zero. */
import type { AppContext } from './context';
import { h } from './dom';
import { it } from './strings.it';

const LIMIT = 300;

export function tapOffsetControl(context: AppContext): HTMLElement {
  const input = h('input', {
    type: 'number',
    min: String(-LIMIT),
    max: String(LIMIT),
    step: '5',
    inputmode: 'numeric',
    class: 'tempo-input',
    'aria-label': it.tapOffset.label,
    onchange: () => {
      const value = Math.min(LIMIT, Math.max(-LIMIT, Math.round(Number(input.value) || 0)));
      input.value = String(value);
      if (value !== context.settings().tapOffset) context.update({ tapOffset: value });
    },
  });
  input.value = String(context.settings().tapOffset);
  return h('div', { class: 'tempo' }, input, h('span', { class: 'muted small' }, it.tapOffset.unit), h('p', { class: 'muted small' }, it.tapOffset.hint));
}
