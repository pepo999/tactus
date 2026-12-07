/**
 * Small inline SVG icons that take the colour of the text (`currentColor`), so they follow the theme. Drawn here, not
 * loaded, so there are no files and nothing to wait for. Use `withIcon` to put one before a label.
 */
import { LOGO_HEIGHT, LOGO_STROKE, LOGO_WIDTH, logoPaths } from './logo';

export type IconName =
  | 'semibreve'
  | 'chord'
  | 'ear'
  | 'snare'
  | 'gear'
  | 'metronome'
  | 'logo'
  | 'arrowUp'
  | 'arrowLeft'
  | 'chart'
  | 'fork'
  | 'play'
  | 'playPart'
  | 'pause'
  | 'stop'
  | 'noteMinim'
  | 'noteCrotchet'
  | 'noteQuaver'
  | 'arrowDown'
  | 'chevronDown'
  | 'undo'
  | 'save'
  | 'trash'
  | 'sine'
  | 'triangle'
  | 'square'
  | 'sawtooth'
  | 'pulse'
  | 'pwm';

/** The icons that are not square (the default box is 24 x 24). */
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
    return `<mask id="${id}"><rect width="24" height="24" fill="white"/><ellipse cx="12" cy="12" rx="2.6" ry="5.2" transform="rotate(-38 12 12)" fill="black"/></mask>
      <ellipse cx="12" cy="12" rx="9.5" ry="6.3" fill="currentColor" stroke="none" mask="url(#${id})"/>`;
  },
  // a chord: three note heads one above the other on a stem
  chord: () =>
    `<ellipse cx="9" cy="18" rx="3.6" ry="2.6" fill="currentColor" stroke="none"/><ellipse cx="9" cy="12" rx="3.6" ry="2.6" fill="currentColor" stroke="none"/><ellipse cx="9" cy="6" rx="3.6" ry="2.6" fill="currentColor" stroke="none"/><path d="M12.6 18V3.5"/>`,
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
  // a gear: eight square teeth round a body, with a round hole
  gear: () =>
    `<path d="M10.17 4.62 L10.48 1.91 L13.52 1.91 L13.83 4.62 L15.92 5.49 L18.06 3.80 L20.20 5.94 L18.51 8.08 L19.38 10.17 L22.09 10.48 L22.09 13.52 L19.38 13.83 L18.51 15.92 L20.20 18.06 L18.06 20.20 L15.92 18.51 L13.83 19.38 L13.52 22.09 L10.48 22.09 L10.17 19.38 L8.08 18.51 L5.94 20.20 L3.80 18.06 L5.49 15.92 L4.62 13.83 L1.91 13.52 L1.91 10.48 L4.62 10.17 L5.49 8.08 L3.80 5.94 L5.94 3.80 L8.08 5.49Z" stroke-linejoin="round"/>
     <circle cx="12" cy="12" r="3.1"/>`,
  // the logo: five parallel lines (a staff) that follow the beat of an electrocardiogram; see logo.ts (its box is not square)
  logo: () => `<g stroke-width="${LOGO_STROKE}">${logoPaths().map((d) => `<path d="${d}"/>`).join('')}</g>`,
  // arrows to move a note up or down by a step, and the arrow that turns back (undo)
  // note values: the head is a tilted oval (open for the minim, filled for the others), the stem rises on its right, the quaver has a flag
  noteMinim: () => `<ellipse cx="9" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 9 18)"/><path d="M13.2 16.6V3"/>`,
  noteCrotchet: () => `<ellipse cx="9" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 9 18)" fill="currentColor"/><path d="M13.2 16.6V3"/>`,
  noteQuaver: () =>
    `<ellipse cx="9" cy="18" rx="4.6" ry="3.1" transform="rotate(-22 9 18)" fill="currentColor"/><path d="M13.2 16.6V3c0 4.5 6 5.5 6 11"/>`,
  // a tuning fork: two prongs joined at the bottom, and the handle
  fork: () => `<path d="M8 3v9a4 4 0 0 0 8 0V3M12 16v5"/>`,
  chart: () => `<path d="M3.5 20.5h17M5 16.5l4.5-5 4 3.5 6-8"/><circle cx="5" cy="16.5" r="1" fill="currentColor"/><circle cx="9.5" cy="11.5" r="1" fill="currentColor"/><circle cx="13.5" cy="15" r="1" fill="currentColor"/><circle cx="19.5" cy="7" r="1" fill="currentColor"/>`,
  play: () => `<path d="M7 4.5 20 12 7 19.5Z" fill="currentColor"/>`,
  // an outlined triangle with its lower half filled: only part of the music is played
  playPart: () => `<path d="M7 4.5 20 12 7 19.5Z"/><path d="M7 12h13L7 19.5Z" fill="currentColor"/>`,
  pause: () => `<rect x="6" y="4.5" width="4" height="15" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" fill="currentColor"/>`,
  stop: () => `<rect x="5.5" y="5.5" width="13" height="13" fill="currentColor"/>`,
  arrowLeft: () => `<path d="M20 12H4M10.5 5.5 4 12l6.5 6.5"/>`,
  arrowUp: () => `<path d="M12 20V4M5.5 10.5 12 4l6.5 6.5"/>`,
  chevronDown: () => `<path d="M6 9.5 12 15.5l6-6"/>`,
  arrowDown: () => `<path d="M12 4v16M5.5 13.5 12 20l6.5-6.5"/>`,
  // a floppy disk: the save button of the sound presets
  save: () => `<path d="M4.5 3.5h12l3 3v14h-15Z"/><path d="M8 3.5v5h7v-5M7.5 20.5v-6.5h9v6.5"/>`,
  trash: () => `<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14M10 10.5v6M14 10.5v6"/>`,
  undo: () => `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`,
  sine: () => `<path d="M2 12C5 3.5 8.5 3.5 12 12s7 8.5 10 0"/>`,
  triangle: () => `<path d="M2 12 7 4.5 17 19.5 22 12"/>`,
  square: () => `<path d="M2 18V6h7v12h6V6h7"/>`,
  sawtooth: () => `<path d="M2 18 9 6v12l7-12v12l6-9"/>`,
  // a narrow pulse
  pulse: () => `<path d="M2 18h3V6h3v12h5V6h3v12h6"/>`,
  // a pulse whose width keeps changing
  pwm: () => `<path d="M2 18V6h2v12h5V6h5v12h3V6h4v12"/>`,
};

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
