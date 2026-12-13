/** Choosing a tool: the metronome, the tuner and the keyboard (they are not exercises). */
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { it } from '../strings.it';
import { keyboardScreen } from './keyboard';
import { metronomeScreen } from './metronome';
import { transcribeScreen } from './transcribe';
import { tunerScreen } from './tuner';

export const toolsMenuScreen: Screen = (context) => {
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
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.tools.title)),
    h('p', { class: 'muted' }, it.tools.hint),
    entry(it.tools.metronome.title, it.tools.metronome.subtitle, () => context.open(metronomeScreen)),
    entry(it.tools.tuner.title, it.tools.tuner.subtitle, () => context.open(tunerScreen)),
    entry(it.tools.keyboard.title, it.tools.keyboard.subtitle, () => context.open(keyboardScreen)),
    entry(it.tools.transcribe.title, it.tools.transcribe.subtitle, () => context.open(transcribeScreen)),
  );
};
