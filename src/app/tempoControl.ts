/** The tempo (bpm) input, used wherever music can be played: a number box with - and + buttons. */
import { clampTempo, DEFAULT_TEMPO_UNIT, MIN_TEMPO, maxTempoFor, MAX_TEMPO, quarterTempo, TEMPO_UNITS, type TempoUnit } from '../core';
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

/** Which note the number counts, for the kind of exercise on the page (it is read again when the exercise changes). */
export interface UnitAccess {
  readonly get: () => TempoUnit;
  readonly set: (unit: TempoUnit) => void;
}

/** The unit saved for a kind of exercise (`key`: "species1".."species5", "harmony"); `keyOf` is read every time, as the species can change on the page. */
export function tempoUnitAccess(context: AppContext, keyOf: () => string): UnitAccess {
  return {
    get: () => context.settings().tempoUnits[keyOf()] ?? DEFAULT_TEMPO_UNIT,
    set: (unit) => context.update({ tempoUnits: { ...context.settings().tempoUnits, [keyOf()]: unit } }),
  };
}

/** Where a kind of music starts from a tempo of its own (owner's request); the others start from the general tempo. */
const FIRST_TEMPOS: Readonly<Record<string, number>> = { chorales: 40 };
const savedTempo = (context: AppContext, key: string): number => context.settings().tempos[key] ?? FIRST_TEMPOS[key] ?? context.settings().tempo;

/** The tempo number saved for a kind of exercise (owner's request: each exercise keeps its own); a new one starts from the general tempo. */
export function tempoAccess(context: AppContext, keyOf: () => string): TempoAccess {
  return {
    get: () => savedTempo(context, keyOf()),
    set: (tempo) => context.update({ tempos: { ...context.settings().tempos, [keyOf()]: tempo } }),
  };
}

/** The tempo to play at, in quarter notes per minute: the tempo number of this kind of exercise counted on its unit. */
export function playbackTempo(context: AppContext, key: string): number {
  return quarterTempo(savedTempo(context, key), context.settings().tempoUnits[key] ?? DEFAULT_TEMPO_UNIT);
}

/** Fire this on the control's element when the unit it shows may have changed (e.g. another species was chosen). */
export const TEMPO_UNIT_REFRESH = 'tempo-unit-refresh';

/** `field` says which setting the box changes: the general tempo, or the one of the interval exercises; or give the access yourself. */
export function tempoControl(context: AppContext, field: 'tempo' | 'intervalTempo' | TempoAccess = 'tempo', withLabel = true, unit?: UnitAccess): HTMLElement {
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

  /** The highest number the box takes: with a unit, the one that still plays as written (owner: a semibreve at 240 played at the same speed as at 60). */
  const maxNow = (): number => (unit ? maxTempoFor(unit.get()) : MAX_TEMPO);
  /** After the unit changed: the number is brought down to the new maximum when it is above it. */
  function fitUnit(): void {
    input.max = String(maxNow());
    if (access.get() > maxNow()) set(maxNow());
  }

  function set(value: number): void {
    const tempo = Math.min(maxNow(), clampTempo(value));
    input.value = String(tempo);
    if (tempo !== access.get()) access.set(tempo);
  }
  input.value = String(access.get());
  fitUnit();
  // the tempo may be changed on another screen (the settings opened from an exercise)
  const refresh = () => {
    if (!input.isConnected) document.removeEventListener(THEME_CHANGED, refresh);
    else if (document.activeElement !== input) input.value = String(access.get());
  };
  document.addEventListener(THEME_CHANGED, refresh);

  let unitSelect: HTMLSelectElement | undefined;
  if (unit) {
    unitSelect = h(
      'select',
      { class: 'tempo-unit', 'aria-label': it.tempo.unit, onchange: () => {
          unit.set(unitSelect?.value as TempoUnit);
          fitUnit();
        },
      },
      ...TEMPO_UNITS.map((u) => h('option', { value: u }, it.tempo.units[u])),
    );
    unitSelect.value = unit.get();
  }
  const element = h(
    'div',
    { class: 'tempo' },
    ...(withLabel ? [h('span', {}, it.tempo.label)] : []),
    h('button', { class: 'tool', 'aria-label': it.tempo.slower, onclick: () => set(access.get() - STEP) }, '−'),
    input,
    h('button', { class: 'tool', 'aria-label': it.tempo.faster, onclick: () => set(access.get() + STEP) }, '+'),
    ...(unitSelect ? [unitSelect] : []),
  );
  // the kind of exercise changed: its own unit and tempo number
  element.addEventListener(TEMPO_UNIT_REFRESH, () => {
    if (unit && unitSelect) unitSelect.value = unit.get();
    input.value = String(access.get());
    fitUnit();
  });
  return element;
}
