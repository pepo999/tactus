/**
 * From a tap on the notation to what it means: which cell of the voice being
 * written, and which line or space of its staff. Pure, working on the geometry
 * the renderer returns.
 */
import { diatonicAtY } from '../notation/model';
import type { BarGeometry, NoteGeometry, NotationGeometry } from '../notation/render';

export interface Hit {
  /** The cell, as the index of its event in the voice. */
  readonly eventIndex: number;
  readonly measureIndex: number;
  /** The tapped line or space, as a diatonic index (see `diatonicIndex`). */
  readonly diatonic: number;
}

/** Half a notehead: `NoteGeometry.x` is the left edge of the note. */
const NOTEHEAD_CENTRE = 7;
/** Ledger lines the editor offers above and below the staff. */
const LEDGER_SPACES = 3;

/** The clef is drawn this far from the left edge of the first bar of a system, and about this wide (a little more room for a thumb). */
const CLEF_FROM = 0;
const CLEF_TO = 34;

/**
 * The voice whose clef was tapped (the clef at the start of a system; the key signature after it is not part of it), or undefined.
 * The tap may be a little above or below the five lines.
 */
export function clefTapped(geometry: NotationGeometry, x: number, y: number): number | undefined {
  for (const bar of geometry.bars) {
    const first = !geometry.bars.some((other) => other.systemIndex === bar.systemIndex && other.voiceIndex === bar.voiceIndex && other.measureIndex < bar.measureIndex);
    if (!first || x < bar.left + CLEF_FROM || x >= bar.left + CLEF_TO) continue;
    if (Math.abs(y - staffCentre(bar)) <= 3 * bar.lineSpacing) return bar.voiceIndex;
  }
  return undefined;
}

function staffCentre(bar: BarGeometry): number {
  return bar.topLineY + 2 * bar.lineSpacing;
}

/**
 * The cell and pitch under a tap, or undefined when the tap is not on the staff
 * of `voiceIndex` (for example on the cantus firmus, or between systems).
 */
export function hitTest(geometry: NotationGeometry, voiceIndex: number, x: number, y: number): Hit | undefined {
  const nearest = geometry.bars
    .filter((bar) => x >= bar.left && x < bar.right)
    .reduce<BarGeometry | undefined>(
      (best, bar) => (best === undefined || Math.abs(y - staffCentre(bar)) < Math.abs(y - staffCentre(best)) ? bar : best),
      undefined,
    );
  if (!nearest || nearest.voiceIndex !== voiceIndex) return undefined;
  // The other staff of the system lies at least this far away, so this is the band of the tapped one.
  if (Math.abs(y - staffCentre(nearest)) > (4 + LEDGER_SPACES) * nearest.lineSpacing) return undefined;

  const cells = geometry.notes.filter((note) => note.voiceIndex === voiceIndex && note.measureIndex === nearest.measureIndex);
  const cell = cells.reduce<NoteGeometry | undefined>(
    (best, note) => (best === undefined || Math.abs(x - note.x - NOTEHEAD_CENTRE) < Math.abs(x - best.x - NOTEHEAD_CENTRE) ? note : best),
    undefined,
  );
  if (!cell) return undefined;

  const low = nearest.topLineY - LEDGER_SPACES * nearest.lineSpacing;
  const high = nearest.topLineY + (4 + LEDGER_SPACES) * nearest.lineSpacing;
  const clamped = Math.min(Math.max(y, low), high);
  return {
    eventIndex: cell.eventIndex,
    measureIndex: nearest.measureIndex,
    diatonic: diatonicAtY(nearest.clef, clamped, nearest.topLineY, nearest.lineSpacing),
  };
}

export interface CellLocation {
  /** Centre of the cell, left to right. */
  readonly x: number;
  readonly topLineY: number;
  readonly lineSpacing: number;
}

/** Where a cell of a voice is, to draw a cursor or a marker on it. */
export function locateCell(geometry: NotationGeometry, voiceIndex: number, eventIndex: number): CellLocation | undefined {
  const note = geometry.notes.find((n) => n.voiceIndex === voiceIndex && n.eventIndex === eventIndex);
  const bar = note && geometry.bars.find((b) => b.voiceIndex === voiceIndex && b.measureIndex === note.measureIndex);
  return note && bar ? { x: note.x + NOTEHEAD_CENTRE, topLineY: bar.topLineY, lineSpacing: bar.lineSpacing } : undefined;
}
