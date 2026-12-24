import { describe, expect, it } from 'vitest';
import { THEME_BADGES } from '../core';
import { auroraColor } from './aurora';
import { marbleColor } from './marble';
import { slateColor } from './slate';
import { THEMES, THEME_IDS } from './theme';

const channels = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const luminance = (rgb: readonly number[]): number => {
  const [r, g, b] = rgb.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: readonly number[], b: readonly number[]): number => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

describe('themes', () => {
  it('has a badge for each', () => {
    expect(THEME_BADGES.map(({ theme }) => theme)).toEqual([...THEME_IDS]); // in the order of the dropdown (owner)
  });

  it('can be read: every colour of text on the cards and on the buttons', () => {
    for (const id of THEME_IDS) {
      const v = THEMES[id].variables;
      const surface = v['--surface'].startsWith('#') ? channels(v['--surface']) : [255, 250, 255];
      for (const name of ['--text', '--muted', '--accent-ink', '--error', '--suggestion', '--remark'] as const) {
        expect(contrast(channels(v[name]), surface), `${id} ${name}`).toBeGreaterThan(id === 'light' && name === '--suggestion' ? 4 : 4.5);
      }
      expect(contrast(channels(v['--accent']), channels(v['--accent-text'])), `${id} button`).toBeGreaterThan(4.5);
    }
  });

  it('can be read on the painted pages too, where they are worst', () => {
    const pages: Record<string, (x: number, y: number) => readonly number[]> = {
      marble: (x, y) => marbleColor(5, x * 4, y * 8),
      slate: (x, y) => slateColor(5, x * 4, y * 8),
      aurora: (x, y) => auroraColor(5, x / 100, (y / 100) * 1.7, 1.7, 3),
    };
    for (const [id, color] of Object.entries(pages)) {
      const v = THEMES[id as keyof typeof THEMES].variables;
      const ratios = Array.from({ length: 10000 }, (_, i) => contrast(channels(v['--muted']), color(i % 100, Math.floor(i / 100)))).sort((a, b) => a - b);
      expect(ratios[500], `${id}: 95% of the page`).toBeGreaterThan(4);
      expect(color(3, 4)).toEqual(color(3, 4));
    }
  });
});
