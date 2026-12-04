import type { Screen } from '../context';
import { h } from '../dom';
import { it } from '../strings.it';

/** A section that is not built yet: a title, a back button and a short note. */
export function placeholderScreen(title: string): Screen {
  return (context) =>
    h(
      'main',
      { class: 'screen' },
      h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, '←'), h('h1', {}, title)),
      h('p', { class: 'muted' }, it.comingSoon),
    );
}
