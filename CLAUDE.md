# Counterpoint Trainer

The app is called **Tactus** for now (owner's choice, may change later; it was Azoth, then Remì). It is the display name only
(`appName` in `src/app/strings.it.ts` and the page title in `index.html`); the project, package and
storage key names keep "counterpoint-trainer" so saved settings are not lost if the name changes.

Mobile app for learning species counterpoint following Fux (*Gradus ad Parnassum*).
Sections: exercises with automatic correction, random/curated cantus firmus, theory (opened
from inside the exercises with a "?" button), ear training.

## Commands
```sh
npm run dev          # Vite dev server
npm run build        # production build into dist/ (CI also runs typecheck first)
npm run preview      # serve the built app
npm run typecheck    # tsc --noEmit (strict); no linter is configured
npm test             # Vitest, whole suite once (uses --pool=vmForks)
npm run test:watch   # watch mode
npx vitest run --pool=vmForks src/rules/species2.test.ts            # one file
npx vitest run --pool=vmForks -t "unison" src/rules/species2.test.ts # one test by name
```
- Tests sit next to the code (`*.test.ts`); the solver tests are slow (`testTimeout` 30 s in
  `vite.config.ts`), so run a single file while iterating.
- `scripts/*.py` (chorale/lieder extraction, cloud image, PNG app icons) generate files in `src/ear/`,
  `src/app/assets/` and `public/`; the generated `src/ear/chorales.ts` and `lieder.ts` must not be edited by hand.
- `README.md` is out of date (it says the UI does not exist); this file is the reference.

## Language conventions
- Code, comments, commit messages, docs: **English**.
- The app UI and theory content: Italian first, structured for i18n later.

## Tech stack (decided)
- TypeScript everywhere, strict mode.
- Rules engine: pure TypeScript, no UI or platform dependencies.
- Mobile shell: Capacitor (web app in a native wrapper).
- Notation rendering: VexFlow (rendering only; owner's choice).
- Notation input: custom, constrained editor (NOT a general-purpose score editor).
- Audio: Tone.js.
- Tests: Vitest.

## Architecture
Five strictly separated layers:
1. `core/` — music model (Pitch, Interval, Note, Voice, Exercise) and the seeded
   random generator. No I/O, no UI.
2. `rules/` — rules engine. Each rule is a pure function:
   `(exercise) => Violation[]`, where a Violation has position, rule id and an explanation.
3. `generator/` — cantus firmus generation and the solver. Uses `core/` and
   `rules/`; never re-implements a rule.
4. `ear/` — ear training: exercise generators and answer checkers. Reuses `core/`
   (and the seeded random generator); does not depend on `rules/`.
5. `app/` — UI, notation editor, audio, progress storage.

Key principle: **the same rules engine is used for checking user answers AND for
generating cantus firmus.** Never duplicate rules between checker and generator.

## Requirements
- Species 1 first (two voices), then species 2–5, then three/four voices.
- Correction distinguishes **errors** (hard rule violations, e.g. parallel fifths/octaves)
  from **suggestions** (stylistic issues). Avoid false errors.
- A third kind of finding, the **remark** (owner's idea): neither an error, nor a
  suggestion, nor plainly correct. It tells the user what Fux thought of a choice he
  accepts or comments on (e.g. two fifths saved by a leap), so the user learns. A remark
  never changes the score.
- Feedback must show *where* and *why* an exercise is wrong.
- **Score**: every completed exercise gets a score out of 100 and a passed / not passed
  outcome. An exercise without errors can still score low (or fail) if it sounds bad:
  e.g. few imperfect consonances, little contrary motion, many suggestions.
  Weights and the pass threshold are the project owner's decision. Decided:
  pass mark 60; one error alone passes, one error + one suggestion or two errors
  do not (error −38, suggestion −4); imperfect consonances below 50% and contrary
  motion below 40% cost up to −15 each, in proportion. See `src/rules/score.ts`.
- Cantus firmus sources:
  - examples from Fux;
  - chorale melodies (simplified if necessary);
  - randomly generated.
- Every exercise has a `source` field (author, work, or "generated"),
  displayed in small text in the UI.
- Tonality: exercises are written either in one of Fux's six modes (on its natural
  final or transposed) or in a major/minor key. Both are supported everywhere,
  including generation.
- Random generation: constraint-based with backtracking, reproducible via a **seed**.
  Parameters: tonality (any mode or key, on any tonic/final), length (8–14 notes).
- Cantus firmus rules, decided by the owner (Fux states none; his six are the reference):
  - errors: start and end on the tonic; end 2→1, or 7→1 with the raised leading tone
    (not in Phrygian); only diatonic notes (in minor/modes the raised leading tone only
    before the final); the counterpoint's forbidden leaps; no repeated notes; range at
    most an octave;
  - suggestions: the counterpoint's melodic suggestions (leap recovery, consecutive
    leaps, outlined tritone, single high point) and at most a third of the moves as leaps;
  - a generated cantus firmus has no errors and no suggestions.
- Solver (two voices): finds a valid counterpoint over a cantus firmus (to reject unsolvable
  cantus firmus and to show an example solution). Species 1: `src/generator/solver.ts`; species 2, 3 and 4: `src/generator/solver2.ts`; species 5: `src/generator/solver5.ts` (draws a rhythm per bar, then searches pitches).
  It looks for a solution with no suggestions first (budgeted), then for one with no
  errors (exhaustive). Every generated cantus firmus has a first-species solution both
  above and below.

## Work order and playback (owner's decisions)
- Counterpoint section first (species 2-5, then 3-4 voices, then the app for it);
  the ear training section comes after it. The famous-melodies scores will be provided
  by the owner when the counterpoint section is done.
- Playback in the counterpoint section: the user can play an exercise both when it is
  completed and while working on it (the notes entered so far, with or without the
  cantus firmus). Keep it light: synthesized sound, no sample files. The pure part
  (voices -> timed notes, ties merged, rests silent) lives in `core/playback.ts`; only
  the sound itself (Tone.js) is in `app/`.
- Repeated notes (owner's idea, for every kind of exercise now and later): when a voice plays the same pitch twice in a row
  with no silence between, the first note is cut short by a small gap (a "breath", `REPEAT_GAP_SECONDS` = 0.07 s, at most 30%
  of the note) so the two can be told apart. It is done in `toSeconds` (`core/playback.ts`), the one place every playback
  goes through, so counterpoint, ear training and any later section (composition, harmony) get it without extra work. Tied
  notes are one sound and are not affected; the notes of a chord or of different voices neither.
- Audio level (owner reported distortion with two voices): every voice peaks at full level, so voices
  plus the tails of earlier notes used to add up to 1.6-3.6 times the maximum (clipping). The synth now
  has per-waveform headroom (`HEADROOM_DB` in `core/soundSettings.ts`) and a limiter before the output
  (`app/audio.ts`); measured offline with two voices at 72 and 200 bpm: peak at most 0.9, no clipped
  samples. Check three and four voices by ear when the editor supports them.
- Sound settings (owner's request): a settings screen where the user changes the sound of two oscillators, with a few presets and a "play test note"
  button. Each oscillator has a waveform (sine, triangle, square, sawtooth, pulse, PWM; icons in `icons.ts`) and an envelope (attack, decay,
  sustain, release). The second one (owner's request, "Oscillatore 2") is switched on or off (off by default, so one oscillator is the usual case),
  has its own waveform and envelope, a pitch offset against the first: whole semitones (-21..+21, a thirteenth above or below, `MAX_SEMITONES`, default 0) plus a fine offset in cents (-100..+100, one semitone, `MAX_CENTS`, default 0; owner asked for a Hz variation, cents are the same idea and keep the interval constant across the range), both as tempo-style number boxes with - / + buttons (`src/app/stepper.ts`)
  and a volume 0..1; it is a second polyphonic synth triggered at `frequency x 2^(semitones/12)` (`applySound` in `app/audio.ts` gives a `Sound`
  with `play`), so it costs one more oscillator per note only while on. The supersaw (7 oscillators per note) and the "Organ" preset were
  removed at the owner's request; old saved settings with the supersaw load as a sawtooth, and settings saved before the second oscillator
  existed load with it off (`parseSoundSettings`).  In the settings the two oscillators are cards with bookmarks "1" and "2" (owner's request; pressing a bookmark brings that card to the front; a dot on "2" shows it is on).
  The second oscillator has "On" / "Off" as text buttons; Off leaves its settings on the page, dimmed and locked (`inert`), so the card keeps its size. The presets (soft, pluck, pure) are to be reconsidered now that there are two oscillators
  (owner: "not amazing"). Headroom: per-waveform `HEADROOM_DB`, minus `TWO_OSCILLATORS_DB` (6 dB) on both when the second is on, plus the
  second's volume in dB, and the limiter before the output (check by ear with four voices). `pulse` is Tone's pulse with width 0.3, `pwm` its
  pulse-width modulation at 0.6 Hz.
  Settings are saved with the progress storage and apply to counterpoint playback and
  to ear training (this is the "timbre" option listed there). The settings model and its
  validation (ranges: times in seconds, sustain 0-1) are pure and live outside `app/`,
  so they can be tested; only applying them to the synth is in `app/`.

## UI specifications (owner's requests)
  Update (owner's request, supersedes what is said above about "two oscillators"/"the second"): there are FOUR oscillators (`OSCILLATOR_COUNT`, `oscillators` list in `SoundSettings`,
  `core/soundSettings.ts`), all with the same card: On/Off (at least one stays on; the last one on cannot be switched off), semitones (-21..+21) and cents (-100..+100) as - / + number boxes
  (`stepper.ts`), volume, waveform as a custom dropdown with the wave icons (a native select cannot show them), and the envelope. Pitch offsets are against the written note.
  Only the first is on in the presets. Headroom: per-waveform `HEADROOM_DB` plus `overlapDb(count)` (0, -6, -9, -9 dB for 1, 2, 3, 4 oscillators on) plus the oscillator's own volume in dB, and the limiter;
  check four on at once by ear (CPU: one more polyphonic synth per oscillator, only the ones on are triggered). Old saves (a first oscillator at the top with `second` beside it) load as oscillators 1 and 2.
- Themes (settings screen, saved with the progress storage; colours as CSS variables so
  a theme is just a set of values):
  - light (default, shown as "Paper"): beige, a gradient from a darker bottom (`#dcc7a0`) to a lighter top
    (`#f6eedc`), made to look like old paper: a fine grain on the page and the cards, a
    soft vignette, and random "dirt" (specks, mostly near the edges, and faint stains), generated
    by code (`src/app/paper.ts`, pure and seeded, drawn by `src/app/decor.ts`);
  - dark (shown as "Night"): blue, an elegant dark mode, a gradient from a darker bottom (`#04090f`) to a
    lighter top (`#070e1c`, very subtle) and small light dots like stars, some of them twinkling, and six bright stars (bigger, with a halo and a very faint blue, red, yellow or pink hue, `brightStarLayout`; owner's request) (`src/app/stars.ts`,
    pure and seeded);
  - The Trippy theme (below) was hidden before the first public upload and is offered again (owner's request; `HIDDEN_THEMES` in `theme.ts` is empty, add a theme there to hide it). It now moves slowly, like a liquid rainbow (owner's request): the colours flow out of the spiral centres (one rainbow cycle in about 25 s, `FLOW_SPEED` in `tiedye.ts`) and the folds sway; 16 "sticks" (`TieDyeDrag`: 4 points of their own, not the spiral centres, with 4 lines each) drag the colour outward along lines of random direction and length, and darken it (`STREAK_DARKNESS`), like a stick through liquid colour (owner's idea), less saturated at the owner's request (`BASE_SATURATION` in `tiedye.ts`, 0.68, was 0.85), the pale pleat lines that radiated from the centres were removed (owner's request), and where the centres' hues cancel (the cause of the little squares) the colour is softened and paled; `decor.ts` paints an 80 x 136 canvas with `tieDyeColor` 12 times a second, stretched by CSS (a shader version at 360 x 612, `tiedyeGl.ts`, was tried and dropped: laggy, and the squares stayed where spirals meet or end; the low resolution looks smoother). Only while the page is visible; one still picture when the system asks for reduced motion.
  - Wood (shown as "Legno" / "Wood", owner's request): dark oak, one continuous surface of wood grain (no tiles or seams: the owner first saw a parquet and asked for just the
    grain), the grain running down the page: rings bent by noise into long arches, fibres, pores, a slow change of tone; pure and seeded (`src/app/wood.ts`), painted once by `decor.ts`
    on a canvas the size of the screen, slightly out of focus (`filter: blur(1.3px)`, owner's request: less than the clouds and the tie-dye, the grain stays readable); warm light text, amber accent.
  - Dracula (shown as "Dracula", owner's request): near-black with a hint of red (`#140809`), blood red accent (`#c8202f`), a faint red glow low on the page and dark edges (CSS only).
  - dreamy (shown as "Dreamy"; was "special", old saved settings are migrated): light dreamy pink, a gradient from `#d6a9c4` at the bottom to `#ebcade` at the top
    (owner's hues), with small realistic white clouds in the sky (thirteen cloud pictures, `src/app/assets/cloud1.webp` ... `cloud13.webp`, all on one 640 x 400 canvas, drawn by code with `scripts/makeCloud.py` (owner's wish: no outside picture, so the app can be used commercially; the owner's CC BY 4.0 pictures were tried and dropped): eight single cumulus clouds with a random outline and five cloud banks that are sums of three or four of them, picked at random by the layout. Built like a real cumulus: a body of big spheres under a random skyline, each sphere growing smaller ones on its upper and outer side, four levels deep, drawn with a depth buffer so every billow has its own lit face (light from the upper left) and a crease between neighbours (ambient occlusion), the picture bent by noise so it is organic, the underside ragged and not flat (owner's request), the edge eroded into wisps; white tops, lilac-grey undersides; the owner picked this look from two test clouds, rejecting loose separate pieces and the see-through 'diffuse' variant; a flat vector cloud was rejected earlier, the owner wants them realistic). The sky is cut into 3 horizontal sections (owner's idea; first 7 sections, then 3 with sizes not far apart and bigger clouds): clouds high up are a little bigger on average (mean width 46% of the screen) than those near the bottom (34%), each section's mean varied by 10% for every sky, and a section may have no cloud (each cloud picks its section at random; with bigger clouds about 8-9 fit on a screen without touching); within that they are scattered at random
    (new sky at every start, `src/app/clouds.ts`, pure and seeded): random positions, sizes
    (some a bit bigger, about one in five 1.5 times bigger than the usual largest) and mirroring, never touching, not in rows. They are drawn behind
    the content, so cards and buttons hide the part of a cloud under them. The clouds are softened by a CSS layer (`filter: blur(2.4px)` and a faint white haze, `#decor img`; owner's request, dreamy) and are decorative only:
    fixed, not animated; it must not slow the app or hide the notation.
- Notation colours (owner's request): everything drawn on the staff uses the theme's text colour, stems, flags,
  beams and the short ledger lines of notes outside the staff included (VexFlow draws these in black unless told
  otherwise, which cannot be seen on Night); ledger lines are a little thicker (1.5) so the note's position can
  be read. A note with a finding keeps its finding colour.
- Names in the settings screen (owner's request): the waveforms are shown in English (Sine, Triangle, Square,
  Sawtooth, Supersaw) and the themes by one word (Paper, Night, Dreamy), without colours in brackets.
- Home page: seven choices: counterpoint training, harmony (Armonia), ear training, rhythmic solfeggio, tools ("Strumenti" / "Tools": metronome and tuner, `screens/toolsMenu.ts`, owner's request; the `#metronome` and `#tuner` deep links still open them directly), progress, settings. More entries
  may be added later. There is no separate "theory" entry: theory is reached from inside
  an exercise (see below).
- Counterpoint flow: the user picks "counterpoint training", then the species and the
  number of voices, then enters the exercise.
- The check button is "Correggi" in Italian (owner's choice, was "Verifica"; "Check" in English). This file still says "Verifica" in older notes: it is the same button.
- Note editor (counterpoint, two voices, species 1-5; `src/app/editor/`, pure model + tap hit-testing, and
  `src/app/screens/exercise.ts`; decided by Claude on the owner's delegation, to be reviewed). It is
  constrained, not a score editor: the species fixes the rhythm, so each bar is a row of empty **cells**
  (dashed circles on the staff) that the user fills.
  - Tap the staff of the counterpoint: the note goes in the nearest cell at the tapped line or space,
    spelled as the mode or key does (B natural in Dorian on D, B flat in Dorian on G); tapping the same
    pitch of an existing note only selects it (in species 5 a tap on any existing note or rest only selects
    it, owner's request: change it with the toolbar, or clear it first). A cursor shows the selected cell; a short sound plays
    the note placed.
  - Toolbar: up/down by step, sharp / natural / flat (sharp and flat switch between the sign and the
    mode's own note, for the raised leading tone), rest, tie, clear, undo. Up, down and undo are icons (owner's request:
    an up arrow, a down arrow and the curved arrow that turns back, `arrowUp`, `arrowDown`, `undo` in `icons.ts`), with the
    Italian word as `aria-label` and tooltip; the same in the melodic dictation.
  - Rests only in the very first cell (species 2-5, a minim or crotchet rest). Ties only in species 4 and
    5, from the second minim of a bar to the first minim of the next, never into the last bar; the next
    note takes the same pitch and the tied notes move together; a tie can never end on a different pitch.
  - Species 5 (owner's request, decided with the owner): the user chooses the note values, not a rhythm for
    the bar. A palette of semibreve, minim, crotchet and quaver, drawn as note icons (`noteMinim`, `noteCrotchet`, `noteQuaver` and `semibreve` in `icons.ts`; the name is the tooltip; owner's request), sets the value of the next note; a bar starts as
    one empty cell, and the time left after each note becomes new empty cells (dashed circles); the cursor goes
    on to the next empty one. Choosing a value while a note or rest is selected changes it (shorter frees time,
    longer silently overwrites what follows, undo restores; a tied note must be untied first). The editor blocks
    what species 5 does not allow: a value is greyed out when no florid pattern can still be completed with it
    (e.g. a quaver only at the second or fourth crotchet, a semibreve only in the last bar). Rests only as the
    very first event (minim or crotchet); a tie from a weak-half minim makes the minim in the empty next bar.
    The pure bar-filling logic is `src/app/editor/metre.ts` (no species in it, to be reused by possible
    future editors, see "Future ideas"); the patterns, rest and tie predicates are `floridPatternsFor`,
    `floridRestAllowed` and `floridTieAllowed` in `src/rules/species5.ts`, which the rule `species5Rhythm`
    and the editor both use. Species 1-4 have a fixed rhythm (no palette); the last bar is a semibreve.
  - Sheet view (owner's request, after trying the app on a phone: the wrapped staves were too tall and changing a note
    needed too much scrolling down): the setting "Mostra spartito" in the settings screen (`AppSettings.sheetView`):
    "Scorri" (default: all the bars on one system at their natural width, at least 64 px, the sheet scrolls sideways, as in
    the solfeggio; `layout: 'scroll'` in `notation/render.ts`) or "Mostra intero" (the wrapped sheet as it was). It applies to the
    counterpoint exercise and the melodic dictation, not to the theory examples. The editor's overlay (empty cells, cursor) is
    inside the scrolling element (`view.mount(overlay)`) so it moves with the notes, the scroll position survives a redraw,
    and the selected cell is scrolled into view (`view.reveal`). Clef and key signature scroll away with the first bar (not
    kept in view). A redraw that was asked for while the screen was hidden (the settings on top of it) is made when it is seen
    again (`stale` in `notation/view.ts`; before, a theme change made while hidden was lost).
  - Loader (owner's request: with more voices the page took so long to open that it looked broken): the searches of
    the generator (a cantus firmus that can be completed, a solution) run in a Web Worker (`app/solverWorker.ts`, client
    `app/solverClient.ts`; the plain jobs are in `generator/jobs.ts`, `app/solverJobs.ts` adds the theory examples), so the
    page stays alive. The exercise screen shows a spinner with a text over the page below the header after 150 ms
    (`runSlow` in `screens/exercise.ts`); the page below is `inert` while the work runs (nothing else can be started), the
    header (back, settings, "?") is not. A solution search has an "Annulla" button (the worker is ended and a new one
    starts at the next job); leaving the screen also ends it. Work with two voices (cantus firmus, completability) is quick
    and runs on the page; without Worker support everything does. A new exercise starts with a cantus firmus generated at
    once, and with more voices it is replaced as soon as the worker has one that can be completed. The "?" page does the same
    for its solver-built examples (a spinner card, then the example).
  - Why it was slow (measured, three and four voices): 90% of the time of a search is the rules, re-run on the whole
    exercise written so far for every candidate chord (about 0.8 ms each, 16,000 of them for one search), and "can this
    cantus firmus be completed?" used to run the whole solver, with its rounds that look for a counterpoint with no suggestions
    first, only to get a yes or no. Now `hasMultiSolution` asks only for a counterpoint without errors (`errorsOnly` in
    `solveMulti`: seconds became tens or hundreds of milliseconds, same answers on every case tried), and `solveMulti` gives
    up at once when no pair of chords of the last two bars can close and make the cadence (`cadenceReachable`: e.g. four voices
    with the cantus firmus in the bass often cannot; they took 15-25 s to fail, now 0.1 s). Not done: the search itself
    would need the rules to be checked incrementally (only the new bar) instead of on the whole prefix; that touches every
    rule, so it needs the owner's go-ahead.
  - Every exercise offered has a solution (owner's rule: longer waiting is fine, but "Mostra una soluzione" must never say
    there is none). Cause of the old "no solution found": with four voices only one cantus firmus in two to six can be
    completed (it depends on the mode and on where the cantus firmus is), and `newCantus` stopped after eight tries and
    returned the last one anyway. Now: `completable` (`generator/jobs.ts`) asks the real question, whether the solver can
    write the chosen species with the chosen active voice (`hasMultiSpeciesSolution`, which runs `fastSolution`), `newCantus`
    tries up to 80 seeds (each check has a 20 s limit and counts as a failure after it), and `solveMultiSpecies` falls back to
    `fastSolution` when its quality search (no suggestions if possible, 15 s limit via `deadline`) finds nothing. The fast
    solution is plain: the first skeleton without errors, and in species 2, 3 and 5 the active voice repeats the note of each
    chord (always consonant, never a leap; it has suggestions for the repeated notes); species 4 is written from the chords
    as always. Checked on 72 exercises (species 2-5, three and four voices, the cantus firmus in different voices): all had a
    solution. Waiting times: usually a few seconds; the worst seen were about 50 s to prepare a cantus firmus and 35 s for a
    solution (four voices, cantus firmus in the second voice).
  - Listening: "all" (with the cantus firmus) or "counterpoint only", at 72 quarter notes per minute,
    also while the exercise is incomplete (empty cells are silent); a stop button.
  - "Verifica" is enabled only when every cell is filled. It shows the score out of 100, passed or not,
    and every finding in Italian (errors, suggestions, remarks) with its bar; the notes involved are
    coloured by their worst finding. Any edit clears the result.
  - Three and four voices (first species only): the setup has "Voci" and, with more than two voices, "Il
    canto fermo è nella voce" (superiore/centrale/inferiore, or soprano/contralto/tenore/basso). The user
    writes every other voice on its own staff (tap the staff of the voice; treble clef for the upper half,
    bass for the lower half). Choosing three/four voices sets the species to 1, choosing another species
    sets two voices. A generated cantus firmus is only kept if the solver can complete it in that
    arrangement (up to 8 seeds are tried). "Counterpoint only" plays all the voices but the cantus firmus.
    Checking uses `rules/multivoice.ts`.
  - Saving the work in progress (owner's request): every change is saved at once (`src/app/work.ts`, key
    `counterpoint-trainer.work`, format in `src/app/editor/serialize.ts`, read strictly: a damaged slot is
    dropped, never a crash). There is one slot for each species and number of voices, so going back to a menu
    entry (or switching species/voices in the setup, which no longer asks to confirm) brings back what was
    there, with its cantus firmus; changing tonality, length, position or the cantus firmus still asks before
    discarding. The undo history and the selection are not saved.
  - "Mostra una soluzione": writes a solution of the solver (any species, two to four voices; a new one each
    time) into the exercise with no confirmation (owner dislikes pop-ups; undo brings the work back; same for "Mostra la risposta" in the dictation). While the solution is
    on the page "Verifica" is disabled (owner's request) and a note says so; undoing back to before the
    solution enables it again. The lock is not saved: after a restart the solution counts as the user's work.
    While it is on the page the sheet is locked (owner's request; also for the harmony solution and the dictation answer): taps on the staff do nothing,
    the toolbar and the value palette are disabled except "Annulla", a faint layer lies over the sheet (`.sheet-veil`, `src/app/solutionVeil.ts`) and the
    notes of the solution are drawn in the accent colour; undo gives the user's work back.
    The button reads "Mostra soluzione" (dictation: "Mostra risposta"; owner's request, not "una soluzione") and, while the solution is on the page, "Nascondi soluzione" ("Nascondi risposta"): it does the same as "Annulla".
  - Score explanation: an exercise without errors or suggestions can still score below 100, because the
    shares of imperfect consonances (target 50%) and contrary motion (target 40%) lose points in proportion
    (e.g. 47% and 38% give 98). The result shows these lost points ("Punti persi") when there are any.
  - Setup of the cantus firmus (owner's request): two settings, "Modo" (the six modes; Ionio is major and
    Eolio is minor: the rules treat a key and the mode of the same scale alike, so no separate major/minor
    entries) and "Tonalità" (the tonic / final: C D E F G A B, B♭ E♭ A♭ F♯ C♯, no D♭ (owner prefers C♯) and no G♯ (owner prefers A♭); only those whose
    scale needs no double accidentals (at most 7 accidentals: a few modes on C♯, F♯ do need doubles and are left out, double accidentals are not supported by the pitch model or the notation); `src/app/tonalityChoice.ts`). So A minor is
    "Eolio" on La. A saved exercise written in a key is shown as the matching mode. A new exercise starts with a random mode and tonic,
    favouring the common modes (major, minor, Dorian...) and the tonics with fewer accidentals; a saved
    exercise comes back as it was, but only if something was written in it: an empty exercise is made again
    (new mode, tonic and cantus firmus) every time the screen is opened (owner's request). The "Nuovo canto fermo" button also picks a new random mode and tonic (owner's request); changing the mode, tonic or length by hand keeps the others.
  - The "?" help for three and four voices has its own text and a solver-built example
    (`THEORY_MULTI_IT`).
  - Species 2 in three and four voices (built, rules to be reviewed by the owner): one active voice moves in
    minims, the other voices being written are in semibreves (Fux's model); the setup has "La voce che segue la
    specie" (any voice but the cantus firmus). The editor keeps `active` in its state (saved with the work;
    older saves default to the first written voice); rests and ties only in the active voice; the only tie
    is from the weak half of the third-last bar into the penultimate bar (Fux p. 96). A cantus firmus is
    only kept if the species can be written over it with the chosen voices (`hasMultiSpeciesSolution`, up to 80 seeds, see
    "Every exercise offered has a solution"). A solution takes about 0.3-10 s (up to 35 s with four voices). The "?" help has its own text and a solver-built example
    (`THEORY_MULTI_SPECIES2_IT`).
  - Species 3 in three and four voices (built the same way, rules to be reviewed): the active voice moves in
    four crotchets (a crotchet rest may open it; no ties), the cadence note of the penultimate bar is its last
    crotchet; its pair rules are those of species 3 (dissonance on beats 2-4 only as passing notes or the
    cambiata, fifths/octaves on consecutive downbeats a remark); the solver writes consonant crotchets over the
    skeleton, so a solution usually has a few suggestions. Help text: `THEORY_MULTI_SPECIES3_IT`.
  - Species 4 in three and four voices (built, rules to be reviewed): the active voice syncopates (a minim rest
    may open it; the weak half is tied over the barline, never into the last bar); the chord of a bar is the
    note struck on the weak half (the first sounding note in bar 1), "retardatione sublata"; pair rules are
    those of species 4 (a held dissonance must be a second, fourth or seventh, resolved by a step down; a
    perfect fourth between two upper voices counts as a consonance there too; parallels are tested on the weak
    halves). The solver searches the chords with an extra condition (`accept` in `solveMulti`): the held note
    must be consonant with the other voices of the next bar, or resolved by a step down onto the chord note.
    A solution takes a few seconds to 35 s (the chord search is the slow part; it runs in the worker, with a cancel button). Help text `THEORY_MULTI_SPECIES4_IT`.
  - Species 5 in three and four voices (built, rules to be reviewed): the active voice is florid as in two
    voices (the user chooses the note values on its staff; the other voices are semibreves; the palette acts
    on the active voice only); the chord of a bar is its first struck note (in the penultimate bar its last
    note, the cadence); pair rules are those of species 5. The solver draws a figure per bar (no ties, no
    rests, no limping crotchets, never the same figure twice in a row) and fills it with notes consonant with
    all the other voices, so its solutions have no errors but many suggestions (repeated notes, leaps).
    Help text `THEORY_MULTI_SPECIES5_IT`.
  - Species 2-5 in three and four voices are all built now; none of them is validated against Fux's own
    three- and four-part examples (the printed figures were not decoded), only against own cases and solver output.
- Counterpoint menu (built): the five species, each with "two voices" available and "three voices" /
  "four voices" available for every species. Picking a species opens the exercise with that species selected.
- Playback tempo (owner's request): every playback (exercises now, ear training later) uses a tempo in
  quarter notes per minute (bpm), 30-240, default 72, with a number box and - / + buttons that change it by 1, the row centred and with no unit text under it (owner's request; a bigger change is written in the box)
  (`src/app/tempoControl.ts`) on the exercise screen and in the settings; it is saved with the settings.
  The value and its validation are pure (`clampTempo` in `core/playback.ts`).
- Tuning (owner's request): the settings screen has "Intonazione", the frequency of A4 in Hz, 400-480, default 440, number box with
  - / + and a reset (`src/app/tuningControl.ts`, pure part `core/tuning.ts`); saved with the settings (`AppSettings.tuning`) and applied
  to every playback in `app/audio.ts` (`setTuning`, `frequencyOf`).
- Tempo of a new melody (owner's rule): every new dictation melody, generated or famous, sets the tempo by its note values
  (`suggestedTempo` in `ear/dictation.ts`): 60 bpm with sixteenth notes, 120 with only crotchets and longer notes, 90 in between
  (quavers, no sixteenths; Claude's choice for the gap in the rule). The user can then change it.
- Dictation setup and "Nuova melodia" (owner's request): a generated melody comes in a new random mode and tonic and the setup shows them;
  a famous melody shows its own mode and tonic in the setup, with the two choices disabled.
- Clefs and register with three or four voices (owner's request): the clef follows the voice's place (soprano and alto treble, tenor and bass bass), the cantus firmus included; the cantus firmus is moved by whole octaves to the register of its voice (`placeCantus` in `editor/model.ts`), so one in the bass is low, written in the bass clef at the bottom.
- No confirmations (owner dislikes pop-ups): no setup change, new melody, new cantus firmus, solution or answer asks to confirm; undo and the saved work slots are the safety net.
- Settings from the exercise (owner's idea): a gear button next to the "?" opens the settings screen on top
  of the exercise (the same screen stack), so the user can change sound, tempo or theme and come back with
  the exercise untouched. The tempo box of the exercise follows changes made there. The exercise's own
  setup (species, cantus firmus) stays on the exercise page.
- Theory help (owner's idea, replaces the theory section of the home page): a "?" button at
  the top of the exercise screen opens the rules of the selected species (and number of
  voices) with examples. Whether it is a pop-up or a separate page is left to Claude
  (a full-screen overlay on the exercise screen is the likely choice on a phone). The
  examples can be rendered with the same notation component as the exercises, and the rule
  text comes from the decisions recorded in this file, in Italian first. Closing it must
  return to the exercise exactly as it was: the notes already entered, the selection and
  the playback settings stay untouched, so the exercise screen is only covered, never
  unmounted or reset. The same "?" idea can serve other sections later (e.g. ear training).
  Built as a full-screen page on the screen stack (`src/app/screens/theory.ts`; the text is in
  `src/app/theory/content.it.ts`, to be kept in step with the rules decided in this file): the
  rules of the species by topic, Fux's own examples drawn with the notation component (species
  1-4; species 5 has one built by the solver, as no Fux example was validated; the first species
  also shows a pupil mistake with the wrong notes in red), and how the score works. First species in three and
  four voices has its own page. The exercise screen is hidden below it, with its notes and scroll position kept.

- The "new" buttons (Nuovo canto fermo, Nuova melodia in the dictation and in Armonia, Nuovo ritmo) are at the BOTTOM again (owner's later request): side by side with the solution/answer button, "Nuovo ritmo" under the tap pad; "Correggi" alone below. (They were at the top for a while.) A refresh icon in the header next to the gear was considered and not done (the owner asked whether it would be clear enough).

## Playback controls and playhead (owner's request, built)
- Counterpoint exercise, Armonia and melodic dictation have play / pause / stop as icon buttons (`transportButton` in `src/app/player.ts`;
  `play` = filled triangle for "all", `playPart` = outlined triangle with the lower half filled for "only part": counterpoint, written voices,
  my notes; `pause`, `stop`; the text is the tooltip and `aria-label`). Pause remembers the place as a share of the whole music; the next press of the
  same play button resumes from there (another button, or a finished playback, starts from the beginning); stop forgets it.
  `playNotes(..., fromSeconds)` and `playbackPosition()` in `audio.ts`.
- Playhead: a thin translucent line (`.playhead`, accent colour, opacity 0.55) inside the sheet's overlay, drawn by a `requestAnimationFrame` loop in the
  player; the pure part (time -> x, per system, `systemBox`) is `notation/playhead.ts`. In the scrolling sheet it is followed (`view.follow`). Not
  in the intervals, solfeggio and metronome screens (they have no score of this kind, solfeggio has its own moving position).

## Tuner (owner's request, built: "Accordatore")
- Home entry "Accordatore" with a tuning-fork icon (`fork`), `src/app/screens/tuner.ts`, `#tuner` deep link. It listens through the microphone (only after a tap on
  "Avvia"; nothing is recorded, the samples go straight to the detector; the browser's echo cancellation, noise suppression and automatic gain are off because they
  change the pitch; `src/app/microphone.ts`), finds the note and shows its name and octave, the frequency heard and the exact frequency of the note, and a needle on an
  arc (-50..+50 cents, a green zone at +-5 cents, "intonata" when inside). The reference is the A4 of the settings ("Intonazione"), so with 432 Hz every note follows it (checked:
  a 440 Hz tone with A4 = 432 reads A4, +32 cents, sharp). The app's own playback is stopped when the tuner starts, and the microphone is released when the page is left or hidden.
- Pitch detection is pure, in `src/core/tuner.ts` (tested with synthesized tones from 55 Hz to 1 kHz, 44.1 and 48 kHz, harmonics, noise, silence): the YIN method on 2048
  samples about 30 times a second (about 1 ms each, so it is light), a median smoother (`createSmoother`) that holds the last note for a moment on silence and follows a real
  change at once, readings with clarity under 0.85 ignored. Low notes (below about 45 Hz) and noisy rooms are the limits of a phone microphone.
- "Colori" (owner's idea, off by default; `AppSettings.tuner`: `colors`, `noteColors` as twelve `#rrggbb`, first a hue wheel): the background of the instrument (the box, not the whole
  screen) takes the colour chosen for the note heard (twelve colour pickers on the page, "Ripristina i colori"), the text turns black or white for contrast (`textOn`).
- The tuner needs a secure context for the microphone (https, localhost or the Capacitor app): the installed web app from GitHub Pages is https and works offline after the first
  opening, the microphone itself needs no network.

- Sensitivity (owner's request, the tuner only heard loud notes): the silence gate of `detectPitch` is 0.0012 RMS (it was 0.008) and the clarity needed 0.8 (was 0.85); YIN does not depend on the level, so
  only the gate mattered. Automatic gain stays OFF (it was tried: on the owner's phone the tuner then stopped hearing a held note after a few seconds).
- Phone audio bug (owner's report, found on the phone): after the tuner had used the microphone, the app's sound was thin and distorted until the app was restarted (the phone puts the audio in a call-like mode
  and the output stream that existed keeps it). The tuner now builds the whole output again when it stops (`resetAudio` in `app/audio.ts`: disposes the synths, limiters and click players and makes a new Tone/audio
  context). Also, a microphone input that gives only exact zeros for 1.5 s (or whose track ends) is opened again, up to three times in a row, then the page says it stopped responding (`onStalled`).
  Another click source fixed the same day: `applySound` no longer calls `synth.set` when the waveform and envelope are unchanged (it rebuilds the oscillator of every voice, notes still fading out included).
  Clicking with four voices and several oscillators (owner's report, a level problem and not CPU): the attenuation only knew the number of oscillators, not of voices; measured offline, four voices with four
  oscillators peaked at 1.23 with 304 clipped samples, and even a single sine peaked at 0.87 with the limiter working hard. Now all oscillators go through a master gain set by `playNotes` from the number of voices
  (`voiceDb`: 0 dB for one voice, -10 log10(voices) from two: -3 dB for two, -6 dB for four), before the limiter; measured: peaks 0.37-0.62 with four voices and four oscillators (sine, triangle, sawtooth), no clipped sample.
  Popping with one voice and one sine (owner's report, through earphones, like a fire crackling): the rendered signal has no jump between samples at the note changes (checked offline: sine and triangle melody with
  repeated notes), so the pops are buffer underruns of the phone; the audio context is now created with `latencyHint: 'playback'` (a large output buffer, `CONTEXT_OPTIONS` in `app/audio.ts`, also after `resetAudio`),
  which delays the sound a little (the solfeggio takes the real output delay from `getOutputTimestamp`, so its timing does not change). If the delay of the note previews bothers, this is the line to revisit.
  Not verified on a phone yet: the reset after the tuner, and whether the held-note stop is really gone.

## Progress (owner's design, built: "I miei progressi")
- Home entry "I miei progressi" (`src/app/screens/progress.ts`): a time series for each skill (counterpoint with a dropdown for species and voices;
  Armonia; melodic dictation; melodic and harmonic intervals; rhythmic solfeggio), then, **at the end** under the plots, the "Punti deboli" recap, then a
  two-tap "delete my progress" button (no pop-up). Charts are small SVGs drawn by code (no library): a dot per exercise, a line through the mean of each day;
  intervals (one entry per answer) show only the daily mean (the accuracy).
- What is recorded (owner's rules): only the **first** check ("Verifica") of each exercise, **never the corrections**; a solution shown does not matter
  (curiosity is not penalised; "Verifica" stays disabled while a solution is on the page, so the computer's work is never scored); an exercise that is
  skipped is not recorded. Which exercise it is: a fingerprint of its cantus firmus/melody and arrangement (`fingerprintOf`, not of the notes written).
  Interval answers are recorded each time; solfeggio: the first pass of each rhythm on the page (pressing "Suona" again does not count).
  Exercises are not replayed later (too many of them): weak spots are by pattern (rule ids with errors, interval missed, missed/extra taps), and any
  future drill should generate new material aimed at them.
- Code: pure log (parsing, cap 2000 entries, daily means, summaries, weak spots: a rule counts if it went wrong in at least 3 and 15% of the last 30
  exercises of its family; an interval by the same thresholds over the times it was asked, last 120 answers) in `src/core/progress.ts`; storage key `counterpoint-trainer.progress` and the
  recording functions in `src/app/progressStore.ts` (`recordFirstCheck`, `recordAnswer`). Rule names for the recap: `it.progress.rules` (both languages).

## Armonia (four-voice harmony, owner's request; built, rules to be reviewed)
- Entry "Armonia" on the home page (`src/app/screens/harmony.ts`, `#harmony` deep link). Four voices (soprano, alto, tenor, bass), one
  semibreve chord per bar; one voice is a given melody (the `cantusFirmus` role; the user chooses which voice in the setup), the user
  writes the other three on their own staves with the counterpoint editor (`createEditor` with four voices, first species and
  `keepRegister`, so the melody stays where the generator put it; saved apart from the counterpoint slots, key
  `counterpoint-trainer.harmony`, `loadHarmonyWork`/`saveHarmonyWork`). Major or minor only (Ionian/Aeolian); setup: voice of the melody, mode, tonic.
- Rules `src/rules/harmony.ts` (pure; chords are recognised from the notes against the key's chord table: I ii iii IV V vi vii° V7, minor
  with raised 6th/7th): errors are the textbook-universal rules (unknown chord, no third, parallel fifths/octaves, doubled leading tone or
  seventh, unresolved leading tone/seventh, unsingable leaps, cadence V-I); suggestions or remarks where textbooks differ (doubled major third,
  crossing, overlap, spacing, hidden fifths/octaves between the outer voices, 6/4 that is not cadential, inversion of the last chord, ranges).
  Score: the counterpoint weights without the imperfect-consonance share (`scoreHarmony`). Findings are shown with the chords as roman numerals.
- Melodies (`src/generator/harmony.ts`): generated (seeded, 6-9 beat notes, ending 2-1 or 7-1) or famous (major/minor melodies reduced to
  their crotchet-beat notes when all of them are in the key's chords and the end is V7-I). Only a melody the solver can harmonize without errors
  is offered (`harmonyMelody` job, up to 40 seeds; "Nuova melodia" picks a random key and at random a generated or a famous one, never the same
  famous one twice). The solver (`solveHarmony`) searches chord by chord with the very same finding functions as the checker, no suggestions
  first. Jobs run in the worker like the counterpoint ones (`harmonyMelody`, `harmonySolution` in `generator/jobs.ts`).
- Screen: listening to all or to the written voices only, "Verifica" (disabled while a solution is shown), "Mostra una soluzione", the "?" help
  (`THEORY_HARMONY_IT`, with a solver-built example), no confirmation pop-ups; messages that used to be `alert`s (no solution, a failed job) are a
  line on the page (`say`), also in the counterpoint exercise.
- Doubts for the owner (not decided): which textbook is the reference (the rules above are the common core); crossing/overlap/spacing as
  suggestions; the leading tone of an inner voice (accepted as a remark); hidden fifths/octaves only between the outer voices; the voice
  ranges (`core/voiceRanges.ts`); only contrary motion in the score; v1 reduces a famous melody to its beat notes and every chord is a semibreve
  (keeping the melody's rhythm, with passing notes, is a next step); a melody in the bass; no secondary dominants, no seventh chords but V7,
  cadential 6/4 only; Lieder need a metre before they can be used; four staves vs a grand staff; the tenor is written in the bass clef.

### Armonia with real measures (owner's request, built; rules to be reviewed)
- New exercises have real measures, like the Bach chorales (owner's decisions): **4/4 and 3/4 only**; **strictly one chord per beat** (a melody minim spans two chords, and the
  chord may change while the note is held; the last bar is ONE slot, a single chord: a semibreve in 4/4, a dotted minim in 3/4); an optional **upbeat** ("levare", the incomplete first bar
  counted as bar 0; the first full bar is bar 1; setup "Levare": none, 1 or 2 beats). Old saves and old famous melodies (one chord per bar, no metre) still load and behave as before.
- Model: `core/timeSignature.ts` (`Metre {beats, upbeat}`, `slotCount`, `slotPosition` -> bar, beat, strong, final, upbeat; beat 3 of 4/4 is strong; `Exercise.metre?`). Every voice has one
  event per slot (a crotchet, the last the whole bar); the melody keeps its long notes as tied crotchets (`HarmonyMelody.held`, the user's voices are crotchets with no ties). So event
  index = slot index in every voice, and the rules/solver work on slots as before. The notation draws the time signature and the short first bar (`metreOptions` in `notation/model.ts`).
- Rules (`rules/harmony.ts`, `slotFindings(context, bar, {previous, next, position})`, `moveFindings(..., positions)`): new suggestion `harmonyRepeatedOverBar` (same chord on the last beat of a
  bar and on the next downbeat; not after the upbeat, not into the last chord); the 6/4 is accepted as cadential (tonic 6/4 before the dominant, on a strong beat) and, on a weak beat, as a
  passing or neighbour chord (bass by step in one direction, or staying); otherwise a suggestion; a held seventh in the same V7 chord is not asked to resolve (V7 -> V with the seventh
  disappearing stays an error). Findings say "Bar b, beat n" (`params.bar`, `params.beat`; beat 0 = the final bar).
- Generator: `generateMeasuredMelody` (bars cut into notes of 1-4 beats by `BAR_PATTERNS`, mostly steps, ends 2-1 or 7-1 in a whole bar); `solveHarmony` is the same search over slots (cached
  candidate lists by melody note, a taste order that tries I, IV, V and root position first: only the order, never what is allowed); measured: all solutions strict (no suggestions) in
  under 50 ms in a benchmark of 72 melodies. Famous melodies: `famousMeasuredMelodies` reduces the chorales and lieder (4/4 or 3/4 read from the bar length) to the note sounding on each
  beat, cut at a bar line where a tonic note follows a dominant-chord note, at most 21 slots, shown as "..., semplificata" ("simplified"); 182 of them, about 92% harmonizable. The job
  `harmonyMelody` takes `metre`; "Nuova melodia" picks a random metre (30% with an upbeat) and a famous one 40% of the time (a famous melody brings its own metre and key).
- Saved with `SavedEditor.metre` (optional, strict: the durations must fit the metre, ties only in the given melody); the setup has "Misura" and "Levare".
- Not done: merging the tied crotchets of the melody into minims in the notation; tying repeated notes of the user's voices; the "no secondary dominants" and other doubts below still stand.

## Languages (owner's request, built)
- The app has two languages, Italian (first) and English; the settings screen has "Lingua / Language" at the top (`AppSettings.language`, saved;
  with nothing saved the device language decides: Italian for Italian devices, English for the rest, `detectLanguage` in `src/app/language.ts`).
  The texts are read once at start-up, so changing the language reloads the page and comes back to the settings (`document.documentElement.lang` follows).
- Files: `strings.italian.ts` (the reference; `Strings` is its widened type) and `strings.en.ts` (same shape, checked by the compiler);
  `strings.it.ts` exports `it`, the texts in the language in use (the name is historical), plus `language`, `localLocation` ("batt." -> "bb.") and
  `localAuthor` (two Italian author names of the melody data). Rule explanations: `rules/messages.it.ts` and `messages.en.ts` (`messageIt`, `messageEn`;
  the app uses `violationMessage` from `app/violationText.ts`). Theory texts: `theory/content.italian.ts` and `content.en.ts` (same exported names, the
  `_IT` suffix is historical), picked in `content.it.ts`. In English the tonics are C D E (not Do Re Mi), note values use British names (semibreve,
  minim, crotchet, quaver).
- A new text goes in both languages (the compiler enforces it for `Strings`; for the rule messages and the theory a missing one shows as a type error
  or a failing test). Data that is not UI text (famous melody titles, composers) stays as it is, except the two Italian author names.
- Not translated: the manifest description, and the notes in code comments.

## Metronome (owner's request, built)
- Entry "Metronomo" on the home page (`src/app/screens/metronome.ts`, `#metronome` deep link). Pure model in `src/core/metronome.ts`
  (`MetronomeSettings`, `tickAt`, parsing); saved in `AppSettings.metronome`. Settings: bpm (30-240, own tempo box with -/+ by 1),
  "Suono" and "Lampeggio dello schermo" (independent switches; flash off by default, with a note on photosensitivity), click voice
  (wood, beep, tick, bell; synthesized), beats per bar (1-12), subdivision (none, quavers, triplets, semiquavers), accent on the first
  beat (on by default). Ticks are scheduled on the Tone.js transport (`startMetronome` in `app/audio.ts`), so they do not drift when
  the page is busy; the flash and the beat dots run at the heard time through `Draw`. Tempo and the switches change live; beats per bar
  and subdivision restart the count. Tap tempo (owner's request): a big dashed pad ("Tap tempo", at least 9 rem high, answers on
  `pointerdown`) under the tempo box; the bpm is the mean gap of the last 6 taps, taps after a pause over 2 s start a new count
  (`tapTempo` in `core/metronome.ts`, pure). Option "Continua a suonare quando esco da questa pagina" (`keepPlaying`, off by
  default; owner's request): the back button then does not stop the click; the flash layer is on the body so it is seen on any
  screen, and a reopened page shows the running state (`isMetronomeRunning`). Any other playback (an exercise) stops the metronome.

## Ear training section
- Solfeggio, first version (built; its own entry in the main menu, not under ear training: owner's decision, it is reading and playing, not listening): `src/ear/rhythm.ts` (pure: seeded 4/4 rhythm of 4-16 bars with quavers,
  semiquavers, dotted notes, rests and syncopations, never only rests in a bar and starting/ending on a note; the times of the
  taps asked for; grace time = two fifths of the shortest gap between taps, kept between 0.09 and 0.2 s (raised at the owner's request: it was too hard; to be tuned by trying it);
  `matchTaps`: each wanted time takes the nearest tap within the grace time, a tap answers one note only, extra taps are
  errors), `app/notation/rhythmRender.ts` (VexFlow, one line, one long row, with `xOf` for time -> position) and
  `app/screens/solfeggio.ts`. Press "Suona": four clicks of count-in, then the passes of the rhythm go round with a
  metronome until the pass is right or "Stop" (the rhythm itself is only heard with "Suona anche il ritmo" or "Ascolta il
  ritmo"; Claude's reading of the owner's note, to confirm). Taps come from a pad one third of the screen high, full width
  (`pointerdown`, the event's own time stamp; its pressed colour is the class `down`, set on `pointerdown` and removed on `pointerup`/`cancel`/`leave`, because `:active` lingered after the finger was lifted); they are drawn on a second dashed line under the rhythm: filled circles for
  the taps that answered a note, red filled for taps not asked for, red hollow where a note was missed. The sheet scrolls
  sideways with the playing position; a bar is a third of the width (at least 120 px) so the playing bar and two more are
  always in view. The count of the taps of a pass is judged at its end; the early taps of the first note belong to the pass
  they lead into. Latency: the output delay of the audio context is added to the start time, and a setting "Ritardo del tocco"
  (`AppSettings.tapOffset`, ms, -300..300) corrects the rest. Tempo is the general one (with the box on the screen).
  Real phone testing is needed for the grace time, latency and the sight-reading view.
  Update (owner's requests, supersede the passes/loop described above): the rhythm is played ONCE (`loop: false`): four count-in beats, the rhythm, then at its end (+ the grace time for the last
  tap) the taps are judged and the playback stops; no repetition, no attempt counter. Timing bug found on the owner's phone (about 90% of the notes judged wrong): the heard start of the playback
  (`startedAt`) left out Tone's look-ahead (0.1 s) and relied on `outputLatency`, so every tap was about 100 ms late; now `heardAt` in `app/audio.ts` uses `AudioContext.getOutputTimestamp()` (the browser's
  own pairing of the audio and `performance.now()` clocks, output delay included), with the old way as a fallback. After a run the screen also shows the median lateness of the taps and a button that adds it to
  the "Ritardo del tocco" setting (`showDrift`). The name stays "Solfeggio ritmico" (reading and playing a written rhythm; a "dettato ritmico" would be hearing and writing it).
- Exercise types, in this order of implementation:
  1. Melodic intervals (ascending, descending), identify the interval.
  2. Harmonic intervals (two notes together).
  3. Melodic dictation: the app plays a melody (sound player), the user fills in an
     empty staff with the heard notes using the same constrained note-entry editor
     used for counterpoint exercises, and the answer is checked, showing which notes
     are wrong. Melodies can be generated (seeded) or taken from a library of famous
     melodies.
- Interval recognition (built, types 1 and 2): `src/ear/intervals.ts` (seeded question, playback events, check; intervals by
  semitones, a tritone is one answer) and `src/app/screens/intervals.ts` (`intervalsScreen('melodic'|'harmonic')`). Melodic:
  melodic questions are randomly ascending or descending and the direction is shown in the question (no direction setting); harmonic: two notes together. No difficulty levels (owner's decision): all twelve intervals (m2 to octave, tritone included) are always asked. The answer buttons are the twelve intervals; the right one is marked after answering;
  intervals answered wrongly in the session are asked more often (`weights`). Range G3-C6, tempo of its own (`AppSettings.intervalTempo`, default 60 bpm, set in the global settings page; owner: no tempo box on the interval screens). Not done:
  saving the per-interval progress, interval set / register options.
- Melodic dictation, first slice (built; owner's idea): the first note is given (a reference, for ears without
  absolute pitch) and so are the bars and the note values; the user fills in the pitches of the empty cells,
  and "Verifica" is enabled when all are filled; wrong notes are coloured and listed, the score is the share
  of right notes (a note counts as right at the same sounding pitch). "Mostra la risposta" writes the answer
  and disables "Verifica" until it is undone, as with the counterpoint solutions. The melody is played at the tempo of the settings; the tonic chord before it is an option in the setup ("Accordo iniziale", off by default, owner's request). Pure part: `src/ear/` (`melody.ts`, `dictation.ts`); screens
  `src/app/screens/earMenu.ts` and `dictation.ts`, which reuse the counterpoint editor model with one written
  voice. Generated melodies (seeded) have no difficulty levels (owner's decision): one profile `PROFILE`, 4-6 bars, minims,
  crotchets and quaver pairs, leaps up to a sixth (about half of the moves), range a ninth. Rules: diatonic, 4/4, the last bar one semibreve on
  the tonic reached by a step, start on the tonic, third or fifth, no repeated notes, a leap larger than a third
  is recovered by a step the other way, no two leaps the same way, one highest note, few leaps. Mode and tonic
  are random at entry and then chosen by the user. Harder on request (owner found it always 100): notes written on the staff do not sound by default
  (setup checkbox "Suono mentre scrivo"; the given first note always sounds when tapped); medium and hard melodies have more
  leaps (`leapChance`, `leapShare` in `PROFILES`); setup option "Alterazioni" = "Da scrivere": the staff has no key signature
  (plain C) and the user puts every accidental with the ♯/♮/♭ buttons, checking is by sounding pitch; the melody and the tonic
  chord keep the real mode and tonic. This also suits famous melodies (original key and mode kept, only the signature hidden;
  the random setup does not apply to them). Not done yet: no saving of progress, no per-pattern error
  tracking, no timbre/register options, the intervals exercises, and the famous melodies (to be added to the
  same dictation screen when the owner's scores are provided).
- Famous melodies, how they are transcribed (the PDFs in the project folder are scans, so no automatic parsing: OMR software
  is not installed and would be a new dependency): Claude reads the page image zoomed on the melody staff and writes the
  tune into `src/ear/famous.ts` (compact bar notation, `FamousMelody`, source file + number + page + bars noted, original key
  and mode kept, grace notes left out, rests absorbed by the note before because the dictation has no rests, long tunes
  cut into excerpts); the owner checks each one by ear. Two are in so far (Du, du liegst mir am Herzen, Kong Christian). Note values in the ear module are counted in sixteenths of a semibreve (`UNITS_PER_SEMIBREVE`), so sixteenth notes are supported (owner: also for a possible free composition later); generated bars may have four semiquavers. Displayed source of a famous melody: only "composer, title" (plus the bars, e.g. "bb. 1-8", when it is an excerpt of a larger work; owner's request); file and page are kept in `origin` for us. More melodies: the Bach chorales (owner's choice, downloaded by Claude into `data/bach-370-chorales/` from C. S. Sapp's digital edition, github.com/craigsapp/bach-370-chorales, Humdrum **kern, licence CC BY-NC-SA 4.0, see `LICENSE.txt` there): `scripts/extractChorales.py` writes the first two phrases of the soprano (up to the second fermata; only the first if the two do not fit) of each chorale that fits (one key signature and metre, no rests, writable note values, no tie over a barline; 276 of 370) into `src/ear/chorales.ts` (generated, do not edit). Shown as "Johann Sebastian Bach, <German title> (BWV n), batt. a-b". Also songs of the OpenScore Lieder corpus (CC0 1.0, github.com/OpenScore/Lieder; only Brahms, Schubert, Schumann and Fanny Hensel so far): `scripts/extractLieder.py` reads each MuseScore file from the network (not kept), takes the opening of the vocal line (from the first sung note, at most 8 bars, up to the first rest, tuplet, grace note, change of key or metre; 3+ bars, range G3-C6; 148 songs) and writes `src/ear/lieder.ts` (generated). The mode is major or minor, chosen from the key signature and the last note of the vocal line. Shown as "Composer, song (set), batt. a-b". Owner's rule for new sources: free licences only (public domain, CC0, FOSS), nothing non-free. Bach's melodies are public domain, but the encoding is NC-SA: only our extracted notes are in the app, the `.krn` files are not shipped; if the app is ever sold, check this licence again. Chosen
  by the "Nuova melodia" button (outside the setup, like "Nuovo canto fermo" in the counterpoint section), which picks at random between a generated melody and a famous one (never the same famous one twice in a row); changing mode or tonic in the setup gives a generated melody. The notation supports dotted notes and an
  upbeat (`durationParts`, `firstMeasureLength` in `buildNotation`); a time signature is not drawn yet. The 101 Classics
  book is a piano arrangement (copyright notice on the arrangement; the tunes are public domain) and a 1928/1993 edition: use
  only the melodies, not the arrangement.
- Famous melodies library (owner's request): classical and "modern", each with a
  `source` (composer, work). Public domain only: classical works, folk/traditional
  songs, hymns and carols, and popular songs old enough to be in the public domain.
  Copyrighted songs are out unless the owner obtains licences. Transcribe only from
  scores the owner provides in the project folder (IMSLP etc.), noting source and page,
  never from memory.
- Start easy and scale up: few intervals at first, then more; short stepwise
  melodies in a clear tonal context, then longer and with leaps.
- Configurable: interval set, register/range, timbre, tempo.
- All exercises generated with a seed (reproducible, testable).
- Track errors per interval/pattern and resurface weak ones (simple spaced repetition).
- Synergy with counterpoint: cantus firmus (Fux, chorales, generated) can be reused
  as dictation material, with the `source` field displayed.
- Audio notes: browsers/iOS require a user gesture to start audio (Tone.js);
  keep sample files small; test latency on a real phone.

## Publishing as an installable web app (owner's plan: GitHub Pages, on the owner's second account)
- Built: `public/manifest.webmanifest`, icons `public/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (the logo, cream on black; the manifest and the page set the theme and splash colours to black, owner's request) and
  `icon.svg`, a hand-written service worker `public/sw.js` (pages, manifest and icons network-first, only the built files in `assets/` cached on first use; the manifest and icons used to be cache-first under an unchanged cache name, so phones kept the old logo and colours: bump `CACHE` when the strategy changes; registered in
  `main.ts` only in production builds), relative `base: './'` (works under any repo path and in Capacitor), and
  `.github/workflows/deploy.yml` (typecheck, build, publish `dist/` with Pages; needs Settings > Pages > Source: GitHub Actions).
- Not uploaded (`.gitignore`): `node_modules`, `dist`, `data/`, the IMSLP PDFs, the owner's cloud PNG. `NOTICE.md` lists the sources and licences.
- The owner commits and pushes (Claude never does); Capacitor stays an option for the Play Store later.

## UI pass (owner's requests, built)
- Icons: inline SVG in `src/app/icons.ts` (`icon`, `withIcon`, drawn with `currentColor`): main menu has a semibreve
  (counterpoint), an ear, a snare with two sticks (solfeggio) and a gear (settings); the settings screen's waveform
  choice is a row of buttons, each with a small icon of the wave shape (replaces the old `<select>`).
- Logo (second version, owner's request; the first was a line heart that was the head of a note): two semibreves a third
  apart, one above the other like an 8, with the short line of the staff between them. Its box is 40 wide and 64.72 high
  (height = width x 1.618, the golden ratio; the owner's rule for the logo's proportions). It is the `logo` icon in
  `src/app/icons.ts` (the only icon with its own `viewBox`; after the title on the home page, `.icon-logo` in the CSS) and
  `public/icon.svg` (favicon: cream line on a black rounded square). The PNG icons for the phone install are drawn by
  `scripts/makeIcons.py` (PIL, same shapes; the glyph is kept inside the maskable safe zone, so the square tile holds a tall
  glyph). Keep the three in step if the logo changes.
- Shape and type: one `--radius` CSS variable (4px) for all rounded corners (circles stay round). Fonts are
  self-hosted, SIL OFL, in `src/app/assets/fonts/` (licence file there): Hanken Grotesk for text, Source Serif 4 for
  headings (closest free look to Anthropic's site; a change of font is a CSS-only edit).
- Trippy colours (owner's request, "like oil on water"): the colour circle is bent at random for every start (`palette` in `TieDyeParams`: an offset plus two sine terms, kept monotonic), so the rainbow is not always the same one.
- Theme "Trippy" (owner's idea, id `trippy`, shown as "Rainbow" since the owner's rename): a rainbow tie-dye background, generated by code, pure and seeded
  (blurred like the clouds, `filter: blur(2.4px)` on its canvas, owner's request; text that sits on the page and not in a card, such as "Tempo", is white; `src/app/tiedye.ts`: spiral/pleat centres, bent hue field; painted once on a small canvas by `decor.ts`, new
  pattern at every start); cards are nearly opaque so text stays legible.
- Layout (second round): action buttons are centred (`.actions`); in the melodic dictation and the counterpoint exercise "Nuova melodia" / "Nuovo canto fermo" and "Mostra la risposta" / "Mostra una soluzione" are side by side at the bottom and "Verifica" is alone below them; the play buttons of a row have the same height; the settings gear is a toothed gear, centred in its button.
- Layout (first round): in the melodic dictation "Nuova melodia" sat under the sheet; in the interval screens the answers are in
  rows (2nds, 3rds, 4th + tritone, 5th, 6ths, 7ths, octave) and "Riascolta" / "Prossimo" are in a bar fixed at the
  bottom of the screen, within thumb reach (`has-bottom-bar`).

## Future ideas (owner's, not started, not decided)
- **Solfeggio (rhythm reading) section** (owner's note; the first version is built, see "Solfeggio, first version" in the ear section; what is not done yet: syncopation/ties, longer-term scoring, calibration screen): a random rhythm of 4 or more bars is
  generated, without pitches, written like percussion music but with a single symbol (one line). The user presses
  play; there is a 4-beat count-in, then the app records the user's taps on a big tap button (about 1/3 of the screen
  high, full width) and compares them with the written rhythm in time. The taps are drawn on the staff in another
  colour and on another line, so they can be told from the given rhythm. The rhythm loops (and keeps sounding) until
  the user plays it right or presses stop. A grace time for the timing is needed (its size must be found by tests, and
  probably depends on the tempo). The user can choose the number of bars. In this section the score does not wrap to a
  new line but scrolls horizontally, to practise sight reading: at least two bars ahead of the playing position must
  always be visible (to be tested on a real phone, otherwise sight reading becomes too hard). The pure parts (rhythm
  generation with a seed, matching taps to onsets with a tolerance) go outside `app/`, to be tested; tap latency of
  the device must be considered (calibration option maybe).
- Two optional sections that may be added later, in this order, the second only "if we feel like it":
  1. Harmony exercise: four-voice harmony writing and correction.
  2. Free-form composition: the last thing to do, if ever.
- Both would reuse a more general note-entry editor, where the user chooses the note values (and rests,
  where allowed) one by one and the bar is validated against the metre, instead of the species fixing the
  rhythm. This is why the fifth species editor (choosing note values instead of a rhythm pattern from a
  list) is being designed in a way that can be reused (owner's request).

## Rules source of truth
- Reference treatise: Fux. Where editions or interpretations differ, the decision
  belongs to the project owner, not to Claude. If a rule is ambiguous, ask; do not guess.
- Keys follow Fux's rules too (owner's decision). In minor, the raised 6th and 7th
  degrees are allowed; the leading tone is required at cadences.
- Species 1, decided by the owner:
  - errors: dissonance (the 4th included), wrong opening/closing interval, missing
    cadence (M6 -> octave or m3 -> unison, leading tone raised except in Phrygian),
    perfect consonances reached by similar motion (parallel and hidden 5ths/8ves),
    octave reached by a leap of the counterpoint from a wider interval in contrary
    motion, unison reached or left by a leap of the counterpoint (a leap in the
    cantus firmus is tolerated), unison in the middle, forbidden melodic leaps (augmented/diminished, 7ths, larger
    than an octave, major 6th, descending minor 6th);
  - suggestions: repeated notes (any number: Fux repeats a note three times),
    more than 3 consecutive 3rds/6ths, leaps not
    recovered by step in the opposite direction, consecutive leaps in the same
    direction, outlined tritone, more than one high point, voices more than a 10th
    apart, voice crossing;
  - not flagged: "octava battuta" (10th to octave by contrary step), which Fux
    leaves to the composer's choice;
  - score only (not violations): proportion of imperfect consonances and of
    contrary motion.
- Species 2 (two minims per cantus firmus note; first minim = downbeat, second = weak
  beat; opening minim rest allowed; last bar one semibreve), decided by the owner, from
  Fux's Latin text pp. 56-62:
  - errors: wrong rhythm or ties; dissonant downbeat; dissonant weak beat unless it is a
    passing note (reached and left by step in the same direction; neighbour notes are
    errors); penultimate bar not starting on a fifth (where the diatonic fifth is not
    perfect, in any mode or key, e.g. Phrygian with the counterpoint below or the
    second degree of a minor scale with it above: a sixth instead, "mi contra fa"); the cadence of species 1 on the weak beat of
    the penultimate bar; two fifths or octaves on consecutive downbeats in similar motion
    even with a note between; unison on a downbeat in the middle; the species 1 opening,
    closing, parallel/hidden (adjacent notes) and melodic rules;
  - remarks (no score change): two fifths/octaves on consecutive downbeats saved by a leap
    of a fourth or more between them (Fux p. 58); a unison on a weak beat in the middle
    (Fux uses it in his own examples);
  - suggestions: the species 1 suggestions, with the consecutive thirds/sixths counted on
    the downbeats only, and the leap-recovery one relaxed: after a leap of a fourth or
    more a change of direction is enough (by step or leap), because Fux's counterpoint
    leaps within the bar all the time.
- Species 3 (four crotchets per cantus firmus note; opening crotchet rest allowed; last bar
  one semibreve), decided by the owner, from Fux's Latin text pp. 63-66: the species 2
  rules carry over (cadence, unison rules, melodic rules with the relaxed leap recovery,
  thirds/sixths on the downbeats), except two where Fux's own examples (pp. 66-67) differ:
  there is no rule for the first crotchet of the penultimate bar (Fux starts it on a
  third), and fifths/octaves on consecutive downbeats are only a remark (`perfectsAcrossBar`,
  Fux has octaves on bars 3-4 of his first example). Fux's two Dorian examples are fixtures.
  Dissonance on the other crotchets (`src/rules/species3.ts`):
  - errors: a dissonance on beat 2 or 4 that is not a passing note (reached and left by
    step in the same direction); a dissonant beat 3, unless it is a passing note between a
    consonant beat 2 and a consonant beat 4 (Fux's "diminutio saltus tertiae"); neighbour
    notes; dissonances reached or left by leap;
  - allowed exception, the cambiata (Fux p. 64-65): a dissonant beat 2 reached by step down
    may leap a third down to a consonant beat 3.
- Species 4 (syncopation; two minims per cantus firmus note, the second tied over the barline
  to the first of the next bar where possible; opening minim rest allowed; last bar one
  semibreve, not tied), from Fux's Latin text pp. 69-76, `src/rules/species4.ts`. Decided by
  Claude on the owner's delegation ("you take care of this"), to be reviewed by the owner:
  - errors: a dissonant downbeat that is not tied from the previous bar; a tied dissonance that
    is not a second, fourth or seventh (with compounds); a tied dissonance not resolved by a
    step down onto a consonance (never up, never by leap); a dissonant weak half in a bar
    that prepares or resolves a tie (in a bar without ligature the weak half is free as in
    species 2: passing notes only); parallel fifths/octaves/unisons on consecutive weak halves in
    similar motion, "retardatione sublata" (this is how Fux's ban on 1-2 and 8-9 ligatures is
    expressed; a leap of a fourth or more between them is a remark, as in species 2); the
    species 2 opening, closing, cadence (the weak half of the penultimate bar is the 6th or 3rd),
    parallel/hidden, unison and melodic rules;
  - suggestions: a seventh in ligature with the counterpoint below the cantus firmus (Fux leaves
    it out "by the authority of the classics", p. 72); a missed ligature (the weak half held over
    the next cantus firmus note would be a consonance, not a unison, and the counterpoint strikes
    another note: "no occasion is to be passed over", p. 74); the species 2 suggestions, except
    that runs of thirds/sixths are not counted (the 7-6 chain is the species itself);
  - remarks: a unison on a weak half (the 2-1 resolution), fifths/octaves saved by a leap;
  - no rule for the first downbeat of the penultimate bar (7th or 2nd is typical, but a consonant
    tie is not forbidden). Fux's first example (p. 74, Dorian above, read from the printed figures)
    is a fixture; the second (counterpoint below) is unfigured and was not transcribed.
- Species 5 (florid), from Fux's Latin text pp. 76-80, `src/rules/species5.ts`. Fux says nothing new
  is needed "except the concinnity of the melody", so the rules are those of species 2-4 applied
  by position in the bar (decided by Claude on the owner's delegation, to be reviewed):
  - rhythm (error otherwise): each bar is a semibreve, two minims, minim + two crotchets, two
    crotchets + minim, or four crotchets; the second or fourth crotchet may be two quavers (p. 76:
    "in the second and fourth part of the bar"); the first note may be a minim or crotchet rest; a
    note never crosses a barline except by a tie from a weak-half minim to the minim that begins
    the next bar (never into the last bar); the last bar is one semibreve;
  - dissonance: the downbeat follows species 4 (only a prepared, tied dissonance resolved by a step
    down); elsewhere a dissonance is only a passing note, by step in one direction between two
    consonances (neighbour notes and leaps are errors); the cambiata of species 3 is allowed; a
    note tied over the barline is consonant;
  - fifths/octaves on consecutive downbeats: error if fewer than three notes lie between them, a
    remark otherwise (species 2 against species 3, where Fux does it); the species 4 "retardatione
    sublata" test applies to neighbouring syncope preparations;
  - suggestions: two crotchets at the start of a bar with no ligature after them (Fux's advice, p.
    80: "the singing seems to limp"); the same bar figure more than three bars in a row; the
    species 2 melodic suggestions;
  - not validated against Fux's own florid examples (unfigured and hard to read); tested with own
    cases and with solver output only.
- Three and four voices, first species only for now (`src/rules/multivoice.ts`, solver
  `src/generator/solverMulti.ts`; the cantus firmus may be in any voice). From Fux pp. 81-88, whose
  rules for more parts are looser ("need not be observed so rigorously", p. 86); decided by Claude on
  the owner's delegation, to be reviewed:
  - errors: every voice consonant with the bass (the fourth is a dissonance against it); two
    upper voices consonant or a perfect fourth apart (the bass supports it); outer voices open
    on a perfect consonance (no fifth when the bass is a counterpoint voice); the last chord is on
    the final in the bass, outer voices octave/unison, the others unison/octave/fifth (third
    omitted); cadence: the bass and at least one upper voice make 6 -> 8 or 3 -> 1 in contrary
    motion by step; parallel fifths/octaves/unisons between any two voices; the melodic errors of
    species 1 for each counterpoint voice;
  - suggestions: a fifth or octave reached by similar motion (hidden) between any two voices (Fux
    allows it where unavoidable, p. 87); a chord with no third or no fifth over the bass, except the
    first and last (p. 82: "the triad wherever nothing prevents it"; a sixth for the fifth avoids
    parallels); unison in the middle; neighbouring voices more than a twelfth apart; voice
    crossing; the melodic suggestions of species 1;
  - remark: in the last move into a correct cadence, perfect-to-perfect motion with the bass (Fux,
    p. 86: "because it cannot be otherwise"): no penalty;
  - score: imperfect-consonance and contrary-motion shares are those of the outer voices;
  - not validated against Fux's own three-part examples (the printed figures were not decoded);
    species 2-5 in three or four voices are described below (one active voice, the others in first species);
    with four voices and the cantus firmus in the bass the cadence can be impossible (the solver then
    finds nothing).
- Species 2-5 in three and four voices (in progress, species 2 first, then 3, 4, 5 one at a time). Owner's
  decisions: Fux's own model, not "the same species in every voice": ONE active voice moves in the chosen
  species (the user also chooses which voice is the active one) and the other counterpoint voices stay in
  first species (semibreves), as in Fux's three- and four-part examples (Latin edition pp. 94-136: "in una
  partium ... Minimas, reliquis autem duabus Semibreves"). In species 2 the active voice may tie into the
  penultimate bar (Fux p. 96; judged like a species 4 syncopation); a major third in the last chord (Fux p.
  96, "excused by necessity") is a suggestion, not an error; a minim leap of a third that saves two fifths
  (Fux p. 94, only with more than two voices) is a remark. The other rules are proposed by Claude from
  Fux and marked "decided by Claude on the owner's delegation, to be reviewed" below as they are written.
  - Species 2 (`src/rules/multiSpecies.ts`, solver `src/generator/solverMultiSpecies.ts`; decided by Claude on
    the owner's delegation, to be reviewed): the chord of each bar (the active voice's downbeat; in the
    penultimate bar its weak half, the cadence note) is judged by the first-species rules for more voices
    (opening, closing, cadence, triad, spacing, crossing, unison in the middle); the active voice against
    each other voice gets the species 2 harmony rules (dissonant downbeat, weak half only as a passing
    note, parallels), the complete species 2 set (rhythm, melody, leap recovery) against the outer pair;
    the perfect fourth between two upper voices is allowed; the penultimate-bar fifth rule is dropped (it
    clashes with another voice's cadential sixth; Fux does not keep it, pp. 96/123); hidden fifths/octaves
    and a unison in the middle are suggestions, not errors; perfect-to-perfect motion into the final cadence
    is a remark (p. 86). Not validated against Fux's own examples (the figures were not decoded); tested
    with own cases and solver output. The solver builds a first-species skeleton, then fills the active
    voice at random (about 80% of the fillings have no errors).
- Fux's own solutions must pass without errors, in every species. Where a rule flags
  them, the rule follows Fux (e.g. the final note does not count as a second high point;
  a weak-beat unison is a remark, not an error).
- Every rule must have tests derived from treatise examples
  (correct and incorrect exercises).
- Use public-domain sources only (e.g. old editions on IMSLP). Transcribe melodies
  from those; do not copy modern editions.

## Testing
- Unit tests for every rule, with positive and negative cases.
- Property test: generate many cantus firmus and assert all pass full validation.
- Run tests before declaring any task done.

## Glossary (Italian → code)
| Italian | English / code name |
|---|---|
| canto fermo / cantus firmus | `cantusFirmus` |
| contrappunto | `counterpoint` |
| specie | `species` |
| moto retto | `similarMotion` |
| moto contrario | `contraryMotion` |
| moto obliquo | `obliqueMotion` |
| quinte parallele | `parallelFifths` |
| ottave parallele | `parallelOctaves` |
| grado congiunto | `stepwiseMotion` / `step` |
| salto | `leap` |
| consonanza / dissonanza | `consonance` / `dissonance` |
| cadenza | `cadence` |
| modo (dorico, frigio...) | `mode` (`dorian`, `phrygian`...) |

## Working style
- Small, focused tasks. One module at a time; do not scaffold the whole app at once.
- Prefer clarity over cleverness. Keep functions small and typed.
- Ask before adding dependencies.

## Dictation empty cells and Bluetooth audio (owner's reports, latest)
- Empty cells of the dictation/counterpoint editors are drawn as invisible rests (`makeNote` in `notation/render.ts`), not zero-width ghost notes, so the layout spaces them like notes and they no longer sit on bar lines (owner's report).
- Bad audio only with Bluetooth earphones (after the tuner, and some crackling on a fresh start; the phone speaker is fine): most likely the headset switching to the call profile (HFP, 8-16 kHz, voice processing) while its microphone is open, and A2DP buffering otherwise. The page cannot choose the Bluetooth profile; it can only avoid opening the earphones' microphone. Not fixed yet; owner to test on the phone. Not verifiable here (no Bluetooth).
- Solfeggio scoring (pass / not passed for the progress plot) is wanted later; design to be discussed first.
- Bluetooth follow-up (owner's tests: Spotify fine on the same earphones; after the tuner only restarting the app fixes it, reconnecting the earphones does not, so the app's own audio context keeps the bad state): the context is now made with a fixed `sampleRate` of 48000 (`makeContext` in `app/audio.ts`; a context made while the earphones were still in call mode took the call rate and kept it), `resetAudio` waits 0.7 s for the earphones to leave call mode first; the tuner opens a non-Bluetooth microphone when the browser lists one (`preferPhoneMicrophone` in `app/microphone.ts`, by device label, best effort: the permission prompt cannot choose); the settings screen shows "Uscita audio" (sample rate and delay, `audioInfo()`). Owner did not want a warning text in the tuner. Not verified on a phone.
- Phone test after that (owner): the settings card showed 48000 Hz and a 283 ms delay and the thin sound after the tuner was still there, so the audio context is not the cause (the phone's output route stays in call mode for the app until it restarts). Now leaving the tuner after the microphone was used reloads the app on the home page (`usedMicrophone` in `screens/tuner.ts`). To verify on the phone.
- Clipping at the last bar with 3-4 oscillators (owner): measured offline, the final chord (4 voices, unisons/octaves, 4 oscillators, any waveform, same pitch) peaks at most 0.5, no clipped sample, so it is not the level in the signal; probably the phone's output (Bluetooth codec with a loud sustained chord, or CPU). Two oscillators are fine. Open; asked the owner to test on the speaker.
- Phone tests, round 3 (owner): the last-chord glitch (popping, only with 3-4 oscillators, also on the phone speaker, also when oscillators 3 and 4 are at volume 0, sometimes gone at 190 bpm) is not the level; offline, a sustained 16-voice chord costs about a quarter of the time of a series of short notes, so it is not the synth load either. Suspected: main-thread/graphics work at the last bar (the playhead scrolling the sheet, the blurred theme layers) starving the audio on a weak phone; to be tested with "Mostra intero" and another theme. After the tuner with Bluetooth earphones the app's output shows 48000 Hz and a 2009 ms delay, and reloading the app does not cure it (only closing it does); the phone speaker is fine. Ideas not done: a 1/16 rest at the end of the playback (a workaround, owner's idea).
- Note for later (owner): solutions for counterpoint with 3-4 voices (and maybe Armonia) are low in register. The solver should write each voice inside its SATB range (`core/voiceRanges.ts`), and the owner mentions closed and open spacing of the four parts as a way to think about it.
- Last-chord crackle found (owner, by setting every release to 0, which removed it): Tone's `PolySynth` garbage collector disposes free voices every second, so each chord change had to build new voices (oscillator, envelope, gain, connected to the output) while the old ones were still releasing; on a phone that glitches, most where all voices change at once (the last bar) and with many oscillators. Now the collector is switched off for all PolySynths (`_collectGarbage` patched at the top of `app/audio.ts`; the pool stays at `maxPolyphony` 16 per oscillator) and `playNotes` builds the voices needed, silent, before the music (`warmUp`: twice the largest number of notes starting together). A release of exactly 0 clicks (abrupt cut); a small minimum could be set if the owner wants. To verify on the phone.
- Fixed (owner's reports): a sheet switched from "Scorri" to "Mostra intero" kept `max-width: none` and did not wrap (`render.ts` removes it); a solution on the page is no longer saved as the user's work (the state before it is saved, `redraw` in `screens/exercise.ts` and `harmony.ts`).

## Round of owner requests (voice ranges, UI)
- Voice ranges in counterpoint with 3-4 voices (owner: the solutions were low): `solveMulti` places the cantus firmus in the register of its voice (`placeCantus` and `VOICE_REGISTERS` moved to `core/voiceRanges.ts`; `voiceRangeOf(voices, voice)`: four voices S A T B, three voices S A B) and keeps each written voice inside the range of its singer, widened by `RANGE_TOLERANCE` (4 semitones), and chords that stay inside are tried first (`OUTSIDE_WEIGHT`). The strict range was measured (70 cantus firmi, first species): a third of the layouts that had a solution had none; with 4 semitones nearly all do. The job `completable` places the cantus firmus too. The species 2-5 fill of the active voice is not range-limited (passing notes move a little). Armonia already kept the ranges (`harmony.ts`). Not done: closed/open spacing as a choice.
- Harmony melodies (owner): tied crotchets are drawn as the real note (`mergeTies` in `notation/model.ts`, set by `metreOptions`: two crotchets on beat 1 or 3 a minim, three from beat 1 a dotted minim, four a semibreve; other ties stay as they are; marks on a merged note use `covers`).
- Setup summaries of the detail pages are centred (the bottom margin only when open). Solfeggio: the "Il ritmo suona una sola volta..." hint was removed. The word "seed" is used in Italian too. Counterpoint exercise: title and selects use "1a specie - 2 voci" (`menu.shortSpecies`, `shortVoices`; the menu keeps the full names). The tempo box sits on the line of the play/pause/stop buttons (`.play-row`, `tempoControl(context, 'tempo', false)`) in the counterpoint, Armonia and dictation screens.
- Wood theme: rare oval "eyes" in the grain (`ovalGrain` in `wood.ts`, on a coarse grid, mostly long and upright, some rounder).
- Solfeggio sheet: all bars are widened when the busiest bar needs more room than a third of the screen (notes no longer run over the bar line), small notes are beamed per beat, rests inside the beat included (`renderRhythm`).
- Correction: the fixed 48000 Hz context (`makeContext` with a native `AudioContext`) did not help (the phone showed 48000 Hz with the bad sound anyway) and, on the owner's desktop browser, was the suspect of "Uncaught Error: param must be an AudioParam" thrown by `stopPlayback` (back, "Mostra soluzione", "Nuovo canto fermo" did nothing); it could not be reproduced in headless Chrome. `makeContext` is Tone's own context again (`new Tone.Context(CONTEXT_OPTIONS)`). If the error comes back, get its stack trace.
- Solfeggio scoring (owner agreed, built): `scoreTaps` in `ear/rhythm.ts` (pure, tested). Each answered note counts by how close its tap was (full inside 25% of the grace time, fading to 0 at the grace time), a missed note counts 0, an extra tap costs half a note; the median lateness of the taps is taken away first, so a late phone is not held against the player (the "Correggi" tap-offset button stays). Score 0-100, passed from `SOLFEGGIO_PASS_SCORE` = 80 (a missed note does not fail the run by itself). The screen shows "Giusto! 92/100 · scarto medio 35 ms" (or "Da rivedere: ..."), and `recordAnswer` stores this score and pass flag (first run of each rhythm only). Not built: a second plot line with the mean error in ms in "I miei progressi", and the difficulty of a rhythm (shortest note value) in the log.
- Solfeggio progress (built): entries carry the optional `errorMs` (mean timing error) and `shortest` (shortest note of the rhythm, in sixteenths; the difficulty). The "Solfeggio ritmico" card in "I miei progressi" has a difficulty filter (all, with semiquavers, with quavers, crotchets and longer; old entries without `shortest` only show under "all"), the score chart with its pass line at 80 (`SOLFEGGIO_PASS_SCORE`) and a chart of the mean tap error in ms (lower is better, `chart` takes a `scale`).
- Bluetooth, round 4 (owner: same in Chrome and Brave, only closing the app helps): the thin sound is probably the earphones staying in their call mode because the capture is still open (or because opening the Bluetooth microphone even for a moment switched them). Now `openStream` in `app/microphone.ts` looks at the input names first (readable once the permission has been given) and asks for the phone's own microphone straight away when a Bluetooth input is listed, so the earphones are never switched; the release is stricter (source disconnected, tracks disabled and stopped, context closed). The settings "Uscita audio" card shows the inputs found, the microphone used and whether it is still open (`microphoneInfo`), to see on the phone what Chrome offers. Closed/open spacing of the voices is not needed (owner: the SATB ranges give enough variety).
- Build date (owner could not tell which build the phone ran): `__BUILD_TIME__` (`define` in `vite.config.ts`, minute of the build) is shown at the bottom of the settings screen ("Versione (data della build)"). The tuner has no gear (only the exercises have it); the settings are reached from the menu.
- The reload when leaving the tuner after using the microphone was removed (it did not cure the thin sound with earphones and it threw away the page state, including `microphoneInfo`, so the diagnostic lines of the settings card always said "non ancora usato").
- Phone result (owner, Chrome, Bluetooth earphones): the inputs listed are "Predefinito, Headset earpiece, Speakerphone, Bluetooth headset" and the one opened was "Predefinito" (the default, which follows the earphones), so no switch was made. Now when a Bluetooth input is listed the default is replaced too, by the phone's own one in the order Speakerphone, then Headset earpiece (`PHONE_FIRST` in `app/microphone.ts`; "Headset earpiece" is not Bluetooth).
- Harmony glitches (owner: crackles at chord changes, also with 2 oscillators, only gone with 1 oscillator and almost no release): the voices are pooled and warmed (see above), so the next suspect is a page that is busy at the moment of a chord change (four voices x oscillators = a burst of scheduling work, and the screen follows the music) making notes start late. A piece longer than 2 s is now scheduled 0.4 s ahead (`LONG_LOOK_AHEAD` in `app/audio.ts`; short ones, previews, the rhythm and the metronome keep 0.1 s); playback starts that much later. To verify on the phone. If it is not enough: bypass PolySynth's timers (schedule every note on the audio clock at the start) or reduce what the page does while playing (the playhead).
- Harmony glitch at the last measure persisted (owner: even with one sine oscillator and a 0.06 s release, and with the 0.4 s look-ahead; the tuner/earphone fix works on the phone). It cannot be audio load (four sine voices are trivial) and it is not a late note (the look-ahead did not help); the remaining suspect is the page (the playhead line and the scrolling of the sheet near the end, with blurred theme layers). Added the setting "Linea di riproduzione" (`AppSettings.playhead`, default on): with "No" nothing is drawn or scrolled while the music plays (`createPlayer(view, onChange, playheadOn)`); the owner is to try it to prove or rule the playhead out.
- Playback line off did not help (owner: glitches with 1 to 4 oscillators in harmony, sometimes none): not the page. Added a diagnostic to the settings "Uscita audio" card: "Buchi nel suono dell'ultimo ascolto" = the browser's own count of output underruns since the start of the last playback of a long piece (`underruns()` in `app/audio.ts`, from `AudioContext.playoutStats` where the browser has it). If it counts gaps, the device is not keeping up; if it counts none while the owner hears crackles, the artefact is in the signal (voices cut or restarted), and the next suspect is PolySynth matching a release to the wrong voice when the same pitch repeats on consecutive beats (frequent in harmony, with the 0.07 s breath of `toSeconds`).
- Phone only (owner): the browser has no `playoutStats` on the phone, and a laptop browser (LibreWolf) never glitched, even with four oscillators in four-part harmony, so the crackle belongs to the phone's output. Added the setting "Buffer audio" (Normale = the browser's 'playback', Grande = 0.3 s, Molto grande = 0.8 s; `AppSettings.audioBuffer`, `LATENCY_HINTS` in `settings.ts`, read when the app starts by `app/audio.ts`; changing it reloads the app and comes back to the settings). The "Uscita audio" card shows the delay the browser then gives. A bigger buffer delays the sound and the previews; if it cures the crackle, decide the default and whether previews need a separate small-buffer context.
- Audio buffer result (owner, phone): "Grande" (0.3 s) removed the crackle in every test (four oscillators, different waves and envelopes, a long release). It is now the default (`DEFAULT_APP_SETTINGS.audioBuffer`); "Normale" and "Molto grande" stay as choices. To check with the owner: how the later start of the sound and of the note previews feels. Idea if the delay bothers: a second, small-buffer context only for previews.
- Two audio engines (owner's request, after "Grande" cured the crackle in music but made note previews late and made the metronome and solfeggio glitch: with a large output buffer a look-ahead of 0.1 s is too short): `app/audio.ts` has an engine per audio context (`Engine`, `engine(kind)`, `use(kind)`, `ready(kind)`): 'music' = the playback of a piece longer than 2 s (counterpoint, harmony, a dictation melody), with the "Buffer audio" setting as `latencyHint` and a look-ahead longer than that buffer (0.4 s, or the buffer + 0.15 s); 'live' = note previews, interval questions, the test note, the metronome, the solfeggio: the small buffer (`latencyHint` 'playback') and the 0.1 s look-ahead the app always had. Each engine has its own synths, limiter, click players and transport; `applySound` gives the settings to both; `stopPlayback` stops both; `playbackPosition` follows the engine that played last; `resetAudio` (tuner) rebuilds both. Not verified on the phone (headless: both contexts start, a playback starts on the music one). The "sound gaps" line of the settings card was removed (the phone's browser does not have `playoutStats`).
- Previews and the debug card (owner, after the two engines): the "Uscita audio" card was removed from the settings (it was only for debugging; `audioInfo()` and its strings are gone, `microphoneInfo` stays in `microphone.ts` unused). The owner found note previews still a little late: a third engine, 'preview' (`app/audio.ts`), with `latencyHint: 'interactive'`, a look-ahead of 0.02 s and a lead-in of 0.005 s (`PREVIEW_LEAD_IN`), is used for every piece shorter than 2 s (tapped notes, interval questions) and the test note; before, a preview waited 0.1 s lead-in + 0.1 s look-ahead + the 'playback' buffer. The metronome and solfeggio stay on 'live', long playback on 'music'. Open: the owner reports the solfeggio playhead out of sync with the sound since the split; the code path (`playRhythm`, `heardAt`) is the same as before except for the engine, cause not found; needs the owner's answer on whether the line is ahead or behind the clicks, and by how much.
- Solfeggio playhead (owner: the line ran ahead of the sound by under a second on the phone): `heardAt` now takes the later of the output-timestamp estimate and `currentTime + baseLatency + outputLatency` (before: the timestamp only, or `outputLatency` only). Not verified on the phone; if the line is now late, the base latency is double counted and the timestamp alone was right with a different cause.
- "New" buttons back at the bottom (owner's request, reverses the top placement above): "Nuovo canto fermo", "Nuova melodia" (dictation, Armonia) sit side by side with the solution/answer button, "Nuovo ritmo" under the tap pad of the solfeggio. Solfeggio sync: after the `heardAt` change the owner needed the "Correggi" tap offset once (240 ms) and then scored 96/100.
- Preview glitches (owner: crackling when inserting notes after the 'preview' engine): its `latencyHint` is 'playback' again ('interactive' crackled on the phone, as found earlier); only the look-ahead (0.02 s) and lead-in (0.005 s) stay minimal, so the preview loses the 0.2 s of waiting but not the stable buffer. To verify on the phone; if it still crackles, raise `PREVIEW_LOOK_AHEAD`.
- Bug fixed (owner): after "Mostra soluzione" and "Nascondi soluzione" (undo), the next edit put the page back in solution mode, until the screen was left. `solutionOn()` is "history at least as long as when the solution was shown", and undo kept `solutionDepth`, so one new edit made the history that long again. Undo now clears `solutionDepth` (`revealedDepth` in the dictation) when it goes back past it (counterpoint, Armonia, dictation).

## Round of owner requests (Night blur, buffer, instrument presets)
- Night theme: the stars have a light blur (`#decor.dark .star`, 0.7 px), like the other themed backgrounds.
- Audio buffer: "Molto grande" (0.8 s) was removed (owner: the sound started late while the bar already moved, and after Stop it kept sounding for seconds). `OutputBuffer` is `'normal' | 'large'`; a saved `'huge'` falls back to `'large'`.
- Sound presets: three instrument presets by additive synthesis (`piano`, `organ`, `guitar` in `core/soundSettings.ts`; upper partials are separate oscillators with shorter envelopes). There is no filter or noise in the synth, so they are approximations chosen from known spectra and NOT tuned by ear yet: the owner is to listen and say what to change (the human voice preset was tried and removed: owner found it poor). `MAX_SEMITONES` went from 21 to 36 so a partial can be up to three octaves up.
- The presets are a dropdown (built-in sounds, then "I miei suoni"); a floppy-disk button saves the current sound under a name, a bin button deletes the selected saved sound (after a confirm). Names: letters, digits, space, `-`, `_`, at most 24 characters, not already used (case-insensitive, built-in names in both languages included): `presetNameProblem` in `core/soundSettings.ts`. Saved in `AppSettings.userPresets` (read with `parseUserPresets`, bad entries dropped). When the sound matches no preset the dropdown shows "Personalizzato".

## Badges and the green dot (owner's design, built)
- Pure rules in `core/badges.ts` (tests in `badges.test.ts`), storage in `app/badgeStore.ts` (key `counterpoint-trainer.badges`: `startedAt`, earned tiers with their date, the last practice days; kept even when the progress log forgets the entries, and NOT cleared by "Cancella i progressi"). Screen `app/screens/badges.ts` (deep link `#badges`), opened from the home menu (entry "Badge"; owner: not from "I miei progressi", and no count shown).
- Badges, each with bronze / silver / gold: `perfect` (3 / 5 / 10 perfect exercises in a row, per species + voices, harmony and dictation; perfect = score 100, or no errors and no suggestions: `ProgressEntry.suggestions` is recorded now, older entries only count with 100), `clean` (3 / 5 / 10 passed with no errors, counterpoint and harmony), `intervals` (10 / 25 / 50 right answers in a row, melodic and harmonic), `days` (3 / 5 / 7 days of practice in a row, any exercise). No badge for the first exercise, none for solfeggio; the start date is not shown (owner removed it). A streak is counted when an entry is recorded (`awardFor` from `recordEntry` in `progressStore.ts`).
- When a badge is earned a small message (`app/toast.ts`) shows at the top for 3 s with the medal first ("Hai ottenuto il badge: ..."); it takes no taps.
- The green dot (`app/goodDot.ts`, colour `--good`, one value per theme): beside counterpoint species/voices chips, the Armonia and solfeggio home entries, dictation and the interval entries; shown when the mean of the last 10 exercises of that kind (at least 3) is above the pass mark (60; solfeggio 80; intervals: last 20 answers, at least 10), nothing otherwise (owner: do not highlight weak spots). Tooltip and aria-label give the mean. It refreshes on the `PROGRESS_CHANGED` event, because the menus stay built under the exercises.
- The log cap (2000) now drops the oldest entry of the family with the most entries (`appendEntry`), so many interval answers never push out counterpoint history.
- Fun badges (single medal, tier `special`, group "Speciali"): Hippie (`fun/trippy`: 5 hours with the Trippy theme, cumulative, counted every 30 s only while the app is in view, `startThemeClock` in `badgeStore.ts`, `HIPPIE_SECONDS` in `core/badges.ts`; owner suggested 10 hours "or less") and Ad Parnassum (`fun/parnassum`: see "Ad Parnassum" below; a mountain icon). Hippie has a peace-sign icon. Nottambulo / Night owl (`fun/dark`, 5 hours with the Night theme, moon icon) is the second; `THEME_BADGES` in `core/badges.ts` lists the theme badges, so another one is a line there plus its texts (`badges.fun.<theme id>`) and icon (`pictureOf` in `toast.ts`). Ideas not built: Paper (`light`) "Amanuense" (scribe), Dreamy "Sognatore" (head in the clouds), Wood "Liutaio" (luthier), Dracula "Vampiro".
- Tapping a medal opens a sheet at the bottom with what it is for and the date earned (or "not earned yet" with the progress).
- Unlockable themes with badges: dropped (owner).
- Vibrato (owner's idea, for the human voice / vox humana): NOT built. Cents on an oscillator are static, so a vibrato needs a moving pitch: a Tone.Vibrato effect or an LFO on the voices' detune, per sound, in all audio engines. Deferred because the phone audio crackled for many rounds; to do as a separate step the owner can test alone.

## To do next (owner's reminder)
- Add more melodies for the melodic dictation and for the Armonia (harmony) exercises.

## Badge screen redesign (owner's request, built)
- The badge screen is a plain grid of medals (4-5 per row), no groups, headers or captions; earned = coloured, not earned = darkened (`.medal-locked`). One cell per badge (not per tier): it shows the best tier earned (bronze, silver or gold metal, with 1-3 stars), or a dark bronze when none. Ad Parnassum is alone on the last row. Tapping a cell opens the sheet at the bottom: the title, one line per tier with its goal and the date earned (or "not earned yet" with the progress).
- The medal (`app/medal.ts`, SVG by code, no files): ribbon (colour by kind: perfect red, clean green, intervals blue, days orange, fun purple), metal rim with a ring of beads, inner disc, symbol (semibreve / chord / crotchet / ear / sun, or the fun badge's own), a short label (species·voices, MEL / ARM), tier stars, a highlight. Fun badges have their own disc colour. The toast uses the same medal.
- Theme badges (`THEME_BADGES`, 5 hours each, counted while the theme is in use): Hippie (Rainbow / `trippy`), Nottambulo (Night / `dark`), Amanuense (Paper / `light`, quill), Sognatore (Dreamy / `dreamy`, cloud), Liutaio (Wood / `wood`, violin), Vampiro (Dracula / `dracula`, blood drop); then Ad Parnassum. Owner declined Tuttologo, Metronomo umano and Orecchio assoluto.
- Third pass (owner, from a reference image in the project root, `69135e6c..._Accredible_Digital-Badge-Example.webp`): the medal copies its structure (`app/medal.ts`): an outer ring, a white ring, a gradient disc, an inner circle with three small stars above the symbol (as many lit as the level: bronze 1, silver 2, gold 3; fun badges 3) and three tiny ones below, a banner across the middle with a short text (species·voices, ARMONIA, DETTATO, MEL / ARM, GIORNI, or the name of the badge; Hanken Grotesk 600 thickened with a stroke, since no heavier weight is shipped: a heavier OFL font would need the owner's OK) and two ribbon tails below; no ribbons above. Ring, banner and tails take the colour of the kind of badge; the disc is the metal of the tier. The symbol is centred in the space above the banner (`ICON_CENTRE` corrects icons drawn off-centre). Melodic intervals = a left ear (`ear`), harmonic = the mirrored one (`earRight`).
- Screen: sections with a wavy divider and the section name (`sectionOf` in `screens/badges.ts`: Contrappunto, Armonia, Ear training, Costanza = days, Temi); Ad Parnassum follows after a plain wavy line with no name. Counterpoint and Temi are one grid where each medal changes metal as the badge improves; Armonia, Ear training and Costanza (`SEPARATE_TIERS`) show each tier as its own medal, a row of three per badge (earned = coloured, not yet = dark).
- Fourth pass (owner): the banner moved low on the medal (it overlaps only the bottom edge of the inner circle) so the symbol can be big (31 px of a 120 px medal) and centred in the circle; banner text in normal capitals ("Nottambulo", "Armonia"; `badges.short` in the strings). Every fun badge has its own picture in the inner circle (`SPECIALS` in `medal.ts`): Hippie a tie-dye (rainbow rings and blobs) with a white peace sign on a dark shadow, Nottambulo a night sky with stars, Amanuense parchment, Sognatore a pink sky with clouds, Liutaio oak planks, Vampiro almost black with a red glow and a red filled drop, Ad Parnassum a clear sky. The Armonia icon (`chord` in `icons.ts`, also the main menu) is a five-line staff with a three-note chord on one stem.
- Badge page: tapping a medal that stands alone (Armonia, Ear training, Costanza) describes only its tier; the single-medal sections (Contrappunto, Temi) describe all tiers. Rows with fewer medals are centred (flex, `justify-content: center`). Ad Parnassum is the last, alone, in the Contrappunto section. The section dividers are white with a shadow on the Rainbow theme (the other themes use `--muted`, readable on their pages). `#badges&preview` shows every badge as earned, only to look at the artwork (nothing is saved).
- Fifth pass (owner): the symbol is centred in the inner circle whatever the banner covers (scale 1.7, `symbolCy = cy` in `medal.ts`; `ICON_CENTRE` has the off-centre icons); Ad Parnassum draws only the snow-capped summit (jagged lower edge, no base line) with a halo ring round the tip like a crown; Amanuense is a pen nib (`nib`, the quill looked like a leaf); Liutaio is the two cursive f-holes of a violin (`fholes`); the banner text is Source Serif 4 600 in a synthetic italic (the font has no italic file shipped; a true script font would be a new dependency, ask the owner first); the chord icon was re-centred.
- Sixth pass (owner): counterpoint has ONLY the "senza errori" badges (the 100-score ones were removed to lighten the page; harmony and dictation keep "perfect", harmony also "clean"); they are ordered by voices and then species (1a-5a specie in 2 voices, then in 3, then in 4: `COUNTERPOINT_SKILLS` in `core/badges.ts`). A saved `perfect/counterpoint:...` key from before is dropped when the badges are read. Ad Parnassum is the two-summit mountain without a base line and with the halo split into a back part (cut where the summit passes) and a front part. Armonia: four staff lines with the F major triad F A C in the spaces on one stem. Costanza: a flame (the sun was disliked; other ideas: a calendar with a tick, an hourglass). Liutaio: a single f-hole turned 45 degrees. Sognatore: a white filled cloud on plain pink, with a darker star colour so the three level stars show on light backgrounds (`stars` in `SPECIALS`; Amanuense too).
- Seventh pass (owner): the main menu "Badge" icon (`medal` in `icons.ts`) is a line version of the badge (ring, inner ring with a star, a banner across the lower part, two tails). Ad Parnassum: the mountain is scaled to fill the inner circle (2.6, clipped by the circle so its silhouette meets the border, thin stroke) with a bigger halo. Liutaio: one upright f-hole. Armonia: three stacked semibreves, no staff. Costanza: a calendar page with a tick (the flame and the sun were not liked; other ideas: an hourglass, a chain of links). `#...&preview` (any hash containing "preview", e.g. `#badges&preview` or `#preview`) also shows every green dot on the menus, to check their colour.
- Eighth pass (owner): the Accordatore subtitle is "Controlla l'intonazione" / "Checks your pitch" (one line). The main menu "Badge" icon is two circles and a star (no banner, no tails). Ad Parnassum: the higher summit is in the middle of the icon, with the halo centred on it and drawn in yellow (`#ffd54a`, like a saint's). The main menu dots are inside the icon + name row (`withDot` in `screens/home.ts`, `.with-icon .good-dot-holder`) so they are centred vertically.
- Ninth pass (owner): Ad Parnassum icon: the right (lower) summit is lower (`mountain` in `icons.ts`). Main-menu green dots sit lower, at the foot of the text (`.with-icon .good-dot-holder`: centred, shifted down 0.3em; `align-self: baseline` did not work, the item is alone in its baseline group inside a centred flex row); dots in the chips use `vertical-align: baseline`.
- Tenth pass (owner): the green dots were REMOVED from the menus (the badges are enough): `goodDot.ts` and its CSS are gone; `doingWell` / `COUNTERPOINT_DOT_RULE` stay in `core/progress.ts` because Ad Parnassum still uses the same rule (`greenCounterpointCount`), and `--good` stays in the themes (unused). Medal: the metal ring is split in two concentric rings (one gradient across both halves, only a darker line between them at r 39.8). Ad Parnassum has no level stars: the ring is NOT split and a ring of 16 white stars runs round it (the ones the banner would hide are left out). The notes above about dots in the menus and `#preview` showing dots are out of date.
- Level stars (owner): only the stars of the level are drawn (no unlit ones): three as before, two centred and mirrored (angles ±0.21), one in the middle at the top; same arc radius, so the heights are unchanged.
- Banner text (owner: unreadable): the banner is taller (24 instead of 19 units), the two small banner stars were removed, and the text is bold italic and up to 15 units (was 10.5), shrinking only for long names (Ad Parnassum stays the smallest). The split line of the ring is at r 40.4, 2.4 wide.
- Badge grid (owner): at most THREE medals per row, bigger (`.badge-grid` max-width 18.2rem, cell 5.8rem, medal 5.4rem). The ring gradient was checked on a 260 px render of counterpoint, Sognatore, Amanuense, Nottambulo and Liutaio: the ring is drawn by the same two shapes with the same gradient for every badge; what differs is only the inner disc beside it (light for counterpoint, Sognatore, Amanuense; dark for the others).
- Armonia badges (owner): like counterpoint, only the "senza errori" badge (`clean/harmony`); the `perfect/harmony` one was removed (a saved key of it is dropped when the badges are read). Dettato keeps `perfect`.
- Dettato badges are blue like the other ear-training ones (`band` in `medal.ts`), so each group has its own colour (counterpoint is red, Armonia green).
- `#badges&preview` (every badge shown as earned) only works in development (`import.meta.env.DEV`); the built and published app ignores it. The green dots it also used to show are gone.
- Badge pop-up (owner, after testing the build: the message showed as plain text on the background because the `.toast` CSS was missing): `toastBadges` (`app/toast.ts`) is a card (`.toast`: surface colour, border, shadow, rounded) that slides down from the top like an in-app push notification, with the medal, "Hai ottenuto il badge" in small text and the badge title in bold; 4 s, a tap closes it; reduced motion = no slide.
- Ad Parnassum (owner, the green dots are gone): points from the counterpoint badges, the best tier of each of the 15 counts gold 3, silver 2, bronze 1 (`counterpointPoints`, `TIER_POINTS` in `core/badges.ts`), and the badge is earned at `PARNASSUM_POINTS` = 40 of 45 (Claude's choice: all golds but a few silvers, e.g. ten golds and five silvers). It is checked after every counterpoint exercise with the tiers that exercise just earned. The page shows "now n / 40". `greenCounterpointCount` was removed; `doingWell` and `COUNTERPOINT_DOT_RULE` in `core/progress.ts` are now unused (kept, tested).
- Counterpoint medal banners read "1s-2v" (species-voices; the same letters in Italian and English). Dettato (owner): when "Suono mentre scrivo" has made a written note sound in the current melody (`assisted` in `screens/dictation.ts`, reset by a new melody), the check is NOT recorded in the progress (so no badge or plot point); the setup label says so. The given first note sounding when tapped does not count. Idea not done: show a short note on the result when it was not recorded.
- Vibrato (owner's request, built; NOT heard on a phone yet): ONE vibrato for the whole sound (`SoundSettings.vibrato = { depthCents 0..50 (0 = off), rateHz 2..9 }`, `core/soundSettings.ts`), set under the oscillator cards, above the presets (two sliders, "Profondità" and "Velocità"). In `app/audio.ts` it is a `Tone.Vibrato` (delay line + LFO) between the master gain and the limiter of each engine (`applyVibrato`), built only while the depth is above 0 (off = the signal path is exactly as before); it costs one delay and one LFO however many voices/oscillators sound. `vibratoDepth(cents, rate)` maps the peak deviation to Tone's depth; checked offline with a native delay line: asked 22 cents at 5.5 Hz, measured -21.9/+21.7. Limits: the wobble is continuous, it does not restart with each note (a per-note fade-in, which the owner liked, would need an LFO on every voice's detune: a lot more nodes, and the pooled voices/phone glitches make that risky; deferred), so there is no "delay" control. Old saves load with no vibrato. New built-in preset "Voce" / "Voice" (triangle + a little sawtooth + a quiet octave, slow attack, 22 cents at 5.5 Hz), an approximation to tune by ear. Switching the vibrato on or off re-joins the chain once and can click. To test on the phone: the Voice preset, then the depth slider with several voices; watch for crackle (the engines are the same as before).
- The build date at the bottom of the settings is centred (`.build-line`).
- Vibrato bug (owner, browser console: "cannot connect to an AudioNode belonging to a different audio context"): `applySound` builds the instrument of an engine that is not the current one under the CURRENT Tone context (so e.g. the 'live' engine's master gain and limiter can sit on the 'preview' context), and the vibrato was made on `e.context`. It is now made on the master gain's own context (`master.context`). Reproduced in headless Edge (test note first, then the Voice preset) and fixed. The underlying quirk (an engine's nodes not always on its own context) was NOT changed, to keep the audio paths the owner tuned on the phone as they were.
- Voice level (owner: two voices much quieter than one, on the phone): `voiceDb` (`app/audio.ts`) is now -1.5 dB per extra voice (0, -1.5, -3, -4.5 dB for 1-4 voices; was -10 log10(voices): 0, -3, -4.8, -6). From the measured worst case (four oscillators, no attenuation: peak 0.9 with two voices, 1.23 with four) the peak stays at or under about 0.76, below the limiter's ceiling (0.79); NOT re-measured (offline rendering hangs in headless Edge here), so check four voices with several oscillators by ear. Most of the quietness of everything comes from the per-waveform headroom (-12/-15 dB) and the oscillator overlap (-6/-9 dB), which were NOT changed; if two voices are still too quiet, those are the next lever (a master level setting would be the simple way).
- Semibreve icon fix (owner: a grey shade inside the note, seen in Dreamy): the hole of `semibreve` and `chord` (`icons.ts`) is a mask whose shapes inherited the icon's stroke (currentColor, 1.5-2 wide), so a stroke centred on the edge of the hole filled most of it with a faint shade. The mask shapes now have `stroke="none"`: a clean, crisp hole. Applies to the menus, the medals (counterpoint, Armonia) and every other use.
- Dettato (owner): the badge title has no "Perfetto:" prefix any more ("Dettato melodico (Bronzo)"; `badgeTitle` in `toast.ts`, only "Senza errori" keeps a prefix). "Ascolta le mie note" (playing back the written notes, felt like cheating) is hidden by default; the setup has "Ascolto delle mie note (non conta nei progressi)" (`listenMineOn`, not saved, like "Suono mentre scrivo") to show the button, and once the written notes have been played in a melody the check is not recorded (`assisted`, same as the sound while writing).
- The Armonia badge title is just "Armonia (Oro)" too (no "Senza errori:" prefix, owner: the goal line says it); only the counterpoint ones keep the prefix.
- The counterpoint badge title has no "Senza errori:" prefix either: every title is just the name of the exercise (`badgeTitle`: "1a specie - 2 voci (Oro)"); `it.badges.clean` and `it.badges.perfect` are no longer used for titles.

## Round of owner requests (tempo unit, theme badges, tuner names)
- Tempo unit (owner's request): in the counterpoint exercise (one unit per species) and in Armonia, a dropdown to the right of the tempo box says which note the tempo NUMBER counts: semibreve, minim, crotchet (default crotchet, so nothing changes until chosen). The number is the global tempo (`AppSettings.tempo`) so 60 can stay while species 1 counts it on the semibreve (60 = 240 quarters), species 2 on the minim (120) and species 3/5 on the crotchet (60). Stored in `AppSettings.tempoUnits` (keys `species1`..`species5`, `harmony`; unknown or wrong entries dropped); the playback tempo is `quarterTempo(tempo, unit)` (`core/playback.ts`, clamped to 30-240 quarters, so a semibreve above 60 stops at 240), `playbackTempo` / `tempoUnitAccess` in `app/tempoControl.ts`; the select follows the species chosen on the page (`TEMPO_UNIT_REFRESH`). NOT added to the dictation (its suggested tempo is in quarters), solfeggio, metronome or intervals. Not looked at on screen (no browser available in that session): check how the row wraps on a phone.
- Theme badges (owner): the hours must be in a row with ONE theme: `addThemeTime` (`core/badges.ts`) forgets the count of every theme when the theme in use changes (`BadgeState.theme`, the theme the clock last counted); a badge already earned stays. Old saves (no `theme`) keep their count until the first change.
- Tuner names (owner): Do, Do♯, Re, Mi♭, Mi, Fa, Fa♯, Sol, La♭, La, Si♭, Si (and C, C♯, D, E♭, E, F, F♯, G, A♭, A, B♭, B in English): flats for the black keys that are not Do♯/Fa♯.
- Tempo unit cap (owner: a semibreve at 240 played like 60): the box with a unit takes at most `maxTempoFor(unit)` (semibreve 60, minim 120, crotchet 240, `core/playback.ts`); choosing a unit (or switching to a species with another unit) brings the number DOWN to that maximum, so the number shows the real speed. The number is the global tempo, so going back to crotchets leaves it at the lowered value. The settings box (no unit) still goes to 240.

## Tonal counterpoint (planned, owner's idea; draft only)
- Plan (owner): a global setting "Contrappunto: Modale / Tonale" that changes only the rules used for checking and for the solutions; the five species with 2-4 voices stay, then new sections after the voices: Canon (leader written by the user, follower generated by interval, delay, optional inversion / retrograde (crab) / augmentation / diminution, real or tonal transposition, accidentals editable on the follower, "Genera" then "Correggi"; the leader's last stretch (as long as the delay) is free, plus 0-2 free coda bars) and later, maybe, the Fugue (exposition first). Free Armonia (one staff per voice, free note values, rests) is a separate bigger step; "Mostra soluzione" stays there (the strict beat-by-beat solution is a valid free exercise).
- Order agreed: the tonal pilot first (species 1-2, two voices), then Canon, then free Armonia, then the other tonal species and voices, then the fugue.
- Reference: Walter Piston, *Counterpoint* (1947), owner's copy kept in the project root as a PDF and GITIGNORED (never commit it; use it only to check ideas, never copy its wording or examples; the app's texts and examples are our own). Draft rule sheet: `docs/tonal-counterpoint-rules-draft.md` (items marked [P] from Piston, [C] common practice, [?] owner's decisions). Key finding: Piston is not species-based and says most details have no inviolable rule, so the tonal setting has few errors and more suggestions/remarks (hidden fifths/octaves only a suggestion, neighbour notes allowed, suspensions/appoggiaturas/cambiata/escape tones described).
- Consulted books for the tonal rules (owner's copies in the project root, PDFs, gitignored by `*.pdf`; never commit, never copy wording or examples): Piston (*Counterpoint*, text layer, free style, no species), Gauldin (*A Practical Approach to 18th-Century Counterpoint*, revised ed., text layer; "quasi-species": note-against-note, 2:1, 3:1/4:1, free; its bibliography surveys the tonal species manuals: Parks, Trythall, Kennan, Salzer-Schachter, Schubert-Neidhofer), Salzer & Schachter (*Counterpoint in Composition*, scanned images without text, one PDF page = a spread, book page p = PDF page p/2 + 24; strict species 1-5, two and three parts; read so far: first species rules and the start of three-part). Idea for the rule classes: error when the sources agree it is forbidden, suggestion where they differ, remark where one allows it.
- Owner's decision on the tonal reference: Salzer & Schachter has priority (strict species, fixed rules, fits the scoring: the app is for exercises, not for composing); Gauldin and Piston are consulted when there is a doubt. This replaces the "error only when the sources agree" idea above: an error is what Salzer-Schachter forbids; where it is silent or doubtful, the others decide the class (suggestion or remark).
- Text of the three books is kept in `reference/` (gitignored, copy it by hand to another machine): `piston-counterpoint.txt`, `gauldin-18th-century-counterpoint.txt`, `salzer-schachter-counterpoint-in-composition.txt` (OCR with tesseract of the scan, one block per PDF spread, music examples are garbage; headings searchable, e.g. "FIFTH SPECIES"). Draft rule sheet with Salzer-Schachter priority: `docs/tonal-species-rules-sheet.md` (two voices, species 1-4 done, species 5 and the three-voice chapters not yet read); it supersedes sections 1-4 of `docs/tonal-counterpoint-rules-draft.md`.
- Tonal rules, owner's decisions so far (details in `docs/tonal-species-rules-sheet.md`, sections G-L): hidden fifths/octaves E, crossing/overlap E, opening only octave/fifth, neighbour notes from species 3, suspensions never resolve upward, score shares as drafted; leaps of a sixth allowed with a counter per exercise (S above a small limit, 1-3 to tune) and S if not followed by a change of direction; interrupted syncopation allowed (R, S if over about a third of the measures). The S&S cantus firmus chapter (section I of the sheet) is meant for generating AND checking the tonal cantus firmi. The "?" theory pages of the tonal setting use examples generated by our solver (one correct, one wrong), never book examples. Read so far of S&S: cantus firmus, species 1-5 in two parts, three-part first species; three-part species 2-5 still to read.
- Notes for later, after the tonal mode is built (owner): progress (I miei progressi) is stored SEPARATELY for modal and tonal counterpoint; the tonal one has only ONE badge level (no bronze/silver/gold); Ad Parnassum stays for the modal (Fux) exercises (the name comes from Gradus ad Parnassum), and a second special badge is added for the tonal / 18th-century counterpoint, with a Bach theme.
- Four-voice tonal rules: section O of the rule sheet (derived from three parts; owner: inner-outer hidden perfects use the three-part exception, a middle unison is S).
- Tonal counterpoint: the architect's design is in `docs/tonal-counterpoint-design.md` (22 open questions in its section 10). Stage 1 (plumbing) built: `rules/style.ts` (`CounterpointStyle`, `DEFAULT_STYLE`, `UnsupportedStyleError`), `rules/ruleBook.ts` (`ruleBookFor(style, exercise)`, modal book only), `checkExercise(exercise, style = 'modal')` and `checkCantusFirmus(exercise, style)`; tonal throws until built; solvers, score, jobs and app not touched yet (the design's factories and solver prefix lists wait for stage 3-4). Suite green (914 tests).
- Tonal counterpoint, owner's answers (all in `docs/tonal-counterpoint-design.md` section 11): progress is NOT split: one log, one key, one screen, counterpoint entries carry an optional `style` (absent = modal) and the card has a style filter (owner left the choice to Claude); a weak-beat unison in species 2 that is not approached and left by step in opposite directions is an error; subsidiary high point missing = suggestion; Modale/Tonale switch in the settings and on the counterpoint menu; the tonal special badge will NOT be named "Bach" (name and design later); a unison opening above the cantus is allowed only when the cantus descends first (the sheet had it backwards, fixed).
- Tonal stage 2 built: `rules/tonal/cantusFirmus.ts` (19 tonal cantus rules with the owner's thresholds, `tonalCantusRules`, `tonalCantusPrefixRules`; the repeated climax is not a prefix rule), tests next to it; `ruleBook.ts` has `cantusRulesFor(style)` and `checkCantusFirmusIn(style, exercise)` (`checkCantusFirmus` stays modal-only to avoid a circular import); `forbiddenLeapLine(line, { sixths: 'allowed' })`; new rule ids and messages (it/en) for the tonal cantus. The tonal cantus generator will share the modal generator's search with the tonal rule book (the rule sets stay separate: range, leap count and sixths conflict with Fux's). Suite green (928 tests). Next: tonal species 1 rules (stage 3).
- Tonal stage 3-4 built (species 1, two voices): `rules/tonal/species1.ts` (`tonalSpecies1Rules`, `tonalSpecies1Prefix`), registered in `ruleBookFor('tonal', ...)` (species 1 only; other species/voices still throw `UnsupportedExerciseError`); `solveSpecies1` and `hasSpecies1Solution` take `style` (tonal memo key also holds the highest pitch and whether it was reached twice; minor candidates include the raised 6th/7th); `generateCantusFirmus({ style: 'tonal' })` uses the tonal cantus rules and requires a tonal first-species solution above and below (60 cantus firmi in 5 keys: no failure, worst 0.56 s). New rule ids with it/en messages. Still to do: tonal species 2 (needs the design's Q answers, now given), score profile, the app (setting, menu toggle, work slots, progress `style` field, theory pages with generated examples), badges. The solver-memo test the design asked for (search with and without memo) is not written yet. Suite green (941 tests).
- Tonal species 2 (two voices) built: `rules/tonal/species2.ts` (`tonalSpecies2Rules`, `tonalSpecies2Prefix`; pair rules of species 1 reused because they look at every sounding point; new ids downbeatPerfects, ottavaBattuta, quintaBattuta, sameDownbeatInterval, thirdLeapAcrossBar; weak-beat unison: remark only if reached and left by step in opposite directions, else error), registered in `ruleBookFor`; `solveSpecies2`/`hasSpecies2Solution` take `style`. Scoring needs no tonal profile (same numbers, contrary-motion target 40%, owner confirmed). Not done: the 'missing subsidiary high point' suggestion (needs a precise definition), tonal wording of the weak-beat dissonance message (it still names Fux for neighbour notes), the solver memo test. thirdLeapAcrossBar is provisional (S&S only says 'better between beats 1 and 2 than across the bar').
- Tonal species 2 follow-ups done: `noSubsidiaryClimax` (S, local peak that is not the main climax; valleys also count in the lower voice; sheet section P), the weak-beat dissonance message is worded for the tonal setting (`params.tonal = 1`, neighbour notes come with species 3, no mention of Fux), thirdLeapAcrossBar stays a suggestion, the solver-memo test is skipped (owner: only if the architect needs it).
- Tonal counterpoint, stage 7 (app side) started: the style is `AppSettings.counterpointStyle` (settings screen select; also a select at the top of the counterpoint menu; both dispatch `COUNTERPOINT_STYLE_CHANGED` on `document`, which the open exercise screen and the menu listen to). The exercise screen holds a `style`, passes it to `generateCantus`, the worker jobs (`cantus`, `completable`, `solution`) and `checkExercise`; tonal offers only major/minor (`modeChoicesFor`, `randomChoice(..., style)` in `tonalityChoice.ts`) and only species 1-2 in two voices (`styleOffers` in `screens/counterpointStyleOffer.ts`; other chips/options are disabled; a style change that leaves the current species unavailable goes back to 1a specie, two voices and says why, `exercise.styleLimited`). Work slots are separate per style (`slotKey(species, voices, style)`: modal keys unchanged, tonal `tonal:1:2`). Progress: tonal entries are logged under the skill `tonal:<species>:<voices>` (own family, so modal badges and Ad Parnassum, which look at `counterpoint:`, never count them; this replaces the optional `style` field of the design); "I miei progressi" has a style select in the counterpoint card and weak spots show "Contrappunto tonale" as a family. Not done yet: theory "?" pages for the tonal style (the help still shows the modal text), the tonal medal/special badge, the check on a phone.
- Tonal theory pages built: `theoryScreen(species, voices, style)`; for the tonal style (species 1-2, two voices) the text is `THEORY_TONAL_IT` (both languages) and the examples come from the worker job `examples` with `style: 'tonal'` (`tonalExamplesFor` in `app/theory/examples.ts`: a correct example over a generated tonal cantus in C major, and one with a deliberate mistake made by `withDeliberateMistake`, which nudges one counterpoint note until the tonal correction reports an error; the wrong notes are red and the caption quotes the correction's first message). Never taken from a book.
- Tempo moved to the exercise pages (owner's request): the global "Tempo" and "Tempo degli intervalli" cards were removed from the settings; the interval screens now have their own tempo box (`intervalTempo`); counterpoint, Armonia, dictation, solfeggio and the metronome already had one. The stored settings are unchanged.
- Tonal theory pages: the "how the cantus firmus is made" section was removed (owner: the program gives the cantus firmus, the user never writes one, so its rules do not belong in the help).

## To do (owner's reminder, for the end of the tonal work): "About" section
- A page "About" / "Informazioni" (menu entry or at the bottom of the settings; owner's idea, to be done after the tonal species): (1) the aim of the app: not making music but training and improving the musical skills of a musician; (2) the references (Fux, Salzer & Schachter, Gauldin, Piston, the Bach chorales and OpenScore Lieder sources, fonts, licences: see `NOTICE.md`); (3) a few words about the owner and about Claude's help in the work (the owner to write or approve the text); (4) a quotation on VITRIOL (Visita Interiora Terrae Rectificando Invenies Occultum Lapidem) and how it applies to counterpoint as a rebirth of the musician: the owner remembers it from a counterpoint manual he consulted long ago and wants that exact one cited; the owner is to name the book (or we look for it), the quotation must be exact and from a source we may cite (short quotation with its reference; check the licence if it is not public domain). Both languages.
- Tonal species 3 (two voices) built: `rules/tonal/species3.ts` (`tonalSpecies3Rules`, `tonalSpecies3Prefix`, registered in `ruleBookFor('tonal')`; structure rule = the modal `species3Rhythm`, a crotchet rest may open it). Sheet section D. New rule ids with it/en messages: `neighborOnThirdBeat` (S), `skippedPassingTone` (R), `perfectDownbeatRun` (S), `unbalancedLeap` (S), `climaxBeat` (R), `fifthLeaps` (S); `weakBeatDissonance` has a species 3 wording (`params.species = 3`). Decisions taken where the sheet is open: a dissonance must have consonances on both sides (two dissonances in a row are an error, except inside a double neighbour, which may start from either neighbour); a skipped passing tone is only "leap of a third into the dissonance, step on in the same direction" (the other order is an error unless it is a cambiata); the cambiata is accepted on crotchets 2 and 4 (a leap of a third on, then a step the other way, all consonant after the dissonance), the mirror too; perfect intervals by distance (`tonalSpecies3Perfects`): neighbouring or one note between = E (two afterbeats with one note between = S), two between = E only if one of the two is reached by a leap and one is a downbeat, three between (downbeat to downbeat) free; hidden fifths/octaves E into a downbeat (S on an afterbeat, which cannot arise with a held cantus), the final octave by a cadence exempt; downbeat perfects: S for three or more in a row, or two in similar motion with a leap into the second; `fifthLeaps` replaces `sixthLeaps` (S above two leaps of a fifth or more; the sheet says "rather more sparingly" than species 2); high point reached twice is E unless the second is a decoration of the first (at most two notes between, all within a major third: `tonalMultipleClimax3`); "subdivision of a large leap" is covered by `consecutiveLeaps` (S, as in species 1/2: the brief's "E for two leaps in the same direction" was not changed); `noSubsidiaryClimax` is reused as is (no upper limit on subsidiary points); high point on a weak crotchet is a remark (a low point on a strong one is enough for a lower counterpoint). Solver: `solveSpecies3`/`hasSpecies3Solution` take the style; for tonal third species `hasSpecies3Solution` tries the strict (no suggestions) search first, because the exhaustive search could take minutes on a bad start (its node limit is 400,000 at about 1 ms each); a solution of a minor key above the cantus often has a few suggestions. Speed (measured on 24 generated cantus firmi in C major, A, D and F# minor, 8-14 notes): in the tonal third species the search only tries the unison or octave for the final note and, for the last crotchet of the penultimate bar, only the notes that can make the cadence (`cadenceReachable`: 85 s became 6 s on one minor case); the exhaustive search restarts 4 times with 3,000 nodes each; `hasSpecies3Solution` tries strict searches with seeds 0-2 first. Typical solution 0.2-3 s; minor keys with the counterpoint above are the slow case (strict search finds nothing, a solution has suggestions): up to about 30 s for a solution and 10-40 s for the completability check, so `newCantus` may take long there (it runs in the worker). The dissonance rule waits for the second note after the one it judges (it adds the next note to the finding's notes while that is missing, so the solver's partial search does not reject a cambiata or double neighbour too early). App: `styleOffers` gives species 1-3 in tonal, texts and `THEORY_TONAL_IT` (1-3) in both languages, `tonalExamplesFor(3)`, `completable` checks species 3 with `hasSpecies3Solution`. Doubtful for the owner: the exact limit of `fifthLeaps` (2), whether a neighbour note on crotchet 3 should be S or E, and cambiata starting on crotchet 3 (accepted).
- Tonal species 4 (two voices) built: `rules/tonal/species4.ts` (`tonalSpecies4Rules`, `tonalSpecies4Prefix`, structure rule = the modal `species4Rhythm`), registered in `ruleBookFor('tonal')`. Sheet section E and H. New rule ids with it/en messages: `unusualSuspension` (S: 9-8 and 2-1 above, 4-5 below), `suspensionRun` (S: more than three of the same form in a row; 4-5 below twice in a row), `consonantSyncopations` (S: more than two thirds of the ties, from three ties on, are consonant), `interruptedSyncopation` (R), `missedSuspension` (S: the interrupted bar could have held a suspension of an accepted form that steps down to a consonance), `unsyncopatedShare` (S: more than a third of the bars that could be tied are not), `perfectsByLeap` (S: perfect interval reached by a leap in more than two consecutive bars); `syncopation` has a new reason `seventhBelow` (E: 7-8 below). Decisions where the sheet is open: a dissonant downbeat must be the tied note (as in the modal rule), prepared by a consonant weak half, a second/fourth/seventh, resolved by a step down to a consonance (E otherwise); the weak half is consonant in a bar that prepares or resolves a tie and free as in tonal species 2 (passing note) in an interrupted bar; parallel fifths/octaves "taking the tie away" are E only when a dissonant tie lies between the two weak halves (a consonant tie between them allows them; `perfectsAcrossSuspension`), hidden/parallel ones between neighbouring points are `tonalPerfectMotion` as in species 2; a unison on a downbeat is allowed when it is the held note met by the cantus (oblique), E when struck; the 2-1 resolution unison on the weak half is judged as the suspension form (S) and not as a weak-beat unison; the first/last bars follow species 2 (an opening minim rest, no tie into the last bar, the weak half of the penultimate bar is the cadence note, `tonalCadence`). Solver: `solveSpecies4`/`hasSpecies4Solution` take the style; for tonal species 4 the search only tries a unison or octave for the final note and the notes that can make the cadence for the weak half of the penultimate bar (`cadenceReachable`, now general in the number of parts), and the exhaustive search restarts 4 times with 3,000 nodes. Measured (21 generated cantus firmi in C, G, E flat major, A, D, F sharp, C minor, 10-14 notes, above and below): completability 15-105 ms; a solution 0.1-1.3 s for 10-11 notes, 4-8 s for 14 notes (strict, no suggestions, in most major keys and in minor with the counterpoint below for 11 notes; the other minor cases have only suggestions, mostly leap recovery, consecutive leaps and spacing, from the exhaustive search; no solution had errors). App: `styleOffers` gives species 1-4, `THEORY_TONAL_IT` has species 4 in both languages, `tonalExamplesFor(4)` (`withDeliberateMistake` skips the second half of a tie), `completable` checks species 4, texts that list the species on offer say four. Doubtful for the owner: the limits `MAX_CONSONANT_SHARE` (2/3), `MAX_UNSYNCOPATED_SHARE` (1/3) and `MAX_SAME_SUSPENSION` (3) in `species4.ts`; whether a lower 4-5 may be repeated once (S from the second one now); the solver only writes consonant weak halves (it never writes an interrupted bar with a passing note, so its solutions interrupt the syncopation only where it finds no tie, and show it as remarks).
- Tonal species 5 (florid, two voices) built: `rules/tonal/species5.ts` (`tonalSpecies5Rules`, `tonalSpecies5Prefix`, rhythm `tonalSpecies5Rhythm` from `rules/species5.ts`), registered in `ruleBookFor('tonal')`; sheet section J. `floridPatternsFor`, `floridTieAllowed` take the style (modal unchanged): tonal patterns have no semibreve before the last bar, one pair of quavers at most (second or fourth crotchet), "two crotchets and a minim" only when the minim is tied (`halfTie` error), ties from a weak-half minim to a minim or crotchet and from the fourth crotchet to a crotchet, never into the last bar. Rules: `tonalSuspension5` (downbeat dissonance only as a tied 2/4/7 resolved by a step down to a consonance; forms as in species 4; the dissonant note may be a crotchet followed by one consonant decorating crotchet before the resolution on the second half; resolution on the second crotchet = S `lateResolution`), `tonalWeakDissonance5` (tied note consonant; minim only passing; crotchets as in species 3 by offset; quavers by step in and out, either direction, between consonances), `eighthMotion` (E `eighthStep`: the pair and the note after it by step; S `eighthLeapIn`), `tonalSpecies5Perfects` (species 3 distances; downbeat to downbeat with a minim between: octaves E, fifths S unless emphasised by a leap), `perfectsAcrossSuspension5`, `tonalUnisonInMiddle5`, S `valueRun` (more than two bars in a row of minims, or of crotchets; quavers do not count); the rest are the species 1-4 tonal rules. Solver: `solveSpecies5`/`hasSpecies5Solution` take the style; tonal uses `tonalSpecies5Prefix`, tonal figures (no semibreve, no two-in-a-row of the same prevailing value, a tied minim after two crotchets), quavers by step, the final unison/octave and the cadence-reachable filter, a short strict search (6 x 700 steps) and 14 restarts of 2,500 nodes. Measured on 20 generated cantus firmi (C, G, E flat, D, F major; A, D, F sharp, C, E minor, 8-14 notes, above and below): all solved without errors, 34 of 40 without any suggestion; completability usually 0.03-4 s, worst 11-19 s (two cases); a solution 0.05-4.6 s, once 12 s. Editor: `EditorState.style` / `Arrangement.style` (only set when tonal; saved as `style: 'tonal'`, old saves modal; tonal work slots always load as tonal) makes the palette and ties use the tonal patterns (`canTieTonal`; a tie to an empty next cell makes a note of the same value); a bar of two crotchets and a minim is accepted by the editor and flagged by the correction until the minim is tied. App: `styleOffers` gives all five species in two voices, `THEORY_TONAL_IT` has species 5 (both languages), `tonalExamplesFor(5)`, `completable` checks species 5, texts that list the species on offer say five. Doubtful for the owner: fifths with only a minim between on downbeats are S (S&S: "not emphasised"), E if emphasised by a leap; a dissonant quaver needs consonant neighbours and step motion; the half-note preparation of a suspension is not enforced (any consonant tied note prepares it); `valueRun` counts bars, not half-bars; the optional "prevailing value should change mid-measure" is not built; a suspension prepared by a tied crotchet (the fourth crotchet tied to the next crotchet) is accepted like one prepared by a minim.
- Style and badges (owner's decisions): the Modale/Tonale style is changed ONLY in the global settings (the select on the counterpoint menu was removed again; the menu still follows a change made there). Badges are stored apart for the two styles (tonal entries have their own `tonal:` skill) and the badge page shows only the counterpoint badges of the style in use, under the heading "Contrappunto" or "Contrappunto tonale" (`it.badges.sections.tonal`); Ad Parnassum belongs to the modal ones. The tonal medals (one level each) and the second special badge are NOT built yet: the tonal page shows "coming soon" (`tonalSoon`). The other sections (Armonia, Ear training, Costanza, Temi) are shown in both.
- Badges, owner's later decisions (to build with the tonal medals): the badge page heading for the Fux ones is "Contrappunto modale" / "Modal counterpoint" (done); the tonal medals look like the modal ones, with an "M" on the modal medals and a "T" on the tonal ones to tell them apart (not done yet: the banner text now reads species-voices, e.g. "1s-2v"); the tonal medals have ONE level, with the streak threshold to be decided (the "40+ score" the owner mentions is not the same as the 10 exercises without errors in the design: to confirm with the owner); add badges for the Canon too, among them a crab-canon medal (a crab icon, earned when a retrograde canon exercise is written successfully).
- Tonal first species in three and four voices built (cantus firmus in any voice): `rules/tonal/multivoice.ts` (`tonalMultiRules`, `tonalMultiPrefix`, registered in `ruleBookFor('tonal')` for first species only; sheet sections K and O). Chords: consonant with the bass, upper voices consonant or a perfect fourth, a tritone only in the diminished 6 chord (`isDiminishedSix`); opening = tonic chord with the tonic in the bass and only the tonic doubled; closing = tonic in the bass, outer voices octave/unison, only tonic-triad notes; cadence = complete V / V6 / vii6 (leading tone rises, second degree of an outer voice falls; V in root position a remark; leading tone in an inner voice not rising a suggestion); parallel/antiparallel perfects E between any pair; hidden perfects E between the outer voices, between inner and outer accepted when the other outer voice moves contrary (and the top by step), else E with three voices and S with four, S between inner voices; unison in the middle E with three voices, S with four; crossing E, overlap S (owner's sheet only names crossing; with E the four-voice solver found nothing in many cases); outer voices at least a fifth apart in the middle and at most two octaves (E), above a thirteenth S; leading tone doubled E, tripled note in the middle E, doubled fifth S, more than two incomplete chords in a row S; the melodic rules of tonal species 1 for every counterpoint voice, the repeated climax only S; no simultaneous-leaps rule. New rule ids: `multiOpening`, `multiClosing`, `multiCadence`, `chordDoubling`, `incompleteChords`, `outerSpacing`, `upperSpacing`. `solveMulti({ style: 'tonal' })` cuts the chord lists of the first, the last two and the other bars by these rules before the search (an empty list = no solution at once); unisons are generated only in the first and last chord. `harmonicPoints` now keeps its result per `voices` array (same results, three times faster searches). Measured (this machine, 9 notes): three voices 0.01-4.6 s, four voices 2-11 s; with four voices many cantus firmi cannot be completed (bass cantus in a high register, soprano cantus in minor), `completable`/`newCantus` handle it as in the modal setting. Four-voice solutions have more suggestions (up to ~25 in the exhaustive round). `styleOffers`: tonal offers every species in two voices and the first species in three and four; `THEORY_TONAL_MULTI_IT` and `tonalExamplesFor(species, voices)` (a correct example and one with `withDeliberateMistake`, which now tries every counterpoint voice). Species 2-5 in three/four voices in the tonal setting: not built.
- Bass cantus firmus placement (owner: "use a limit for the cantus in the bass, the SATB ranges should be respected"): measured with four voices, a tonal bass cantus below E2 had no solution in nearly every case (11 of 28 probes failed). `placeCantus` (`core/voiceRanges.ts`) now chooses, among the nearest octaves, the one that keeps every note inside the bass range when the cantus is in the LOWEST voice (strict range, no tolerance); upper voices keep the old rule (they tolerate notes outside). After the change 2 of 28 probes failed (cantus entirely below about G3). Tests unchanged except the bass register one (mean within 8 of the target).
- Tonal three voices, two small items of the sheet (owner asked why they were missing): "the middle voice closer to the top" is now a suggestion (`middleVoiceLow`, `tonalMiddleVoiceHigh` in `rules/tonal/multivoice.ts`, three voices only, not the first and last chord, when the outer voices are an octave or more apart). "Parallel 6 chords" needs no rule: the exception only says that all three voices may move in parallel in a series of sixth chords, and our parallel fifths/octaves rules already do not fire there (a 6 chord has no fifth against the bass); the suggestion for more than three parallel thirds/sixths still applies to a long series.
- Tonal species 2 in three and four voices built (one active voice in minims, any voice but the cantus firmus; the other voices in semibreves; sheet sections M and O): `rules/tonal/multiSpecies.ts` (`tonalMultiSpeciesRules`, `tonalMultiSpeciesPrefix`, `tonalMultiSpeciesRhythm`, registered in `ruleBookFor('tonal')` through `tonalMultiSpeciesShape`). Same structure as the modal `multiSpecies.ts` (it reuses its `pairExercise`, `chordExercise`, `remap`, `unique`, now exported): the chords at the semibreve (the active voice's chord note, see the modal notes) go through the tonal first-species rules for more voices, and what those say about the active voice's own line is dropped (`CHORD_KEEP` lists what stays); the active voice against each other voice gets the two-voice tonal rules of the species (every pair; the upper-voice perfect fourth is allowed, a tritone only in the diminished 6 chord), its melody is judged once. Only the species-specific part lives in a `SpeciesKit` (`rhythm`, `pair`, `outerPair`, `melody`, `weakIds`, `prefixPair`, `prefixMelody`, `perBar`) in `KITS`, so species 3, 4 and 5 add a kit and nothing else there (plus `SLOTS` and the filling in the solver). Claude's choices to review: a new error `restOpening` (an opening rest in the active voice: every other sounding voice against the lowest sounding one must be unison/octave, fifth or third/tenth; a sixth or a fourth is an error, S&S "lower sixth/fourth"); a hidden fifth/octave that involves an inner voice is a suggestion in three and four voices (the sheet's exception simplified, no contrary-motion test); the same perfect interval on two downbeats is a remark when the active voice is an inner voice ("more tolerable"); a unison in the middle is a suggestion with four voices; a repeated high point of the active voice is a suggestion unless it is the top voice; crossing and overlap with a neighbour are a suggestion when the active voice is inner (S&S lets the middle voice cross). Not done: the "at most three parallel thirds/sixths between the whole-note voices" is the first-species rule on the chords as it was; the contrary-motion test of the hidden-perfect exception.
- Tonal species 2 solver (three and four voices): `solveMultiSpecies` / `fastSolution` / `hasMultiSpeciesSolution` take `style: 'tonal'` (modal paths untouched; tonal species 3-5 throw `RangeError`, `completable` says false for them). The skeleton is `solveMulti({ style: 'tonal' })`; the active voice is then searched depth first over its free notes (bar by bar, with an opening rest or not) against the prefix rules (`tonalMultiSpeciesPrefix`, the last placed weak note not judged yet), and the result is accepted only if the whole tonal rule book finds no errors. Quality search (no suggestions if possible, else the fewest of six fillings; 15 s) falls back to the fast search with seed 0, which is what `completable` runs, so an offered cantus firmus always has a solution; the fast search gives up after two skeleton searches that find none. Measured on 20 cases (3 and 4 voices, major and minor, cantus and active voice in different places): a solution takes 0.1-0.4 s usually, 1.7-2.4 s in some, worst 10 s (D minor, three voices) and 4.5 s (B flat, four); preparing a cantus firmus took up to 24 s (F minor, four voices, cantus firmus in the bass), the same cost as the first species there. The editor, menu, jobs, `styleOffers` and the "?" page (`THEORY_TONAL_MULTI_SPECIES2_IT`, solver-built correct and wrong examples in 3 and 4 voices) take species 2 in the tonal setting now; species 3-5 in more voices are still "soon".
- Tonal species 3 in three and four voices built (one active voice in four crotchets, a crotchet rest may open it, no ties; the other voices in semibreves): a `SpeciesKit` for species 3 in `rules/tonal/multiSpecies.ts` (`SPECIES3_KIT`; rhythm `species3Rhythm`, pair rules = the two-voice tonal species 3 ones from `rules/tonal/species3.ts` for the active voice against every other voice, melody rules of the two-voice tonal species 3, `perBar` 4; the chord note of a bar is the first crotchet, in the penultimate bar the fourth (the cadence), after an opening rest the second), `tonalMultiSpeciesSupported(3)` is true, `ruleBookFor('tonal')` takes it, `SLOTS[3] = 4` in the solver (`fillTonal`), `styleOffers`, strings (it/en, "1a, 2a e 3a specie" / "species 1, 2 and 3"), `THEORY_TONAL_MULTI_SPECIES3_IT` (it/en) and examples (`tonalExamplesFor(3, 3|4)`, correct + deliberate mistake, built in the worker). No new rule ids. Owner's decisions applied to species 2 AND 3 in this step: (1) a hidden fifth/octave between an inner voice and an outer voice is NOT reported when the S&S three-part exception holds (the other outer voice moves in contrary motion and, if the top voice is one of the two, it moves by step: `hiddenException` in `multiSpecies.ts`, same test as `hiddenAccepted` in `multivoice.ts` but taken at the moments the pair sounds together, whatever the rhythm), otherwise it stays a suggestion; between the outer voices it stays an error; (2) a repeated high point of the active voice is an ERROR when it is the top voice and only a REMARK (no score change) in an inner voice or the bass (it was a suggestion). Solver: the skeleton search of species 3 refuses a chord where the active voice makes a tritone with another voice (the diminished 6 chord; its crotchets around it could not be written correctly: it made some searches take 80 s, now 3 s; species 2 is untouched). Measured on 20 cases (3 and 4 voices, major and minor, cantus firmus and active voice in different places): a solution takes 0.2-3.5 s usually, up to about 12 s; preparing a cantus firmus up to 6 s (some cases much more earlier, see the species 2 note). Open: S&S's "leading tone on the fourth crotchet, repeated there if earlier" has no rule of its own (the chord rules of the cadence judge the fourth crotchet); the solutions have suggestions (strict ones are rare); species 2 can still hit the same tritone-on-the-cadence-note problem (not seen); species 4 and 5 in more voices remain "soon" (`KITS`, `SLOTS`, `fillTonal` and `styleOffers` take them one at a time).
- Tonal species 4 in three and four voices (built; rules to be reviewed): `SPECIES4_KIT` in `rules/tonal/multiSpecies.ts` (one voice syncopating, a minim rest may open it, the weak half tied over the barline, never into the last bar; the others in first species; the chord of a bar is the note struck on the weak half, the first sounding note in bar 1, as in the modal code, `chordEvent`). Pair rules: the two-voice tonal species 4 rules (`rules/tonal/species4.ts`: suspension forms by side, weak half consonant, perfects across a suspension, suspension runs, consonant-syncopation share, interrupted syncopation as remark or suggestion) applied to the active voice against EACH other voice, so a suspension is right against both and the weak half is consonant with both; melody rules of species 2; the loosenings of `loosen` are the common ones (hidden perfects with an inner voice, repeated high point error only in the top voice). A tied perfect fourth between two upper voices is a consonance (`syncopation` joins `dissonance` and `weakBeatDissonance` in that filter). Solver: `solveSyncopated` now also serves the tonal setting (`style`): a first pass looks for chord skeletons where every bar can be tied (`held`: consonant with every voice, or a 2nd/4th/7th against the voices it clashes with, resolved by a step down; a 7th only when the active voice is the upper of the pair; skeletons with a tritone with the active voice refused), and since with the tonal chord rules such skeletons are few (cantus firmus in the bass: often none), a second pass takes any skeleton and writes the bars whose held note is not usable WITHOUT the tie (an interrupted syncopation, a remark in the rules): `newDownbeat` picks a new consonant downbeat near the weak half before it (no unison with another voice, no raised 6th/7th, no parallel or hidden perfect with the previous weak half, not the highest or lowest note of the line, near the bar's chord note), and 12 random variants per skeleton are tried. The modal path is unchanged (same attempts, same random draws). Measured: 20 cases (3 and 4 voices, major and minor, cantus firmus and active voice in different places) all have a solution without errors, always with suggestions (strict ones are rare); a solution takes 0.02-1.7 s usually, about 14 s with four voices when the quality search runs out its 15 s limit and falls back to the fast one; preparing a cantus firmus up to 11 s (a fast solution succeeds on about 20-70% of the cantus firmi of a key, so `newCantus` needs a few seeds). App: `styleOffers` offers species 4, strings (`styleLimited`, the Modale/Tonale hint) name 1-4, theory text `THEORY_TONAL_MULTI_SPECIES4_IT` (both languages), the example is the solver's (species 4, voices 3 and 4, with a deliberate mistake); the editor needed no change (`canTie` already ties species 4 from the weak half, never into the last bar). Open: S&S's "consonant syncopation is poor in the bass" (S) and "a series of 6-5 with fifths above the bass is an error" have no rule of their own (the pair rules and chord rules judge them only indirectly); "prefer resolution into a complete chord" (S) is not checked beyond the chord rules; the cadence "suspension into the leading tone in a complete chord, otherwise break the species" is only judged by the chord and pair rules; species 5 in more voices remains "soon" (`KITS`, `SLOTS`, `fillTonal`, `styleOffers`).
- Tonal species 5 (florid) in three and four voices built (rules to be reviewed by the owner): `SPECIES5_KIT` in `rules/tonal/multiSpecies.ts` (the two-voice tonal species 5 pair rules against EACH other voice, so every dissonance and suspension must be right against all of them; chord of a bar = first struck note, in the penultimate bar the last note; rhythm `tonalSpecies5Rhythm`; melody rules of the two-voice species 5; the share of parallel thirds/tenths with the whole-note voices is NOT judged). Solver: `fillTonal` in `generator/solverMultiSpecies.ts` now takes a layout (units per bar in eighths; species 2 and 3 pass their fixed ones, so their searches and random draws are unchanged); species 5 draws a figure per bar (`floridLayout`: minims, crotchets, one quaver pair, no ties, no limping crotchets, the penultimate bar ends on at least a crotchet, no same figure three times, no more than two bars of one prevailing value), optionally a minim rest at the start (quality search only), pools filtered (downbeat and minims consonant with every voice, quavers by step) and shorter node budgets (`FLORID_*_NODES`; the fast search is plain figures only, three layouts per skeleton); skeleton chords where the active voice makes a tritone with another voice are refused, as in species 3 and 4. Measured on 24 cases (3 and 4 voices, major/minor, cantus and active voice in different places): all have a solution without errors, always with suggestions; preparing a cantus firmus 0.04-6 s, a solution 0.1-2.7 s, worst 8.3 s (the quality search runs its limit, then the fast one). App: `styleOffers` offers every species in 2, 3 and 4 voices (strings `styleLimited` and the Modale/Tonale hint updated), theory text `THEORY_TONAL_MULTI_SPECIES5_IT` (both languages), solver-built example with a deliberate mistake; the editor needed no change (tested: it writes exactly what the solver found, 3 and 4 voices). Open: the solver never writes ties or quaver-heavy lines and rarely a decorated suspension (plain solutions); the S&S cadence with a decorated suspension is judged only by the chord and pair rules; the parallel-thirds share between the whole-note voices has no rule.

## Canon (owner's idea, design in `docs/canon-design.md`; stages 1-4 built)
- Built so far (pure, `core/` only): `core/canon.ts` (`CanonSpec`, `canonLayout`, time maps `mapTime`/`retrogradeTime`/`scaleTime`, `leaderNotes`, `toEvents`,
  `canonKind`, `canonVoices`, `canonExercise`; pitch maps `transposeTonal`/`transposeReal`/`invertTonal`/`invertReal`/`inversionAnchor`/`applyMinorInflections`;
  `deriveFollower` returns the follower's notes or the leader notes that need a double accidental), tests in `core/canon.test.ts`.
  `Exercise.canon?: CanonSpec`: with it `exercise()` demands two counterpoint voices (species 1 at level whole, 5 at florid) and no cantus firmus.
  `ruleBookFor` returns `undefined` for an exercise with `canon` (the canon rule book is stage 4), so a canon is never judged as a species exercise.
  Audit of `cantusFirmusOf`: every caller is in species code or the editor/screens, none is reached by a canon yet.
- Decisions taken in the code: times in eighths; delay must be a multiple of 4 and not 0 unless retrograde; `canonLayout` is `undefined` for bars outside 8-14, a canonic
  part under 3 bars, or `delay > canonic`; notes are cut into tied pieces of 8, 4, 2 or 1 eighths on their own grid (no dotted values); a tonal answer drops the leader's raised 6th/7th
  in minor and `applyMinorInflections` raises the follower's own 7th before the tonic and 6th before a raised 7th (only where it has no chromatic deviation of its own; real answers
  and real inversions are not inflected); the inversion anchor is the tonal answer of the leader's first note (chromatic deviation negated), also for the real inversion;
  `deriveFollower` throws `RangeError` if a time falls off the eighth grid (diminution with a leader quaver: the structure rule will report it before).
- Owner's answers (Genera button, Proposta/Risposta, florid level, fixed total length with augmentation...) are in section 12 of the design. Next: stage 3 (factories in the tonal rules).
- Stages 3-4 built (rules, no generator/editor/UI yet): the factories of 4.6 (pure refactor, suite unchanged): `tonalSpecies5PerfectsWith(PairClock)`, `perfectsAcrossSuspension5With`, `weakDissonanceFor(target)` (`select` picks the points), `eighthMotionFor`, `valueRunFor`, `limpingCrotchetsFor`, `monotonousRhythmFor`, `tonalVoiceCrossingWith(severity, {perStretch})`, `voiceOverlapWith`, `tonalCadenceWith({ bass })`, `floridBarProblems` (in `rules/species5.ts`); `timing` gives a canon's bar as a semibreve. `src/rules/canon/`: `clock.ts` (bar-based downbeat, `CANON_CLOCK`, `pointTime`, struck notes), `structure.ts` (`canonStructure`, reasons layout/rhythm/leaderRest/leaderRhythm/boundary/quaverInDiminution/unrepresentable/follower/freeRhythm; `canonContext` = leader/follower voices, echo map, alterations), `dissonance.ts` (`canonDissonance`: both struck = error `together`, downbeat = suspension rules, off the downbeat = the species 5 weak rule per struck voice), `lines.ts` (line rules per level, derived accidentals of the follower exempt unless altered, `mergeEchoes`), `book.ts` (`canonRuleBook`, `canonPrefix`, `canonLeaderStart`, `canonAlteration`, canon unison rule, crossing S per stretch / R at unison and second, overlap S). `ruleBookFor('tonal', canon)` returns it (modal: undefined); `RuleBook.prefix?` added; ids `canonStructure`, `canonLeaderStart`, `canonAlteration` with it/en messages; `scoreExercise` needed no change. Not reused from the tonal species (judged by the pair rules or left out): `downbeatPerfects`, `ottavaBattuta`, `perfectDownbeatRun`, `perfectsByLeap`, `sameDownbeatInterval`; `consecutiveImperfect` counts every point, not only downbeats. Tests: `rules/canon/canon.test.ts`.
- Stages 5-6 built (generator of forward canons and its measurement): `generator/canon.ts` (`generateCanon({ spec, tonality, seed, deadline? })` -> `CanonSolution { exercise, leader, follower, strict }` or `undefined`; `canonWithMistake(solution, options, target, seed)` changes one leader note, re-derives the follower and returns the first version with exactly one error of `target` and no new suggestion), `CanonJob` (`kind: 'canon'`) in `generator/jobs.ts` (runs through the existing worker plumbing, `isQuick` false), tests in `generator/canon.test.ts`. Retrograde throws (stage 9). How it works: the rhythm is drawn first (level whole: semibreves; florid: `makeSkeleton` of `solver5.ts`, now exported, with the tonal figures, ties merged into one note; a draw that crosses the canonic end or has quavers in a diminution is redrawn; the follower's free notes are drawn the same way, with a half bar first when it enters mid-bar); then the leader's notes and the follower's free notes are searched in time order, the follower being `deriveFollower` of the leader written so far. A beginning is judged by the canon rule functions (`canonPendingRules`, `canonPrefixHard`, `canonPrefixSoft` in `rules/canon/book.ts`, `canonPrefixLines` in `rules/canon/lines.ts`, the structure being right by construction): the beginning is a two-voice canon exercise cut where the notes are known (the follower's answers as far as the end of the note just written; in a tonal minor answer the last two answers are left out because the minor inflections look two notes ahead), the rest filled with rests; findings of the dissonance, weak-beat and unison rules that touch the last two notes of a voice wait (a dissonance between two struck notes is final), and the high-point rule is left to the final check. Also: consonance of notes struck together is tested before building the beginning, the cadence is tested with the real `tonalCadenceWith` on a two-note exercise as soon as both voices' notes before the final are known (and the follower's last answer must be 2, 7 or leading tone as soon as the canonic part is written), and a second visit to a voice's highest or lowest note is made unlikely (a weight, not a rule). Rounds: three strict rounds (no suggestions, 600 steps; semibreves only) then up to 80 restarts with a new rhythm (no errors, 450 nodes each, memo of dead ends keyed by slot, the recent leader and free pitches and the climax state), 20 s limit; the final full `checkExercise(..., 'tonal')` decides, so a returned canon has no errors. Deterministic for a seed (unless the time limit is hit). `canonStats` exposes the last search (attempts, nodes) for measurement.
- Measured (stage 6; C major and A minor, two seeds each, one core, 20 s limit; whole = semibreves): semibreves 0.01-1.7 s (worst solved 4.6 s before the last tuning), florid 0.3-5 s typical, worst solved 19 s (augmentation at the fifth above). Offered table: `core/canonOffered.ts` (`isCanonOffered(spec)`, tests next to it): straight tonal answers at every interval from a seventh below to a seventh above with one bar of delay (except a second below in semibreves), more delays only where measured (octave below 4/8/16/24 eighths, unison 16, fifth above 4 and 24 in semibreves, 4 in florid), real answers at the fifth above, fourth below and octave below, tonal inversion on the three axes above and below, augmentation (octave below, unison, fifth above in semibreves; octave below and unison in florid; ten bars, one free bar), diminution (semibreves: octave below with delay 40 or 48, fifth above 40; florid: octave below 40). NOT offered (measured, no solution in 20 s or too slow): coda 0 (both levels), a second below in semibreves, diminution with delay 36, florid diminution at the fifth above or delay 48, florid augmentation at the fifth above, florid fifth above with delay 24, real inversion; not measured: retrograde (stage 9), delays other than listed, bars/coda other than 8, 10, 14 / 1, 2. Not done: the memo-soundness test of the design (search with and without memo on a grid); the leader's range is a fixed window around the tonic (no `voiceRangeOf`).
- Stage 7 built (editor model and save, no UI): `app/editor/canon.ts` (`CanonEditorState { spec, tonality, seed, leader, follower, generated, stale }`; both voices are `Track`s of `Cell`s, the follower's track holds the entry rests, the canonic cells (empty until "Genera") and the free cells; reuses `metre.ts`, `hit.ts`, `floridPatternsFor`/`floridTieAllowed`; `EditorState` untouched, only `spellIn(tonality, diatonic)` extracted from `spell` in `model.ts`). Owner's flow (design section 12, Q2): the follower is NOT live. `generateFollower(state)` = `deriveFollower` + `toEvents`, returns `{ ok: true, state }` or `{ ok: false, error: 'not-yet' (retrograde) | 'incomplete' (leader canonic cells empty) | 'unrepresentable' (double accidental) | 'off-grid' (a quaver in a diminution), cells }`; it resets the accidentals and keeps the follower's free cells. `stale` is set when the leader's CANONIC part changes (a signature of its cells before and after; a change in the leader's free tail or coda does not make the follower stale: Claude's choice, say if the owner wants any change to count) or when `setSpec` changes the options with the same layout; `canCheck` = generated, not stale, every cell filled; `toExercise` is undefined otherwise. Writable cells: every leader cell and the follower's free cells; on a canonic follower note only the three accidentals (and undo, kept by the screen), only after "Genera" and while not stale (`setAccidental`, `toolbarFor`). No rests are written anywhere (the follower's entry rests are fixed). Florid editing is the species 5 editor's (`placeNote(state, ref, diatonic, units)`, `setValue`, `canSetValue`, `toggleTie`, `canTie`), with the end of the leader's canonic part and the follower's half-bar start as cut points (no note or tie crosses them; the leader's bar that holds the cut is split into two empty cells; the follower's half bar takes only the half-bar patterns of the structure rule). Whole level has no values, ties or rests. `setSpec(state, change, tonality?)`: undefined for an impossible setup; level or key change = empty sheet; otherwise valid leader bars stay and the others become empty; same layout = follower kept (stale if it was generated), new layout = follower rebuilt empty (free notes at the same place and length kept, `generated` false). `fromGenerated(solution)` loads both voices of a `generateCanon` result (generated, not stale, complete). Helpers for the screen: `regionOf` (entry/canonic/free), `isWritable`, `boundaryMarks` (leader end, follower start and end, with the cell that starts there), `canonNotationEvents`, `canonClefs`, `playbackVoices(state, leaderOnly)`, `staffOfVoice`/`voiceOfStaff`, `hitCell` (staff index = voice order of `canonVoices`), `eventIndexOf`/`refOfEventIndex`, `nextEmptyCell`, `isComplete`, `filledCount`. Save: `app/editor/serializeCanon.ts` (`serializeCanon`, `parseCanon`: strict shape check against the layout, ties, and, for a follower that is not stale, that it IS the derived answer; a damaged slot is dropped) and `loadCanonWork`/`saveCanonWork` in `work.ts` (key `counterpoint-trainer.canon`, one slot). Tests: `editor/canon.test.ts`, `editor/serializeCanon.test.ts`.
- Stage 8 built (screen and integration, NOT seen in a browser yet): `app/screens/canon.ts` (`canonScreen`; deep link `#canon`; entry "Canone" in the counterpoint menu, shown only while the tonal style is in use; `?` opens `canonTheoryScreen` in `screens/theory.ts`, a short page with a sentence per family of rules, texts `THEORY_CANON_IT`; the full page with solver examples is stage 10). Flow: write the leader, "Genera" (`generateFollower`; its four error values are lines under the sheet), the follower's accidentals, "Correggi" (`checkExercise(..., 'tonal')`, score, findings with bar, notes coloured by worst finding); while the follower is stale a line says so and "Correggi" is disabled; "Nuovo canone" = random offered setup and key (`randomOffered`, `randomChoice(.., 'tonal')`) + worker job `canon`, and the sheet starts from the generated leader's canonic part (`leaderFrom` in `editor/canon.ts`; the leader's free bars and the whole follower are empty, a leader to start from that the user may change); "Mostra soluzione" = a whole generated canon of the current setup (`fromGenerated`), veil and locked sheet as in the exercise screen. Setup selects (`editor/canonChoices.ts`, pure, tested): only values that some `isCanonOffered` setup has are listed; choosing one moves the other fields to the nearest offered setup (`applyChoice`: e.g. an inversion brings delay 8). With an inversion the "interval" select becomes above / below the leader. Boundary marks (`boundaryMarks`) are dashed vertical lines in the overlay (`.canon-mark`). Tempo unit key `canon` (any key is accepted by `tempoUnits`). Progress: skill `canon:<kind>`, fingerprint `hash(spec, key, seed, leader)` (so a changed leader counts as a new exercise: to decide), card "Canone" with a kind filter in `screens/progress.ts`, `skillName`, strings in both languages (`it.canon`, `it.progress.canon*`). The worker already ran `canon` jobs (`isQuick` is false for them). Not done: badges, the full theory page, retrograde.
- Canon screen, small corrections by Claude after stage 8: the exercise fingerprint for "first check only" is spec + key + seed (the leader is NOT in it, so editing the leader and checking again is not recorded as a new exercise). Random keys of "Nuovo canone" are any major/minor key but the generator was measured only in C major and A minor (plus G major and D minor in tests): on other keys it may find nothing and the page says so; to be measured on more keys after the phone tests.
- Stage 9 built (retrograde / crab canons, semibreves only; NOT seen in a browser yet): `generateCanon` no longer throws for `retrograde`. `searchRetrograde` in `generator/canon.ts` writes the leader outside in (first note, last canonic note, the cadence stretch and the follower's free notes, then front and back alternately so the two ends of the texture grow evenly); the follower's answers are `deriveFollower` of the notes known so far, and in a tonal minor answer the two answers whose source has an unknown predecessor are left out (the inflection looks two notes on). After each note the maximal stretches where both voices are known are cut out as window exercises (shifted by whole bars, so the bar clock stays right) and judged with the same canon rule functions as the forward search (`canonPendingRules`, `canonPrefixHard`, `canonPrefixLines`, `canonPrefixSoft`); a finding that touches the first or last two notes at a cut is not judged (its neighbour is unknown; a dissonance between two struck notes is). The final full `checkExercise` decides, as before. Florid retrograde needs a rhythm whose reversal is a florid rhythm (`retroRhythmValid`, tested with the structure rule on a tonic-only copy) but is NOT offered: in the measurement it solved major keys only (octave below, 4-10 s) and failed in A and D minor. No memo of dead ends (unsound to key); restarts (new random order) instead.
- Retrograde editor and screen: `generateFollower` works for retrograde (the 'not-yet' error is gone, its strings too); the stale rule is unchanged (a change in the leader's canonic part, not in its free tail); a new select "Retrogrado (cancrizzante)" / "Retrograde (crab)" in the setup (`retrograde` field in `editor/canonChoices.ts`, 0 / 1; choosing it moves the other fields to the nearest offered setup, e.g. back to semibreves and two free bars); delay 0 is listed only for retrograde ("insieme alla proposta" / "together with the leader"; `offeredValues(..., 'delay')` filters by the retrograde flag).
- Retrograde offered (`core/canonOffered.ts`, tables `RETROGRADE_*`), measured in C major, A minor, G major, D minor, 6 seeds each (4 + 2), 20 s limit, only when all runs found a canon and none took over 8 s; semibreves, tonal answers, ten bars, two free bars: delay 0 (crab canon: both voices together) at 7 intervals (octave and seventh below, unison, second below, second, third and octave above; not the sixth above, sixth below and third below, which took 9-18 s), delay one bar at all intervals but the fifth above (one run in eight failed), two bars at all 15 intervals, three bars at five; with ONE free bar only octave below (one and two bars), sixth below (one and two bars) and fifth above (two bars) (the follower's note before its final is the answer to the leader's first note, so the cadence is rarely reachable); the tonal inversion (axes 1, 3, 5, above and below) at delay 0 and one bar; real answers at the octave below, fourth below and fifth above (one bar); eight bars at three intervals (one bar delay). NOT offered: florid, augmentation/diminution with retrograde, half a bar of delay (at best 10 of 16 runs), coda 0, fourteen bars (sixth above: 4 of 16 failed), anything not measured. Typical time 0.1-1 s, delay 0 up to 7 s. Not done: the retrograde medal (crab icon) and the badge; the "?" page still has no retrograde text.
- Stage 10 built (canon theory page, NOT seen in a browser): `canonTheoryScreen` (`screens/theory.ts`) shows `THEORY_CANON_IT` (both languages, 15 topics: what a canon is, leader/follower, delay, interval and tonal/real answers, inversion, retrograde, augmentation, diminution, free parts, dissonance, fifths/octaves and voice motion, melodies, follower's accidentals, score; `THEORY_CANON_FAMILIES` = the heading of each example) and, under it, one block per family of `CANON_FAMILIES` (`app/theory/examples.ts`: simple at the fifth above, inversion axis 1 below, retrograde at the octave below with two free bars, augmentation and diminution at the octave below; all `isCanonOffered`, whole level, C major). Each block is a worker job `canonExamples` (`CanonExampleJob` in `app/solverJobs.ts`, `canonExamplesFor(family)`): a correct generated canon and one with a deliberate mistake (`canonWithMistake`, targets dissonance / parallel fifths / parallel octaves, first that gives exactly one error; seeds 1-4), captions empty and filled on the page by `captionOf`; a spinner card per family until the job returns. Florid examples are not shown. The score section of the canon page is its own text (not `SCORE_RULES`).
