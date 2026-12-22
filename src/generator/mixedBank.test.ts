import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, modal, placeCantus, type Species, type Tonality } from '../core';
import { tonicsFor } from '../app/tonalityChoice';
import { isDuboisMixture } from '../app/editor/mixedChoice';
import { createEditor, toExercise, writeVoice } from '../app/editor/model';
import { checkExercise } from '../rules';
import { completable, newCantus, solutionFor } from './jobs';
import { storedCantus, storedMixed, storedSetups } from './mixedBank';

const SPECIES = [1, 2, 3, 4, 5] as const;

/** Every arrangement the setup of the mixed species offers: the voice of the cantus firmus and the species of every voice. */
function offered(): { cantusVoice: number; mixed: Species[] }[] {
  const all: { cantusVoice: number; mixed: Species[] }[] = [];
  for (const voices of [3, 4]) {
    const lists: Species[][] = SPECIES.flatMap((a) => SPECIES.flatMap((b) => (voices === 3 ? [[a, b]] : SPECIES.map((c) => [a, b, c]))));
    for (let cantusVoice = 0; cantusVoice < voices; cantusVoice++) {
      for (const list of lists) if (isDuboisMixture(list)) all.push({ cantusVoice, mixed: [...list.slice(0, cantusVoice), 1, ...list.slice(cantusVoice)] });
    }
  }
  return all;
}

const MODES = ['ionian', 'aeolian'] as const;
const layoutOf = (cantusVoice: number, mixed: Species[]) => ({
  voices: mixed.length as 3 | 4,
  cantusVoice,
  species: 5 as const,
  active: mixed.findIndex((species) => species !== 1),
  style: 'tonal' as const,
  mixed,
});

describe('stored mixed-species exercises', () => {
  it('there is one for every arrangement that is offered, in major and minor', () => {
    const missing = offered().flatMap(({ cantusVoice, mixed }) =>
      ['M', 'm'].map((mode) => `${mode}${cantusVoice}${mixed.join('')}`).filter((key) => !storedSetups().includes(key)),
    );
    expect(missing).toEqual([]);
  });

  for (const mode of MODES) {
    it(`every one has no errors in every key, and its cantus firmus is in the register of its voice (${mode})`, () => {
      const wrong: string[] = [];
      for (const tonic of tonicsFor(mode)) {
        const tonality: Tonality = modal(mode, tonic);
        for (const { cantusVoice, mixed } of offered()) {
          const all = storedMixed(tonality, cantusVoice, mixed);
          if (all.length === 0) wrong.push(`none ${tonic.step}/${tonic.alter} ${cantusVoice} ${mixed.join('')}`);
          for (const stored of all) {
            if (checkExercise(stored, 'tonal').some((v) => v.severity === 'error')) wrong.push(`error ${tonic.step}/${tonic.alter} ${cantusVoice} ${mixed.join('')}`);
            if (placeCantus(stored, mixed.length, cantusVoice) !== stored) wrong.push(`register ${cantusVoice} ${mixed.join('')}`);
          }
        }
      }
      expect(wrong).toEqual([]);
    }, 300_000);
  }

  it('is given when the search fails, and its solution is the stored one', () => {
    const tonality = modal('aeolian', { step: 4, alter: 0 });
    const mixed: Species[] = [1, 3, 4, 1];
    const layout = layoutOf(0, mixed);
    let now = 0;
    const clock = Date.now;
    Date.now = () => (now += 10_000); // the time limit passes at once
    let cantus;
    try {
      cantus = newCantus({ kind: 'cantus', tonality, length: 12, seed: 5, ...layout }, () => false);
    } finally {
      Date.now = clock;
    }
    expect(completable(cantus, layout, 0)).toBe(true);
    const solved = solutionFor({ kind: 'solution', cantus, seed: 9, ...layout });
    expect(solved && checkExercise(solved.exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    expect(solved && cantusFirmusOf(solved.exercise).events).toEqual(cantusFirmusOf(cantus).events);
  });

  it('can be written in the editor as it is', () => {
    const tonality = modal('ionian', { step: 3, alter: 0 });
    for (const { cantusVoice, mixed } of offered()) {
      const cantus = storedCantus(tonality, cantusVoice, mixed, 0)!;
      const solved = solutionFor({ kind: 'solution', cantus, seed: 1, ...layoutOf(cantusVoice, mixed) })!;
      let state = createEditor(cantus, 5, layoutOf(cantusVoice, mixed));
      solved.exercise.voices.forEach((voice, i) => {
        if (i !== cantusVoice) state = writeVoice(state, voice, i);
      });
      expect(toExercise(state)?.voices, `${cantusVoice} ${mixed.join('')}`).toEqual(solved.exercise.voices);
    }
  }, 60_000);
});
