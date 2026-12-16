# Counterpoint Trainer

A mobile-first web app for learning species counterpoint following Fux's *Gradus ad Parnassum* (1725). The app is called Tactus (display name only: `appName` in `src/app/strings.italian.ts`); the package and storage keys keep the name `counterpoint-trainer`.

## Status

Work in progress. The app contains:

- counterpoint exercises in two rule settings, chosen in the settings: modal (Fux, the default) and tonal (Dubois). Both have species 1 to 5 with two voices, and with three and four voices (the rules for more than two voices are still under review). The tonal setting also has mixed species (three and four voices: two voices move, one of them florid in species 5, and the others stay in semibreves), modulation to related keys, and canons;
- Armonia: four-voice harmony exercises;
- ear training: melodic and harmonic intervals, melodic dictation, rhythmic solfeggio;
- a metronome, a tuner, progress charts, badges, and a settings screen (sound, themes, Italian or English).

Planned: a Capacitor native shell (not set up yet). `CLAUDE.md` is the reference for the rules, the decisions and the open points.

## Requirements

- Node.js 22 (the version used by the deploy workflow; `package.json` does not pin one)
- npm
- A browser with Web Audio and Web Worker support. The tuner uses the microphone, which browsers allow only on https or `localhost`.

## Installation

```sh
npm install
```

No environment variables are needed. Settings and progress are stored in the browser's local storage under keys starting with `counterpoint-trainer.`.

## Commands

```sh
npm run dev         # Vite dev server
npm run build       # production build into dist/ (typecheck is run before it in CI, not by this script)
npm run preview     # serve the built app
npm run typecheck   # tsc --noEmit, strict
npm test            # Vitest, whole suite once
npm run test:watch  # Vitest in watch mode
npx vitest run --pool=vmForks src/rules/species2.test.ts              # one file
npx vitest run --pool=vmForks -t "unison" src/rules/species2.test.ts  # one test by name
```

The solver tests are slow: run a single file while you iterate. The test timeout is set in `vite.config.ts`.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml` (typecheck, build, publish `dist/` to GitHub Pages). The repository needs Settings > Pages > Source: "GitHub Actions". The build uses relative paths (`base: './'`), so it works under any path. The service worker `public/sw.js` caches the built files; bump its `CACHE` name when its caching strategy changes.

## Project structure

```
src/
  core/        music model, seeded random numbers, playback, tuner and progress/badge rules: no I/O, no UI
  rules/       rules engine: pure functions from an exercise to violations
    tonal/     the tonal setting (Dubois), with its modulation and mixed-species rules
    canon/     the canon rules (tonal setting only)
    fixtures/  Fux's examples used as test data
  generator/   cantus firmus generation and the solvers (run in a Web Worker in the app)
  ear/         ear training: exercise generators, answer checkers and famous melodies
  app/         UI: screens, notation editor, audio (Tone.js), notation (VexFlow), storage, themes, medals
    theory/    texts and examples of the "?" help pages
    assets/    fonts and the cloud pictures
scripts/       Python scripts that generate src/ear/chorales.ts, src/ear/lieder.ts, the cloud picture and the icons
public/        web app manifest, service worker, icons
CLAUDE.md      architecture, decisions and glossary (Italian to code names)
```

The layers are kept separate: `core/` does not depend on anything else, `rules/` depends only on `core/`, `generator/` depends on `core/` and `rules/`, `ear/` depends on `core/` and not on `rules/`, and `app/` uses all of them. `src/ear/chorales.ts` and `src/ear/lieder.ts` are generated: do not edit them by hand.

## Progress and badges

Exercises are recorded at their first check, and corrections are not recorded; interval answers are recorded each time, and a solfeggio rhythm at its first run. The progress screen charts the results (`src/core/progress.ts`, storage in `src/app/progressStore.ts`).

Badges (`src/core/badges.ts`, storage in `src/app/badgeStore.ts`) are earned by streaks: exercises without errors (counterpoint by species and number of voices, Armonia, dictation), intervals answered right in a row, days of practice in a row, and time spent with each theme. The "Ad Parnassum" badge sums the counterpoint badges. Badges are stored under `counterpoint-trainer.badges` and are kept when the progress is deleted. The medals are drawn in code (`src/app/medal.ts`). The screen is at `#badges`; `#badges&preview` shows every badge as earned, for looking at the artwork, and works only in development builds.

## Rules and scoring

Each violation is an **error** (a hard rule, such as parallel fifths), a **suggestion** (a stylistic issue) or a **remark** (a choice that is tolerated, explained so that the user learns from it; it never changes the score). `scoreExercise` turns the violations into a score out of 100 and a pass/fail result (pass mark 60). Every error counts, while a suggestion of one kind is charged only once in a bar, however many notes show it; all of them are still listed. Armonia has its own `scoreHarmony`, with the same rule over its written bars.

The "?" help pages in the app list the rules in the same groups: what the editor sets up, errors, suggestions and remarks.

The list of rules, the split between errors and suggestions, and the score weights are decided by the project owner. They are described in `CLAUDE.md` and in the comments of `src/rules/score.ts`. The cantus firmus rules (`checkCantusFirmus`, in `src/rules/cantusFirmus.ts`, modal only; `checkCantusFirmusIn` takes the setting) use the same split.

The modal setting follows Fux. The tonal setting follows Dubois: `docs/dubois-rules-sheet.md` gives each rule and its class, and the shared tonal rules are in `src/rules/tonal/dubois.ts`. `checkExercise` takes the setting as its second argument (`checkExercise(exercise, 'tonal')`; the default is `'modal'`).

Test fixtures are transcribed from the Latin first edition of Fux (IMSLP 286170), with page references.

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

`checkExercise` throws `UnsupportedExerciseError` when no rule book covers the exercise (`ruleBookFor` returns nothing, for example a modal exercise with more than one voice outside the first species). A canon is checked with the tonal setting only. A cantus firmus on its own is checked with `checkCantusFirmus`.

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

## Language

Code, comments and documentation are in English. The app has two languages, Italian (the reference) and English, chosen in the settings. Its texts are in `src/app/strings.italian.ts` and `src/app/strings.en.ts`, which must have the same shape. Rule explanations are in `src/rules/messages.it.ts` and `src/rules/messages.en.ts`, and theory texts in `src/app/theory/`.
