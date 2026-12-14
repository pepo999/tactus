/** The examples shown with the theory: Fux's own where we have them, otherwise one built by the solver. */
import { cantusFirmusOf, exercise, key, parsePitchClass, pitch, type Exercise, type Species, type Step, type VoiceEvent } from '../../core';
import { generateCantusFirmus, hasMultiSolution, hasMultiSpeciesSolution, solveMulti, solveMultiSpecies, solveSpecies1, solveSpecies2, solveSpecies3, solveSpecies4, solveSpecies5 } from '../../generator';
import { checkExercise, type RuleId, type Violation } from '../../rules';
import { markKey } from '../notation/render';
import { violationMessage } from '../violationText';
import { fuxSpecies1, fuxSpecies1Pupil, fuxSpecies2, fuxSpecies3, fuxSpecies4 } from '../../rules/fixtures/fux';
import { THEORY_LABELS } from './content.it';

export interface TheoryExample {
  /** The text, for what is built on the page; examples built in the worker leave it empty and use the two fields below (the worker does not know the language in use): see `captionOf`. */
  readonly caption: string;
  /** Built by the solver. */
  readonly generated?: true;
  /** A deliberately wrong example: the first error the correction finds. */
  readonly mistake?: Violation;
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
  return solved ? [{ caption: '', generated: true, exercise: solved.exercise }] : [];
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
                caption: `${THEORY_LABELS.pupilMistake}${THEORY_LABELS.pupilTritone}${sourceOf(pupil.exercise)}`,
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
      return solved ? [{ caption: '', generated: true, exercise: solved.exercise }] : [];
    }
  }
}

// ---------------------------------------------------------------- the tonal style: examples built by the solver, never taken from a book

/** Moves a note one step of the scale up or down (no accidental). */
function nudged(event: VoiceEvent, by: 1 | -1): VoiceEvent {
  if (event.kind !== 'note' || event.tiedToNext) return event;
  const index = event.pitch.step + by;
  const octave = event.pitch.octave + Math.floor(index / 7);
  return { ...event, pitch: pitch((((index % 7) + 7) % 7) as Step, 0, octave) };
}

/**
 * The same exercise with one note of the counterpoint changed so that the correction finds an error: the first note (from the
 * second bar to the last but one, so the opening and the cadence stay as they were) whose move up or down one step gives one.
 */
export function withDeliberateMistake(correct: Exercise): { exercise: Exercise; errors: string[]; violation: Violation } | undefined {
  // with more voices every voice of the counterpoint is tried, the first that gives an error being taken
  for (const [voiceIndex, voice] of correct.voices.entries()) {
    if (voice.role !== 'counterpoint') continue;
    for (let at = 2; at < voice.events.length - 2; at++) {
      if ((voice.events[at - 1] as VoiceEvent).kind === 'note' && (voice.events[at - 1] as { tiedToNext?: boolean }).tiedToNext) continue; // the second half of a tie keeps the pitch of the first
      for (const by of [1, -1] as const) {
        const events = voice.events.map((event, index) => (index === at ? nudged(event, by) : event));
        if (events[at] === voice.events[at]) continue;
        const voices = correct.voices.map((v, i) => (i === voiceIndex ? { ...v, events } : v));
        const wrong = { ...correct, voices } as Exercise;
        const errors = checkExercise(wrong, 'tonal').filter((v) => v.severity === 'error');
        if (errors.length === 0) continue;
        const refs = errors.flatMap((v) => v.notes.map((ref) => markKey(ref.voiceIndex, ref.eventIndex)));
        return { exercise: wrong, errors: [...new Set(refs)], violation: errors[0]! };
      }
    }
  }
  return undefined;
}

/** The first-species example in three or four voices: a cantus firmus (in the second voice) that can be completed, and the solver's writing of the others. */
function tonalMultiSolved(voices: 3 | 4): Exercise | undefined {
  for (let seed = 7; seed < 40; seed++) {
    const cantus = generateCantusFirmus({ tonality: key(parsePitchClass('C'), 'major'), length: 9, seed, style: 'tonal' });
    const layout = { cantus, voices, cantusVoice: 1, style: 'tonal' as const };
    if (hasMultiSolution(layout)) return solveMulti({ ...layout, seed: 3 })?.exercise;
  }
  return undefined;
}

/** The tonal species 2, 3, 4 or 5 example in three or four voices: the cantus firmus in the second voice, the highest voice in the species, the others written by the solver. */
function tonalMultiSpecies(species: 2 | 3 | 4 | 5, voices: 3 | 4): Exercise | undefined {
  for (let seed = 7; seed < 40; seed++) {
    const cantus = generateCantusFirmus({ tonality: key(parsePitchClass('C'), 'major'), length: 9, seed, style: 'tonal' });
    const layout = { cantus, voices, cantusVoice: 1, active: 0, species, style: 'tonal' as const };
    if (hasMultiSpeciesSolution({ ...layout, deadline: Date.now() + 15_000 })) return solveMultiSpecies({ ...layout, seed: 3 })?.exercise;
  }
  return undefined;
}

/** One correct example and one with a deliberate mistake (in red, with what is wrong), for the tonal species 1 to 5 in two, three and four voices. */
export function tonalExamplesFor(species: Species, voices: 2 | 3 | 4 = 2): TheoryExample[] {
  if (voices !== 2) {
    const solvedMulti = species === 1 ? tonalMultiSolved(voices) : tonalMultiSpecies(species, voices);
    if (!solvedMulti) return [];
    const wrongMulti = withDeliberateMistake(solvedMulti);
    return [
      { caption: '', generated: true, exercise: solvedMulti },
      ...(wrongMulti ? [{ caption: '', mistake: wrongMulti.violation, exercise: wrongMulti.exercise, errors: wrongMulti.errors }] : []),
    ];
  }
  const cantus = generateCantusFirmus({ tonality: key(parsePitchClass('C'), 'major'), length: 9, seed: 7, style: 'tonal' });
  const options = { cantus, position: 'above' as const, seed: 3, style: 'tonal' as const };
  const solved = species === 1 ? solveSpecies1(options) : species === 2 ? solveSpecies2(options) : species === 3 ? solveSpecies3(options) : species === 4 ? solveSpecies4(options) : solveSpecies5(options);
  if (!solved) return [];
  const wrong = withDeliberateMistake(solved.exercise);
  return [
    { caption: '', generated: true, exercise: solved.exercise },
    ...(wrong ? [{ caption: '', mistake: wrong.violation, exercise: wrong.exercise, errors: wrong.errors }] : []),
  ];
}

/** The caption in the language in use; to be called on the page, not in the worker. */
export function captionOf(example: TheoryExample): string {
  if (example.mistake) return `${THEORY_LABELS.wrongExample} ${violationMessage(example.mistake)}`;
  return example.generated ? THEORY_LABELS.generated : example.caption;
}
