/** The tempo (bpm) input, used wherever music can be played: a number box with - and + buttons. */
import { clampTempo, MAX_TEMPO, MIN_TEMPO } from '../core';
import type { AppContext } from './context';
import { h } from './dom';
import { THEME_CHANGED } from './notation/view';
import { it } from './strings.it';

/** Owner's request: the buttons change the tempo by one; for a bigger change the number is written in the box, then adjusted. */
const STEP = 1;

/** A tempo kept somewhere else than a top-level setting (the metronome's is inside `metronome`). */
export interface TempoAccess {
  readonly get: () => number;
  readonly set: (tempo: number) => void;
}

/** `field` says which setting the box changes: the general tempo, or the one of the interval exercises; or give the access yourself. */
export function tempoControl(context: AppContext, field: 'tempo' | 'intervalTempo' | TempoAccess = 'tempo'): HTMLElement {
  const access: TempoAccess =
    typeof field === 'string' ? { get: () => context.settings()[field], set: (tempo) => context.update({ [field]: tempo }) } : field;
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
    if (tempo !== access.get()) access.set(tempo);
  }
  input.value = String(access.get());
  // the tempo may be changed on another screen (the settings opened from an exercise)
  const refresh = () => {
    if (!input.isConnected) document.removeEventListener(THEME_CHANGED, refresh);
    else if (document.activeElement !== input) input.value = String(access.get());
  };
  document.addEventListener(THEME_CHANGED, refresh);

  return h(
    'div',
    { class: 'tempo' },
    h('span', {}, it.tempo.label),
    h('button', { class: 'tool', 'aria-label': it.tempo.slower, onclick: () => set(access.get() - STEP) }, '−'),
    input,
    h('button', { class: 'tool', 'aria-label': it.tempo.faster, onclick: () => set(access.get() + STEP) }, '+'),
    h('span', { class: 'muted small' }, it.tempo.unit),
  );
}
