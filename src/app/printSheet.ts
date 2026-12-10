/**
 * "Save as PDF": builds a clean black-on-white page (title, source line, the sheet) and opens the browser's print dialog, where
 * the user picks "Save as PDF". No library: the sheet is already drawn as SVG by VexFlow. The page is only in the document while
 * printing (`body.printing` hides everything else in the print CSS) and is removed afterwards.
 */
import { h } from './dom';
import type { NotationModel } from './notation/model';
import { notationReady, renderNotation } from './notation/render';
import { it, language } from './strings.it';

/** Pixels of sheet width: an A4 page with 14 mm margins is about 690 CSS pixels wide. */
export const PRINT_WIDTH = 680;

export interface PrintJob {
  readonly title: string;
  /** Short lines under the title (the source, the key...); empty ones are skipped. */
  readonly lines: readonly string[];
  readonly model: NotationModel;
}

export async function printSheet(job: PrintJob): Promise<void> {
  document.getElementById('print-root')?.remove();
  await notationReady();
  const sheet = h('div', { class: 'print-sheet' });
  const root = h(
    'div',
    { id: 'print-root' },
    h('h1', {}, job.title),
    ...job.lines.filter((line) => line.trim() !== '').map((line) => h('p', { class: 'print-line' }, line)),
    sheet,
    h('p', { class: 'print-foot' }, `${it.appName} - ${new Date().toLocaleDateString(language === 'en' ? 'en-GB' : 'it-IT')}`),
  );
  document.body.append(root); // off screen (not display: none, VexFlow needs a layout to measure)
  renderNotation(sheet, job.model, { width: PRINT_WIDTH, colors: { ink: '#000000' }, layout: 'wrapped' });
  const finish = (): void => {
    document.body.classList.remove('printing');
    root.remove();
    window.removeEventListener('afterprint', finish);
  };
  window.addEventListener('afterprint', finish);
  document.body.classList.add('printing');
  window.print();
}
