/** The buttons that every page shares: theory, help and settings at the top right, "Save as PDF" above a sheet. */
import type { AppContext, Screen } from './context';
import { h } from './dom';
import type { HelpId } from './help/content.italian';
import { icon } from './icons';
import type { NotationModel } from './notation/model';
import { printSheet, type PrintJob } from './printSheet';
import { HELP_LABELS, helpScreen } from './screens/help';
import { settingsScreen } from './screens/settings';
import { it } from './strings.it';
import { THEORY_LABELS } from './theory/content.it';

interface PageButtons {
  readonly help: () => { readonly id: HelpId; readonly title: string };
  /** The theory page, where there is one (read when the button is pressed: the exercise may have changed). */
  readonly theory?: () => Screen;
  readonly settings?: boolean;
}

/** The group at the right end of a page's header: an open book (theory), "?" (how the page works), the gear. */
export function pageButtons(context: AppContext, { help, theory, settings = true }: PageButtons): HTMLElement {
  const button = (label: string, screen: () => Screen, content: Node | string, extra = ''): HTMLElement =>
    h('button', { class: `back ${extra}`, 'aria-label': label, title: label, onclick: () => context.open(screen()) }, content);
  return h(
    'span',
    { class: 'bar-buttons' },
    ...(theory ? [button(THEORY_LABELS.help, theory, icon('book'))] : []),
    button(HELP_LABELS.help, () => helpScreen(help().id, help().title), '?', 'help'),
    ...(settings ? [button(it.exercise.openSettings, () => settingsScreen, icon('gear'))] : []),
  );
}

/** "Save as PDF": it sits above the sheet it prints, on the right. */
export function pdfButton(model: () => NotationModel | undefined, job: () => Omit<PrintJob, 'model'>): HTMLElement {
  return h(
    'button',
    {
      class: 'tool sheet-pdf',
      type: 'button',
      'aria-label': it.exercise.savePdf,
      title: it.exercise.savePdf,
      onclick: () => {
        const shown = model();
        if (shown) void printSheet({ ...job(), model: shown });
      },
    },
    icon('print'),
  );
}
