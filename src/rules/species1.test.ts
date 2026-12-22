import { describe, expect, it } from 'vitest';
import {
  cantusFirmus,
  counterpoint,
  exercise,
  modal,
  parseEvents,
  type Exercise,
  type Tonality,
} from '../core';
import { checkExercise, hasErrors, UnsupportedExerciseError } from './check';
import { dorianSpecies1Above, dorianSpecies1Below, semibreves } from './fixtures/fux';
import {
  cadence,
  closingInterval,
  consecutiveImperfect,
  consecutiveLeaps,
  dissonance,
  forbiddenLeap,
  leapIntoOctave,
  leapNotRecovered,
  multipleClimax,
  openingInterval,
  outlinedTritone,
  perfectBySimilarMotion,
  repeatedNote,
  unisonByLeap,
  unisonInMiddle,
  voiceCrossing,
  voiceSpacing,
} from './species1';
import type { Rule, Violation } from './types';

interface Options {
  /** Put the counterpoint below the cantus firmus. */
  below?: boolean;
  tonality?: Tonality;
}

/** Builds a species 1 exercise from pitch lists (all semibreves). */
function ex(cp: string, cf: string, { below = false, tonality = modal('dorian') }: Options = {}): Exercise {
  const cpVoice = counterpoint(1, parseEvents(semibreves(cp)));
  const cfVoice = cantusFirmus(parseEvents(semibreves(cf)));
  return exercise({
    tonality,
    voices: below ? [cfVoice, cpVoice] : [cpVoice, cfVoice],
    source: { kind: 'generated', seed: 0 },
  });
}

/** "ruleId/severity@eventIndex,eventIndex" for compact assertions. */
function summary(violations: readonly Violation[]): string[] {
  return violations.map(
    (v) => `${v.ruleId}/${v.severity}@${[...new Set(v.notes.map((n) => n.eventIndex))].join(',')}`,
  );
}

function run(rule: Rule, exerciseValue: Exercise): string[] {
  return summary(rule(exerciseValue));
}

describe('Fux, Dorian, counterpoint above', () => {
  it('has no errors; only suggestions', () => {
    const violations = checkExercise(dorianSpecies1Above);
    expect(hasErrors(violations)).toBe(false);
    // D5 is reached twice, the second time as the final note: not a multipleClimax.
    expect(summary(violations)).toEqual(['repeatedNote/suggestion@0,1', 'repeatedNote/suggestion@5,6']);
  });
});

describe('Fux, Dorian, counterpoint below', () => {
  it('has no errors; only suggestions', () => {
    const violations = checkExercise(dorianSpecies1Below);
    expect(hasErrors(violations)).toBe(false);
    expect(summary(violations)).toEqual([
      'repeatedNote/suggestion@0,1',
      'leapNotRecovered/suggestion@1,2,3',
      'leapNotRecovered/suggestion@6,7,8',
      'consecutiveLeaps/suggestion@5,6,7',
    ]);
  });
});

describe('checkExercise', () => {
  it('reports only the rhythm when the counterpoint is not in first species rhythm', () => {
    const wrongRhythm = exercise({
      tonality: modal('dorian'),
      voices: [
        counterpoint(1, parseEvents('A4:1/2 B4:1/2 A4:1')),
        cantusFirmus(parseEvents('D4:1 D4:1')),
      ],
      source: { kind: 'generated', seed: 0 },
    });
    expect(summary(checkExercise(wrongRhythm))).toEqual(['species1Rhythm/error@']);
  });

  it('reports rests and ties in the counterpoint', () => {
    const withRest = exercise({
      tonality: modal('dorian'),
      voices: [counterpoint(1, parseEvents('R:1 D5:1')), cantusFirmus(parseEvents('D4:1 D4:1'))],
      source: { kind: 'generated', seed: 0 },
    });
    expect(summary(checkExercise(withRest))).toEqual(['species1Rhythm/error@0']);
  });

  it('rejects exercises it does not support yet', () => {
    // two voices in a species of their own at once
    const threeVoices = exercise({
      tonality: modal('dorian'),
      voices: [counterpoint(2, parseEvents('A4:1/2 A4:1/2')), counterpoint(3, parseEvents('F4:1/4 F4:1/4 F4:1/4 F4:1/4')), cantusFirmus(parseEvents('D4:1'))],
      source: { kind: 'generated', seed: 0 },
    });
    expect(() => checkExercise(threeVoices)).toThrow(UnsupportedExerciseError);
  });
});

describe('dissonance', () => {
  it('accepts consonances', () => {
    expect(run(dissonance, dorianSpecies1Above)).toEqual([]);
  });

  it('flags a second', () => {
    expect(run(dissonance, ex('A4 G4', 'D4 F4'))).toEqual(['dissonance/error@1']);
  });

  it('flags the perfect fourth', () => {
    expect(run(dissonance, ex('A4 Bb4', 'D4 F4'))).toEqual(['dissonance/error@1']);
  });

  it('flags the augmented fourth and the diminished fifth', () => {
    expect(run(dissonance, ex('B4 B4', 'F4 E#4'))).toEqual(['dissonance/error@0', 'dissonance/error@1']);
  });
});

describe('openingInterval', () => {
  it.each(['D4', 'A4', 'D5'])('counterpoint above may start on %s over D4', (start) => {
    expect(run(openingInterval, ex(`${start} D5`, 'D4 D4'))).toEqual([]);
  });

  it('flags an imperfect consonance', () => {
    expect(run(openingInterval, ex('F4 D5', 'D4 D4'))).toEqual(['openingInterval/error@0']);
  });

  it('allows the octave below', () => {
    expect(run(openingInterval, ex('D3 D3', 'D4 D4', { below: true }))).toEqual([]);
  });

  it('flags the fifth below', () => {
    expect(run(openingInterval, ex('G3 D3', 'D4 D4', { below: true }))).toEqual(['openingInterval/error@0']);
  });
});

describe('closingInterval', () => {
  it('accepts the octave on the final', () => {
    expect(run(closingInterval, dorianSpecies1Above)).toEqual([]);
  });

  it('flags a fifth at the end', () => {
    expect(run(closingInterval, ex('D5 A4', 'D4 D4'))).toEqual(['closingInterval/error@1']);
  });

  it('flags an ending that is not on the tonic', () => {
    expect(run(closingInterval, ex('A4 D5', 'D4 D4', { tonality: modal('phrygian') }))).toEqual([
      'closingInterval/error@1',
    ]);
  });
});

describe('cadence', () => {
  it('accepts major sixth to octave (counterpoint above)', () => {
    expect(run(cadence, dorianSpecies1Above)).toEqual([]);
  });

  it('accepts minor third to unison (counterpoint below)', () => {
    expect(run(cadence, ex('C#4 D4', 'E4 D4', { below: true }))).toEqual([]);
  });

  it('accepts the compound forms: minor tenth to octave', () => {
    expect(run(cadence, ex('C#3 D3', 'E4 D4', { below: true }))).toEqual([]);
  });

  it('accepts the Phrygian cadence without raised leading tone', () => {
    expect(run(cadence, ex('D5 E5', 'F4 E4', { tonality: modal('phrygian') }))).toEqual([]);
  });

  it('flags the unraised leading tone (minor sixth)', () => {
    expect(run(cadence, ex('C5 D5', 'E4 D4'))).toEqual(['cadence/error@0,1']);
  });

  it('flags a cadence by leap', () => {
    expect(run(cadence, ex('A4 D5', 'E4 D4'))).toEqual(['cadence/error@0,1']);
  });

  it('requires the leading tone in a minor key', () => {
    const aMinor = { tonality: { kind: 'key', scale: 'minor', tonic: { step: 5, alter: 0 } } as const };
    expect(run(cadence, ex('G#4 A4', 'B3 A3', aMinor))).toEqual([]);
    expect(run(cadence, ex('G4 A4', 'B3 A3', aMinor))).toEqual(['cadence/error@0,1']);
  });
});

describe('perfect consonances by similar motion', () => {
  it('flags parallel fifths', () => {
    expect(run(perfectBySimilarMotion, ex('A4 B4', 'D4 E4'))).toEqual(['parallelFifths/error@0,1']);
  });

  it('flags parallel octaves', () => {
    expect(run(perfectBySimilarMotion, ex('D5 E5', 'D4 E4'))).toEqual(['parallelOctaves/error@0,1']);
  });

  it('flags hidden fifths', () => {
    expect(run(perfectBySimilarMotion, ex('F4 B4', 'D4 E4'))).toEqual(['hiddenFifths/error@0,1']);
  });

  it('flags hidden octaves', () => {
    expect(run(perfectBySimilarMotion, ex('F4 E5', 'D4 E4'))).toEqual(['hiddenOctaves/error@0,1']);
  });

  it('allows perfect consonances by contrary motion (Fux)', () => {
    expect(run(perfectBySimilarMotion, ex('A4 G5', 'D4 C4'))).toEqual([]);
  });

  it('allows perfect consonances by oblique motion', () => {
    expect(run(perfectBySimilarMotion, ex('A4 A4', 'F4 D4'))).toEqual([]);
  });

  it('allows imperfect consonances by similar motion', () => {
    expect(run(perfectBySimilarMotion, ex('F4 G4', 'D4 E4'))).toEqual([]);
  });
});

describe('leapIntoOctave', () => {
  it('flags the counterpoint leaping into the octave from a wider interval, in contrary motion', () => {
    expect(run(leapIntoOctave, ex('G5 D5', 'C4 D4'))).toEqual(['leapIntoOctave/error@0,1']);
  });

  it('does not flag the "octava battuta" (by step), as Fux leaves it free', () => {
    expect(run(leapIntoOctave, ex('E5 D5', 'C4 D4'))).toEqual([]);
  });

  it('does not flag it when only the cantus firmus leaps', () => {
    expect(run(leapIntoOctave, ex('E5 D5', 'G3 D4'))).toEqual([]);
  });

  it('does not flag a leap that widens a fifth into the octave', () => {
    expect(run(leapIntoOctave, ex('A4 D5', 'E4 D4'))).toEqual([]);
  });
});

describe('unisonByLeap', () => {
  it('flags the counterpoint leaping into a unison', () => {
    const violations = leapUnison(ex('A4 E4', 'D4 E4'));
    expect(violations).toEqual([{ id: 'unisonByLeap/error@0,1', reached: 1 }]);
  });

  it('flags the counterpoint leaving a unison by leap', () => {
    const violations = leapUnison(ex('D4 A4', 'D4 E4'));
    expect(violations).toEqual([{ id: 'unisonByLeap/error@0,1', reached: 0 }]);
  });

  it('allows a unison reached and left by step', () => {
    expect(run(unisonByLeap, ex('E4 D4 E4', 'C4 D4 C4'))).toEqual([]);
  });

  it('tolerates a leap of the cantus firmus (Fux, Mixolydian, p. 54)', () => {
    expect(run(unisonByLeap, ex('G3 A3', 'G3 C4', { below: true }))).toEqual([]);
  });

  function leapUnison(exerciseValue: Exercise) {
    return unisonByLeap(exerciseValue).map((v) => ({ id: summary([v])[0], reached: v.params.reached }));
  }
});

describe('unisonInMiddle', () => {
  it('flags a unison that is not at the start or end', () => {
    expect(run(unisonInMiddle, ex('A4 F4 D5', 'D4 F4 D4'))).toEqual(['unisonInMiddle/error@1']);
  });

  it('allows unisons at the start and end', () => {
    expect(run(unisonInMiddle, ex('D4 A4 D4', 'D4 F4 D4'))).toEqual([]);
  });
});

describe('forbiddenLeap', () => {
  it.each([
    ['augmented fourth', 'F4 B4'],
    ['diminished fifth', 'B4 F4'],
    ['ascending major sixth', 'D4 B4'],
    ['seventh', 'D4 C5'],
    ['larger than an octave', 'D4 E5'],
  ])('flags the %s', (_label, cp) => {
    expect(run(forbiddenLeap, ex(cp, 'D3 D3'))).toEqual(['forbiddenLeap/error@0,1']);
  });

  it.each([
    ['ascending minor sixth', 'E4 C5'],
    ['octave', 'D4 D5'],
    ['perfect fifth', 'D4 A4'],
    ['perfect fourth', 'D4 G4'],
    ['step', 'D4 E4'],
  ])('allows the %s', (_label, cp) => {
    expect(run(forbiddenLeap, ex(cp, 'D3 D3'))).toEqual([]);
  });
});

describe('repeatedNote', () => {
  it('a single repetition is a suggestion', () => {
    expect(run(repeatedNote, ex('A4 A4 B4', 'D4 D4 D4'))).toEqual(['repeatedNote/suggestion@0,1']);
  });

  it('three equal notes in a row are still a suggestion (Fux does it)', () => {
    expect(run(repeatedNote, ex('A4 A4 A4 B4', 'D4 D4 D4 D4'))).toEqual(['repeatedNote/suggestion@0,1,2']);
  });

  it('does not check the cantus firmus', () => {
    expect(run(repeatedNote, ex('A4 B4 C5', 'D4 D4 D4'))).toEqual([]);
  });
});

describe('consecutiveImperfect', () => {
  it('flags more than three consecutive thirds', () => {
    expect(run(consecutiveImperfect, ex('F4 G4 A4 B4', 'D4 E4 F4 G4'))).toEqual([
      'consecutiveImperfect/suggestion@0,1,2,3',
    ]);
  });

  it('allows three', () => {
    expect(run(consecutiveImperfect, ex('F4 G4 A4', 'D4 E4 F4'))).toEqual([]);
  });

  it('does not flag consecutive fifths here (that is another rule)', () => {
    expect(run(consecutiveImperfect, ex('A4 B4 C5 D5', 'D4 E4 F4 G4'))).toEqual([]);
  });
});

describe('leapNotRecovered', () => {
  it('flags a leap followed by a step in the same direction', () => {
    expect(run(leapNotRecovered, ex('D4 A4 B4', 'D3 D3 D3'))).toEqual(['leapNotRecovered/suggestion@0,1,2']);
  });

  it('accepts a leap followed by a step in the opposite direction', () => {
    expect(run(leapNotRecovered, ex('D4 A4 G4', 'D3 D3 D3'))).toEqual([]);
  });

  it('ignores thirds', () => {
    expect(run(leapNotRecovered, ex('D4 F4 G4', 'D3 D3 D3'))).toEqual([]);
  });
});

describe('consecutiveLeaps', () => {
  it('flags two leaps in the same direction', () => {
    expect(run(consecutiveLeaps, ex('D4 G4 B4', 'D3 D3 D3'))).toEqual(['consecutiveLeaps/suggestion@0,1,2']);
  });

  it('allows two thirds outlining a triad', () => {
    expect(run(consecutiveLeaps, ex('D4 F4 A4', 'D3 D3 D3'))).toEqual([]);
  });

  it('allows leaps in opposite directions', () => {
    expect(run(consecutiveLeaps, ex('D4 A4 E4', 'D3 D3 D3'))).toEqual([]);
  });
});

describe('outlinedTritone', () => {
  it('flags F to B outlined by steps', () => {
    expect(run(outlinedTritone, ex('F4 G4 A4 B4 A4', 'D3 D3 D3 D3 D3'))).toEqual([
      'outlinedTritone/suggestion@0,1,2,3',
    ]);
  });

  it('accepts the line when it goes on to C (a fifth)', () => {
    expect(run(outlinedTritone, ex('F4 G4 A4 B4 C5', 'D3 D3 D3 D3 D3'))).toEqual([]);
  });
});

describe('multipleClimax', () => {
  it('flags the highest note reached twice', () => {
    expect(run(multipleClimax, ex('A4 D5 C5 D5 A4', 'D3 D3 D3 D3 D3'))).toEqual(['multipleClimax/suggestion@1,3']);
  });

  it('counts a repeated high note once', () => {
    expect(run(multipleClimax, ex('A4 D5 D5 C5', 'D3 D3 D3 D3'))).toEqual([]);
  });

  it('leaves out the final note (as in Fux)', () => {
    expect(run(multipleClimax, ex('A4 D5 C5 D5', 'D3 D3 D3 D3'))).toEqual([]);
  });

  it('still flags two high points before the final note', () => {
    expect(run(multipleClimax, ex('A4 D5 C5 D5 C5', 'D3 D3 D3 D3 D3'))).toEqual(['multipleClimax/suggestion@1,3']);
  });
});

describe('voiceSpacing', () => {
  it('allows a tenth', () => {
    expect(run(voiceSpacing, ex('F5', 'D4'))).toEqual([]);
  });

  it('flags more than a tenth', () => {
    expect(run(voiceSpacing, ex('A5', 'D4'))).toEqual(['voiceSpacing/suggestion@0']);
  });
});

describe('voiceCrossing', () => {
  it('flags the upper voice going below the lower one', () => {
    expect(run(voiceCrossing, ex('A4 C4', 'D4 E4'))).toEqual(['voiceCrossing/remark@1']);
  });
});

describe('descending minor sixth', () => {
  it('is only a remark in the counterpoint', () => {
    expect(run(forbiddenLeap, ex('C5 E4', 'D3 D3'))).toEqual(['minorSixthDown/remark@0,1']);
  });
});
