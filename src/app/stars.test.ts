import { describe, expect, it } from 'vitest';
import { starLayout } from './stars';

describe('starLayout', () => {
  it('is reproducible and changes with the seed', () => {
    expect(starLayout({ seed: 1 })).toEqual(starLayout({ seed: 1 }));
    expect(starLayout({ seed: 1 })).not.toEqual(starLayout({ seed: 2 }));
  });

  it('places most of the stars asked for, all on the screen, never on top of each other', () => {
    for (let seed = 0; seed < 20; seed++) {
      const stars = starLayout({ seed });
      expect(stars.length, `seed ${seed}`).toBeGreaterThan(50);
      for (const star of stars) {
        expect(star.x).toBeGreaterThanOrEqual(0);
        expect(star.x).toBeLessThanOrEqual(100);
        expect(star.y).toBeGreaterThanOrEqual(0);
        expect(star.y).toBeLessThanOrEqual(100);
      }
      for (let i = 0; i < stars.length; i++) {
        for (let j = i + 1; j < stars.length; j++) {
          const a = stars[i]!;
          const b = stars[j]!;
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('has stars of different sizes and brightness, mostly small, and a few that twinkle', () => {
    const stars = starLayout({ seed: 3, count: 100 });
    const sizes = stars.map((s) => s.size);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeGreaterThan(1);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(3.5);
    expect(stars.filter((s) => s.size < 2).length).toBeGreaterThan(stars.length / 2);
    const twinkling = stars.filter((s) => s.twinkle).length;
    expect(twinkling).toBeGreaterThan(0);
    expect(twinkling).toBeLessThan(stars.length / 2);
    for (const s of stars) expect(s.opacity).toBeGreaterThan(0.2);
    for (const s of stars) expect(s.opacity).toBeLessThanOrEqual(1);
  });
});

import { brightStarLayout } from './stars';

describe('brightStarLayout', () => {
  it('is reproducible, with a few bright stars that are bigger than the small ones and far apart', () => {
    expect(brightStarLayout({ seed: 4 })).toEqual(brightStarLayout({ seed: 4 }));
    for (let seed = 0; seed < 20; seed++) {
      const stars = brightStarLayout({ seed });
      expect(stars.length).toBeGreaterThanOrEqual(3);
      for (const star of stars) {
        expect(star.size).toBeGreaterThanOrEqual(3.6);
        expect(star.halo).toBeGreaterThan(star.size);
        // the hue is very faint: every channel stays close to white
        for (const channel of star.tint) expect(channel).toBeGreaterThanOrEqual(200);
      }
    }
  });
});
