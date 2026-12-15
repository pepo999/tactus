# Modulation to related keys (design draft, 2026-12-15; owner chose the widest scope)

Reference: Dubois, counterpoint rule 8: "the only modulations used in counterpoint are to the related keys". Scope chosen by the owner:
the cantus firmus may modulate in tonal species 1-5 (two to four voices, mixed species), AND the canon (leader and free voices) may modulate.
Home key only at start and end; the sections between are in a related key (dominant, subdominant, relative, relatives of dominant and subdominant).

## Stages
1. (DONE) `core/modulation.ts`: `relatedKeys`, `KeySection`, `keySections` (validation), `keyAt`, `sameKey`; tests.
2. (DONE) Model: `Exercise.sections?: KeySection[]`, `tonalityAt(exercise, bar)`; saved in the editor state and work slots (strict read).
3. (DONE for the cantus firmus, the counterpoint lines and the tritone relation; see below) Rules: every tonal rule that reads `exercise.tonality` (about 30 places: leading tone, scale membership, cadence, tonic start/end, raised 6th/7th)
   must read the key of the bar. Plan: a helper `tonalityAtEvent(exercise, voice, event)`; the cantus firmus rules accept notes diatonic in the local key,
   the pivot bar may use either key; the cadence rules apply at the final bar (home key) and, as a half cadence, at a modulation point is NOT required.
4. (DONE) Cantus firmus generator: one modulation at most (out and back, or out and end), seeded, rules shared with the checker.
5. (DONE) Solvers: species 1-5 (two voices, then more voices) search with the local key per bar.
6. (DONE for the counterpoint exercise screen; canon in stage 7) Editor: accidentals offered in the local key; the key signature stays the home key's; the screen shows the current key per bar (a small label).
7. Canon: leader may modulate; `deriveFollower` transposes by the local key (tonal answer follows the key section); free voices as in the species.
8. Theory pages (Italian first, English), badges and progress (own skill suffix?) after the owner has tried it.

## Open questions for the owner
- How far may the cantus firmus modulate (one excursion, or several)? Recommended: one excursion, 3-5 bars long, never in the first two or last three bars.
- Minor home keys: allow the relative major and the dominant minor only first? Recommended: yes (the other three later).
- Setting or not? OWNER (final): YES, a setting "Modulazione: No / Sì" in the setup of the exercise (tonal setting only; the counterpoint exercise screens and the canon with a given cantus firmus),
  off by default, saved with the work, and NEVER changed by "Nuovo canto fermo" (the other things it draws again stay as they are). With "Sì" the cantus firmus has one excursion to a related key
  and the sheet shows a small key label where the key changes. Owner's decisions: one excursion, 3-5 bars, never in the first two or last three bars (so 10 bars or more); minor home keys modulate
  to the relative major and the dominant minor first.

## Stage 3 notes (built 2026-12-15)
- `rules/tonal/keys.ts`: `barOfNote`, `keyOfNote` (key of the bar where the note begins), `keysOfNote` (that key plus, at the bar where a section begins and the bar before it, the key on the other side: the pivot).
- Now reading the local key: `tonalNonDiatonic` (cantus firmus: every key the note may belong to; the raised 7th/6th at the end only in the home key, in another key for a raised 7th that leads to ITS tonic),
  `climaxOnLeadingTone`, `tonalNonDiatonicLine` (counterpoint lines, with the minor alterations of the local key), `tritoneRelationOf`.
- Deliberately still home key: start and end on the tonic, the cadence and the final chords (the exercise always ends at home), the penultimate-bar fifth (species 2), the opening chord.
- Not yet read per key (check when the generator exists): `chordDoubling` family and other multivoice rules that use degrees, `minorAlterations` for a counterpoint note against a cantus in another key, the raised 6th/7th of the cantus firmus rules `cantusLeadingTone` in the modal book (unchanged on purpose).
- Tests: `rules/tonal/modulation.test.ts`.

## Stage 4 notes (built 2026-12-15)
- `generateCantusFirmus({ ..., modulate: true })` (tonal, major/minor key, 10 notes or more; `MIN_MODULATING_LENGTH`): each attempt plans one excursion (target key from `modulationTargets`, start at bar 2 or later, 3-5 bars, home again by bar length-3);
  the candidate pool of the excursion bars and the pivots is the union of the two scales (plus the raised 7th of a minor target); new notes are checked by `tonalNonDiatonic` in the key of their bar; a finished line must have no errors or suggestions,
  a note outside the home key inside the excursion, and the target's tonic inside it. `generateCantus(tonality, length, seed, style, modulate)` in `generator/jobs.ts` passes it on.
- Measured (12 seeds, lengths 10-14, six keys): all found, worst 0.6 s in major, 1.4 s in minor.
- NOT done: the first-species solver for a modulating cantus firmus (stage 5): the generator therefore does not check that a counterpoint exists, so the app must not offer it until stage 5.
- Tests: `generator/modulatingCantus.test.ts`.

## Stage 5 notes (built 2026-12-15)
- `diatonicCandidates(..., reach, bar)` takes the bar: with `Exercise.sections` the candidates are the notes of the key of the bar and, around a change of key, of the key on the other side (raised 6th/7th of each minor key included). Callers pass the bar (species 1, 2-4, 5, multi, multi-species).
  Every solver builds its exercises with the cantus firmus's `sections`, and so do the rules that rebuild sub-exercises (`rules/multiSpecies.ts`, `rules/tonal/multiSpecies.ts`); a missing `sections` there would judge a section in the home key.
- Jobs: `ExerciseKind.modulate`; `newCantus` generates with it and keeps asking `completable`, which for a cantus firmus with sections also runs the first-species solver in two voices (the generator no longer does it for those). `isQuick` is false for a modulating job.
- Measured (C, G major, A, D minor, 4 seeds, 11-13 notes): no solver result had errors. Minor with the counterpoint above: species 2 and 3 find nothing for most cantus firmi (the same without modulation: an old weakness that `completable` hides by asking for another cantus firmus).
- Tests: `generator/modulatingJobs.test.ts` (7 cases: two voices species 1-4, three voices species 1-2; cantus firmus offered, solution without errors, key sections kept).

## Stage 6 notes (built 2026-12-15)
- The app writes major and minor of the tonal setting as the Ionian and Aeolian MODES, so `asKey(tonality)` (core/modulation.ts) treats key major/minor and ionian/aeolian alike; `relatedKeys`, `modulationTargets`, `sameKey` and the generator use it.
- Exercise screen: setup row "Modulazione: No / Sì" (tonal setting only; off by default; derived from the saved cantus firmus's sections when a slot is resumed; switching on raises the length to 10 and says so, the lengths under 10 are disabled while it is on; changing it makes a new cantus firmus;
  "Nuovo canto fermo" keeps it; switching to the modal style turns it off). The worker job `cantus` carries `modulate`.
- Editor: a tapped note, the arrows and the sharp/flat/natural buttons spell by the key of the bar (`spell(state, diatonic, bar)`).
- Notation: `BuildOptions.keyChanges` / `NotationModel.keyLabels`; the name of the key ("Sol maggiore") is drawn in bold above the top staff, after the bar number, at each bar where the key changes (also on the return home). The key signature does not change; the accidentals are written on the notes.
- Not done: the canon (stage 7), the "?" pages (stage 8), mixed species uses the same setting without a completability check, the progress log does not tell modulating exercises apart.

## Stage 7 (canon, built 2026-12-15)
- A canon cannot use `Exercise.sections` (the leader and a follower at a fifth would be in two keys at once). Instead `CanonSpec.modulate?: true`
  (setup row "Modulazione: No / Sì", saved with the work, kept by every other choice and by "Nuovo canto fermo"): the line rules of `rules/canon/lines.ts`
  (`withoutRelatedKeyNotes`) do not report `tonalNonDiatonic` / `minorAlterations` for a note that belongs to a related key of the home key (scale, plus the
  raised 6th/7th of a minor one). Followers answer the leader as always; their derived accidentals stay exempt. No key labels in the sheet and no
  per-bar key: the leader's notes are spelled in the home key and the user adds the accidentals. Only the melodic check is relaxed: chord rules (pairs, chords)
  still judge in the home key. Not measured with a real modulating leader beyond the test in `app/editor/canonModulate.test.ts`.
