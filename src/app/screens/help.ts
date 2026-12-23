/** The "?" page: how to use the page it was opened from. It opens on top of it, like the theory, so nothing below is lost. */
import type { Screen } from '../context';
import { h } from '../dom';
import * as english from '../help/content.en';
import * as italian from '../help/content.italian';
import type { HelpId, HelpItem } from '../help/content.italian';
import { icon } from '../icons';
import { language } from '../strings.it';

const text = language === 'en' ? english : italian;
export const HELP_LABELS = text.HELP_LABELS;

const line = (item: HelpItem): HTMLElement =>
  typeof item === 'string' ? h('li', {}, item) : h('li', { class: 'help-icon' }, h('span', { class: 'help-key' }, icon(item[0])), h('span', {}, item[1]));

/** `title` is the name of the page being explained. */
export function helpScreen(id: HelpId, title: string): Screen {
  return (context) =>
    h(
      'main',
      { class: 'screen help-page' },
      h('header', { class: 'bar' }, h('button', { class: 'back', 'aria-label': HELP_LABELS.close, onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, `${HELP_LABELS.help} · ${title}`)),
      ...text.HELP[id].map((section) => h('section', { class: 'card' }, h('h2', {}, section.heading), h('ul', {}, ...section.items.map(line)))),
    );
}
