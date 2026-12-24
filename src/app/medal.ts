/**
 * The picture of a badge (owner's reference image: a round badge with an outer ring, a gradient disc, an inner circle with small stars,
 * a banner across the middle and two ribbon tails below). Drawn here as SVG, no image files:
 * - the ring, the banner and the tails are the colour of the kind of badge;
 * - the disc is the metal of the tier (bronze, silver, gold; a fun badge is gold);
 * - the inner circle holds the symbol, big and centred, with three small stars above it, as many lit as the level (1 bronze, 2 silver, 3 gold);
 * - the banner, low on the medal so it does not hide the symbol, holds a short text (species and voices, the name of the badge...).
 * A badge that is not earned is the same picture darkened by the CSS (`.medal-locked`).
 */
import { CANON_SPECIAL, type BadgeKind, type BadgeTier } from '../core';
import { iconMarkup, type IconName } from './icons';
import { it } from './strings.it';

/** Where the middle of what an icon draws lies in its 24 x 24 box, when it is not (12, 12), so the symbol can be centred. */
const ICON_CENTRE: Readonly<Partial<Record<IconName, readonly [number, number]>>> = { mountain: [12, 13.5], calendar: [12, 11.8], noteCrotchet: [9.1, 12], ear: [12, 12.7], earRight: [12, 12.7], chisel: [12, 11.2] };

/** Symbols drawn bigger than the usual 1.7 in the inner circle. */
const SYMBOL_SCALE: Readonly<Partial<Record<IconName, number>>> = { clefUp: 2.2, fholes: 1.48, chisel: 2, windRose: 2, crab: 2, ants: 2, bat: 2, snail: 2, hare: 2, frog: 2, ouroboros: 2 };

interface Metal {
  readonly light: string;
  readonly dark: string;
  readonly line: string;
}
const METALS: Readonly<Record<Exclude<BadgeTier, 'special'>, Metal>> = {
  bronze: { light: '#f4bd8c', dark: '#a05a28', line: '#6b3a17' },
  silver: { light: '#f7f9fc', dark: '#97a3b4', line: '#5b6676' },
  gold: { light: '#ffe98a', dark: '#d19a12', line: '#8a6000' },
};

/** The colour of the ring, the banner and the tails for each kind of badge. */
const BANDS: Readonly<Record<BadgeKind, string>> = { perfect: '#c0392b', clean: '#2e8b57', intervals: '#2f6fb5', days: '#d9822b', fun: '#6b4bb7' };
/** The canon badges have a colour of their own (a deep teal), so the canon group is told from counterpoint (red) and Armonia (green). */
const CANON_BAND = '#1f7a8c';

/** The inner circle of a fun badge: its own picture (a pattern behind the symbol), the colour of the symbol, and optionally a fill for it. */
interface Special {
  /** What goes inside the inner circle (clipped to it): the gradient definitions and the shapes. */
  readonly art: (id: string, cx: number, cy: number, r: number) => { defs: string; shapes: string };
  readonly ink: string;
  readonly fill?: string;
  /** A dark shadow drawn under the symbol so it reads on a busy pattern (its colour). */
  readonly shadow?: string;
  /** The colours of the level stars when the default ones do not show on this background. */
  readonly stars?: { readonly lit: string; readonly off: string };
}

const dots = (cx: number, cy: number, points: readonly (readonly [number, number, number])[], colour: string): string =>
  points.map(([x, y, r]) => `<circle cx="${cx + x}" cy="${cy + y}" r="${r}" fill="${colour}"/>`).join('');

/** A field of one colour, lighter at the top. */
const plainField = (top: string, bottom: string): Special['art'] => (id, cx, cy, r) => ({
  defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`,
  shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/>`,
});

const SPECIALS: Readonly<Record<string, Special>> = {
  // Similar motion: two ants seen from above, one after the other
  'canon:simple': {
    ink: '#26301a',
    stars: { lit: '#a86400', off: '#b5cf86' },
    art: plainField('#eef3c8', '#b5cf86'),
  },
  // Contrary motion: the bat upside down
  'canon:inversion': {
    ink: '#1f1338',
    stars: { lit: '#fff1a8', off: '#8a74c6' },
    art: plainField('#c9b8f0', '#8a74c6'),
  },
  // Retrograde: the crab
  'canon:retrograde': {
    ink: '#0f2a44',
    stars: { lit: '#a86400', off: '#6fb1dd' },
    art: plainField('#bfe3f7', '#6fb1dd'),
  },
  // Augmentation: the slow snail
  'canon:augmentation': {
    ink: '#1c3320',
    stars: { lit: '#a86400', off: '#84bd72' },
    art: plainField('#cfeab4', '#84bd72'),
  },
  // Diminution: the hare
  'canon:diminution': {
    ink: '#40260c',
    stars: { lit: '#a05a00', off: '#e6b254' },
    art: plainField('#fbe6ae', '#e6b254'),
  },
  // Counter-time: the frog
  'canon:countertime': {
    ink: '#0f3330',
    stars: { lit: '#a86400', off: '#6bb9ab' },
    art: plainField('#bfe9dd', '#6bb9ab'),
  },
  // The infinite canon: the snake that eats its tail
  ouroboros: {
    ink: '#3a2503',
    stars: { lit: '#a86400', off: '#c08f30' },
    art: plainField('#f3d98c', '#c08f30'),
  },
  // Night: a deep blue sky with small stars
  dark: {
    ink: '#f4e9a8',
    art: (id, cx, cy, r) => ({
      defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1330"/><stop offset="1" stop-color="#25407a"/></linearGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/>${dots(cx, cy, [[-20, -14, 0.9], [18, -20, 0.7], [-8, -24, 0.6], [24, -2, 0.9], [-24, 8, 0.7], [14, 22, 0.8], [-14, 24, 0.6], [4, -10, 0.5], [26, 14, 0.5], [-18, -2, 0.5]], '#fff')}`,
    }),
  },
  // Rainbow: a tie-dye, rings of every hue pulled out of line by a few off-centre blobs
  trippy: {
    ink: '#ffffff',
    shadow: '#2a0a3a',
    art: (id, cx, cy, r) => ({
      defs: `<radialGradient id="${id}a" cx="0.5" cy="0.5" r="0.62"><stop offset="0" stop-color="#ff3d81"/><stop offset="0.16" stop-color="#ff9a1f"/><stop offset="0.32" stop-color="#f7ec3a"/><stop offset="0.48" stop-color="#3ddc84"/><stop offset="0.64" stop-color="#27b4f0"/><stop offset="0.8" stop-color="#7b3fe0"/><stop offset="1" stop-color="#ff3d81"/></radialGradient>
        <radialGradient id="${id}b"><stop offset="0" stop-color="#27e0f0" stop-opacity="0.9"/><stop offset="1" stop-color="#27e0f0" stop-opacity="0"/></radialGradient>
        <radialGradient id="${id}c"><stop offset="0" stop-color="#ffe23a" stop-opacity="0.9"/><stop offset="1" stop-color="#ffe23a" stop-opacity="0"/></radialGradient>
        <radialGradient id="${id}d"><stop offset="0" stop-color="#ff2f9e" stop-opacity="0.85"/><stop offset="1" stop-color="#ff2f9e" stop-opacity="0"/></radialGradient>`,
      shapes: `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}a)"/><circle cx="${cx - 13}" cy="${cy - 11}" r="17" fill="url(#${id}b)"/><circle cx="${cx + 14}" cy="${cy + 12}" r="18" fill="url(#${id}c)"/><circle cx="${cx + 12}" cy="${cy - 15}" r="13" fill="url(#${id}d)"/><circle cx="${cx - 15}" cy="${cy + 14}" r="12" fill="url(#${id}b)"/>`,
    }),
  },
  // Paper: old parchment, darker at the edge
  light: {
    ink: '#4a3216',
    stars: { lit: '#b97d00', off: '#cbb98f' },
    art: (id, cx, cy, r) => ({
      defs: `<radialGradient id="${id}a" cx="0.5" cy="0.45" r="0.65"><stop offset="0" stop-color="#f6ebcc"/><stop offset="0.7" stop-color="#e6d3a2"/><stop offset="1" stop-color="#bf9f62"/></radialGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/>${dots(cx, cy, [[-16, -10, 0.8], [12, 16, 1.1], [20, -14, 0.7], [-8, 22, 0.9], [-22, 12, 0.6]], 'rgba(120,80,30,0.35)')}`,
    }),
  },
  // Dreamy: a plain pink, with a white cloud
  dreamy: {
    ink: '#ffffff',
    fill: '#ffffff',
    shadow: '#b2548f',
    stars: { lit: '#c47a00', off: '#e7b6d2' },
    art: (id, cx, cy, r) => ({
      defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c1dc"/><stop offset="1" stop-color="#e48dbb"/></linearGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/>`,
    }),
  },
  // Wood: planks of oak
  wood: {
    ink: '#fbe8c8',
    art: (id, cx, cy, r) => ({
      defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6f4220"/><stop offset="0.5" stop-color="#9a6535"/><stop offset="1" stop-color="#6f4220"/></linearGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/><g stroke="#3d2310" stroke-opacity="0.55" stroke-width="0.8">${[-24, -12, 0, 12, 24].map((x) => `<line x1="${cx + x}" y1="${cy - r}" x2="${cx + x}" y2="${cy + r}"/>`).join('')}</g><g stroke="#3d2310" stroke-opacity="0.3" stroke-width="0.5" fill="none"><path d="M${cx - 30} ${cy - 8}q4 3 8 0M${cx + 2} ${cy + 14}q4 3 8 0M${cx - 10} ${cy - 20}q4 3 8 0"/></g>`,
    }),
  },
  // Dracula: almost black, a red glow low down, the drop in blood red
  dracula: {
    ink: '#ff4a55',
    fill: '#c1121f',
    art: (id, cx, cy, r) => ({
      defs: `<radialGradient id="${id}a" cx="0.5" cy="1" r="0.8"><stop offset="0" stop-color="#5c0610"/><stop offset="1" stop-color="#050102"/></radialGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/>`,
    }),
  },
  // Marble: white stone with grey veins and one of gold, a chisel and a hammer
  marble: {
    ink: '#4b4c55',
    stars: { lit: '#b98a1c', off: '#d8d5cf' },
    art: (id, cx, cy, r) => ({
      defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf8"/><stop offset="1" stop-color="#dedcd9"/></linearGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/><g fill="none" stroke-linecap="round"><path d="M${cx - 34} ${cy - 6}q12 -10 20 -8t16 -20" stroke="#8b8d96" stroke-opacity="0.55" stroke-width="1.300"/><path d="M${cx - 12} ${cy + 34}q8 -16 22 -18t26 -16" stroke="#8b8d96" stroke-opacity="0.5" stroke-width="1.100"/><path d="M${cx - 30} ${cy + 16}q14 -4 20 -14" stroke="#8b8d96" stroke-opacity="0.35" stroke-width="0.700"/><path d="M${cx - 2} ${cy - 34}q6 14 18 18t18 16" stroke="#c39a3f" stroke-opacity="0.75" stroke-width="0.700"/></g>`,
    }),
  },
  // Blackboard: a slate with wiped chalk, a treble clef written in chalk
  slate: {
    ink: '#f6eeda',
    art: (id, cx, cy, r) => ({
      defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2d31"/><stop offset="1" stop-color="#161719"/></linearGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/><g fill="none" stroke="#f6eeda" stroke-linecap="round"><path d="M${cx - 30} ${cy + 14}q28 -30 58 -30" stroke-opacity="0.07" stroke-width="9"/><path d="M${cx - 26} ${cy + 24}q26 -24 54 -22" stroke-opacity="0.05" stroke-width="6"/>${[-10, -5, 0, 5, 10].map((y) => `<path d="M${cx - 27} ${cy + y}H${cx + 27}" stroke-opacity="0.35" stroke-width="0.600"/>`).join('')}</g>`,
    }),
  },
  // Aurora: curtains of green and violet light on the night, a wind rose
  aurora: {
    ink: '#f2fffa',
    stars: { lit: '#ffe08a', off: '#24405a' },
    art: (id, cx, cy, r) => ({
      defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1030"/><stop offset="1" stop-color="#0d2a38"/></linearGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a4fd8" stop-opacity="0"/><stop offset="0.45" stop-color="#7a58dc" stop-opacity="0.75"/><stop offset="1" stop-color="#3ddc97"/></linearGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/><path d="M${cx - 34} ${cy - 30}V${cy + 6}q12 -14 24 -4t22 0 22 -8V${cy - 30}Z" fill="url(#${id}b)" opacity="0.7"/><path d="M${cx - 34} ${cy - 6}V${cy + 26}q16 -12 30 -2t38 -8V${cy - 10}Z" fill="url(#${id}b)" opacity="0.55"/>`,
    }),
  },
  // Ad Parnassum: a clear sky behind the mountain
  parnassum: {
    ink: '#ffffff',
    art: (id, cx, cy, r) => ({
      defs: `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c6f9e"/><stop offset="1" stop-color="#9fd3ee"/></linearGradient>`,
      shapes: `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id}a)"/>`,
    }),
  },
};

/** A bestiary (Claude's idea around the owner's crab and ouroboros): every animal does what its canon does. */
const CANON_ANIMALS: Readonly<Record<string, IconName>> = { simple: 'ants', inversion: 'bat', retrograde: 'crab', augmentation: 'snail', diminution: 'hare', countertime: 'frog' };
/** The single medals of a whole section: no level stars, a ring of stars round the metal instead. */
const CROWNED: readonly string[] = ['parnassum', CANON_SPECIAL];

/** The symbol inside the medal. */
export function symbolOf(kind: BadgeKind, skill: string): IconName {
  if (kind === 'days') return 'calendar';
  if (kind === 'intervals') return skill.endsWith('melodic') ? 'ear' : 'earRight';
  if (kind === 'fun') {
    const symbols: Record<string, IconName> = { dark: 'moon', trippy: 'peace', light: 'nib', dreamy: 'cloud', wood: 'fholes', dracula: 'drop', marble: 'chisel', slate: 'clefUp', aurora: 'windRose', parnassum: 'mountain', ouroboros: 'ouroboros' };
    return symbols[skill] ?? 'star';
  }
  if (skill.startsWith('canon:')) return CANON_ANIMALS[skill.slice(6)] ?? 'crab';
  return skill.startsWith('counterpoint') || skill.startsWith('tonal') ? 'semibreve' : skill.startsWith('harmony') ? 'chord' : 'noteCrotchet';
}

/** The text on the banner: species and voices, or a short name. */
export function bannerText(kind: BadgeKind, skill: string): string {
  if (kind === 'perfect' || kind === 'clean') {
    const [family, species, voices] = skill.split(':');
    if (family === 'canon') return it.badges.canonNames[species as keyof typeof it.badges.canonNames];
    return family === 'counterpoint' ? `M ${voices}v-${species}s` : family === 'tonal' ? `T ${voices}v-${species}s` : family === 'harmony' ? it.badges.short.harmony : it.badges.short.dictation;
  }
  if (kind === 'intervals') return skill.endsWith('melodic') ? it.badges.short.melodic : it.badges.short.harmonic;
  if (kind === 'days') return it.badges.short.days;
  return it.badges.fun[skill as keyof typeof it.badges.fun]?.name ?? '';
}

let counter = 0;

const starPoints = (cx: number, cy: number, r: number): string =>
  Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');

const LEVELS: Readonly<Record<BadgeTier, number>> = { bronze: 1, silver: 2, gold: 3, special: 3 };

export interface MedalOptions {
  readonly kind: BadgeKind;
  readonly skill: string;
  readonly tier: BadgeTier;
  readonly locked: boolean;
}

/** The medal as an element (a `span` with an SVG). */
export function badgeMedal({ kind, skill, tier, locked }: MedalOptions): HTMLSpanElement {
  const id = `m${++counter}`;
  const metal = tier === 'special' ? METALS.gold : METALS[tier];
  const special = SPECIALS[skill];
  const ink = special ? special.ink : '#3b2a14';
  // one colour per group, whatever the kind of badge: counterpoint red, Armonia green, ear training (Dettato too) blue
  const band = skill.startsWith('canon:') ? CANON_BAND : skill.startsWith('counterpoint') || skill.startsWith('tonal') ? BANDS.perfect : skill === 'dictation' ? BANDS.intervals : BANDS[kind];
  const level = LEVELS[tier];
  const cx = 60;
  const cy = 56;
  const innerR = 32;
  const symbol = symbolOf(kind, skill);
  const [centreX, centreY] = ICON_CENTRE[symbol] ?? [12, 12];
  // Ad Parnassum: the mountain fills the circle, its silhouette meeting the border (it is clipped by the circle)
  const big = symbol === 'mountain';
  // the animals of the canons have a finer line, for their eyes and shells
  const animal = skill.startsWith('canon:') || skill === CANON_SPECIAL;
  const scale = big ? 2.6 : (SYMBOL_SCALE[symbol] ?? 1.7);
  // centred in the circle, whatever the banner covers
  const symbolCy = cy;
  const art = special?.art(id, cx, cy, innerR);
  // the three level stars on the arc at the top of the inner circle
  const lit = special?.stars?.lit ?? (special ? '#ffd54a' : '#e0a100');
  // Ad Parnassum has no level stars: a ring of stars runs all round the metal ring (which is not split in two, unlike the other badges) instead (those the banner would hide are left out)
  const ringStars = CROWNED.includes(skill)
    ? Array.from({ length: 16 }, (_, i) => [cx + 39.8 * Math.sin((Math.PI * 2 * i) / 16), cy - 39.8 * Math.cos((Math.PI * 2 * i) / 16)] as const)
        .filter(([, y]) => y < 79)
        .map(([x, y]) => `<polygon points="${starPoints(x, y, 3.3)}" fill="#fff" stroke="${metal.line}" stroke-width="0.5" stroke-linejoin="round"/>`)
        .join('')
    : '';
  // only the stars of the level, centred and mirrored: one in the middle, two a little apart, three as before
  const angles = level === 1 ? [0] : level === 2 ? [-0.21, 0.21] : [-0.42, 0, 0.42];
  const stars = CROWNED.includes(skill) ? '' : angles.map((angle) => `<polygon points="${starPoints(cx + 26.5 * Math.sin(angle), cy - 26.5 * Math.cos(angle), 2.9)}" fill="${lit}"/>`).join('');
  const text = bannerText(kind, skill);
  // the text is made smaller when it would not fit the banner
  const fontSize = Math.min(15, 96 / Math.max(1, text.length * 0.62));
  const move = `translate(${(cx - centreX * scale).toFixed(2)} ${(symbolCy - centreY * scale).toFixed(2)}) scale(${scale})`;
  const symbolAttrs = `fill="${special?.fill ?? 'none'}" stroke-width="${animal ? 0.9 : big ? 1 : 1.5}" stroke-linecap="round" stroke-linejoin="round"`;
  const html = `<svg viewBox="0 2 120 130" aria-hidden="true">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${metal.dark}"/><stop offset="1" stop-color="${metal.light}"/></linearGradient>
      <clipPath id="${id}k"><circle cx="${cx}" cy="${cy}" r="${innerR}"/></clipPath>
      ${art?.defs ?? ''}
    </defs>
    <g fill="${band}" stroke="rgba(0,0,0,0.3)" stroke-width="0.8" stroke-linejoin="round">
      <path d="M-11 0H11V38L0 30.500L-11 38Z" transform="translate(40 90) rotate(20)"/>
      <path d="M-11 0H11V38L0 30.500L-11 38Z" transform="translate(80 90) rotate(-20)"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="52" fill="${band}"/>
    <circle cx="${cx}" cy="${cy}" r="49.200" fill="#fff"/>
    <circle cx="${cx}" cy="${cy}" r="47.600" fill="url(#${id}g)" stroke="${metal.line}" stroke-opacity="0.5" stroke-width="0.6"/>
    ${ringStars || `<circle cx="${cx}" cy="${cy}" r="40.400" fill="none" stroke="${metal.line}" stroke-opacity="0.55" stroke-width="2.4"/>`}
    <circle cx="${cx}" cy="${cy}" r="${innerR}" fill="#fffdf6" stroke="${metal.line}" stroke-opacity="0.6" stroke-width="0.8"/>
    ${art ? `<g clip-path="url(#${id}k)">${art.shapes}</g>` : ''}
    <circle cx="${cx}" cy="${cy}" r="29.200" fill="none" stroke="${special ? 'rgba(255,255,255,0.4)' : metal.dark}" stroke-opacity="0.7" stroke-width="0.7"/>
    ${stars}
    ${special?.shadow ? `<g transform="${move}" color="${special.shadow}" stroke="${special.shadow}" stroke-opacity="0.55" ${symbolAttrs.replace(/stroke-width="[\d.]+"/, 'stroke-width="3"').replace(/fill="[^"]*"/, 'fill="none"')}>${iconMarkup(symbol)}</g>` : ''}
    <g${big || animal ? ` clip-path="url(#${id}k)"` : ''}><g transform="${move}" color="${ink}" stroke="${ink}" ${symbolAttrs}>${iconMarkup(symbol)}</g></g>
    <rect x="3" y="80" width="114" height="24" rx="1.600" fill="${band}" stroke="rgba(0,0,0,0.3)" stroke-width="0.8"/>
    <rect x="3" y="100" width="114" height="4" fill="rgba(0,0,0,0.18)"/>
    <text x="${cx}" y="${(91.5 + fontSize * 0.34).toFixed(2)}" text-anchor="middle" font-size="${fontSize.toFixed(2)}" font-weight="700" font-style="italic" font-family="'Source Serif 4', serif" letter-spacing="0.3" fill="#fff" stroke="#fff" stroke-width="0.3" stroke-linejoin="round">${text}</text>
  </svg>`;
  const element = document.createElement('span');
  element.className = `badge-medal tier-${tier}${locked ? ' medal-locked' : ''}`;
  element.innerHTML = html;
  return element;
}
