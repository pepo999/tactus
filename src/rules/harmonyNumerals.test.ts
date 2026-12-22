import { describe, expect, it } from 'vitest';
import { key, rest, type Exercise, type Voice, type VoiceEvent } from '../core';
import { generateMeasuredMelody, solveHarmony } from '../generator';
import { chordExamples } from '../app/theory/ornamentExamples';
import { numeralParts } from '../app/notation/numerals';
import { chordLabel, chordNumerals, fullChordTable, analysisLine, hasOrnaments } from './index';

const examples = Object.entries(chordExamples()) as [string, Exercise][];

/** The exercise with some events of a voice not written yet. */
const without = (exercise: Exercise, voice: number, gone: (index: number) => boolean): Exercise => ({
  ...exercise,
  voices: exercise.voices.map((v, i): Voice => (i === voice ? { ...v, events: v.events.map((event, index): VoiceEvent => (gone(index) ? rest(event.duration) : event)) } : v)),
});

describe('chordNumerals', () => {
  it('says what the correction says, on every complete example', () => {
    for (const [name, exercise] of examples) {
      expect(chordNumerals(exercise).map((numeral) => numeral.label).join(' – '), name).toBe(analysisLine(exercise, { ornaments: hasOrnaments(exercise) }));
    }
  });

  it('gives one numeral per beat, standing under the bass first', () => {
    const [, exercise] = examples[0] as [string, Exercise];
    const numerals = chordNumerals(exercise);
    expect(numerals[0]?.notes.map((note) => note.voiceIndex)).toEqual([3, 2, 1, 0]);
  });

  it('leaves blank the beats with a missing note and reads the others', () => {
    const melody = generateMeasuredMelody(key({ step: 0, alter: 0 }, 'major'), 0, 3, { metre: { beats: 4, upbeat: 0 } });
    const solved = solveHarmony({ melody: melody!, seed: 1 })!.exercise;
    const full = chordNumerals(solved).map((numeral) => numeral.label);
    const partial = chordNumerals(without(solved, 1, (index) => index === 2)).map((numeral) => numeral.label);
    expect(partial[2]).toBe('');
    expect(partial.filter((label) => label === '')).toHaveLength(1);
    expect(partial[0]).toBe(full[0]);
    expect(partial.at(-1)).toBe(full.at(-1));
    expect(chordNumerals(without(solved, 2, () => true)).every((numeral) => numeral.label === '')).toBe(true);
  });
});

describe('numeralParts', () => {
  it('splits a label as it is written on paper', () => {
    expect(numeralParts('V6/5/V')).toEqual({ degree: 'V', figures: ['6', '5'], key: '/V', pedal: false });
    expect(numeralParts('vii°7/6/5')).toEqual({ degree: 'vii°', figures: ['7', '6', '5'], key: '', pedal: false });
    expect(numeralParts('V7 (ped.)')).toEqual({ degree: 'V', figures: ['7'], key: '', pedal: true });
    expect(numeralParts('6+(5)/V')).toEqual({ degree: '6+(5)', figures: [], key: '/V', pedal: false });
    expect(numeralParts('V/vi')).toEqual({ degree: 'V', figures: [], key: '/vi', pedal: false });
    expect(numeralParts('?')).toEqual({ degree: '?', figures: [], key: '', pedal: false });
  });

  it('loses nothing of any label the chords can have', () => {
    for (const scale of ['major', 'minor'] as const) {
      for (const chord of fullChordTable(key({ step: 0, alter: 0 }, scale))) {
        for (let inversion = 0; inversion < chord.tones.length; inversion++) {
          const label = `${chordLabel({ chord, inversion, present: [] } as never)}/V`;
          const { degree, figures, key: tone } = numeralParts(label);
          expect(degree + figures.join('/') + tone).toBe(label);
          expect(tone, label).toBe('/V');
        }
      }
    }
  });
});
