/**
 * "Save as PDF": builds a clean black-on-white page (title, source line, the sheet) and opens the browser's print dialog, where
 * the user picks "Save as PDF". No library: the sheet is already drawn as SVG by VexFlow. The page is only in the document while
 * printing (`body.printing` hides everything else in the print CSS) and is removed afterwards.
 * The browser cannot break one drawing between two pages (it cuts through the notes), so every page gets a drawing of its own: a
 * window on the whole one, as high as the systems that fit.
 */
import { h } from './dom';
import type { NotationModel } from './notation/model';
import { notationReady, renderNotation, systemHeight, systemTop } from './notation/render';
import { it, language } from './strings.it';

/** Pixels of sheet width: an A4 page with 12 mm margins is about 700 CSS pixels wide. */
export const PRINT_WIDTH = 680;

/**
 * The height for music on a page, in pixels: two systems of four voices (eight staves) with the title above them on the first page. A4
 * has 1030 inside the margins, the shorter American Letter 965.
 */
const PAGE_HEIGHT = 900;

/** How the systems are shared among the pages: [first, one past the last] of each page. */
export function pagesOf(systemCount: number, voiceCount: number): [number, number][] {
  const perPage = Math.max(1, Math.floor(PAGE_HEIGHT / systemHeight(voiceCount)));
  return Array.from({ length: Math.ceil(systemCount / perPage) }, (_, page) => [page * perPage, Math.min(systemCount, (page + 1) * perPage)]);
}

export interface PrintJob {
  readonly title: string;
  /** Short lines under the title (the source, the key...); empty ones are skipped. */
  readonly lines: readonly string[];
  readonly model: NotationModel;
}

export async function printSheet(job: PrintJob): Promise<void> {
  document.getElementById('print-root')?.remove();
  await notationReady();
  const sheet = h('div', {});
  const root = h(
    'div',
    { id: 'print-root' },
    sheet,
  );
  document.body.append(root); // off screen (not display: none, VexFlow needs a layout to measure)
  const { height, bars } = renderNotation(sheet, job.model, { width: PRINT_WIDTH, colors: { ink: '#000000' }, layout: 'wrapped' });
  const whole = sheet.querySelector('svg') as SVGSVGElement;
  const voices = job.model.voices.length;
  const systems = Math.max(0, ...bars.map(({ systemIndex }) => systemIndex)) + 1;
  const pages = pagesOf(systems, voices).map(([from, to]) => {
    const top = from === 0 ? 0 : systemTop(from, voices);
    const tall = (to === systems ? height : systemTop(to, voices)) - top;
    const part = whole.cloneNode(true) as SVGSVGElement;
    part.setAttribute('viewBox', `0 ${top} ${PRINT_WIDTH} ${tall}`);
    part.setAttribute('width', String(PRINT_WIDTH));
    part.setAttribute('height', String(tall));
    part.setAttribute('style', `width: ${PRINT_WIDTH}px; height: ${tall}px; overflow: hidden`);
    return h('div', { class: 'print-page' }, part);
  });
  pages[0]?.prepend(h('h1', {}, job.title), ...job.lines.filter((line) => line.trim() !== '').map((line) => h('p', { class: 'print-line' }, line)));
  pages.at(-1)?.append(h('p', { class: 'print-foot' }, `${it.appName} - ${new Date().toLocaleDateString(language === 'en' ? 'en-GB' : 'it-IT')}`));
  root.replaceChildren(...pages);
  const finish = (): void => {
    document.body.classList.remove('printing');
    root.remove();
    window.removeEventListener('afterprint', finish);
  };
  window.addEventListener('afterprint', finish);
  document.body.classList.add('printing');
  window.print();
}
