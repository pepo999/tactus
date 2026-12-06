/** A whole number with - and + buttons on its sides and a number box, like the tempo (owner's request): for settings that are not a tempo. */
import { h } from './dom';

export interface StepperOptions {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly get: () => number;
  readonly set: (value: number) => void;
  readonly lower: string;
  readonly higher: string;
}

/** Returns the row and a function that shows the current value in the box (after something else changed it). */
export function stepper(options: StepperOptions): { element: HTMLElement; show(): void } {
  const { label, min, max, get, set, lower, higher } = options;
  const input = h('input', { type: 'number', min: String(min), max: String(max), step: '1', inputmode: 'numeric', class: 'tempo-input', 'aria-label': label });
  const change = (value: number): void => {
    const next = Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : get();
    input.value = String(next);
    if (next !== get()) set(next);
  };
  input.addEventListener('change', () => change(Number(input.value)));
  const show = (): void => {
    input.value = String(get());
  };
  show();
  const element = h(
    'div',
    { class: 'tempo tuning' },
    h('span', {}, label),
    h('button', { class: 'tool', type: 'button', 'aria-label': lower, onclick: () => change(get() - 1) }, '−'),
    input,
    h('button', { class: 'tool', type: 'button', 'aria-label': higher, onclick: () => change(get() + 1) }, '+'),
  );
  return { element, show };
}
