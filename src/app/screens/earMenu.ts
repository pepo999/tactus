/** Choosing the ear training exercise. Dictation and interval recognition (melodic, harmonic). */
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { it } from '../strings.it';
import { dictationScreen } from './dictation';
import { intervalsScreen } from './intervals';

export const earMenuScreen: Screen = (context) => {
  const entry = (title: string, subtitle: string, skill: string, action?: () => void) =>
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'menu-heading' }, h('h2', {}, title), h('span', { class: 'menu-subtitle' }, subtitle)),
      h(
        'div',
        { class: 'chips' },
        h('button', { class: 'chip', ...(action ? { onclick: action } : { disabled: '' }) }, action ? it.ear.start : it.ear.soon),
      ),
    );
  return h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.ear.title)),
    h('p', { class: 'muted' }, it.ear.hint),
    entry(it.ear.dictation.title, it.ear.dictation.subtitle, 'dictation', () => context.open(dictationScreen)),
    entry(it.ear.melodicIntervals.title, it.ear.melodicIntervals.subtitle, 'intervals:melodic', () => context.open(intervalsScreen('melodic'))),
    entry(it.ear.harmonicIntervals.title, it.ear.harmonicIntervals.subtitle, 'intervals:harmonic', () => context.open(intervalsScreen('harmonic'))),
  );
};
