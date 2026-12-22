/**
 * The roman numerals below the lowest staff. A label such as "V6/5/V (ped.)" is written as on paper: the degree, its figures small and one
 * above the other, the key it leans on, and "ped." on a line below.
 */
import type { NotationModel } from './model';
import type { NotationGeometry } from './render';

export interface NumeralParts {
  /** The degree with its quality: "V", "vii°", "6+(5)". */
  readonly degree: string;
  /** The figures of the inversion, from the top. */
  readonly figures: readonly string[];
  /** "/V": the degree of the key the chord is in. */
  readonly key: string;
  readonly pedal: boolean;
}

export function numeralParts(label: string): NumeralParts {
  const pedal = label.endsWith(' (ped.)');
  const text = pedal ? label.slice(0, -' (ped.)'.length) : label;
  const match = /^(6\+(?:\([\d,]+\))?|[^\d/]+)(\d+(?:\/\d+)*)?(\/[ivIV]+)?$/.exec(text);
  if (!match) return { degree: text, figures: [], key: '', pedal };
  return { degree: match[1] as string, figures: match[2]?.split('/') ?? [], key: match[3] ?? '', pedal };
}

const FAMILY = "'Source Serif 4', serif";
const SIZE = 13;
const FIGURE_SIZE = 8;
const PEDAL_SIZE = 8.5;
/** Free space between two numerals. */
const GAP = 5;
/** What a beat takes in a bar anyway (see `barWidth`). */
const BEAT_WIDTH = 26;
/** From the bottom line of the staff to the baseline of the numerals. */
const BELOW_STAFF = 34;
/** Half of a note head: a numeral is centred under the note. */
const HALF_HEAD = 6;

let ruler: CanvasRenderingContext2D | null | undefined;
function widthOf(text: string, size: number): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) return text.length * size * 0.55;
  ruler.font = `600 ${size}px ${FAMILY}`;
  return ruler.measureText(text).width;
}

function measure(parts: NumeralParts): { degree: number; figures: number; total: number } {
  const degree = widthOf(parts.degree, SIZE);
  const figures = Math.max(0, ...parts.figures.map((figure) => widthOf(figure, FIGURE_SIZE) + 1));
  return { degree, figures, total: Math.max(degree + figures + widthOf(parts.key, SIZE), parts.pedal ? widthOf('ped.', PEDAL_SIZE) : 0) };
}

/** Pixels each bar needs on top of its natural width, so that long numerals do not run into each other. */
export function numeralRoom(model: NotationModel): number[] {
  const room = Array.from({ length: model.measureCount }, () => 0);
  if (!model.numerals) return room;
  const barOf = new Map<string, number>();
  for (const voice of model.voices) voice.measures.forEach((items, bar) => items.forEach((item) => (item.covers ?? [item.eventIndex]).forEach((event) => barOf.set(`${voice.voiceIndex}:${event}`, bar))));
  for (const { label, notes } of model.numerals) {
    const bar = notes.map((note) => barOf.get(`${note.voiceIndex}:${note.eventIndex}`)).find((found) => found !== undefined);
    if (label && bar !== undefined) room[bar] = (room[bar] as number) + Math.max(0, measure(numeralParts(label)).total + GAP - BEAT_WIDTH);
  }
  return room;
}

/** Where every numeral stands; one with no note drawn on its beat (all four held) goes between its neighbours, or nowhere if the chord is the same. */
function placeNumerals(model: NotationModel, geometry: NotationGeometry): { label: string; x: number; system: number }[] {
  const systemOf = new Map(geometry.bars.map((bar) => [bar.measureIndex, bar.systemIndex]));
  const drawn = new Map(geometry.notes.map((note) => [`${note.voiceIndex}:${note.eventIndex}`, note]));
  const places = (model.numerals ?? []).map(({ label, notes }) => {
    const note = notes.map((ref) => drawn.get(`${ref.voiceIndex}:${ref.eventIndex}`)).find((found) => found !== undefined);
    return { label, at: note && { x: note.x + HALF_HEAD, system: systemOf.get(note.measureIndex) ?? 0 } };
  });
  const result: { label: string; x: number; system: number }[] = [];
  places.forEach(({ label, at }, index) => {
    if (!label) return;
    if (at) {
      result.push({ label, ...at });
      return;
    }
    let before = index - 1;
    while (before >= 0 && !places[before]?.at) before--;
    const left = places[before]?.at;
    if (!left || places[index - 1]?.label === label) return;
    let after = index + 1;
    while (after < places.length && !places[after]?.at) after++;
    const right = places[after]?.at;
    const step = right && right.system === left.system ? (right.x - left.x) / (after - before) : BEAT_WIDTH;
    result.push({ label, x: left.x + step * (index - before), system: left.system });
  });
  return result;
}

export function drawNumerals(svg: SVGElement, model: NotationModel, geometry: NotationGeometry, ink: string): void {
  if (!model.numerals) return;
  const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  group.setAttribute('class', 'numerals');
  group.setAttribute('fill', ink);
  group.setAttribute('stroke', 'none');
  group.setAttribute('pointer-events', 'none');
  const write = (parent: Element, text: string, x: number, y: number, size: number, anchor = 'start'): void => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    element.setAttribute('x', String(x));
    element.setAttribute('y', String(y));
    element.setAttribute('text-anchor', anchor);
    element.setAttribute('style', `font: 600 ${size}px ${FAMILY}`);
    element.textContent = text;
    parent.append(element);
  };
  const lowest = model.voices.length - 1;
  const places = placeNumerals(model, geometry);
  places.forEach(({ label, x, system }, index) => {
    const staff = geometry.bars.find((bar) => bar.voiceIndex === lowest && bar.systemIndex === system);
    if (!staff) return;
    const parts = numeralParts(label);
    const { degree, figures, total } = measure(parts);
    const y = staff.topLineY + 4 * staff.lineSpacing + BELOW_STAFF;
    // squeezed when the notes are closer than the numeral is wide
    const next = places[index + 1];
    const previous = places[index - 1];
    const space = Math.min(next?.system === system ? next.x - x : Infinity, previous?.system === system ? x - previous.x : Infinity);
    const scale = Math.max(0.65, Math.min(1, (space - 2) / total));
    const numeral = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    numeral.setAttribute('transform', `translate(${x} ${y}) scale(${scale} 1)`);
    numeral.setAttribute('data-label', label);
    const left = -(degree + figures + widthOf(parts.key, SIZE)) / 2;
    write(numeral, parts.degree, left, 0, SIZE);
    // one figure is raised, two or three are centred on the height of the degree
    const top = parts.figures.length === 1 ? -5 : -(parts.figures.length - 1) * 3.6 - 1.5;
    parts.figures.forEach((figure, row) => write(numeral, figure, left + degree + 1, top + row * 7.2, FIGURE_SIZE));
    write(numeral, parts.key, left + degree + figures, 0, SIZE);
    if (parts.pedal) write(numeral, 'ped.', 0, 11, PEDAL_SIZE, 'middle');
    group.append(numeral);
  });
  svg.append(group);
}
