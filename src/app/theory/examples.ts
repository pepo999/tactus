/** The examples shown with the theory: Fux's own where we have them, otherwise one built by the solver. */
import { cantusFirmusOf, exercise, type Exercise, type Species } from '../../core';
import { solveMulti, solveMultiSpecies, solveSpecies5 } from '../../generator';
import { fuxSpecies1, fuxSpecies1Pupil, fuxSpecies2, fuxSpecies3, fuxSpecies4 } from '../../rules/fixtures/fux';
import { THEORY_LABELS } from './content.it';

export interface TheoryExample {
  readonly caption: string;
  readonly exercise: Exercise;
  /** Notes to show in the colour of an error: "voiceIndex:eventIndex". */
  readonly errors?: readonly string[];
}

function sourceOf(ex: Exercise): string {
  return ex.source.kind === 'published'
    ? `${ex.source.author}, ${ex.source.work}${ex.source.location ? `, ${ex.source.location}` : ''}`
    : '';
}

function fux(ex: Exercise, extra = ''): TheoryExample {
  return { caption: `${THEORY_LABELS.fux}. ${sourceOf(ex)}${extra}`, exercise: ex };
}

/** First species in three or four voices: a solver example over the cantus firmus of Fux's first example, in the second voice. */
function multiExample(voices: 3 | 4, species: Species): TheoryExample[] {
  const base = (fuxSpecies1[0] as { exercise: Exercise }).exercise;
  const cantus = exercise({ tonality: base.tonality, voices: [cantusFirmusOf(base)], source: base.source });
  // second to fifth species: the highest voice moves in minims, crotchets, syncopes or a mixture, the cantus firmus is the second voice
  const solved = species !== 1 ? solveMultiSpecies({ cantus, voices, cantusVoice: 1, active: 0, species, seed: 1 }) : solveMulti({ cantus, voices, cantusVoice: 1, seed: 1 });
  return solved ? [{ caption: THEORY_LABELS.generated, exercise: solved.exercise }] : [];
}

export function examplesFor(species: Species, voices: 2 | 3 | 4 = 2): TheoryExample[] {
  if (voices !== 2) return multiExample(voices, species);
  switch (species) {
    case 1: {
      const pupil = fuxSpecies1Pupil[1];
      return [
        fux((fuxSpecies1[0] as { exercise: Exercise }).exercise),
        ...(pupil
          ? [
              {
                caption: `${THEORY_LABELS.pupilMistake}il salto di tritono (“mi contra fa”) dal sesto al settimo suono. ${sourceOf(pupil.exercise)}`,
                exercise: pupil.exercise,
                // counterpoint below the cantus firmus: the second voice, notes 6 and 7
                errors: ['1:5', '1:6'],
              },
            ]
          : []),
      ];
    }
    case 2:
      return [fux((fuxSpecies2[0] as { exercise: Exercise }).exercise)];
    case 3:
      return [fux((fuxSpecies3[0] as { exercise: Exercise }).exercise)];
    case 4:
      return [fux((fuxSpecies4[0] as { exercise: Exercise }).exercise)];
    case 5: {
      const base = (fuxSpecies1[0] as { exercise: Exercise }).exercise;
      const cantus = exercise({ tonality: base.tonality, voices: [cantusFirmusOf(base)], source: base.source });
      const solved = solveSpecies5({ cantus, position: 'above', seed: 1 });
      return solved ? [{ caption: THEORY_LABELS.generated, exercise: solved.exercise }] : [];
    }
  }
}
