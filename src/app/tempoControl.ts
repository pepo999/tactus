/** The tempo (bpm) input, used wherever music can be played: a number box with - and + buttons. */
import { clampTempo, MAX_TEMPO, MIN_TEMPO } from '../core';
import type { AppContext } from './context';
import { h } from './dom';
import { THEME_CHANGED } from './notation/view';
import { it } from './strings.it';

const STEP = 4;

/** `field` says which setting the box changes: the general tempo, or the one of the interval exercises. */
export function tempoControl(context: AppContext, field: 'tempo' | 'intervalTempo' = 'tempo'): HTMLElement {
  const input = h('input', {
    type: 'number',
    min: String(MIN_TEMPO),
    max: String(MAX_TEMPO),
    step: '1',
    inputmode: 'numeric',
    class: 'tempo-input',
    'aria-label': it.tempo.label,
    onchange: () => set(Number(input.value)),
  });

  function set(value: number): void {
    const tempo = clampTempo(value);
    input.value = String(tempo);
    if (tempo !== context.settings()[field]) context.update({ [field]: tempo });
  }
  input.value = String(context.settings()[field]);
  // the tempo may be changed on another screen (the settings opened from an exercise)
  const refresh = () => {
    if (!input.isConnected) document.removeEventListener(THEME_CHANGED, refresh);
    else if (document.activeElement !== input) input.value = String(context.settings()[field]);
  };
  document.addEventListener(THEME_CHANGED, refresh);

  return h(
    'div',
    { class: 'tempo' },
    h('span', {}, it.tempo.label),
    h('button', { class: 'tool', 'aria-label': it.tempo.slower, onclick: () => set(context.settings()[field] - STEP) }, '−'),
    input,
    h('button', { class: 'tool', 'aria-label': it.tempo.faster, onclick: () => set(context.settings()[field] + STEP) }, '+'),
    h('span', { class: 'muted small' }, it.tempo.unit),
  );
}
