/**
 * Small inline SVG icons that take the colour of the text (`currentColor`), so they follow the theme. Drawn here, not
 * loaded, so there are no files and nothing to wait for. Use `withIcon` to put one before a label.
 */
import { LOGO_HEIGHT, LOGO_STROKE, LOGO_WIDTH, logoPaths } from './logo';

export type IconName =
  | 'book'
  | 'print'
  | 'stairs'
  | 'clefDown'
  | 'crab'
  | 'semibreve'
  | 'chord'
  | 'ear'
  | 'snare'
  | 'gear'
  | 'metronome'
  | 'logo'
  | 'arrowUp'
  | 'sharp'
  | 'natural'
  | 'flat'
  | 'arrowLeft'
  | 'chart'
  | 'fork'
  | 'piano'
  | 'lock'
  | 'unlock'
  | 'fullscreen'
  | 'fullscreenExit'
  | 'play'
  | 'playPart'
  | 'pause'
  | 'stop'
  | 'noteMinim'
  | 'noteCrotchet'
  | 'noteDottedMinim'
  | 'noteDottedCrotchet'
  | 'noteQuaver'
  | 'noteSemiquaver'
  | 'dot'
  | 'arrowDown'
  | 'chevronDown'
  | 'undo'
  | 'redo'
  | 'restSemibreve'
  | 'restMinim'
  | 'restCrotchet'
  | 'restQuaver'
  | 'tie'
  | 'clear'
  | 'save'
  | 'medal'
  | 'peace'
  | 'mountain'
  | 'moon'
  | 'earRight'
  | 'star'
  | 'check'
  | 'calendar'
  | 'nib'
  | 'cloud'
  | 'fholes'
  | 'drop'
  | 'column'
  | 'clefUp'
  | 'helmet'
  | 'trash'
  | 'sine'
  | 'triangle'
  | 'square'
  | 'sawtooth'
  | 'pulse'
  | 'pwm'
  | 'organ'
  | 'string';

/** The icons that are not square (the default box is 24 x 24). */
/** A treble clef, drawn upright. */
const TREBLE = `<path d="M12.600 19.400V5.200C12.600 3.400 13.600 2.200 14.600 2.200C15.800 2.200 16 4.200 14.800 6.400C13.400 9 9 11 8 14.600C7.200 17.800 9.600 19.400 12 19C14.800 18.600 15.600 15.400 13.800 13.800C12.200 12.400 9.800 13.600 10.400 15.400"/><path d="M12.600 19.400C12.600 21.400 10.400 22 9.800 20.800"/><circle cx="9.600" cy="20.400" r="0.900" fill="currentColor"/>`;

const VIEW_BOXES: Readonly<Partial<Record<IconName, string>>> = {
  logo: `0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`, // height = width x 1.618 (the golden ratio)
};

const SVG_NS = 'http://www.w3.org/2000/svg';
let masks = 0;

/** The drawing of each icon, in a 24 x 24 box. */
const DRAWINGS: Readonly<Record<IconName, () => string>> = {
  // a whole note: an oval with the slanted hole of the semibreve
  semibreve: () => {
    const id = `hole-${++masks}`;
    return `<mask id="${id}"><rect width="24" height="24" fill="white" stroke="none"/><ellipse cx="12" cy="12" rx="2.6" ry="5.2" transform="rotate(-38 12 12)" fill="black" stroke="none"/></mask>
      <ellipse cx="12" cy="12" rx="9.5" ry="6.3" fill="currentColor" stroke="none" mask="url(#${id})"/>`;
  },
  // a chord of three semibreves, one above the other
  chord: () => {
    const head = (cy: number): string => {
      const id = `hole-${++masks}`;
      return `<mask id="${id}"><rect width="24" height="24" fill="white" stroke="none"/><ellipse cx="12" cy="${cy}" rx="1.500" ry="2.700" transform="rotate(-38 12 ${cy})" fill="black" stroke="none"/></mask><ellipse cx="12" cy="${cy}" rx="6.600" ry="3.500" fill="currentColor" stroke="none" mask="url(#${id})"/>`;
    };
    return head(5) + head(12) + head(19);
  },
  // an ear: the outer rim, and the curl inside
  ear: () =>
    `<path d="M6.5 10.5a5.5 5.5 0 0 1 11 0c0 3.2-2.2 4.2-3.3 6.3-.9 1.8-.7 3.7-2.7 3.7-1.9 0-3-1.3-3-3"/>
     <path d="M9.8 10.5a2.2 2.2 0 0 1 4.4 0c0 1.5-1.3 1.8-1.9 3"/>`,
  // a snare drum seen from the side, with two crossed drumsticks above it
  snare: () =>
    `<ellipse cx="12" cy="15" rx="8" ry="2.6"/>
     <path d="M4 15v3.5c0 1.5 3.6 2.6 8 2.6s8-1.1 8-2.6V15"/>
     <path d="M7 3.5l7 8.5M17 3.5l-7 8.5"/>
     <circle cx="7" cy="3.5" r="1.1" fill="currentColor"/><circle cx="17" cy="3.5" r="1.1" fill="currentColor"/>`,
  // a metronome: the tapering case, the swinging rod and its weight
  metronome: () =>
    `<path d="M8.2 3h7.6l3.2 18H5z" stroke-linejoin="round"/>
     <path d="M12 17.5 16.5 5.5"/><circle cx="14.6" cy="10.6" r="1.4" fill="currentColor"/><path d="M8 21h8"/>`,
  // a page going out to the printer / a PDF: a sheet with folded corner and a few lines
  print: () => `<path d="M5 2h9.5L20 7.500V22H5z" stroke-linejoin="round"/><path d="M14.500 2V7.500H20"/><text x="12.500" y="17.500" text-anchor="middle" font-family="Hanken Grotesk, sans-serif" font-size="6.500" font-weight="700" fill="currentColor" stroke="none">PDF</text>`,
  // a staircase in profile, going up to the right (Jacob's Ladder)
  // (a solid staircase that runs past both sides and the bottom, so the medal's circle cuts it; white with a dark edge, so it shows on the sky)
  stairs: () => `<path d="M-1 20H3.400V17H7.800V14H12.200V11H16.600V8H21V5H25V30H-1Z" fill="#ffffff" stroke="#0d3b66" stroke-width="1.400" stroke-linejoin="miter"/>`,
  // an open book with lines of text: the theory
  book: () => `<path d="M12 6.200C10 4.500 6.500 4 2.500 4.500V18.500C6.500 18 10 18.500 12 20.200C14 18.500 17.500 18 21.500 18.500V4.500C17.500 4 14 4.500 12 6.200Z" stroke-linejoin="round"/><path d="M12 6.200V20"/><path d="M5.500 8.500C7 8.400 8.200 8.600 9.200 9M5.500 12C7 11.900 8.200 12.100 9.200 12.500M18.500 8.500C17 8.400 15.800 8.600 14.800 9M18.500 12C17 11.900 15.800 12.100 14.800 12.500" stroke-width="1.300"/>`,
  // a gear: eight square teeth round a body, with a round hole
  gear: () =>
    `<path d="M10.17 4.62 L10.48 1.91 L13.52 1.91 L13.83 4.62 L15.92 5.49 L18.06 3.80 L20.20 5.94 L18.51 8.08 L19.38 10.17 L22.09 10.48 L22.09 13.52 L19.38 13.83 L18.51 15.92 L20.20 18.06 L18.06 20.20 L15.92 18.51 L13.83 19.38 L13.52 22.09 L10.48 22.09 L10.17 19.38 L8.08 18.51 L5.94 20.20 L3.80 18.06 L5.49 15.92 L4.62 13.83 L1.91 13.52 L1.91 10.48 L4.62 10.17 L5.49 8.08 L3.80 5.94 L5.94 3.80 L8.08 5.49Z" stroke-linejoin="round"/>
     <circle cx="12" cy="12" r="3.1"/>`,
  // the logo: five parallel lines (a staff) that follow the beat of an electrocardiogram; see logo.ts (its box is not square)
  logo: () => `<g stroke-width="${LOGO_STROKE}">${logoPaths().map((d) => `<path d="${d}"/>`).join('')}</g>`,
  // arrows to move a note up or down by a step, and the arrow that turns back (undo)
  // note values: the head is a tilted oval (open for the minim, filled for the others), the stem rises on its right, the quaver has a flag
  noteMinim: () => `<ellipse cx="9" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 9 18)"/><path d="M13.2 16.6V3"/>`,
  noteDottedMinim: () => `<ellipse cx="8" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 8 18)"/><path d="M12.2 16.6V3"/><circle cx="17.5" cy="18" r="1.5" fill="currentColor" stroke="none"/>`,
  noteCrotchet: () => `<ellipse cx="9" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 9 18)" fill="currentColor"/><path d="M13.2 16.6V3"/>`,
  noteDottedCrotchet: () => `<ellipse cx="8" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 8 18)" fill="currentColor"/><path d="M12.2 16.6V3"/><circle cx="17.5" cy="18" r="1.5" fill="currentColor" stroke="none"/>`,
  /** The dot of a dotted note, a button of its own beside the values. */
  dot: () => `<circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/>`,
  noteSemiquaver: () =>
    `<ellipse cx="8" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 8 18)" fill="currentColor"/><path d="M12.2 16.6V3c.8 2.600 5.800 3.200 5.300 7.400M12.200 7.600c.8 2.600 5.800 3.200 5.300 7.400"/>`,
  noteQuaver: () =>
    `<ellipse cx="9" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 9 18)" fill="currentColor"/><path d="M13.2 16.6V3c0 4.5 6 5.5 6 11"/>`,
  // a tuning fork: two prongs joined at the bottom, and the handle
  fork: () => `<path d="M8 3v9a4 4 0 0 0 8 0V3M12 16v5"/>`,
  // a piano keyboard: the frame, three white keys and two black ones
  piano: () => `<rect x="3" y="5" width="18" height="14" rx="1.500"/><path d="M9 12v7M15 12v7"/><rect x="7" y="5" width="3.200" height="7" fill="currentColor"/><rect x="13.800" y="5" width="3.200" height="7" fill="currentColor"/>`,
  lock: () => `<rect x="5" y="11" width="14" height="9.500" rx="1.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`,
  unlock: () => `<rect x="5" y="11" width="14" height="9.500" rx="1.500"/><path d="M8 11V8a4 4 0 0 1 7.600-1.700"/>`,
  fullscreen: () => `<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>`,
  fullscreenExit: () => `<path d="M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5"/>`,
  chart: () => `<path d="M3.5 20.5h17M5 16.5l4.5-5 4 3.5 6-8"/><circle cx="5" cy="16.5" r="1" fill="currentColor"/><circle cx="9.5" cy="11.5" r="1" fill="currentColor"/><circle cx="13.5" cy="15" r="1" fill="currentColor"/><circle cx="19.5" cy="7" r="1" fill="currentColor"/>`,
  play: () => `<path d="M7 4.5 20 12 7 19.5Z" fill="currentColor"/>`,
  // an outlined triangle with its lower half filled: only part of the music is played
  playPart: () => `<path d="M7 4.5 20 12 7 19.5Z"/><path d="M7 12h13L7 19.5Z" fill="currentColor"/>`,
  pause: () => `<rect x="6" y="4.5" width="4" height="15" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" fill="currentColor"/>`,
  stop: () => `<rect x="5.5" y="5.5" width="13" height="13" fill="currentColor"/>`,
  arrowLeft: () => `<path d="M20 12H4M10.5 5.5 4 12l6.5 6.5"/>`,
  // the accidentals are drawn (the glyphs of the fonts sit off-centre in a button)
  sharp: () => `<path d="M9 4v16M15 3v16M5 9.5l14-3M5 16.5l14-3"/>`,
  natural: () => `<path d="M9 3.5v12.5M15 8v12.5M9 9.5l6-1.5M9 16l6-1.5"/>`,
  flat: () => `<path d="M8.5 3v17M8.5 13c2.5-2.5 7.5-1.5 7.5 2.2 0 3-4 4.3-7.5 4.8"/>`,
  arrowUp: () => `<path d="M12 20V4M5.5 10.5 12 4l6.5 6.5"/>`,
  chevronDown: () => `<path d="M6 9.5 12 15.5l6-6"/>`,
  arrowDown: () => `<path d="M12 4v16M5.5 13.5 12 20l6.5-6.5"/>`,
  // a floppy disk: the save button of the sound presets
  // a badge: two circles and a star in the middle
  medal: () => `<circle cx="12" cy="12" r="9.500"/><circle cx="12" cy="12" r="6.400"/><path d="m12 8.300 1.200 2.500 2.700.4-2 1.900.5 2.700-2.400-1.300-2.400 1.300.5-2.700-2-1.900 2.700-.4Z" fill="currentColor" stroke-width="0.8"/>`,
  peace: () => `<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 12 5.6 18.4M12 12l6.4 6.4"/>`,
  star: () => `<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>`,
  check: () => `<path d="m5 12.5 4.5 4.5L19 7.5"/>`,
  // a calendar page with a tick: days of practice in a row
  calendar: () => `<rect x="3.500" y="5" width="17" height="15.500" rx="2"/><path d="M3.500 9.500h17M8 3v4M16 3v4M8.500 15l2.600 2.600 4.800-5.200"/>`,
  // a pen nib: the pointed shape, the slit and the round hole
  nib: () => `<path d="M12 3 17.200 10.600C17.200 14 15.200 16.800 12 21 8.800 16.800 6.800 14 6.800 10.600Z"/><path d="M12 13V21"/><circle cx="12" cy="10.600" r="1.300"/>`,
  cloud: () => `<path d="M7 18a4 4 0 0 1-.6-7.9A5.5 5.5 0 0 1 17 9.2 4.4 4.4 0 0 1 17.5 18Z"/>`,
  // one f-hole of a violin, a cursive f standing upright
  fholes: () => `<g transform="translate(3.800 0.300)"><path d="M10.800 4.200C8.400 3.400 7.200 5.200 7.800 7.800L9 15C9.500 18 7.600 20.200 5.600 19.600M6.600 10.400H10.400"/></g>`,
  // a treble clef turned upside down (the inversion badge: a melody turned round an axis)
  clefDown: () => `<g transform="rotate(180 12 12)">${TREBLE}</g>`,
  clefUp: () => TREBLE,
  // an Ionic column: the two scrolls, the fluted shaft and the base
  column: () => `<path d="M5 3.800h14M6 6.200a2.100 2.100 0 1 0 2.200 2.200V6.200h7.600v2.200A2.100 2.100 0 1 0 18 6.200M6 6.200V3.800M18 6.200V3.800"/><path d="M9 10.600V18.400M12 8.600V18.400M15 10.600V18.400M7.200 18.400h9.600M5.600 21h12.800"/>`,
  // an old diver's helmet: the dome, the round window with its bars and the collar with two bolts
  helmet: () => `<path d="M5 17V11a7 7 0 0 1 14 0v6"/><path d="M3.500 17h17l-1.200 4H4.700Z"/><circle cx="12" cy="11" r="3.800"/><path d="M12 7.200v7.600M8.200 11h7.600" stroke-width="0.900"/><path d="M12 4V2.300M10 2.300h4"/><circle cx="7.800" cy="19" r="0.500"/><circle cx="16.200" cy="19" r="0.500"/>`,
  // a crab seen from above: the shell, a raised claw on each side, three legs a side and the eyes on stalks
  crab: () => `<path d="M7 12.200 3.800 10.200M6.700 14 3.400 14.800M7.800 15.900 5.400 18.600M17 12.200 20.200 10.200M17.300 14 20.600 14.800M16.200 15.900 18.600 18.600" fill="none"/><path d="M8.600 10.800 6.200 7.600M15.400 10.800 17.800 7.600" fill="none"/><path d="M6.200 7.600 3.500 4.800A2.300 2.300 0 0 1 6.400 3.200L7.300 4.700 8.600 3.300A2.300 2.300 0 0 1 9.800 6.500Z"/><path d="M17.800 7.600 20.500 4.800A2.300 2.300 0 0 0 17.600 3.200L16.700 4.700 15.400 3.300A2.300 2.300 0 0 0 14.200 6.500Z"/><ellipse cx="12" cy="13.400" rx="5.800" ry="4.300"/><path d="M10.400 9.400V8M13.600 9.400V8" fill="none"/><circle cx="10.400" cy="7.500" r="0.900"/><circle cx="13.600" cy="7.500" r="0.900"/>`,
  drop: () => `<path d="M12 3C12 3 5.500 10.500 5.500 15a6.500 6.500 0 0 0 13 0C18.500 10.500 12 3 12 3Z"/><path d="M9 15.500a3 3 0 0 0 2.500 2.800" fill="none"/>`,
  moon: () => `<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/><path d="M17 5v3M15.5 6.5h3"/>`,
  // a mountain with two summits and no base line, the higher one in the middle; a yellow halo round its top like a crown, its back part cut where the summit passes in front of it
  mountain: () => `<path d="M1.500 21 12 6l3.600 9 2.800-2.600L22.500 21Z" fill="currentColor" fill-opacity="0.2" stroke="none"/><path d="M1.500 21 12 6l3.600 9 2.800-2.600 4.100 8.600"/><path d="M8.900 13.400 12 6l2.400 4.300"/><g stroke="#ffd54a" stroke-width="1.100"><path d="M6.600 8.200A5.400 1.900 0 0 1 11.400 6.310M12.600 6.310A5.400 1.900 0 0 1 17.400 8.200"/><path d="M6.600 8.200A5.400 1.900 0 0 0 17.400 8.200"/></g>`,
  // the same ear turned the other way (the harmonic intervals badge; the melodic one has the plain ear)
  earRight: () => `<g transform="translate(24 0) scale(-1 1)"><path d="M6.5 10.5a5.5 5.5 0 0 1 11 0c0 3.2-2.2 4.2-3.3 6.3-.9 1.8-.7 3.7-2.7 3.7-1.9 0-3-1.3-3-3"/><path d="M9.8 10.5a2.2 2.2 0 0 1 4.4 0c0 1.5-1.3 1.8-1.9 3"/></g>`,
  save: () => `<path d="M4.5 3.5h12l3 3v14h-15Z"/><path d="M8 3.5v5h7v-5M7.5 20.5v-6.5h9v6.5"/>`,
  trash: () => `<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14M10 10.5v6M14 10.5v6"/>`,
  undo: () => `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`,
  // the mirror image of undo
  redo: () => `<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>`,
  // rests: the semibreve rest hangs from a line, the minim rest sits on it (both drawn filled); the crotchet rest is the zigzag; the quaver rest a dot with a flag
  restSemibreve: () => `<path d="M3.5 9h17"/><rect x="8" y="9" width="8" height="4" fill="currentColor"/>`,
  restMinim: () => `<path d="M3.5 15h17"/><rect x="8" y="11" width="8" height="4" fill="currentColor"/>`,
  restCrotchet: () => `<path d="M10.5 3.5 15 9l-4.5 5 4.5 4.5c-3.200-1-5.200 1.200-3 3"/>`,
  restQuaver: () => `<circle cx="9" cy="8" r="1.800" fill="currentColor"/><path d="M9 9.500c2.500.5 4 0 5-2.500L9.500 21"/>`,
  tie: () => `<path d="M3.500 10c2 7 15 7 17 0"/>`,
  clear: () => `<path d="M8 20h12M5.500 14.500l8-8 5 5-8 8H7.500Z"/><path d="M9 11l5 5"/>`,
  sine: () => `<path d="M2 12C5 3.5 8.5 3.5 12 12s7 8.5 10 0"/>`,
  triangle: () => `<path d="M2 12 7 4.5 17 19.5 22 12"/>`,
  square: () => `<path d="M2 18V6h7v12h6V6h7"/>`,
  sawtooth: () => `<path d="M2 18 9 6v12l7-12v12l6-9"/>`,
  // a narrow pulse
  pulse: () => `<path d="M2 18h3V6h3v12h5V6h3v12h6"/>`,
  // a pulse whose width keeps changing
  pwm: () => `<path d="M2 18V6h2v12h5V6h5v12h3V6h4v12"/>`,
  // three organ pipes with their mouths
  organ: () => `<path d="M4 4h4v14l-2 3-2-3zM10 7h4v11l-2 3-2-3zM16 10h4v8l-2 3-2-3zM4 15h4M10 15h4M16 15h4"/>`,
  // a string pulled out of its line near one end
  string: () => `<path d="M2 18L7 6l15 12"/><circle cx="7" cy="6" r="1.5"/>`,
};

/** The drawing of an icon (a 24 x 24 box, stroked with the current colour), to put inside another SVG. */
export const iconMarkup = (name: IconName): string => DRAWINGS[name]();

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', VIEW_BOXES[name] ?? '0 0 24 24');
  svg.setAttribute('class', `icon icon-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.innerHTML = DRAWINGS[name]();
  return svg;
}

/** The icon and then the text, in one inline row (for the content of a button). */
export function withIcon(name: IconName, label: string): HTMLSpanElement {
  const row = document.createElement('span');
  row.className = 'with-icon';
  const text = document.createElement('span');
  text.textContent = label;
  row.append(icon(name), text);
  return row;
}
