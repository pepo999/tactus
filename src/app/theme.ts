/**
 * Themes: each one is just a set of CSS variable values (owner's request), so a
 * new theme is a new entry here. No DOM access in this file.
 */
export const THEME_IDS = ['light', 'dark', 'dreamy', 'trippy', 'wood', 'dracula', 'marble', 'slate', 'aurora'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Themes that are built but not offered. Trippy was hidden before the first upload and is back (owner's request). To hide one, add it here. */
const HIDDEN_THEMES: readonly ThemeId[] = [];
export const SELECTABLE_THEME_IDS: readonly ThemeId[] = THEME_IDS.filter((id) => !HIDDEN_THEMES.includes(id));

export const THEME_VARIABLES = [
  '--bg',
  '--page-bg',
  '--grain',
  '--surface',
  '--text',
  '--muted',
  '--accent',
  '--accent-text',
  // the accent as text, lines and thin marks: the same colour, or a lighter one where the accent is too dark to be seen on the cards
  '--accent-ink',
  '--border',
  '--error',
  '--suggestion',
  '--remark',
  '--good',
] as const;
export type ThemeVariable = (typeof THEME_VARIABLES)[number];

export interface Theme {
  readonly id: ThemeId;
  readonly variables: Readonly<Record<ThemeVariable, string>>;
}

/**
 * A fine paper grain (SVG noise, tiled), for the light theme: the page behind and the cards on top.
 * The other themes have no grain.
 */
const PAPER_GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42 0 0 0 0 0.30 0 0 0 0 0.16 0.35 0 0 0 -0.05'/></filter><rect width='200' height='200' filter='url(#n)'/></svg>",
)}")`;

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  // beige, the default, with the marks of old paper (see decor.ts)
  light: {
    id: 'light',
    variables: {
      '--bg': '#f3ead8',
      '--page-bg': 'linear-gradient(to top, #dcc7a0, #f6eedc)',
      '--grain': PAPER_GRAIN,
      '--surface': '#fbf6ea',
      '--text': '#2e2a22',
      '--muted': '#6f6656',
      '--accent': '#8a5a2b',
      '--accent-text': '#ffffff',
      '--accent-ink': '#8a5a2b',
      '--border': '#d8cbb0',
      '--error': '#b3261e',
      '--suggestion': '#a86a00',
      '--remark': '#2c6e8f',
      '--good': '#2f7d3a',
    },
  },
  // an elegant dark blue, with small stars (see decor.ts)
  dark: {
    id: 'dark',
    variables: {
      '--bg': '#0f1b2d',
      '--page-bg': 'linear-gradient(to top, #04090f, #070e1c)',
      '--grain': 'none',
      '--surface': '#17263d',
      '--text': '#e6ecf5',
      '--muted': '#9aabc4',
      '--accent': '#7fa8e8',
      '--accent-text': '#0f1b2d',
      '--accent-ink': '#7fa8e8',
      '--border': '#2a3d5c',
      '--error': '#ff8a80',
      '--suggestion': '#ffc266',
      '--remark': '#8fd0ee',
      '--good': '#6fcf8a',
    },
  },
  // "dreamy": pink (owner's hue #ebcade, a light dreamy pink); small white clouds are drawn by the stylesheet
  dreamy: {
    id: 'dreamy',
    variables: {
      '--bg': '#ebcade',
      '--page-bg': 'linear-gradient(to top, #d6a9c4, #ebcade)',
      '--grain': 'none',
      '--surface': '#f8e8f4',
      '--text': '#3a2230',
      '--muted': '#6e4a66',
      '--accent': '#a8338f',
      '--accent-text': '#ffffff',
      '--accent-ink': '#a8338f',
      '--border': '#d9a9d0',
      '--error': '#a3150d',
      '--suggestion': '#8a5200',
      '--remark': '#1f5f80',
      '--good': '#1f7a4d',
    },
  },
  // "trippy": a rainbow tie-dye made by code (see tiedye.ts); the cards are pale and nearly opaque so the text can be read
  trippy: {
    id: 'trippy',
    variables: {
      '--bg': '#fff4fb',
      '--page-bg': '#6a3fb0',
      '--grain': 'none',
      '--surface': 'rgba(255, 250, 255, 0.93)',
      '--text': '#241237',
      '--muted': '#5d4577',
      '--accent': '#7a1fc2',
      '--accent-text': '#ffffff',
      '--accent-ink': '#7a1fc2',
      '--border': '#c9a8e8',
      '--error': '#b00020',
      '--suggestion': '#8a4b00',
      '--remark': '#00677a',
      '--good': '#168a4a',
    },
  },
  // "wood": dark oak parquet drawn by code (see wood.ts); warm light text, amber accent
  wood: {
    id: 'wood',
    variables: {
      '--bg': '#2b1c12',
      '--page-bg': '#25170d',
      '--grain': 'none',
      '--surface': '#33231a',
      '--text': '#f0e2cc',
      '--muted': '#bda98e',
      '--accent': '#e0a458',
      '--accent-text': '#241608',
      '--accent-ink': '#e0a458',
      '--border': '#523a29',
      '--error': '#ff8f7a',
      '--suggestion': '#f0c36a',
      '--remark': '#8cc4d8',
      '--good': '#8fd18a',
    },
  },
  // "dracula": a near-black with a hint of red; dark blood red buttons; the text is a warm grey, not white, which glared (owner); links, lines and marks in a lighter red
  dracula: {
    id: 'dracula',
    variables: {
      '--bg': '#170a0c',
      '--page-bg': 'linear-gradient(to top, #0a0405, #180a0c)',
      '--grain': 'none',
      '--surface': '#261417',
      '--text': '#d8c4bf',
      '--muted': '#ac9190',
      '--accent': '#8c1322',
      '--accent-text': '#dfc8c2',
      '--accent-ink': '#ea5450',
      '--border': '#5a2a30',
      '--error': '#ff9d94',
      '--suggestion': '#efc26c',
      '--remark': '#93c6e2',
      '--good': '#7fd295',
    },
  },
  // "marble": white marble with grey veins (see marble.ts), nearly white cards, gold (a deeper one for text and thin lines)
  marble: {
    id: 'marble',
    variables: {
      '--bg': '#f4f2ee',
      '--page-bg': '#f4f2ee',
      '--grain': 'none',
      '--surface': '#fdfcfa',
      '--text': '#26262a',
      '--muted': '#5f5f66',
      '--accent': '#d9a92e',
      '--accent-text': '#241a04',
      '--accent-ink': '#946c00',
      '--border': '#d6d2ca',
      '--error': '#a81f18',
      '--suggestion': '#8f5600',
      '--remark': '#2a6285',
      '--good': '#2c7439',
    },
  },
  // "slate", shown as Lavagna: a blackboard almost black (see slate.ts), soft neutral grey-white for text and notes (cream tired the eyes), a warm chalk for the accent
  slate: {
    id: 'slate',
    variables: {
      '--bg': '#1a1b1d',
      '--page-bg': '#1a1b1d',
      '--grain': 'none',
      '--surface': '#232427',
      '--text': '#dededd',
      '--muted': '#adaeb0',
      '--accent': '#e8c67f',
      '--accent-text': '#221c10',
      '--accent-ink': '#e8c67f',
      '--border': '#424348',
      '--error': '#ff9a8c',
      '--suggestion': '#f2b45c',
      '--remark': '#93c9e0',
      '--good': '#93d29b',
    },
  },
  // "aurora": northern light on the night sky (see aurora.ts), dark cards, mint green
  aurora: {
    id: 'aurora',
    variables: {
      '--bg': '#08101c',
      '--page-bg': '#070c18',
      '--grain': 'none',
      '--surface': '#111c2a',
      '--text': '#dfe8ec',
      '--muted': '#b3c3cc',
      '--accent': '#5fd3a2',
      '--accent-text': '#05201a',
      '--accent-ink': '#5fd3a2',
      '--border': '#2b4050',
      '--error': '#ff9d97',
      '--suggestion': '#f0bd66',
      '--remark': '#8fc4f3',
      '--good': '#93e0a8',
    },
  },
};

export const DEFAULT_THEME: ThemeId = 'light';

export function isThemeId(value: unknown): value is ThemeId {
  return SELECTABLE_THEME_IDS.some((id) => id === value);
}
