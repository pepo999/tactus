/**
 * Draws a rhythm (solfeggio) with VexFlow as one long row of bars on a single line, so the page can scroll sideways, and
 * lets the screen draw the user's taps on a second line below it, at the right place in time.
 * It returns `xOf`, which turns a time in sixteenths from the start into a position (between the notes it is interpolated).
 */
import { Beam, Dot, Formatter, Fraction, Renderer, Stave, StaveNote, Voice } from 'vexflow/bravura';
import { duration } from '../../core';
import { UNITS_PER_SEMIBREVE, type Rhythm } from '../../ear';
import { durationParts } from './model';

const LEFT = 16;
const TOP = 34;
const NOTE_PADDING = 12;
/** Vertical distance from the line of the rhythm to the line of the taps. */
export const TAP_LINE_OFFSET = 62;
const HEIGHT = TOP + TAP_LINE_OFFSET + 40;

export interface RhythmGeometry {
  readonly width: number;
  readonly height: number;
  readonly barWidth: number;
  /** The x of a time given in sixteenths from the start of the rhythm (it may be before the start or after the end). */
  xOf(units: number): number;
  /** The y of the line of the rhythm and of the line of the taps. */
  readonly rhythmY: number;
  readonly tapsY: number;
}

export function renderRhythm(container: HTMLElement, rhythm: Rhythm, requestedBarWidth: number, ink: string): RhythmGeometry {
  const makeNotes = (bar: Rhythm['bars'][number]): StaveNote[] =>
    bar.map((event) => {
      const parts = durationParts(duration(event.units, UNITS_PER_SEMIBREVE));
      if (!parts) throw new RangeError(`A value of ${event.units} sixteenths cannot be written`);
      const note = new StaveNote({
        keys: ['f/5'], // the top line of the treble staff: the one line of this stave
        duration: event.rest ? `${parts.code}r` : parts.code,
        dots: parts.dots,
        stemDirection: -1,
        clef: 'treble',
      });
      if (parts.dots) Dot.buildAndAttach([note], { all: true });
      note.setStyle({ fillStyle: ink, strokeStyle: ink });
      note.setStemStyle({ fillStyle: ink, strokeStyle: ink });
      note.setFlagStyle({ fillStyle: ink, strokeStyle: ink });
      return note;
    });
  // every bar has the same width; if the busiest bar needs more room than the screen gives (small notes would run over the
  // bar line), all the bars are made wider, so the notes always stay inside their bar
  const needed = Math.max(
    0,
    ...rhythm.bars.map((bar) => {
      const voice = new Voice('4/4').setMode(Voice.Mode.SOFT).addTickables(makeNotes(bar));
      return new Formatter().joinVoices([voice]).preCalculateMinTotalWidth([voice]) + 2 * NOTE_PADDING + 8;
    }),
  );
  const barWidth = Math.max(requestedBarWidth, needed);
  const width = LEFT * 2 + rhythm.bars.length * barWidth;
  container.replaceChildren();
  const renderer = new Renderer(container as HTMLDivElement, Renderer.Backends.SVG);
  renderer.resize(width, HEIGHT);
  const context = renderer.getContext();
  context.setFillStyle(ink);
  context.setStrokeStyle(ink);
  const svg = container.querySelector('svg');
  svg?.setAttribute('viewBox', `0 0 ${width} ${HEIGHT}`);
  // the sheet scrolls sideways: it keeps its size, it is not shrunk to the width of the page
  svg?.style.setProperty('width', `${width}px`);
  svg?.style.setProperty('max-width', 'none');
  svg?.style.setProperty('height', `${HEIGHT}px`);

  /** Pairs of (units from the start, x): the start of every event, and the end of every bar. */
  const anchors: [number, number][] = [];
  let rhythmY = TOP;
  rhythm.bars.forEach((bar, barIndex) => {
    const x = LEFT + barIndex * barWidth;
    const stave = new Stave(x, TOP - 20, barWidth, { numLines: 1 });
    stave.setContext(context).draw();
    rhythmY = stave.getYForLine(0);
    const notes = makeNotes(bar);
    // barlines (the stave of a single line has none to speak of)
    for (const lineX of barIndex === 0 ? [x, x + barWidth] : [x + barWidth]) {
      const bar = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      bar.setAttribute('x1', String(lineX));
      bar.setAttribute('x2', String(lineX));
      bar.setAttribute('y1', String(stave.getYForLine(0) - 16));
      bar.setAttribute('y2', String(stave.getYForLine(0) + 16));
      bar.setAttribute('stroke', ink);
      bar.setAttribute('stroke-width', '1.5');
      container.querySelector('svg')?.append(bar);
    }
    const voice = new Voice('4/4').setMode(Voice.Mode.SOFT).addTickables(notes);
    new Formatter().joinVoices([voice]).format([voice], Math.max(barWidth - 2 * NOTE_PADDING, 20));
    // small notes are joined by a beam within each beat, rests inside the beat included
    const beams = Beam.generateBeams(notes, { groups: [new Fraction(1, 4)], beamRests: true, maintainStemDirections: true });
    voice.draw(context, stave);
    for (const beam of beams) beam.setStyle({ fillStyle: ink, strokeStyle: ink }).setContext(context).draw();
    let units = barIndex * UNITS_PER_SEMIBREVE;
    bar.forEach((event, index) => {
      anchors.push([units, (notes[index] as StaveNote).getAbsoluteX()]);
      units += event.units;
    });
    anchors.push([units, x + barWidth - NOTE_PADDING / 2]);
  });
  // a bar's end and the next bar's first note are different places: keep the order by time, the later anchor wins
  const sorted = anchors.filter((anchor, index) => index === anchors.length - 1 || (anchors[index + 1] as [number, number])[0] !== anchor[0]);

  const xOf = (units: number): number => {
    const first = sorted[0] as [number, number];
    const last = sorted[sorted.length - 1] as [number, number];
    let from = first;
    let to = sorted[1] ?? last;
    if (units >= last[0]) {
      from = sorted[sorted.length - 2] ?? first;
      to = last;
    } else if (units > first[0]) {
      const index = sorted.findIndex((anchor) => anchor[0] > units);
      from = sorted[index - 1] as [number, number];
      to = sorted[index] as [number, number];
    }
    return from[1] + ((units - from[0]) * (to[1] - from[1])) / (to[0] - from[0] || 1);
  };

  const tapsY = rhythmY + TAP_LINE_OFFSET;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', String(LEFT));
  line.setAttribute('x2', String(width - LEFT));
  line.setAttribute('y1', String(tapsY));
  line.setAttribute('y2', String(tapsY));
  line.setAttribute('stroke', ink);
  line.setAttribute('stroke-opacity', '0.35');
  line.setAttribute('stroke-dasharray', '4 4');
  container.querySelector('svg')?.append(line);

  return { width, height: HEIGHT, barWidth: requestedBarWidth, xOf, rhythmY, tapsY };
}
