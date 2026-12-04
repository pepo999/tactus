/**
 * Small inline SVG icons that take the colour of the text (`currentColor`), so they follow the theme. Drawn here, not
 * loaded, so there are no files and nothing to wait for. Use `withIcon` to put one before a label.
 */
export type IconName = 'semibreve' | 'ear' | 'snare' | 'gear' | 'logo' | 'sine' | 'triangle' | 'square' | 'sawtooth' | 'supersaw';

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
  // a gear: eight square teeth round a body, with a round hole
  gear: () =>
    `<path d="M10.17 4.62 L10.48 1.91 L13.52 1.91 L13.83 4.62 L15.92 5.49 L18.06 3.80 L20.20 5.94 L18.51 8.08 L19.38 10.17 L22.09 10.48 L22.09 13.52 L19.38 13.83 L18.51 15.92 L20.20 18.06 L18.06 20.20 L15.92 18.51 L13.83 19.38 L13.52 22.09 L10.48 22.09 L10.17 19.38 L8.08 18.51 L5.94 20.20 L3.80 18.06 L5.49 15.92 L4.62 13.83 L1.91 13.52 L1.91 10.48 L4.62 10.17 L5.49 8.08 L3.80 5.94 L5.94 3.80 L8.08 5.49Z" stroke-linejoin="round"/>
     <circle cx="12" cy="12" r="3.1"/>`,
  // the logo: a heart that is the head of a note (Tactus: the beat, and the heartbeat)
  logo: () =>
    `<g transform="scale(0.375)"><path d="M24 53C7 41 5 28 13 24C19 21.5 24 25 24 30C24 25 29 21.5 35 24C42 28 41 41 24 53Z" stroke-width="3.4"/><path d="M39 34V9c0 7 11 8 11 20" stroke-width="3.4"/></g>`,
  sine: () => `<path d="M2 12C5 3.5 8.5 3.5 12 12s7 8.5 10 0"/>`,
  triangle: () => `<path d="M2 12 7 4.5 17 19.5 22 12"/>`,
  square: () => `<path d="M2 18V6h7v12h6V6h7"/>`,
  sawtooth: () => `<path d="M2 18 9 6v12l7-12v12l6-9"/>`,
  // the supersaw: several sawtooth lines a little apart
  supersaw: () =>
    `<path d="M2 18 9 6v12l7-12v12l6-9" opacity="0.4" transform="translate(-1 -1.5)"/>
     <path d="M2 18 9 6v12l7-12v12l6-9" opacity="0.4" transform="translate(1 1.5)"/>
     <path d="M2 18 9 6v12l7-12v12l6-9"/>`,
};

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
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
