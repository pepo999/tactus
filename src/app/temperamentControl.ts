/** The "Temperamento" card of the settings: the temperament, its description, the tonic of the instruments and a cadence to listen to. */
import { INSTRUMENT_TONICS, TEMPERAMENT_IDS, anchorOf, demoCadence, hasTonicWolf, isTemperamentId, toSeconds, type TemperamentId } from '../core';
import { playNotes } from './audio';
import type { AppContext } from './context';
import { h } from './dom';
import { withIcon } from './icons';
import { tonicName } from './noteLabel';
import { it } from './strings.it';
import { tempered } from './temper';

/** Quarter notes per minute of the demo cadence: fixed, faster than the exercises' default. */
const CADENCE_TEMPO = 108;
/** The value of the tonic select that means "the tonic of the exercise". */
const OWN = 'own';

/** `onChange` is called after the temperament or the instrument tonic changed (the keyboard redraws its key names). */
export function temperamentControl(context: AppContext, onChange?: () => void): HTMLElement {
  const text = it.temperament;
  const current = () => context.settings().temperament;
  const select = h(
    'select',
    {
      onchange: (event) => {
        const id = (event.target as HTMLSelectElement).value;
        if (isTemperamentId(id)) context.update({ temperament: { ...current(), id } });
        refresh();
        onChange?.();
      },
    },
    ...TEMPERAMENT_IDS.map((id) => h('option', { value: id }, text.names[id])),
  );
  const line = h('p', { class: 'muted small' });
  const wolf = h('p', { class: 'muted small' }, text.wolf);
  const tonicSelect = h(
    'select',
    {
      onchange: (event) => {
        const value = (event.target as HTMLSelectElement).value;
        const tonic = INSTRUMENT_TONICS[Number(value)];
        if (value === OWN) context.update({ temperament: { ...current(), followExercise: true } });
        else if (tonic) context.update({ temperament: { ...current(), tonic, followExercise: false } });
        onChange?.();
      },
    },
    h('option', { value: OWN }, text.ownTonic),
    ...INSTRUMENT_TONICS.map((tonic, index) => h('option', { value: String(index) }, tonicName(tonic))),
  );
  const tonicRow = h('div', {}, h('label', { class: 'row' }, h('span', {}, `${text.tonic}:`), tonicSelect), h('p', { class: 'muted small' }, text.tonicHint));
  const listen = h('button', {
    class: 'chip',
    'aria-label': text.listen,
    title: text.listen,
    onclick: () => void playNotes(tempered(context, toSeconds(demoCadence(), CADENCE_TEMPO), { kind: 'key', scale: 'major', tonic: { step: 0, alter: 0 } }), context.settings().sound),
  }, withIcon('play', text.listen));

  function refresh(): void {
    const { id, tonic, followExercise } = current();
    select.value = id;
    line.textContent = text.lines[id as TemperamentId];
    const tonicBased = anchorOf(id) === 'tonic';
    tonicRow.hidden = !tonicBased;
    wolf.hidden = !hasTonicWolf(id);
    tonicSelect.value = followExercise ? OWN : String(INSTRUMENT_TONICS.findIndex((t) => t.step === tonic.step && t.alter === tonic.alter));
  }
  refresh();
  return h('div', {}, h('label', { class: 'row' }, h('span', {}, `${text.label}:`), select), line, wolf, tonicRow, h('div', { class: 'actions' }, listen));
}
