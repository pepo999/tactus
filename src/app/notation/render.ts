/**
 * Draws a `NotationModel` with VexFlow (rendering only) into an SVG, one stave
 * per voice, systems stacked and wrapped to the width. It returns where
 * everything ended up, which the note editor uses to turn a tap into a pitch and a place.
 * Fonts must be loaded before drawing: await `notationReady()` first.
 */
import {
  Accidental,
  Articulation,
  Barline,
  Dot,
  Beam,
  Formatter,
  GhostNote,
  ModifierPosition,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  StaveTie,
  Voice,
} from 'vexflow/bravura';
import { vexKey, type Clef, type NotationItem, type NotationModel } from './model';
import { drawNumerals, numeralRoom } from './numerals';
import { accidentalPlaces, barWidth, planSystems, startPlaces } from './system';

export interface NotationColors {
  /** Staves, notes, clefs: normally the text colour. */
  readonly ink: string;
}

export interface RenderOptions {
  /** Pixels available (in the wrapped layout the SVG is as wide as this). */
  readonly width: number;
  /**
   * "wrapped" (the default): systems stacked, the SVG shrinks to the width. "scroll": one system with all the bars at their own
   * width, the SVG keeps its size and the page scrolls it sideways.
   */
  readonly layout?: 'wrapped' | 'scroll';
  readonly colors: NotationColors;
  /** A colour for single notes, by "voiceIndex:eventIndex" (errors, suggestions, remarks). */
  readonly marks?: ReadonlyMap<string, string>;
}

/** Where a staff was drawn. `left`..`right` is the whole stave of one bar. */
export interface BarGeometry {
  readonly voiceIndex: number;
  readonly measureIndex: number;
  readonly systemIndex: number;
  readonly clef: Clef;
  readonly left: number;
  readonly right: number;
  /** Where the notes of this bar start and end. */
  readonly notesLeft: number;
  readonly notesRight: number;
  readonly topLineY: number;
  readonly lineSpacing: number;
}

export interface NoteGeometry {
  readonly voiceIndex: number;
  readonly eventIndex: number;
  readonly measureIndex: number;
  readonly x: number;
  readonly y: number;
}

export interface NotationGeometry {
  readonly width: number;
  readonly height: number;
  readonly bars: readonly BarGeometry[];
  readonly notes: readonly NoteGeometry[];
}

const MARGIN = 8;
const STAFF_GAP = 104; // between the top lines of two voices of a system
const SYSTEM_GAP = 28;
const TOP_PADDING = 10;
const NOTE_PADDING = 14; // free space at the end of a bar
const SCROLL_MIN_BAR = 64; // a bar is never narrower than this when scrolling: easy to tap

/** The height of a system: its staves and the space after it. */
export const systemHeight = (voiceCount: number): number => STAFF_GAP * Math.max(voiceCount, 1) + SYSTEM_GAP;
/** Where a system begins in the drawing. */
export const systemTop = (systemIndex: number, voiceCount: number): number => TOP_PADDING + systemIndex * systemHeight(voiceCount);

const KEY_ACCIDENTALS: Readonly<Record<string, number>> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: 1, Bb: 2, Eb: 3, Ab: 4, Db: 5, Gb: 6, Cb: 7,
};

/** Resolves when the music fonts are ready to measure and draw. */
export async function notationReady(): Promise<void> {
  await Promise.all([document.fonts.ready, document.fonts.load('20px Bravura')]);
}

export function markKey(voiceIndex: number, eventIndex: number): string {
  return `${voiceIndex}:${eventIndex}`;
}

interface DrawnNote {
  readonly note: StaveNote | GhostNote;
  readonly systemIndex: number;
  readonly item: NotationItem;
}

export function renderNotation(container: HTMLElement, model: NotationModel, options: RenderOptions): NotationGeometry {
  const { colors, marks } = options;
  const scrolling = options.layout === 'scroll';
  const voiceCount = model.voices.length;

  // Plan the systems from the moments of each bar at which a voice starts a note.
  const extra = numeralRoom(model);
  const naturalWidths = Array.from({ length: model.measureCount }, (_, measure) => {
    const contents = model.voices.map((voice) => voice.measures[measure] ?? []);
    const natural = barWidth(Math.max(1, startPlaces(contents)), accidentalPlaces(contents)) + (extra[measure] ?? 0) + (model.timeChanges?.has(measure) ? 24 : 0);
    return scrolling ? Math.max(natural, SCROLL_MIN_BAR) : natural;
  });
  const keySize = KEY_ACCIDENTALS[model.keySignature] ?? 0;
  const header = 56 + 11 * keySize + (model.timeSignature ? 24 : 0);
  // scrolling: everything on one system, bars at their natural width
  const width = scrolling ? 2 * MARGIN + header + naturalWidths.reduce((sum, w) => sum + w, 0) : options.width;
  const systems = planSystems(naturalWidths, scrolling ? Number.POSITIVE_INFINITY : width - 2 * MARGIN, header, scrolling ? 1 : undefined);
  const height = systemTop(systems.length, voiceCount) + MARGIN;

  container.replaceChildren();
  const renderer = new Renderer(container as HTMLDivElement, Renderer.Backends.SVG);
  renderer.resize(width, height);
  const context = renderer.getContext();
  context.setFillStyle(colors.ink);
  context.setStrokeStyle(colors.ink);
  const svg = container.querySelector('svg');
  svg?.setAttribute('viewBox', `0 0 ${width} ${height}`);
  if (scrolling) {
    // the sheet keeps its size: it is not shrunk to the width of the page
    svg?.style.setProperty('width', `${width}px`);
    svg?.style.setProperty('max-width', 'none');
    svg?.style.setProperty('height', `${height}px`);
  } else {
    svg?.style.removeProperty('max-width');
    svg?.style.setProperty('width', '100%');
    svg?.style.setProperty('height', 'auto');
  }

  const bars: BarGeometry[] = [];
  const noteGeometry: NoteGeometry[] = [];
  const drawn: DrawnNote[][] = model.voices.map(() => []);

  systems.forEach((system, systemIndex) => {
    const top = systemTop(systemIndex, voiceCount);
    let x = MARGIN;
    system.measures.forEach((measure, column) => {
      const isFirst = column === 0;
      const barWidthPx = (system.widths[column] as number) + (isFirst ? header : 0);

      const staves = model.voices.map((voice, voiceIndex) => {
        const stave = new Stave(x, top + voiceIndex * STAFF_GAP, barWidthPx);
        if (isFirst) {
          stave.addClef(voice.clef);
          if (model.keySignature !== 'C') stave.addKeySignature(model.keySignature);
          // only at the beginning, and where it changes
          if (model.timeSignature && systemIndex === 0) stave.addTimeSignature(model.timeSignature);
        }
        if (model.noBarlines) {
          stave.setBegBarType(Barline.type.NONE);
          stave.setEndBarType(Barline.type.NONE);
        }
        const newTime = model.timeChanges?.get(measure);
        if (newTime) stave.addTimeSignature(newTime);
        if (model.repeats?.some((part) => part.from === measure)) stave.setBegBarType(Barline.type.REPEAT_BEGIN);
        if (model.repeats?.some((part) => part.to === measure + 1)) stave.setEndBarType(Barline.type.REPEAT_END);
        stave.setContext(context).draw();
        return stave;
      });
      const number = model.measureNumbers?.[measure];
      if (number !== undefined && number !== null && staves[0]) {
        // above the top staff, after the clef and key of the first bar of a system, so it never meets them; muted
        const stave = staves[0];
        const group = context.openGroup('measure-number');
        context.setFont('Hanken Grotesk, sans-serif', 10, 'normal');
        context.setFillStyle(colors.ink);
        context.fillText(String(number), (isFirst ? stave.getNoteStartX() : stave.getX()) + 3, stave.getYForLine(0) - 4);
        context.closeGroup();
        group.setAttribute('opacity', '0.6');
        group.setAttribute('pointer-events', 'none');
      }
      const label = model.keyLabels?.[measure];
      if (label && staves[0]) {
        // the name of the new key, above the top staff, after the bar number
        const stave = staves[0];
        const group = context.openGroup('key-label');
        context.setFont('Hanken Grotesk, sans-serif', 10, 'bold');
        context.setFillStyle(colors.ink);
        context.fillText(label, (isFirst ? stave.getNoteStartX() : stave.getX()) + 16, stave.getYForLine(0) - 4);
        context.closeGroup();
        group.setAttribute('opacity', '0.75');
        group.setAttribute('pointer-events', 'none');
      }
      const first = staves[0];
      const last = staves[staves.length - 1];
      if (first && last && staves.length > 1) {
        if (isFirst) new StaveConnector(first, last).setType('singleLeft').setContext(context).draw();
        if (!model.noBarlines) new StaveConnector(first, last).setType('singleRight').setContext(context).draw();
      }

      // One formatter for the whole bar of all voices, so simultaneous notes line up.
      const vexVoices: { voice: Voice; stave: Stave; notes: (StaveNote | GhostNote)[]; items: readonly NotationItem[]; voiceIndex: number }[] = [];
      model.voices.forEach((voice, voiceIndex) => {
        const items = voice.measures[measure] ?? [];
        if (items.length === 0) return;
        const notes = items.map((item) => makeNote(item, voice.clef, (item.covers ?? [item.eventIndex]).map((index) => marks?.get(markKey(voiceIndex, index))).find((color) => color !== undefined), colors.ink, items.length === 1));
        const vexVoice = new Voice(model.timeSignature ?? '4/4').setMode(Voice.Mode.SOFT).addTickables(notes);
        vexVoices.push({ voice: vexVoice, stave: staves[voiceIndex] as Stave, notes, items, voiceIndex });
      });
      if (vexVoices.length > 0) {
        const stave = staves[0] as Stave;
        const room = stave.getNoteEndX() - stave.getNoteStartX() - NOTE_PADDING;
        const formatter = new Formatter();
        for (const entry of vexVoices) formatter.joinVoices([entry.voice]);
        formatter.format(vexVoices.map((entry) => entry.voice), Math.max(room, 20));
      }
      for (const entry of vexVoices) {
        // The beams must exist before the notes are drawn: a beamed note draws no flag of its own.
        const stemmed = entry.notes.filter((note): note is StaveNote => note instanceof StaveNote);
        const beams = Beam.generateBeams(stemmed);
        entry.voice.draw(context, entry.stave);
        for (const beam of beams) beam.setStyle({ fillStyle: colors.ink, strokeStyle: colors.ink }).setContext(context).draw();
        entry.notes.forEach((note, index) => {
          const item = entry.items[index] as NotationItem;
          drawn[entry.voiceIndex]?.push({ note, systemIndex, item });
          noteGeometry.push({
            voiceIndex: entry.voiceIndex,
            eventIndex: item.eventIndex,
            measureIndex: measure,
            x: note.getAbsoluteX(),
            y: note instanceof StaveNote && item.kind !== 'ghost' ? (note.getYs()[0] ?? 0) : 0,
          });
        });
      }

      staves.forEach((stave, voiceIndex) => {
        bars.push({
          voiceIndex,
          measureIndex: measure,
          systemIndex,
          clef: (model.voices[voiceIndex] as { clef: Clef }).clef,
          left: stave.getX(),
          right: stave.getX() + stave.getWidth(),
          notesLeft: stave.getNoteStartX(),
          notesRight: stave.getNoteEndX() - NOTE_PADDING,
          topLineY: stave.getYForLine(0),
          lineSpacing: stave.getSpacingBetweenLines(),
        });
      });
      x += barWidthPx;
    });
  });

  drawTies(context, drawn);
  if (svg) drawNumerals(svg, model, { width, height, bars, notes: noteGeometry }, colors.ink);
  return { width, height, bars, notes: noteGeometry };
}

function makeNote(item: NotationItem, clef: Clef, color: string | undefined, ink: string, alone = false): StaveNote | GhostNote {
  if (item.kind === 'ghost') {
    // an empty cell takes the room of a rest (an invisible one), so the cells are spaced like notes and the last one does not sit on the bar line
    const hidden = new StaveNote({ keys: [clef === 'treble' ? 'b/4' : 'd/3'], duration: `${item.code}r`, dots: item.dots ?? 0, clef });
    const none = { fillStyle: 'rgba(0,0,0,0)', strokeStyle: 'rgba(0,0,0,0)' };
    hidden.setStyle(none);
    return hidden;
  }
  // a rest alone in its bar is the whole-bar rest in any metre: the sign of a semibreve, in the middle
  const wholeBar = item.kind === 'rest' && (item.code === 'w' || (alone && item.code === 'h' && item.dots === 1));
  const dots = wholeBar ? 0 : (item.dots ?? 0);
  const note =
    item.kind === 'rest'
      ? new StaveNote({ keys: [clef === 'treble' ? 'b/4' : 'd/3'], duration: `${wholeBar ? 'w' : item.code}r`, dots, clef, alignCenter: wholeBar })
      : new StaveNote({ keys: [vexKey(item.pitch as NonNullable<NotationItem['pitch']>)], duration: item.code, dots: item.dots ?? 0, clef });
  if (dots) Dot.buildAndAttach([note], { all: true });
  if (item.accidental) note.addModifier(new Accidental(item.accidental), 0);
  if (item.fermata) note.addModifier(new Articulation('a@a').setPosition(ModifierPosition.ABOVE), 0);
  // everything of the note (head, stem, flag, ledger lines) is drawn in the ink colour, or the colour of its finding:
  // left alone VexFlow draws stems and ledger lines in black, which cannot be seen on a dark theme
  const paint = { fillStyle: color ?? ink, strokeStyle: color ?? ink };
  note.setStyle(paint);
  note.setStemStyle(paint);
  note.setFlagStyle(paint);
  note.setLedgerLineStyle({ fillStyle: ink, strokeStyle: ink, lineWidth: 1.5 });
  return note;
}

/** Ties may cross a system break: then each side draws its half. */
function drawTies(context: ReturnType<Renderer['getContext']>, drawn: readonly (readonly DrawnNote[])[]): void {
  for (const voiceNotes of drawn) {
    voiceNotes.forEach((current, index) => {
      if (!current.item.tiedToNext || !(current.note instanceof StaveNote)) return;
      const next = voiceNotes[index + 1];
      if (!next || !(next.note instanceof StaveNote)) return;
      const pair = { firstIndexes: [0], lastIndexes: [0] };
      if (current.systemIndex === next.systemIndex) {
        new StaveTie({ firstNote: current.note, lastNote: next.note, ...pair }).setContext(context).draw();
      } else {
        new StaveTie({ firstNote: current.note, lastNote: null, ...pair }).setContext(context).draw();
        new StaveTie({ firstNote: null, lastNote: next.note, ...pair }).setContext(context).draw();
      }
    });
  }
}
