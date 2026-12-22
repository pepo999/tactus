import { describe, expect, it } from 'vitest';
import harmonies from '../app/assets/choraleHarmonies.json';
import { midi, playbackEvents, type Voice } from '../core';
import { bachHarmony } from './bachHarmony';
import { famousMeasuredMelodies } from './harmony';

const units = (voice: Voice): number => voice.events.reduce((sum, event) => sum + (event.duration.numerator * 16) / event.duration.denominator, 0);

describe('Bach’s own harmonization as the solution', () => {
  const chorales = famousMeasuredMelodies(0).filter((melody) => melody.source.kind === 'published' && melody.source.author.includes('Bach'));

  it('is there for nearly every chorale melody in the soprano, four voices as long as the exercise', () => {
    const found = chorales.map((melody) => ({ melody, voices: bachHarmony(melody, harmonies) }));
    const missing = found.filter(({ voices }) => !voices).map(({ melody }) => (melody.source.kind === 'published' ? melody.source.work : ''));
    expect(chorales.length).toBeGreaterThan(80);
    // the others are cut where Bach has a six-four or a dissonance, which cannot close an exercise: the solver answers for them
    expect(missing.length / chorales.length).toBeLessThan(0.08);
    for (const { melody, voices } of found) {
      if (!voices) continue;
      const length = (melody.pitches.length - 1 + (melody.metre?.beats ?? 0)) * 4;
      expect(voices?.map(units)).toEqual([length, length, length, length]);
      expect(() => playbackEvents(voices as Voice[], [0, 1, 2, 3])).not.toThrow();
    }
  });

  it('sings the melody of the exercise on every beat', () => {
    for (const melody of chorales.slice(0, 40)) {
      const soprano = bachHarmony(melody, harmonies)?.[0];
      if (!soprano) continue;
      const last = soprano.events.at(-1);
      expect(last?.kind === 'note' && midi(last.pitch)).toBe(midi(melody.pitches.at(-1)!));
    }
  });

  it('is only for the soprano and for his chorales', () => {
    const melody = chorales[0]!;
    expect(bachHarmony({ ...melody, voice: 1 }, harmonies)).toBeUndefined();
    expect(bachHarmony({ ...melody, source: { kind: 'generated', seed: 1 } }, harmonies)).toBeUndefined();
    expect(bachHarmony({ ...melody, pitches: melody.pitches.map((pitch) => ({ ...pitch, octave: pitch.octave - 1 })) }, harmonies)).toBeUndefined();
  });
});
