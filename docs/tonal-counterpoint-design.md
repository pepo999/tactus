# Tonal counterpoint: design (pilot: species 1-2, two voices)

Status: DESIGN, nothing implemented. Rule source: `docs/tonal-species-rules-sheet.md` (the "sheet"; item refs like `A`, `C`, `H`
are its sections; S&S has priority, owner decisions in G, H, O). Classes: **E** error, **S** suggestion, **R** remark.
Items marked **[Q n]** wait for the owner (section 10); where the sheet is silent a *provisional* value is named so the code
can be built, but nothing provisional ships without the owner's answer.

---

## 1. The setting and how it travels

```ts
// src/rules/style.ts  (rules layer: pure, no UI)
export type CounterpointStyle = 'modal' | 'tonal';
export const DEFAULT_STYLE: CounterpointStyle = 'modal';
```

- **Stored**: `AppSettings.counterpointStyle: CounterpointStyle` (`src/app/settings.ts`), default `'modal'`, parsed
  forgivingly (unknown value -> `'modal'`). Old saves load as modal: nothing changes for current users.
- **UI**: a "Contrappunto: Modale / Tonale" choice in the settings screen (`screens/settings.ts`). The counterpoint menu
  (`screens/counterpointMenu.ts`) shows the style in its title and its `available(species, voices)` becomes
  `available(style, species, voices)`: in the pilot only species 1-2 with two voices are enabled in tonal [Q 20: also a
  toggle on the menu itself?].
- **Explicit parameter, never global state in the pure layers.** The style is NOT put on `Exercise` (core model stays free of
  rule choices) and NOT inferred from `Tonality.kind` (modal exercises in keys exist and follow Fux, owner's rule). It is
  passed as an argument:

| Consumer | How it gets the style |
|---|---|
| Checker | `checkExercise(exercise, style = 'modal')` (`rules/check.ts`) |
| Cantus checker | `checkCantusFirmus(exercise, style = 'modal')` |
| Score | `scoreExercise(exercise, violations, style = 'modal')` |
| Solvers | `SolveOptions.style?: CounterpointStyle` (default modal) |
| Cantus generator | `CantusFirmusOptions.style?` |
| Worker jobs | `style` field on `CantusJob`, `CompletableJob`, `SolutionJob` (`generator/jobs.ts`) and `ExampleJob` (`app/solverJobs.ts`) |
| Editor | `EditorState.style` (saved; see 6). Needed later by species 5, whose palette uses the florid patterns of the style |
| Exercise screen | reads `context.settings().counterpointStyle` when it opens; keeps it in its editor state |
| Theory "?" | `theoryScreen(species, voices, style)`, `examplesFor(species, voices, style)` |
| Messages | `violationMessage(v, style)` (see 9) |

Every default is `'modal'`, so every existing call and test is unchanged.

- **Switching while an exercise is open** (gear -> settings on top of the exercise): `update()` of the style dispatches
  `COUNTERPOINT_STYLE_CHANGED` on `document` (same pattern as `TEMPO_UNIT_REFRESH`, `PROGRESS_CHANGED`). The exercise screen
  listens and runs the same path as switching species in its setup: save the current slot, load (or create) the slot of the
  new style. If the new style does not offer this species/voices (pilot), it switches to species 1, two voices, and says why
  with `say(...)` (no pop-up, owner's rule).
- **Tonality choices in tonal**: the "Modo" select offers only Maggiore / Minore (stored as `modal('ionian' | 'aeolian', tonic)`
  so `tonalityChoice.ts` and `serialize.ts` stay as they are); the random picker draws only these two. Dorian, Phrygian and
  Mixolydian cantus firmi in tonal (sheet I) are left for later [Q 14]. A tonal rule set given another mode throws
  `UnsupportedExerciseError`.

## 2. Module layout and rule-set selection

### 2.1 One selector, a rule book per style

```ts
// src/rules/ruleBook.ts
export interface RuleBook {
  readonly structure: Rule;                 // rhythm; if it reports, nothing else is checked (as today)
  readonly rules: readonly Rule[];          // the full check, errors first
  readonly prefix: readonly Rule[];         // rules whose findings on a beginning never disappear (solvers)
  /** Findings the solver may ignore on the last placed note until the next one exists (today hard-coded in solver2). */
  readonly pendingOnLast: readonly RuleId[];
}
export function ruleBookFor(style: CounterpointStyle, species: Species, voices: 2 | 3 | 4, shape?: MultiShape): RuleBook;

export interface CantusRuleBook {
  readonly rules: readonly Rule[];
  readonly prefix: readonly Rule[];
  /** Leap budget the generator prunes with: modal "a third of the moves", tonal 2-4 leaps. */
  readonly maxLeaps: (length: number) => number;
  readonly minLeaps: (length: number) => number;
  readonly maxRangeSemitones: number;      // pool of the generator
}
export function cantusRuleBookFor(style: CounterpointStyle): CantusRuleBook;
```

- `checkExercise(exercise, style)` keeps its shape dispatch (multi-species shape, multi-voice, two voices by species) and
  only asks `ruleBookFor` instead of naming `species1Rules`... directly. The modal books are built from the **existing exported
  arrays**, unchanged (`species1Rules`, `species2Rules`, ..., `multiVoiceRules`, `multiSpeciesRules(moving)`).
- The solvers stop importing individual rule functions for their prefix lists; they take `ruleBookFor(style, ...).prefix`.
  The modal prefix lists move verbatim from `solver.ts` / `solver2.ts` into the modal books (same members, same order), so
  modal search order and results are unchanged (the solver tests prove it).

### 2.2 Files

```
src/rules/
  style.ts                 CounterpointStyle
  ruleBook.ts              ruleBookFor, cantusRuleBookFor (the only place that maps style -> rules)
  tonal/
    context.ts             tonal helpers: isMinor(tonality), degreeOf(pitch, tonality), raisedSixth/raisedSeventh,
                           leading tone; isStrong(exercise, point) for "first beat" (= modal isDownbeat for now, see 2.4)
    melodic.ts             tonal line rules (LineRule), shared by counterpoint and cantus firmus
    pairs.ts               tonal two-voice rules written over (upperIndex, lowerIndex, beats): parallels/antiparallels,
                           hidden perfects with the cadence exception, overlap, crossing, cross relation, simultaneous leaps,
                           unison/octave exchange, perfect-in-middle count
    species1.ts            tonalSpecies1Rules, tonalSpecies1Prefix
    species2.ts            tonalSpecies2Rules, tonalSpecies2Prefix
    cantusFirmus.ts        tonalCantusRules, tonalCantusPrefix
    *.test.ts              next to each file
  messages.tonal.it.ts     tonal message overrides (Partial<Record<RuleId, ...>>)
  messages.tonal.en.ts
```

Later (not now, but the layout is ready): `tonal/species3.ts`, `species4.ts`, `species5.ts`, `tonal/multivoice.ts`,
`tonal/multiSpecies.ts`, and `tonal/canon.ts`.

### 2.3 Reuse without duplication and without breaking modal tests

Rule: **if a tonal rule is the same test with a different class or threshold, the modal file exports a factory and its old
constant is defined through it with the old arguments**. The constant keeps its name and behaviour, so every modal test is
untouched. The tonal files call the factory with their own arguments. A rule that is tonal-only is written once in `tonal/`.

Factories to extract (pure refactor, step 1 of the plan; behaviour identical):

| Modal today | Factory | Tonal use |
|---|---|---|
| `perfectBySimilarMotion` (species1.ts) | `perfectBySimilarMotionWith({ hidden: Severity \| 'off', exceptFinalCadence: boolean })` | hidden E, but allowed into the final octave (A) |
| `openingInterval` | `openingIntervalWith({ unisonAboveNeedsRisingCantus: boolean })` | adds reason `unisonAbove` (A) |
| `voiceCrossing`, `voiceSpacing` | `voiceCrossingWith(severity)`; `voiceSpacingWith(maxNumber, severity)` | crossing E (G2); spacing S >10th |
| `repeatedNoteLine(severity)` (exists) | add `{ allowed: number, consecutive: number }` | species 1 tie expedient (A) |
| `multipleClimaxLine` | `multipleClimaxLineWith({ severity, includeFinal, decorationsCountOnce })` | E (A, I) |
| `consecutiveLeapsLine` | `consecutiveLeapsLineWith({ severity, allowTriadThirds })` | [Q 3] |
| `forbiddenLeapLine` | `forbiddenLeapLineWith({ sixths: 'fux' \| 'allowed' })` | sixths allowed (H) |
| `leapNotRecoveredWith` (exists, private) | export it; add `minNumber`, `severityFor(interval)` | counterpoint S (H), cantus E/S by size (I) |
| `consecutiveImperfect` | `consecutiveImperfectWith(select)` | species 1 all points |
| `perfectsOn` (species2.ts, exists) | already a factory | not used in tonal (C replaces the remark by S) |
| `weakBeatDissonance`, `downbeatDissonance`, `dissonance`, `closingInterval`, `unisonInMiddle`, `unisonInMiddleSpecies2` (downbeat part), `subdividedRhythm`, `species1Rhythm`, `species2Rhythm` | reused as they are | same test, same class |

Analysis helpers (`analysis.ts`, `helpers.ts`, `core/motion.ts`) are shared as they are.

### 2.4 Not blocking canon, free Armonia, more voices

- `tonal/pairs.ts` rules take the two voice indices and a `BeatClock` instead of reading "the cantus firmus" directly:
  ```ts
  export interface BeatClock { strong(exercise: Exercise, point: HarmonicPoint): boolean }
  export const cantusClock: BeatClock;            // a cantus firmus note starts here (species exercises)
  export const metreClock = (metre: Metre): BeatClock;   // later: canon and free writing (beat from the bar, no cantus)
  ```
  So the canon checker (leader vs follower, no cantus firmus) and the tonal multi-voice rules (every pair) call the same pair
  rules. The only rules tied to a cantus firmus are the opening/cadence ones, which the canon will replace with its own.
- Canon adds a separate kind of exercise later (`rules/tonal/canon.ts`: "is the follower a faithful copy" + pair rules);
  `ruleBookFor` gets a sibling `canonRuleBook(style)`; nothing in this design assumes two voices = cantus + counterpoint
  outside `species1.ts` / `species2.ts`.
- Free Armonia is its own module (`rules/harmony.ts`); this design does not touch it.
- Three/four voices: `tonal/multivoice.ts` = pair rules for every pair with the per-pair classes of sheet K/M/O plus chord
  rules (consonant triads and 6 chords, no 6/4 E, never double the leading tone E, incomplete chords S, spacing).
  `solverMulti` / `solverMultiSpecies` take the rule book the same way, including their `cadenceReachable` pruning, which must
  use the tonal cadence definition.
- Species 3-5: `tonal/species3.ts` (neighbour, double neighbour, cambiata and its mirror, skipped passing R, the "distance
  between perfects" rule of D), `species4.ts` (suspension tables upper/lower of E, interrupted syncopation R / S over about a
  third, H), `species5.ts` (J: its rhythm list differs from the modal one: two crotchets + tied minim, crotchet ties). The
  species 5 editor imports `floridPatternsFor`/`floridRestAllowed`/`floridTieAllowed` from rules; these become
  `floridRhythmFor(style)` so the palette greys out what the style forbids. That is why `EditorState.style` exists now.

## 3. Rule ids, classes and sources (two voices, species 1-2)

Notation: "reuse" = same `RuleId` and same test; "reuse+" = same id through a factory with other arguments; "new" = new
`RuleId` added to `rules/types.ts` (every new id needs its Italian and English message: the compiler enforces it).

### 3.1 Species 1 (`tonal/species1.ts`)

| # | RuleId | Class | What | Sheet | Kind |
|---|---|---|---|---|---|
| 1 | `species1Rhythm` | E | one semibreve per cantus note, no ties | B | reuse |
| 2 | `dissonance` | E | any dissonance (the fourth included) | A, B | reuse |
| 3 | `openingInterval` | E | octave or fifth above, unison/octave below; no fifth below; no third (G3); unison above only if the cantus moves up first (reason `unisonAbove`) | A, G3 | reuse+ |
| 4 | `closingInterval` | E | last interval octave/unison on the tonic | A | reuse |
| 5 | `tonalCadence` | E | penultimate holds the (raised in minor) leading tone and the 2nd degree, one in each voice; counterpoint reaches the final by step; V-I form with a leap of a 4th/5th [Q 7] | A | new |
| 6 | `parallelFifths`, `parallelOctaves` | E | parallel unisons/octaves/fifths | A | reuse |
| 7 | `antiparallelPerfects` | E | same perfect class by contrary motion (5 -> 12, 8 -> 15/1) | A | new |
| 8 | `hiddenFifths`, `hiddenOctaves` | E | perfect reached by similar motion, except into the final octave at the cadence | A, G1 | reuse+ |
| 9 | `unisonOctaveExchange` | E | unison -> octave or octave -> unison in the middle | A | new |
| 10 | `unisonInMiddle` | E | unison except first and last | A | reuse |
| 11 | `voiceCrossing` | E | crossing | A, G2 | reuse+ (severity E) |
| 12 | `voiceOverlap` | E | a voice moves beyond the note the other has just left | A, G2 | new |
| 13 | `forbiddenLeap` | E | augmented/diminished (aug. unison = chromatic step, aug. 2nd included), sevenths, beyond an octave; sixths allowed | A, H | reuse+ |
| 14 | `multipleClimax` | E | high point repeated (a repeated note counts once) | A | reuse+ (E) [Q 17] |
| 15 | `minorAlterations` | E | minor: raised 7th not reached from a natural 6th (aug. 2nd is #13, this one names it); 6th raised before a raised 7th; natural 7th directly before the raised one [Q 8] | A | new |
| 16 | `nonDiatonic` | E | a note outside the key, minor's raised 6/7 excepted [Q 8] | A (implied) | reuse+ (counterpoint) |
| 17 | `repeatedNote` | none up to the limit, S beyond | the tie expedient: at most two consecutive and two per exercise [Q 6] | A | reuse+ |
| 18 | `consecutiveImperfect` | S | more than three thirds/sixths/tenths in a row | A | reuse |
| 19 | `simultaneousLeaps` | S | both voices leap (param `similar`), or the counterpoint leaps more than a 4th while the cantus leaps | A | new [Q 21] |
| 20 | `perfectInMiddle` | S | more perfect consonances in the middle than `MAX_MIDDLE_PERFECTS` | A | new [Q 5] |
| 21 | `leapNotRecovered` | S | leap of a 4th or more not followed by a change of direction (any size of return) | A, H | reuse+ [Q 4] |
| 22 | `consecutiveLeaps` | S | two leaps in the same direction | A | reuse+ [Q 3] |
| 23 | `leapsInRow` | S | more than two leaps in a row, even with changes of direction | A | new |
| 24 | `largeLeaps` | S | the 3rd and later leap of a sixth or more in the exercise (`MAX_LARGE_LEAPS = 2`, owner "1-3, 3 is too much") | H | new |
| 25 | `tendencyToneLeap` | S | leap away from the leading tone or the raised 6th | A (G) | new |
| 26 | `crossRelation` | S | a chromatic pair split between the two voices on adjacent notes | A, M | new |
| 27 | `voiceSpacing` | S | more than a tenth apart | A | reuse |

Not carried over from the modal species 1 (not in the sheet) [Q 16]: `leapIntoOctave`, `unisonByLeap`, `outlinedTritone`
(the counterpoint; the cantus has "outlined dissonance"), the Fux sixth ban.

### 3.2 Species 2 (`tonal/species2.ts`)

Everything of 3.1 that is melodic or about crossing/overlap/spacing/climax/minor (#11-16, #19, #21-27) applies to the
species 2 line; #1, #2, #5, #17, #18, #20 are replaced as below.

| # | RuleId | Class | What | Sheet | Kind |
|---|---|---|---|---|---|
| 1 | `species2Rhythm` | E | two minims, last bar a semibreve, opening minim rest allowed | C | reuse |
| 2 | `dissonance` (downbeat) | E | first half consonant | C | reuse (`downbeatDissonance`) |
| 3 | `weakBeatDissonance` | E | second half dissonant only as a passing tone; neighbour E (G4) | C, G4 | reuse (tonal message, see 9) |
| 4 | `tonalCadence` | E | as 3.1 #5, the leading tone being the note just before the final | C | new (shared) |
| 5 | `parallelFifths/Octaves`, `antiparallelPerfects` | E | perfects on directly adjacent notes (beat 1 -> 2, beat 2 -> next 1) | C | reuse / new |
| 6 | `hiddenFifths/Octaves` | E (provisional) | weak -> downbeat by similar motion | C (silent) | reuse+ [Q 1] |
| 7 | `downbeatPerfects` | S | same perfect on consecutive downbeats in similar motion; no finding if the second is reached by contrary motion or by steps all one way | C | new [Q 9] |
| 8 | `ottavaBattuta` | S | octave on the downbeat reached in contrary motion by a leap of the upper voice from the weak beat | C | new |
| 9 | `quintaBattuta` | R | the same into a fifth | C | new |
| 10 | `unisonInMiddle` | E | unison on a downbeat in the middle | C | reuse |
| 11 | `weakBeatUnison` | R if reached and left by step in opposite directions; otherwise S (provisional) | | A, C | reuse+ [Q 2] |
| 12 | `sameDownbeatInterval` | S | the same interval on more than three consecutive downbeats (replaces the downbeat thirds count) | C | new |
| 13 | `thirdLeapAcrossBar` | S | a leap of a third from the weak beat over the bar line standing for a passing motion | C | new [Q 10] |
| 14 | `repeatedNote` | S | any repeated note (the tie expedient is gone) | C | reuse |

The species 2 `penultimateBar` (Fux's fifth) and `perfectsSavedByLeap` remark are modal only.

### 3.3 Tonal cantus firmus (`tonal/cantusFirmus.ts`), used by BOTH generation and checking

| # | RuleId | Class | What | Sheet I | Kind |
|---|---|---|---|---|---|
| 1 | `cantusStart` | E | starts on the tonic | yes | reuse |
| 2 | `cantusEnding` | E | ends on the tonic by step: 2-1, or from below by a half step (raised 7 in minor); reason `penultimateLeap`: the penultimate not reached by a leap larger than a third | yes | reuse+ |
| 3 | `minorAlterations` | E | in minor, 6-7-1 needs the raised 6th | yes | new (shared) |
| 4 | `nonDiatonic` | E | outside the key; raised 7 only before the final, raised 6 only in 6-7-1 [Q 8] | yes | reuse+ |
| 5 | `cantusRange` | E | at most a tenth (by interval number, not semitones) | yes | reuse+ [Q 13] |
| 6 | `forbiddenLeap` | E | as counterpoint #13 | yes | reuse+ |
| 7 | `repeatedNote` | E | any immediate repetition | yes | reuse |
| 8 | `multipleClimax` | E | one high point, never repeated (final included) | yes | reuse+ |
| 9 | `climaxOnLeadingTone` | E | the high point is the 7th degree | yes | new |
| 10 | `leapNotRecovered` | E for a 5th or more, S for a 4th | not followed by a change of direction | yes | reuse+ |
| 11 | `consecutiveLeaps` | E | two leaps the same way | yes | reuse+ [Q 3] |
| 12 | `leapsInRow` | S | more than two leaps in a row | yes | new (shared) |
| 13 | `cantusLeapCount` | S | fewer than 2 or more than 4 leaps | yes | new |
| 14 | `largeLeaps` | S | more than two leaps larger than a 4th | yes | new (shared, other limit) |
| 15 | `outlinedDissonance` | S | first and last notes of a one-way stretch form a dissonance (tritone, 7th, aug/dim) | yes | new |
| 16 | `longRun` | S | more than `MAX_RUN_STEPS` steps one way [Q 12] | yes | new |
| 17 | `runThenLeap` | S | a stepwise run followed by a large leap the same way [Q 12] | yes | new |
| 18 | `fewDirectionChanges` | S | fewer than `MIN_DIRECTION_CHANGES` [Q 12] | yes | new |
| 19 | `dominantTone` | S | one pitch used too often (the lowest may recur) [Q 12] | yes | new |
| 20 | `melodicSequence` | S | a repeated group of tones / sequence [Q 12] | yes | new |

Rules 16-20 have thresholds the sheet does not fix. They are written as named constants in `tonal/cantusFirmus.ts` and are
switched off in the rule book until the owner gives the numbers (the generator must produce zero suggestions, so a vague rule
would decide the whole melody pool). Prefix list for the generator: 1, 5, 6, 7, 10 (only for a leap followed by a note),
11, 12, 14, the stretch of 13 over the maximum.

## 4. Score

- `scoreExercise(exercise, violations, style)` uses a `ScoringProfile` (`rules/score.ts`):
  ```ts
  export interface ScoringProfile { errorPenalty; suggestionPenalty; imperfectTarget; contraryTarget; ratioPenalty; passMark;
    parallelImperfect?: { target: number; penalty: number } }   // tonal only, off until [Q 15]
  export const MODAL_SCORING = SCORING;            // the existing constant, unchanged
  export const TONAL_SCORING: ScoringProfile = { ...SCORING };   // same numbers (owner: same structure)
  ```
- Same structure: error -38, suggestion -4, imperfect target 50% (G7), contrary target 40% (A "to be confirmed", [Q 15]),
  up to -15 each, pass 60. Remarks free. `ScoreBreakdown` gains an optional `parallelPenalty` for the third share (G7: "a
  share for unrelieved parallel thirds/sixths") once defined; until then the profile leaves it out and the score screen is
  unchanged. Risk to settle in Q 15: rule 18 (S) and the share would punish the same thing twice.
- `SCORE_RULES` text has a tonal variant (the modal one names Fux in the remark line).

## 5. Progress and badges (data model only)

Progress (`core/progress.ts`, `app/progressStore.ts`):
- Tonal entries use the skill `tonal:<species>:<voices>`: a new **family** `tonal`. Consequences, all with no code change in
  the log: weak spots are computed per family (no mixing of modal and tonal rule ids), the cap drops the oldest of the biggest
  family, `alreadyRecorded` compares skill + fingerprint (a modal and a tonal check of the same cantus are different entries).
  One storage key stays (`counterpoint-trainer.progress`): "stored separately" is met by the family. [Q 19 if the owner
  wants a separate key.]
- `fingerprintOf(state)` adds `state.style` to the hashed array only when tonal (modal fingerprints unchanged).
- `skillName` (`app/skillNames.ts`) gets a `tonal` branch; the progress screen's counterpoint card gets a Modale/Tonale
  select next to species/voices; weak spots show the family label "Contrappunto tonale".

Badges (`core/badges.ts`):
```ts
export type BadgeTier = Tier | 'special' | 'single';
export interface BadgeSlot { ...; readonly tiers?: readonly BadgeTier[] }   // absent = as today
export const tiersOf = (slot) => slot.tiers ?? (slot.kind === 'fun' ? ['special'] : TIERS);
/** Tonal exercises that exist (pilot: tonal:1:2, tonal:2:2); grows with the species. */
export const TONAL_SKILLS: readonly string[];
// slots: { id: `clean/${skill}`, kind: 'clean', skill, thresholds: [TONAL_CLEAN_STREAK], tiers: ['single'] }
export const TONAL_CLEAN_STREAK: number;   // [Q 19]
// Bach badge: { id: 'fun/bach', kind: 'fun', skill: 'bach', thresholds: [TONAL_SKILLS.length] }  [Q 19]
export function tonalBadgeCount(earned): number;
```
- Ad Parnassum is untouched: `COUNTERPOINT_SKILLS` stays modal, and its check is `entry.skill.startsWith('counterpoint:')`.
- `awardBadges`: the Bach slot is relevant when `entry.skill.startsWith('tonal:')`; `currentStreak` returns
  `tonalBadgeCount(...)` for `bach`. `parseBadgeState`'s valid-key set comes from `badgeSlots()`, so it grows by itself.
- Proposal: add the Bach badge only when all tonal exercises exist (otherwise earning it with the two pilot badges would
  mean something different later) [Q 19]. Medal art (metal of `'single'`, band colour of tonal, Bach picture) is the owner's.

## 6. Save slots (`app/work.ts`, `editor/serialize.ts`)

- `EditorState.style: CounterpointStyle`; `SavedEditor.style?: 'tonal'` (written only when tonal; absent = modal; the strict
  parser accepts only `'tonal'` or absence).
- `slotKey(species, voices, style = 'modal')`: modal keys stay `"1:2"`, tonal ones are `"tonal:1:2"`. `parseWork` keeps its
  check `key === slotKey(state.species, state.voices, state.style)`, so old saves load unchanged and the two styles never
  overwrite each other. Same storage key `counterpoint-trainer.work`.
- `saveWorkSlot` uses the state's style. Undo history and selection are still not saved.

## 7. Solvers and the cantus firmus generator

Species 1 (`generator/solver.ts`):
- `SolveOptions.style` -> `ruleBookFor(style, 1, 2)`; `PREFIX_RULES` become `book.prefix`; the final check is
  `checkExercise(candidate, style)`.
- Candidate pitches come from a `PitchPolicy` (`generator/pitchPolicy.ts`):
  ```ts
  export function pitchesAt(style, tonality, index, length): PitchClass[]
  ```
  modal: diatonic + raised leading tone before the final (today's `diatonicCandidates`); tonal major: diatonic + leading
  tone; tonal minor: diatonic + raised 6/7 where [Q 8] allows. `diatonicCandidates` keeps its signature for modal callers.
- **Dead-end memo**: today's key (position + last note) is exact only because every modal error rule looks at the last two
  notes. Tonal adds errors that depend on the whole line (`multipleClimax` E, `minorAlterations` and `repeatedNote` limits,
  `largeLeaps` if ever E). The tonal state key adds the highest pitch so far and whether it was already reached twice
  (`${len}:${last}:${max}`); any other whole-line error rule must add its own state to the key. A test runs the exhaustive
  search with and without memo on a fixed set and asserts the same yes/no.
- Taste (`preference`) unchanged; contrary motion and imperfect consonances already lead.

Species 2 (`generator/solver2.ts`): the same three changes (`prefixRules(parts, syncopated)` -> `book.prefix`,
`acceptable(...)`'s hard-coded `weakBeatDissonance`/`syncopation` -> `book.pendingOnLast`, state key + max pitch). Species 3/4
keep the modal path until their tonal books exist.

Generator (`generator/cantusFirmus.ts`):
- `CantusFirmusOptions.style?` -> `cantusRuleBookFor(style)`: rules, prefix, leap budget (`maxLeaps`: modal
  `floor(length-1)/3`, tonal 4, and a completion test `>= 2`), pool range (tonal: up to a tenth, so `LOWEST/HIGHEST_DEGREE`
  come from the book), penultimate candidates (tonal minor: raised 7; 6-7-1 forces the raised 6th before it).
- `complete()` asks `hasSpecies1Solution(candidate, position, style)` above and below (sheet: every generated cantus has a
  solution; same guarantee as modal).
- Length 8-14 unchanged [Q 13].
- `jobs.ts`: `generateCantus(tonality, length, seed, style)`, `newCantus`, `completable`, `solutionFor` pass `job.style`;
  `isQuick` unchanged.

## 8. Tests

Per rule (`src/rules/tonal/*.test.ts`), with the builders of `species1.test.ts` (`ex(cp, cf, {below, tonality})`) and our own
short cases in C major, A minor and one transposed key (G major / D minor); no book examples:
- for each id in section 3: at least one passing and one failing case, plus the boundary (e.g. `largeLeaps`: 2 sixths pass,
  3 fail; `repeatedNote` species 1: 2 ties pass, 3 fail; `hiddenOctaves` into the final cadence passes, the same in the
  middle fails; `openingInterval` unison above with rising vs falling cantus).
- style contrast tests (prove the switch works): a major-sixth leap is `forbiddenLeap` in modal and nothing in tonal; a
  hidden octave into the final is an error in modal and fine in tonal; a crossing is S in modal and E in tonal.
- modal regression: the whole existing suite unchanged; plus `checkExercise(x)` deep-equals `checkExercise(x, 'modal')` over
  Fux's fixtures and 50 solver outputs.
- messages: `messages.it.test.ts` / `messages.en.test.ts` pattern extended to the tonal overrides (every override yields text).

Property tests (`generator/cantusFirmus.test.ts`, `solver.test.ts`, `solver2.test.ts`, tonal blocks):
- 60 tonal cantus (seeds x {C, G, F, D, B flat} major and {A, E, D, G, C} minor x lengths 8, 11, 14): no errors, no
  suggestions with `checkCantusFirmus(c, 'tonal')`; a species 1 solution above and below exists.
- solver output: for 40 of them, species 1 and 2, above and below: `checkExercise(sol, 'tonal')` has no errors; `strict`
  ones have no suggestions; minor solutions end with the raised leading tone.
- memo soundness test (section 7).

Theory examples, one correct and one wrong (sheet L; `generator/mistake.ts`, pure):
```ts
export function withDeliberateMistake(solution: Exercise, style: CounterpointStyle, target: RuleId, seed: number)
  : { exercise: Exercise; errors: readonly NoteRef[] } | undefined
```
It tries single-note changes of the counterpoint in a seeded order (each note, each candidate pitch of the policy) and
returns the first one whose check has **exactly one error, of `target`**, and no new suggestions (so the caption explains one
thing). Targets: species 1 `parallelFifths`; species 2 `weakBeatDissonance` (neighbour). `examplesFor(species, 2, 'tonal')`
builds: a generated tonal cantus (fixed seed, C major), the strict solver solution, then the mistaken copy with its notes in
red. Tests: both examples exist for species 1 and 2, are deterministic, the correct one has no errors, the wrong one exactly
one error of the target.

## 9. Languages

- New `RuleId`s (section 3) get entries in `messages.it.ts` and `messages.en.ts` (the `Record<RuleId, ...>` type makes a
  missing one a compile error), and names in `it.progress.rules` (both string files).
- Reused ids whose modal text names Fux or a Fux-only reason (`weakBeatDissonance`, `openingInterval`, `cadence`-like texts,
  `multipleClimax`) get a tonal override in `messages.tonal.it.ts` / `.en.ts` (`Partial<Record<RuleId, (v) => string>>`).
  `violationMessage(v, style)` (`app/violationText.ts`) looks in the override first. Rules stay free of UI text.
- Strings (`strings.italian.ts` + `strings.en.ts`): settings "Contrappunto" / "Counterpoint", "Modale (Fux)" / "Modal (Fux)",
  "Tonale (Settecento)" / "Tonal (18th century)", the menu title tag, "Non ancora disponibile in tonale" / "Not available in
  tonal yet", Maggiore/Minore labels (exist as Ionio/Eolio? new short labels), progress family label, badge names (Bach badge).
- Theory: `content.italian.ts` / `content.en.ts` add `THEORY_TONAL_IT: Partial<Record<Species, SpeciesTheory>>`
  (pilot 1, 2) and `SCORE_RULES_TONAL`; `content.it.ts` re-exports them. Texts written in our own words from the sheet, never
  from the books. `theoryScreen` picks by style.

## 10. Plan, risks, open questions

### Stages (each ends with `npm run typecheck` and `npm test` green)

1. **Plumbing, no behaviour change.** `style.ts`, `ruleBook.ts` (modal books only), factories of 2.3, `checkExercise` /
   `checkCantusFirmus` / `scoreExercise` with a defaulted `style`, solvers take `book.prefix`. Proof: unchanged suite + the
   equality test of section 8.
2. **Tonal cantus rules** (3.3, rules 1-15) + tests. Owner answers Q 8, Q 12, Q 13 first.
3. **Tonal species 1 rules** (3.1) + messages it/en + tests. Needs Q 3-7, Q 16, Q 17.
4. **Pitch policy, species 1 solver, generator** for tonal; property tests; memo test. Measure generation time (tonal cantus
   with 2-4 leaps and many S rules may need a bigger budget).
5. **Tonal species 2 rules + solver2** + tests. Needs Q 1, Q 2, Q 9, Q 10.
6. **Score profile** (Q 15) and tonal message overrides.
7. **App**: setting + event, menu availability, exercise screen (style in state, tonality choices, jobs carry `style`, style
   switch path), `work.ts` slots, progress skill/fingerprint/screen. Check on the phone.
8. **Theory**: content + `withDeliberateMistake` + tonal examples.
9. **Badges**: single-tier tonal slots (data + badge screen section). Bach badge when Q 19 is answered.
10. CLAUDE.md update; README through the technical-writer once the pilot is verified.

### Risks

- Refactoring modal rules into factories could change modal results: guarded by stage 1's equality test and by keeping the
  modal constants' arguments identical.
- Solver memo unsoundness with whole-line errors (section 7): would make "no solution" answers wrong; guarded by the memo test.
- Cantus generation may fail more often (tighter leap count, E for unrecovered fifths, tenth range): measure seeds/time in
  stage 4; if slow, add prefix pruning for the leap count and climax.
- Many new S rules lower tonal scores compared with modal ones: check with the owner on a few real attempts before release.
- Message catalog growth (~20 ids x 2 languages): kept manageable by reusing ids where the test is the same.

### Open questions for the owner (the sheet leaves these open; nothing here is decided)

1. Species 2: hidden fifths/octaves from the weak beat into the downbeat: E (as species 1) or S? (sheet C silent).
2. Species 2: a weak-beat unison that is NOT reached and left by step in opposite directions: E, S or R?
3. Two leaps of a third in the same direction (a triad): allowed as in the modal setting, or S (counterpoint) / E (cantus)?
4. Sections A and H disagree on a leap of a sixth or more not followed by a change of direction (A: E, H: S). We follow H (S). Confirm.
5. "Perfect intervals in the middle: few": how many before S? (e.g. more than 2? more than a quarter of the notes?)
6. Species 1 tie expedient: is a repeated note our "tie"? Beyond two in a row / two per exercise: S or E?
7. Two-voice cadence: is the V-I form (counterpoint below leaping 5-1, cantus 2-1, no leading tone) allowed, and if so is it R/S ("not preferred") or free?
8. Minor: where may the counterpoint use the raised 6th and 7th (only ascending to the tonic, i.e. melodic minor, or anywhere)? Natural 6/7 only descending? In the cantus firmus: raised 7 only before the final and raised 6 only in 6-7-1?
9. Species 2 accented fifths/octaves on consecutive downbeats: octaves "harder to excuse": same excuses as fifths, or always S?
10. Species 2: keep the remark for a third leap inside the bar followed by a change of direction (it would appear very often), or only the S for the leap across the bar line?
11. The "subsidiary high point" advice (species 2-5): S, R or nothing?
12. Cantus thresholds: "direction changes several times" (minimum), "five steps one way is the usual limit" (S from 6, or from 5?), size of the "big leap" after a run, when a tone "dominates" (share), how soon a tone after a large leap may return, what counts as a repeated group / sequence.
13. Cantus range: a tenth (S&S) instead of the modal octave? Length stays 8-14 (S&S allows up to 16)?
14. Tonal with Dorian / Phrygian / Mixolydian cantus firmi (sheet I): now, later, or never? Pilot: major and minor only.
15. Score: confirm the contrary-motion target 40%; define the "unrelieved parallel thirds/sixths" share (how measured, weight) and whether it replaces the S of rule 3.1 #18 (no double penalty).
16. Modal rules not in the sheet: octave reached by a leap from a wider interval, unison reached/left by a leap, outlined tritone in the counterpoint. Drop them in tonal?
17. Sheet A, climax: "the final tonic may repeat the cantus's" is unclear: may the counterpoint's last note equal its own high point (modal: yes)?
18. Opening: confirm "unison above only when the cantus moves up first". In species 2 with an opening rest, is the first sounding note judged the same way?
19. Badges: the streak for the single tonal medal (e.g. 5 or 10 exercises without errors); its metal/colour; the Bach badge's condition (all tonal medals?) and whether it appears only when all tonal species exist; one progress key with a separate family is enough?
20. Where the Modale/Tonale switch lives: settings only, or also on the counterpoint menu? Behaviour proposed when switched with an exercise open: the exercise changes to the other style's slot (to species 1, two voices if not available yet).
21. "Simultaneous leaps": one S for any both-voice leap, and a second (or the same with a parameter) when in similar motion? Count every occurrence?
22. Overlap and cross relation in species 2: overlap measured against the cantus note of the previous bar; cross relation only between adjacent notes of the two voices, or within the bar?

## 11. Owner's answers to the open questions (recorded, they override section 3 where different)

1 E (species 2 hidden perfects into the downbeat). 2 species 2 weak-beat unison not approached and left by step in opposite directions: **E** (S&S allows it only
under that condition; P allows short unisons freely, G is silent; fallback rule: error). 3 two third-leaps in the same direction: allowed in the counterpoint,
**S** in the cantus. 4 sixth/larger leap without change of direction: S. 5 perfect intervals in the middle: S above 2 (or above a quarter of the notes in a long
exercise). 6 repeated note = the species 1 "tie": more than two in a row or two per exercise gives S, never E. 7 two-voice V-I cadence form (counterpoint below, 5-1 leap
against 2-1) allowed as R. 8 minor: raised 6th/7th in the counterpoint only ascending toward the tonic, natural 6th/7th only descending; cantus: raised 7th only before
the final, raised 6th only in 6-7-1. 9 species 2 accented octaves: always S (fifths with the sheet's excuses). 10 drop the remark for a third leap inside the bar; keep
the S for a leap across the barline. 11 subsidiary high point: **S when missing** (species 2-5; the sheet already lists S for third species), to tune. 12 cantus thresholds:
at least 3 direction changes; S for a run of 6 or more steps one way; a tone dominates above 25% of the notes; a repeated group is 3 or more notes. 13 cantus range up to a tenth,
length 8-14. 14 major and minor only in the pilot; Dorian/Phrygian/Mixolydian cantus firmi may come later: keep the design open for them (rules take the tonality, no
major/minor hard-coding where avoidable). 15 contrary-motion target 40%; the parallel thirds/sixths share is only the suggestion (no second penalty). 16 drop the Fux-only
modal rules in tonal (octave reached by a leap, unison reached/left by a leap, outlined tritone in the counterpoint). 17 the counterpoint's last note may equal its own high
point. 18 opening: **unison above only when the cantus DESCENDS first** (the design asked "ascends": that was my sheet's error, S&S says the opposite, now fixed in the
sheet); in species 2 with an opening rest the first sounding note is judged the same way. 19 single tonal medal, streak 10 exercises without errors; the second special badge
is NOT called "Bach" (a less literal name and the design are decided later). 20 the Modale/Tonale switch is in the settings AND on the counterpoint menu. 21 simultaneous
leaps: one S per occurrence. 22 overlap against the previous bar's cantus note; cross relation only between adjacent notes of the two voices.

**Progress storage (owner left it to Claude; decided here): ONE log, one storage key, one screen.** Section 5's separate `tonal:<species>:<voices>` family is replaced by an
optional `style` field on counterpoint entries (absent = modal, so old logs load unchanged). Because the species structure is the same, the counterpoint card of "I miei
progressi" shows the same species/voices dropdown, plus a small style filter ("Tutti / Modale / Tonale", default: the style in use). Weak spots are computed per style
(rule ids overlap), the log cap stays per family. Badges: modal streaks count modal entries only; the single tonal medal counts tonal entries; Ad Parnassum stays modal.
