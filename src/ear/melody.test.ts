import { describe, expect, it } from 'vitest';
import { key, midi, modal, parsePitchClass, scalePitchClasses, tonicOf, type Tonality } from '../core';
import { PROFILE, generateMelody, pitchOfDegree } from './melody';

const tonalities: Tonality[] = [
  modal('dorian'),
  modal('aeolian', parsePitchClass('A')),
  modal('ionian', parsePitchClass('G')),
  modal('mixolydian', parsePitchClass('F')),
  modal('phrygian', parsePitchClass('E')),
  key(parsePitchClass('B'), 'minor'),
];

describe('pitchOfDegree', () => {
  it('counts scale steps from the tonic', () => {
    const c = modal('ionian');
    expect(midi(pitchOfDegree(c, 0, 4))).toBe(60);
    expect(midi(pitchOfDegree(c, 2, 4))).toBe(64);
    expect(midi(pitchOfDegree(c, 7, 4))).toBe(72);
    expect(midi(pitchOfDegree(c, -1, 4))).toBe(59);
    expect(midi(pitchOfDegree(modal('dorian', parsePitchClass('G')), 2, 4))).toBe(70); // B flat above G4
  });
});

describe('generated melodies', () => {
  it.each(tonalities)('follow the rules (%#)', (tonality) => {
    const profile = PROFILE;
    for (let seed = 1; seed <= 40; seed++) {
      const melody = generateMelody({ tonality, seed });
      const { degrees, pitches } = melody;
      // the rhythm: every bar is full, the last one a semibreve, one pitch for every note value
      expect(melody.rhythm.length).toBeGreaterThanOrEqual(profile.bars[0]);
      expect(melody.rhythm.length).toBeLessThanOrEqual(profile.bars[1]);
      melody.rhythm.forEach((bar) => expect(bar.reduce((a, b) => a + b, 0)).toBe(16));
      expect(melody.rhythm.at(-1)).toEqual([16]);
      expect(melody.values).toHaveLength(degrees.length);
      expect(melody.values).toEqual(melody.rhythm.flat());
      expect([0, 2, 4]).toContain(degrees[0]);
      expect(degrees.at(-1)).toBe(0);
      expect(Math.abs((degrees.at(-2) as number) - 0)).toBe(1); // a step into the tonic
      expect(Math.max(...degrees) - Math.min(...degrees)).toBeLessThanOrEqual(profile.span);
      degrees.slice(1).forEach((degree, i) => {
        const move = degree - (degrees[i] as number);
        expect(Math.abs(move), `seed ${seed}`).toBeGreaterThan(0); // no repeated note
        expect(Math.abs(move)).toBeLessThanOrEqual(profile.maxLeap);
      });
      // diatonic, and the last note is the tonic
      const scale = scalePitchClasses(tonality);
      for (const pitch of pitches) expect(scale.some((pc) => pc.step === pitch.step && pc.alter === pitch.alter)).toBe(true);
      expect(pitches.at(-1)).toMatchObject(tonicOf(tonality));
    }
  });

  it('recover leaps by a step the other way, and never leap twice the same way', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { degrees } = generateMelody({ tonality: modal('dorian'), seed });
      for (let i = 2; i < degrees.length; i++) {
        const before = (degrees[i - 1] as number) - (degrees[i - 2] as number);
        const move = (degrees[i] as number) - (degrees[i - 1] as number);
        if (Math.abs(before) > 2) expect(Math.abs(move) === 1 && Math.sign(move) !== Math.sign(before), `seed ${seed}`).toBe(true);
        if (Math.abs(before) > 1 && Math.abs(move) > 1) expect(Math.sign(move)).not.toBe(Math.sign(before));
      }
    }
  });

  it('have many leaps and quavers, not only steps', () => {
    let leaps = 0;
    let moves = 0;
    let quavers = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const { degrees, values } = generateMelody({ tonality: modal('dorian'), seed });
      quavers += values.filter((v) => v === 1).length; // semiquavers
      degrees.slice(1).forEach((d, i) => {
        moves++;
        if (Math.abs(d - (degrees[i] as number)) > 1) leaps++;
      });
    }
    expect(leaps / moves).toBeGreaterThan(0.3);
    expect(quavers).toBeGreaterThan(0);
  });

  it('are reproducible, and differ between seeds', () => {
    const a = generateMelody({ tonality: modal('dorian'), seed: 5 });
    expect(generateMelody({ tonality: modal('dorian'), seed: 5 })).toEqual(a);
    const distinct = new Set(Array.from({ length: 30 }, (_, seed) => generateMelody({ tonality: modal('dorian'), seed }).degrees.join()));
    expect(distinct.size).toBeGreaterThan(15);
  });

  it('use only the listed bar rhythms', () => {
    const allowed = PROFILE.rhythms.map((pattern) => pattern.join());
    for (let seed = 1; seed <= 30; seed++) {
      const { rhythm } = generateMelody({ tonality: modal('dorian'), seed });
      rhythm.slice(0, -1).forEach((bar) => expect(allowed).toContain(bar.join()));
    }
  });

  it('keep the source of a generated exercise', () => {
    expect(generateMelody({ tonality: modal('dorian'), seed: 9 }).source).toEqual({ kind: 'generated', seed: 9 });
  });
});
