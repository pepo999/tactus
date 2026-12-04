import { describe, expect, it } from 'vitest';
import { paperLayout } from './paper';

describe('paperLayout', () => {
  it('is reproducible and changes with the seed', () => {
    expect(paperLayout({ seed: 1 })).toEqual(paperLayout({ seed: 1 }));
    expect(paperLayout({ seed: 1 })).not.toEqual(paperLayout({ seed: 2 }));
  });

  it('makes the requested number of specks and stains, all on the screen', () => {
    const paper = paperLayout({ seed: 4, specks: 100, stains: 5 });
    expect(paper.specks).toHaveLength(100);
    expect(paper.stains).toHaveLength(5);
    for (const speck of paper.specks) {
      expect(speck.x).toBeGreaterThanOrEqual(0);
      expect(speck.x).toBeLessThanOrEqual(100);
      expect(speck.y).toBeGreaterThanOrEqual(0);
      expect(speck.y).toBeLessThanOrEqual(100);
    }
  });

  it('has mostly tiny specks and a few bigger ones, and faint stains', () => {
    const { specks, stains } = paperLayout({ seed: 7, specks: 300 });
    expect(specks.filter((s) => s.size < 1.6).length).toBeGreaterThan(specks.length / 2);
    expect(Math.max(...specks.map((s) => s.size))).toBeGreaterThan(2);
    expect(Math.max(...specks.map((s) => s.size))).toBeLessThanOrEqual(4.2);
    for (const stain of stains) expect(stain.opacity).toBeLessThan(0.11);
  });

  it('gathers more specks along the edges than a uniform spread would', () => {
    const { specks } = paperLayout({ seed: 9, specks: 1000 });
    const nearEdge = specks.filter((s) => Math.min(s.x, 100 - s.x, s.y, 100 - s.y) < 12).length;
    // a uniform spread would put about 1 - 0.76 * 0.76 = 42% within 12% of an edge
    expect(nearEdge / specks.length).toBeGreaterThan(0.55);
  });
});
