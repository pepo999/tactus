/**
 * The note values of the editors where the user chooses them (fifth species, mixed species, canon): the plain values as notes and one button for
 * the dot, as in Armonia. A value is a number of eighths; 6 and 3 are the dotted minim and crotchet.
 */
import { h } from './dom';
import { icon, type IconName } from './icons';
import { it } from './strings.it';

const PLAIN = [8, 4, 2, 1] as const;
const ICONS: Readonly<Record<(typeof PLAIN)[number], IconName>> = { 8: 'semibreve', 4: 'noteMinim', 2: 'noteCrotchet', 1: 'noteQuaver' };

export const isDotted = (units: number): boolean => units === 6 || units === 3;
export const plainOf = (units: number): number => (isDotted(units) ? (units / 3) * 2 : units);
/** The value with its dot, or without it when it has one. */
export const toggledDot = (units: number): number => (isDotted(units) ? plainOf(units) : units * 1.5);

/** What a button of the palette gives: its plain value, or the dotted one where only that fits (the last bar in 3/4); undefined = greyed. */
export function fittingValue(plain: number, offered: readonly number[], fits: (units: number) => boolean): number | undefined {
  return [plain, plain * 1.5].find((units) => offered.includes(units) && fits(units));
}

export interface PaletteOptions {
  /** The values of the exercise on the page; without a dotted one there is no dot button. */
  readonly offered: () => readonly number[];
  /** Whether the selected cell can take the value (true with nothing selected). */
  readonly fits: (units: number) => boolean;
  /** The value of the selected note or rest, if there is one. */
  readonly current: () => number | undefined;
  /** A value was chosen: it goes to the selected note, and the controls are drawn again. */
  readonly choose: (units: number) => void;
}

export interface ValuePalette {
  readonly element: HTMLElement;
  /** The value of the next note. */
  value(): number;
  /** Takes the value of a note the user tapped, so that the buttons act on what is seen. */
  take(units: number): void;
  update(locked?: boolean): void;
}

export function createValuePalette({ offered, fits, current, choose }: PaletteOptions): ValuePalette {
  let value = 4;
  const pick = (units: number): void => {
    value = units;
    choose(units);
  };
  const buttons = PLAIN.map((plain) =>
    h('button', { class: 'tool value', 'aria-label': it.exercise.values[plain], title: it.exercise.values[plain], onclick: () => pick(fittingValue(plain, offered(), fits) ?? plain) }, icon(ICONS[plain])),
  );
  const dot = h('button', { class: 'tool value', 'aria-label': it.transcribe.dot, title: it.transcribe.dot, onclick: () => pick(toggledDot(current() ?? value)) }, icon('dot'));
  const element = h('div', { class: 'values', role: 'group', 'aria-label': it.exercise.value }, ...buttons, dot);
  return {
    element,
    value: () => value,
    take: (units) => void (value = units),
    update(locked = false) {
      const values = offered();
      if (!values.includes(value)) value = values.includes(plainOf(value)) ? plainOf(value) : value === 8 ? 6 : 4; // the other metre or style has it
      const isOffered = (plain: number): boolean => values.includes(plain);
      PLAIN.forEach((plain, index) => {
        const button = buttons[index] as HTMLButtonElement;
        button.hidden = !isOffered(plain);
        button.classList.toggle('active', plainOf(value) === plain);
        button.disabled = locked || fittingValue(plain, values, fits) === undefined;
      });
      const units = current() ?? value;
      const other = toggledDot(units);
      dot.hidden = !values.some(isDotted);
      dot.classList.toggle('active', isDotted(units));
      dot.disabled = locked || !values.includes(other) || !fits(other);
      element.classList.toggle('five', PLAIN.filter(isOffered).length + (dot.hidden ? 0 : 1) === 5);
    },
  };
}
