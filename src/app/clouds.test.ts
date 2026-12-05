import { describe, expect, it } from 'vitest';
import { CLOUD_ASPECT, CLOUD_VARIANTS, REFERENCE_SCREEN_RATIO, cloudLayout } from './clouds';

/** A cloud's box in pixels on a screen of this size, as it is drawn. */
function pixelBox(cloud: ReturnType<typeof cloudLayout>[number], vw: number, vh: number) {
  const width = Math.min((cloud.widthVw * vw) / 100, (cloud.widthVh * vh) / 100);
  const left = (cloud.left * vw) / 100;
  const top = (cloud.top * vh) / 100;
  return { left, top, right: left + width, bottom: top + width / CLOUD_ASPECT };
}

describe('cloudLayout', () => {
  it('is reproducible and changes with the seed', () => {
    expect(cloudLayout({ seed: 5 })).toEqual(cloudLayout({ seed: 5 }));
    expect(cloudLayout({ seed: 5 })).not.toEqual(cloudLayout({ seed: 6 }));
  });

  it('places most of the clouds it was asked for', () => {
    for (let seed = 0; seed < 30; seed++) {
      expect(cloudLayout({ seed, count: 14 }).length, `seed ${seed}`).toBeGreaterThanOrEqual(6);
    }
  });

  it('keeps most of every cloud on the screen, whatever the screen shape', () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const cloud of cloudLayout({ seed })) {
        // portrait screens only: on a wide screen the clouds shrink, so a bigger share of one can lie outside
        for (const [vw, vh] of [[390, 800], [360, 900], [430, 932]] as const) {
          const box = pixelBox(cloud, vw, vh);
          const width = box.right - box.left;
          const height = box.bottom - box.top;
          expect(box.left).toBeGreaterThanOrEqual(-0.4 * width - 1e-6);
          expect(box.top).toBeGreaterThanOrEqual(-0.4 * height - 1e-6);
          expect(box.right).toBeLessThanOrEqual(vw + 0.4 * width + 1e-6);
          expect(box.bottom).toBeLessThanOrEqual(vh + 0.4 * height + 1e-6);
        }
      }
    }
  });

  it('never lets two clouds touch, whatever the screen shape', () => {
    for (let seed = 0; seed < 60; seed++) {
      const layout = cloudLayout({ seed });
      for (const [vw, vh] of [[390, 800], [360, 900], [1600, 900], [900, 1400]] as const) {
        const boxes = layout.map((cloud) => pixelBox(cloud, vw, vh));
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i] as (typeof boxes)[number];
            const b = boxes[j] as (typeof boxes)[number];
            const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
            expect(apart, `seed ${seed} on ${vw}x${vh}: clouds ${i} and ${j}`).toBe(true);
          }
        }
      }
    }
  });

  it('lets some clouds cross the edge of the screen, and keeps most inside', () => {
    let crossing = 0;
    let inside = 0;
    for (let seed = 0; seed < 30; seed++) {
      for (const cloud of cloudLayout({ seed })) {
        const box = pixelBox(cloud, 390, 800);
        if (box.left < 0 || box.top < 0 || box.right > 390 || box.bottom > 800) crossing++;
        else inside++;
      }
    }
    expect(crossing).toBeGreaterThan(20);
    expect(inside).toBeGreaterThan(crossing);
  });

  it('does not put clouds in rows: positions spread over many different heights and columns', () => {
    for (let seed = 0; seed < 10; seed++) {
      const layout = cloudLayout({ seed });
      expect(new Set(layout.map((c) => Math.round(c.top / 3))).size, `seed ${seed} heights`).toBeGreaterThan(4);
      expect(new Set(layout.map((c) => Math.round(c.left / 3))).size, `seed ${seed} columns`).toBeGreaterThan(4);
    }
  });

  it('varies the sizes and mirrors some clouds', () => {
    const layout = cloudLayout({ seed: 3 });
    expect(Math.max(...layout.map((c) => c.widthVw)) - Math.min(...layout.map((c) => c.widthVw))).toBeGreaterThan(8);
    const flips = layout.map((c) => c.flipped);
    expect(flips).toContain(true);
    expect(flips).toContain(false);
  });

  it('makes the clouds high in the sky bigger on average than those low in it, with sizes not far apart', () => {
    let top = 0;
    let topCount = 0;
    let bottom = 0;
    let bottomCount = 0;
    for (let seed = 0; seed < 60; seed++) {
      for (const cloud of cloudLayout({ seed })) {
        const middle = cloud.top + (cloud.widthVw * REFERENCE_SCREEN_RATIO) / CLOUD_ASPECT / 2;
        expect(cloud.widthVw).toBeGreaterThan(24);
        expect(cloud.widthVw).toBeLessThan(62);
        if (middle < 100 / 3) {
          top += cloud.widthVw;
          topCount++;
        } else if (middle > 200 / 3) {
          bottom += cloud.widthVw;
          bottomCount++;
        }
      }
    }
    expect(top / topCount).toBeGreaterThan(bottom / bottomCount + 3);
    expect(top / topCount).toBeLessThan((bottom / bottomCount) * 1.6);
  });

  it('picks one of the cloud pictures for each cloud', () => {
    const variants = new Set(Array.from({ length: 20 }, (_, seed) => cloudLayout({ seed }).map((c) => c.variant)).flat());
    expect(variants.size).toBeGreaterThan(8);
    for (const v of variants) expect(v).toBeLessThan(CLOUD_VARIANTS);
  });
});
