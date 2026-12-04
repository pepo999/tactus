# Counterpoint Trainer

A mobile app for learning species counterpoint following Fux's *Gradus ad Parnassum* (1725). The planned app will cover theory, exercises with automatic correction, cantus firmus (from Fux, chorales or random generation), and ear training.

## Status

Work in progress. These layers exist so far:

- `src/core/`: the music model (pitches, intervals, durations, notes and rests, modes and keys, voices, exercises) and seeded random numbers.
- `src/rules/`: the rules engine for first species with two voices, including scoring and Italian explanations of the violations, and the rules for a cantus firmus on its own.
- `src/generator/`: random cantus firmus generation and a first-species solver.

Not started: the `ear/` layer, the `app/` layer (UI, notation editor, audio, storage) and the Capacitor shell. The repository contains no UI yet.

## Requirements

- Node.js (no version is pinned in `package.json`)
- npm

The project is TypeScript in strict mode and is tested with Vitest.

## Installation

```sh
npm install
```

## Commands

```sh
npm test            # run the test suite once
npm run test:watch  # run the tests in watch mode
npm run typecheck   # type-check with tsc, no output files
```

## Project structure

```
src/
  core/        music model and seeded random numbers: no I/O, no UI
  rules/       rules engine: pure functions from an exercise to violations
    fixtures/  Fux's first-species examples used as test data
  generator/   cantus firmus generation and first-species solver
CLAUDE.md      architecture, decisions and glossary (Italian to code names)
```

The layers are kept separate: `core/` does not depend on anything else, `rules/` depends only on `core/`, and `generator/` depends on `core/` and `rules/`.

## Usage

The rules engine checks an exercise and explains what is wrong. Example: Fux's Dorian solution above the cantus firmus (from the test fixtures). The imports assume the file sits at the project root:

```ts
import { cantusFirmus, counterpoint, exercise, modal, parseEvents } from './src/core';
import { checkExercise, messageIt, scoreExercise } from './src/rules';

const cf = cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1 G4:1 F4:1 A4:1 G4:1 F4:1 E4:1 D4:1'));
const cp = counterpoint(1, parseEvents('A4:1 A4:1 G4:1 A4:1 B4:1 C5:1 C5:1 B4:1 D5:1 C#5:1 D5:1'));

const ex = exercise({
  tonality: modal('dorian'),
  voices: [cp, cf], // highest voice first
  source: { kind: 'published', author: 'J. J. Fux', work: 'Gradus ad Parnassum (1725)', location: 'p. 47' },
});

const violations = checkExercise(ex);
for (const v of violations) {
  console.log(v.severity, v.ruleId, messageIt(v));
}
console.log(scoreExercise(ex, violations)); // { score, passed, breakdown }
```

Notes are written as `pitch:duration`, for example `C4:1/2` (a minim), `C4:1/2~` (tied to the next note) or `R:1/2` (rest). Durations are fractions of a whole note.

`checkExercise` throws `UnsupportedExerciseError` for anything other than two voices with one first-species counterpoint. A cantus firmus on its own is checked with `checkCantusFirmus`.

Generation example: a random cantus firmus in the Dorian mode, a first-species counterpoint above it from the solver, then the same checks:

```ts
import { modal } from './src/core';
import { generateCantusFirmus, solveSpecies1 } from './src/generator';
import { checkExercise, messageIt, scoreExercise } from './src/rules';

const cantus = generateCantusFirmus({ tonality: modal('dorian'), length: 11, seed: 42 }); // length 8 to 14
const solution = solveSpecies1({ cantus, position: 'above' }); // position: 'above' | 'below'
if (!solution) throw new Error('No counterpoint without errors above this cantus firmus');

const violations = checkExercise(solution.exercise);
for (const v of violations) {
  console.log(v.severity, v.ruleId, messageIt(v));
}
console.log(solution.strict, scoreExercise(solution.exercise, violations)); // strict: no suggestions either
```

The same seed always gives the same cantus firmus. The solver's result is typed as possibly `undefined`, although a generated cantus firmus always has a solution above and below.

## Rules and scoring

Each violation is either an **error** (a hard rule, such as parallel fifths) or a **suggestion** (a stylistic issue). `scoreExercise` turns the violations into a score out of 100 and a pass/fail result (pass mark 60).

The list of rules, the split between errors and suggestions, and the score weights are decided by the project owner. They are described in `CLAUDE.md` and in the comments of `src/rules/score.ts`. The cantus firmus rules (`checkCantusFirmus`, in `src/rules/cantusFirmus.ts`) use the same split.

Test fixtures are transcribed from the Latin first edition of Fux (IMSLP 286170), with page references.

## Language

Code, comments and documentation are in English. The app UI and theory content will be in Italian first, so the rule explanations are in Italian (`src/rules/messages.it.ts`) and the catalog is kept separate for later translation.
