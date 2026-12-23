/** Armonia: the exercises (three voices to write under or over a melody) and Bach's chorales, to read and listen to. */
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { it } from '../strings.it';
import { choralesScreen } from './chorales';
import { harmonyScreen } from './harmony';

export const harmonyMenuScreen: Screen = (context) => {
  const entry = (title: string, subtitle: string, action: () => void) =>
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'menu-heading' }, h('h2', {}, title), h('span', { class: 'menu-subtitle' }, subtitle)),
      h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: action }, it.tools.start)),
    );
  return h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.harmony.title)),
    entry(it.harmonyMenu.exercise.title, it.harmonyMenu.exercise.subtitle, () => context.open(harmonyScreen)),
    entry(it.chorales.title, it.chorales.subtitle, () => context.open(choralesScreen)),
  );
};
