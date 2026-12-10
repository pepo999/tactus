# Armonia with non-chord tones: design ("Armonia con note di passaggio", working name)

Status: design only, nothing built. Written by the architect on the owner's request; the open questions are in section 11,
each with a recommended answer. Rule classes: **E** error, **S** suggestion, **R** remark (no score change), as everywhere in
the app. Every rule is marked **[universal]** (all the common chorale-style textbooks teach it) or **[varies]** (textbooks
differ, or it is a matter of taste); only [universal] rules may be errors, except where the classification itself fails (an
unexplained note), which every textbook calls a mistake.

## 0. Summary of the decisions

1. **The chord is the skeleton.** Exactly as today: 4/4 or 3/4, optional upbeat, one chord per beat (slot), the final bar one
   chord. Every rule that is about chords and chord-to-chord moves (`slotFindings`, `moveFindings`, `cadenceFindings` in
   `src/rules/harmony.ts`) keeps running unchanged on a **skeleton**: one representative note per voice per slot.
2. **Inside a beat** a written voice may: hold one crotchet; split it into two quavers; tie its last note into the next beat
   (holding over one or more beats, a dotted rhythm, or a suspension). No rests, no semiquavers, no triplets.
3. **Recognition**: the chord of a beat comes from the notes sounding at the beat's onset, after replacing the voices whose
   onset note is an *accented* non-chord tone (suspension, appoggiatura, accented passing tone) by the note they resolve to.
   The interpretation with the fewest replacements wins (section 3).
4. **Classification**: every other sounding note is either a tone of its beat's chord or one of the defined non-chord tones
   (section 4); anything else is the error `unexplainedNote`.
5. **Same screen, same save slot**: a setup switch "Note di passaggio: No / Sì" on the Armonia screen, `SavedEditor.ornaments`
   (optional, absent = today). Old saves, famous melodies and the current solver work unchanged.
6. **"Mostra soluzione"** in the ornamented level gives the solver's strict skeleton decorated by a seeded, rule-checked
   ornamenting pass (falls back to the plain skeleton, which is itself a valid answer).
7. **The given melody** stays one note per beat in the first stages; a later stage lets it keep quavers inside a beat (famous
   melodies and generated ones), with the solver choosing chords that explain them.
8. **Progress**: own skill `harmony:ornaments` (same family `harmony`, so weak spots group with Armonia), own medal
   (open question Q9).

## 1. Scope and the user's flow

- Setup (the `details` card of `src/app/screens/harmony.ts`): a new row "Note di passaggio" / "Non-chord tones" with
  `No` (default) / `Sì`. Everything else is as today (voice of the melody, mode, tonic, metre, upbeat).
- With `Sì`: the three written staves accept quavers and ties. A value palette (crotchet, quaver; the species 5 icons
  `noteCrotchet`, `noteQuaver`) appears under the toolbar, and the tie button of the toolbar is enabled where a tie is allowed.
  The final bar has no palette (one note, as now).
- "Correggi": score, findings, the chord line (`analysisLine`) of the **recognised** chords; findings on a non-chord tone
  colour that note (not the whole beat).
- Switching `Sì -> No`: the written voices are reduced to their skeleton (each beat keeps its representative note, ties are
  removed). No confirmation (owner's rule); undo brings the ornaments back. `No -> Sì` changes nothing on the page (a plain
  answer is a valid ornamented answer).

## 2. Data model

### 2.1 The exercise (core, unchanged types)

No new core type. An ornamented exercise is an ordinary `Exercise` with `metre` set:

- the given voice (`role: 'cantusFirmus'`) is as today: one event per slot (a crotchet, the last the whole bar), held notes as
  tied crotchets (`HarmonyMelody.held`);
- each written voice is a list of events whose durations are a crotchet (`duration(1, 4)`), a quaver (`duration(1, 8)`), or
  the final bar (`slotDuration` of the last slot); `tiedToNext` joins the last event of a slot to the first event of the next.
  No event crosses a slot boundary (a held minim is two tied crotchets; a dotted crotchet is a crotchet tied to a quaver).

So the **slot boundaries are a grid every voice respects**, but **event index = slot index no longer holds** for the written
voices. What replaces it is a derived, pure structure (rules side, `src/rules/harmonyOrnaments.ts`, new):

```ts
/** One voice in one slot, as the rules see it. */
interface VoiceInSlot {
  readonly onset: number;            // midi sounding at the slot's start
  readonly onsetEvent: number;       // event index of that note (may start in an earlier slot when tied in)
  readonly struck: boolean;          // false when the onset note is tied in from the previous slot
  readonly afterbeat?: { readonly midi: number; readonly event: number }; // a new note at the second quaver
  readonly last: number;             // midi sounding at the end of the slot (afterbeat if any, else onset)
}
interface SlotFrame {
  readonly index: number;
  readonly position: SlotPosition;   // core/timeSignature.ts
  readonly voices: readonly VoiceInSlot[];   // 0 = soprano ... 3 = bass
}
export function slotFrames(exercise: Exercise): SlotFrame[] | undefined; // undefined: wrong shape (an event crossing a slot, a rest...)
```

`slotFrames` walks every voice with a time cursor in eighths (`unitsOf` logic), so it never assumes one event per slot. It is
the only place that maps time to events; findings are placed with the event indexes it gives (section 5.6).

### 2.2 Telling the checker which level

`checkHarmony(exercise, options?: HarmonyOptions)`, `scoreHarmony(exercise, violations, options?)`,
`analysisLine(exercise, options?)` with `interface HarmonyOptions { readonly ornaments?: boolean }`, default false.
`ornaments: false` takes today's code path byte for byte (`barsOf`). `ornaments: true` takes the new path.

### 2.3 Editor state

- `Arrangement.ornaments?: true` and `EditorState.ornaments?: true` (`src/app/editor/model.ts`), only set when on, like
  `style`. The track "bar" is already the slot in measured harmony (`createEditor` makes one cell per slot from the melody's
  events), so `CellRef.bar` = slot index and `eventIndexOf` = event index: the notation, hit-testing, playback and finding
  colours keep working through the existing cell/event mapping.
- `SavedEditor.ornaments?: true` (`src/app/editor/serialize.ts`); `parseEditorState` accepts in a written voice, per
  non-final slot, lengths `2` or `1,1`, the final slot as the template; a tie only on the last cell of a slot, the next cell
  holding the same pitch; anything else drops the save (strict, as now). Absent flag = today's strict shape check.
- `HarmonyMelody.ornaments?: true` is NOT needed for the solver job of stages 1-5 (the melody is plain); the
  `harmonySolution` job gets `ornaments?: boolean` to ask for the ornamenting pass (section 7).

### 2.4 Decision log

| Decision | Why |
|---|---|
| Slot grid kept, events may be shorter than a slot | The owner fixed the harmonic rhythm at one chord per beat; with the grid every chord rule keeps its slot, and the editor already has one track bar per slot. |
| Skeleton + surface split of the rules | The textbooks teach it this way (chords first, then decoration); it lets the existing functions run unchanged and keeps the solver's "same functions" principle. |
| Options argument instead of guessing the level from the shape | A tied dissonant crotchet (a suspension resolving on the next beat) is legal ornamented and an `unknownChord` plain: the shape alone cannot say which judgement the user asked for. |
| Same screen, same slot | The two levels share melody, setup and solver; a plain answer is valid in both; switching is just a flag plus a reduction, and undo is the safety net. |
| No ornaments in the given melody at first | The melody reduction and solver are measured and work; melody ornaments need the solver to explain them (stage 6). |

### 2.5 Rejected alternatives

- **A separate level/screen** ("Armonia fiorita"): duplicates the screen, the save slot logic and the setup for one flag.
- **Sub-slots (two slots per beat, a chord each)**: breaks the owner's one-chord-per-beat decision and makes every passing note a
  chord (false `unknownChord` errors).
- **Free note values (minims, dotted values as single events)**: events crossing slots would break `slotFrames`, the editor's
  slot-per-bar tracks and the save check; ties give the same sound and the notation merges tied crotchets (`mergeTies`).
- **Semiquavers**: chorale style uses them rarely; they would double the classification cases (double passing tones, turns).

## 3. Chord recognition on a beat (the core of the design)

For slot `s` (not the final one, which has no ornaments but may receive a tied-in note):

1. **Candidates for an accented non-chord tone** (voice `v`, onset note `n`):
   - *suspension candidate*: `n` is tied in (`struck = false`) and the voice's next different pitch is a step (1 or 2
     semitones) below `n`, either at the afterbeat of `s` or at the onset of `s+1` (struck);
   - *retardation candidate*: as above but the next different pitch is a semitone above and `n` is the leading tone;
   - *appoggiatura / accented passing candidate*: `n` is struck and the afterbeat of `s` in the same voice is a step from `n`;
   - (stage 7) *pedal candidate*: `v` is the bass, `n` is the tonic or dominant degree, and the bass had the same pitch at
     `s-1` (held or struck again).
   The given melody's voice is never a candidate (its beat note is a chord tone by construction of the melody, section 7.3).
2. **Interpretations**: for every subset `D` of the candidates (at most 3 written voices, so at most 8 subsets; with a pedal 16),
   form the note set: onset notes, with each `v` in `D` replaced by its resolution (the afterbeat for a struck one, the next
   different pitch for a tied one). For a pedal, `analyseChord` is called on the upper three voices without the bass constraint.
3. **Valid** = `analyseChord(context.table, notes, bass)` is defined and every replaced voice passes the conditions of its type
   (section 4.1). A delayed suspension (resolution on `s+1`) additionally needs `s+1`'s chord to be the same chord (roman and
   inversion) as `s`'s, because the chord of `s` is the resolution's chord held over (Q3).
4. **Choice**, in order: fewest replacements (`|D|` smallest: what is struck on the beat is harmony unless it cannot be);
   then tied candidates before struck ones (a suspension is a more likely reading than an appoggiatura); then the analysis with
   more chord tones present (the score `analyseChord` already uses); then the lowest voice index (deterministic).
5. No valid interpretation: `unknownChord` (E, as today) on the beat, with the onset notes as the skeleton.

The **skeleton note** of a voice in `s` is its onset note, or its resolution when the voice is in `D`. The skeleton is a plain
`Bar[]`; it is what `slotFindings`, `moveFindings` and `cadenceFindings` see.

Consequences (all intended):
- A cadential six-four is still read as I6/4 (no replacement needed), so today's rule for it is kept; it is never re-read as a
  double appoggiatura over V.
- A 4-3 over V: onset G-C-D-G (no chord in C major) -> replace C by B -> V. A 9-8, 7-6 and the bass 2-3 work the same way.
- A consonant tied note (a held chord tone) is not a candidate: it is a chord tone; no finding.
- A 6-5 over a held bass is read as the chord with the sixth (D empty is valid); the afterbeat fifth is then a chord skip or
  a passing note of that chord. This avoids false errors at the price of labelling (the roman numeral may say vi6 rather than
  "I with a 6-5"); acceptable.

## 4. Non-chord tones: types and exact conditions

Notation: `c(s)` the recognised chord of slot `s`; "chord tone" means its pitch class is a tone of `c(s)`; "step" is 1 or 2
semitones between neighbouring scale steps (spelled diatonically: an augmented second is never a step); `prev` and `next` are the
previous and next sounding notes of the same voice. "Diatonic" = a pitch class of the key (scale, plus the raised 6th and 7th
in minor, the set `harmonyScale`/`chordTable` already use).

Every non-chord tone must be diatonic [universal in chorale exercises at this level]; a chromatic one is `unexplainedNote` (Q5).

### 4.1 Accented (on the beat)

| Type | Conditions | Class |
|---|---|---|
| **Suspension** | Tied in (not struck); **preparation**: the note's own onset slot `p < s` had it as a chord tone of `c(p)` [universal]; dissonant: not a chord tone of `c(s)`; **resolution**: the next different pitch in the voice is a step down [universal], at the afterbeat of `s` (quaver) or at the onset of `s+1` when `c(s+1) = c(s)`; any voice, the bass included (2-3, 4-5 below) [universal]. | accepted |
| Suspension, faults | not prepared as a chord tone -> `suspensionPreparation` E [universal]; not resolving by step down (up other than below, by leap, never) -> `suspensionResolution` E [universal]; the resolution's pitch class sounding at the same time in another voice (except the bass under a 9-8) -> `suspensionDoubledResolution` E (Q4: textbooks state it as a rule, Bach breaks it rarely); preparation shorter than the dissonance -> `suspensionShortPreparation` S [varies]; a 4-3 or 7-6 whose resolution would double the leading tone is caught by the chord rules on the skeleton. | E / S |
| **Retardation** (upward) | Tied-in leading tone, resolving up by a semitone to the tonic, the chord of resolution the tonic chord. | R `retardation` [varies] |
| **Appoggiatura** | Struck; dissonant to `c(s)`; approached by leap (or by step from the opposite side of its resolution); resolved by step at the afterbeat of `s` to a chord tone. | R `appoggiatura` [varies]: chorale textbooks often avoid it in four-part exercises (Q6) |
| **Accented passing tone** | Struck; dissonant; approached by step from `prev`; left by step in the same direction at the afterbeat of `s` to a chord tone. | accepted [varies], no finding (Q6) |
| Accented NCT, the resolution's pitch class sounding in another voice at the onset | as for the suspension | S `accentedDoubledResolution` [varies] |
| **Pedal** (stage 7) | Bass only; tonic or dominant degree; begins as a chord tone of its first chord and ends as a chord tone of its last; held or repeated over at least 2 slots that are not its first; the upper voices form a complete chord of the key (`missingThird` applies to them). | accepted; S `pedalLength` above 4 slots [varies] |

### 4.2 Unaccented (the afterbeat: a new note at the second quaver of slot `s`)

Checked in this order; the first type that fits names the note (only the label differs, never the verdict):

| Type | Conditions | Class |
|---|---|---|
| Chord tone of `c(s)` | (an arpeggiation, or the resolution of an accented NCT) | accepted; line rules apply (5.3) |
| **Passing tone** | `prev` is a chord tone of `c(s)` (or the resolution), `prev -> x` step and `x -> next` step in the same direction; `next` is the skeleton note of the voice at `s+1` or itself an accented passing tone continuing the same direction [universal] | accepted |
| **Neighbour tone** (upper/lower) | `prev -> x` step, `next` = `prev`'s pitch, `next` a chord tone (or skeleton note) of `s+1` [universal] | accepted |
| **Anticipation** | `x` = the pitch of the voice's onset at `s+1` (struck again or tied), a chord tone of `c(s+1)`; approached by step [universal]; approached by leap -> S `anticipationByLeap` [varies] | accepted / S |
| **Escape tone** (échappée) | `prev -> x` step, `x -> next` leap of a third or fourth in the opposite direction, `next` chord tone of `c(s+1)` [universal definition] | accepted, no finding |
| **Unaccented appoggiatura** | `prev -> x` leap, `x -> next` step in the opposite direction, `next` chord tone of `c(s+1)` | S `unaccentedAppoggiatura` [varies] |
| none of these | | E `unexplainedNote` (params: the voice, the pitch, `nearest`: the type it nearly fits, for the message) |

Minor keys, passing and neighbour tones between the 5th and the tonic [universal]: rising through the raised 6th and 7th,
falling through the natural ones. An augmented second on the surface is already `harmonyLeap` E (5.3). A raised 6th or 7th used
falling, or a natural 6th/7th rising into the tonic as a passing/neighbour tone -> S `minorPassingSpelling` [varies].

### 4.3 Two non-chord tones at once

- Two voices with non-chord tones at the same point, a third, sixth or tenth apart (parallel passing tones) [universal]: accepted.
- Dissonant with each other (a second, seventh, ninth, tritone between the two ornaments) -> S `clashingOrnaments` [varies].
- More than two written voices with an afterbeat note on the same beat -> S `busyBeat` [varies] (chorale texture keeps the
  quavers complementary; Q7).

## 5. Existing rules: skeleton or surface

The skeleton (section 3) feeds the unchanged functions; the **surface** is every point where some voice starts a note (each
onset and each afterbeat).

### 5.1 On the skeleton (exactly the existing functions)

`slotFindings` (unknown chord, missing third, doubled leading tone, doubled seventh, doubled major third, diminished root,
six-four, ranges of the skeleton notes, crossing and spacing of the skeleton), `moveFindings` (parallels, contrary perfects,
hidden fifths/octaves of the outer voices, overlap, repeated chord over the bar line), `cadenceFindings`. Consequence: a
suspension never "saves" parallel fifths or octaves (Fux's *retardatione sublata*, [universal]): the skeleton holds the
resolution, so 5-5 with a suspension in between is still parallel.

`moveFindings` is split into two exported parts so the surface can use its own melodic test: `chordMoveFindings` (everything
but the per-voice leap block) and `leapFindings(context, from, to)`; `moveFindings` = both, so the plain path and the solver are
unchanged.

### 5.2 Leading tone and seventh resolution (adapted)

Today they compare the voice's note at `s` and at `s+1`. Ornamented, `from` = the **last chord tone** the voice sounds in `s`
(its afterbeat if that is a chord tone, else its skeleton note), `to` = its skeleton note at `s+1`:
- a leading tone left inside its own chord for another tone of the chord does not have to resolve [varies, Kostka-Payne style;
  the alternative "transferred" reading is stricter], R `leadingToneTransferred` so the user learns it;
- a held seventh becoming a suspension into the next chord resolves at its resolution (the skeleton already holds it) [universal];
- an anticipation of the tonic in the voice that had the leading tone is a resolution [universal].

### 5.3 On the surface

| Rule | Points | Class |
|---|---|---|
| Parallel fifths/octaves/unisons between any two voices both moving, between consecutive surface points (beat -> afterbeat, afterbeat -> next beat), when not already reported on the skeleton | every pair of consecutive points | E `harmonyParallel` with `params.surface = 1` [universal: "non-chord tones neither cause nor cure parallels" is how most textbooks put it] |
| Fifths/octaves on two consecutive afterbeats (a beat between) | | not flagged [varies] |
| `badLeap` (wider than an octave, sevenths, tritone, augmented second) between consecutive notes of a written voice | every note | E `harmonyLeap` (moved from skeleton to surface for written voices) [universal] |
| Inner-voice leap larger than a fifth | every note | S `innerLeap` [varies] |
| Crossing at any point | every point | S `harmonyCrossing` (deduplicated with the skeleton one) [varies] |
| Range of every note | every note | S `outOfRange` [varies] |
| Spacing, overlap, hidden perfects, doubling | skeleton only | as today |
| A note of an ornament doubling the leading tone for a quaver | | not flagged [varies] |

### 5.4 New rule ids (`src/rules/types.ts`, messages in `messages.it.ts` and `messages.en.ts`)

`unexplainedNote` E, `suspensionPreparation` E, `suspensionResolution` E, `suspensionDoubledResolution` E,
`suspensionShortPreparation` S, `accentedDoubledResolution` S, `retardation` R, `appoggiatura` R, `anticipationByLeap` S,
`unaccentedAppoggiatura` S, `minorPassingSpelling` S, `clashingOrnaments` S, `busyBeat` S, `leadingToneTransferred` R,
`noOrnaments` R (section 8), stage 7: `pedalLength` S. `harmonyParallel` gains `params.surface`. Each message names the type
of the note when there is one ("nota di passaggio", "ritardo"...), so the user learns the vocabulary.

### 5.5 Where the code goes

`src/rules/harmonyOrnaments.ts` (new, pure): `slotFrames`, `recogniseSlot(context, frames, s)`, `classifyAfterbeat(context,
frames, chords, s, v)`, `ornamentFindings(...)`, `skeletonOf(frames, chords): Bar[]`, `skeletonExercise(exercise, ...)` (for
scoring). `checkHarmony` dispatches on `options.ornaments`. The recognition and classification functions are exported so the
ornamenting pass and (stage 6) the solver use the very same functions (no rule copied, CLAUDE.md key principle).

### 5.6 Placing findings

`place()` in `harmony.ts` today puts every voice's NoteRef at `eventIndex = slot`. Ornamented: skeleton findings use each
voice's `onsetEvent` (for a voice in `D` also its resolution event, so the user sees the dissonance and where it went); surface
findings use the events of the two points. `params.bar` / `params.beat` stay the slot's position; a finding on an afterbeat adds
`params.half = 2` ("battuta 3, movimento 2, seconda croma").

## 6. Editor (`src/app/editor/model.ts`, `metre.ts` reused unchanged)

- **Value policy**: replace the hard-coded `speciesAt(...) === 5` gates of `rewrite`, `canSetValue`, `setValue`,
  `placeNoteWithValue` and `clearCell` by one function `valuePolicy(state, ref): { patterns: number[][]; slotUnits: number;
  rests: boolean } | undefined`:
  species 5 active voice -> today's florid policy (`floridPatternsFor`, 8 units, `floridRestAllowed`);
  `state.ornaments` and a written voice and not the final slot -> `{ patterns: [[2], [1, 1]], slotUnits: 2, rests: false }`;
  otherwise undefined (fixed rhythm). `rewrite` passes `slotUnits` to `overwrite` instead of the literal 8. The species 5
  behaviour must stay identical (its tests are the guard).
- **Palette**: crotchet and quaver only (the icons of the species 5 palette in `screens/exercise.ts`; extract the palette
  builder to `src/app/valuePalette.ts` so both screens use it). A value is greyed when `canSetValue` is false. Tapping an
  empty half after a quaver puts a quaver there (the cell is already a quaver).
- **Which voices**: all three written voices (soprano, alto, tenor or bass, whichever are not the melody). The bass is included:
  passing notes in the bass are the commonest decoration in chorales. The given melody is never editable.
- **Ties** (`canTie` gains an ornaments branch, `canTieOrnament`): from the last cell of a non-final slot into the first cell of
  the next slot (crotchet or quaver), into the final slot too (a held chord tone; a dissonant tie into the final chord is an
  `suspensionResolution` error there, it cannot resolve); an empty next cell becomes a note of the same pitch with its
  current length; tie chains over several slots allowed (a held note); `toggleTie`, `setChainPitch` work as they are.
- **No rests**.
- **Reduction** `stripOrnaments(state): EditorState` (pure): every written slot becomes one crotchet (or the final value) with
  the slot's onset pitch (the tied-in pitch for a tied slot; for a slot whose onset is an accented NCT, its onset as written:
  the reduction is mechanical, not analytic), ties removed.
- `fingerprintOf(state)` (`app/progressStore.ts`) includes the ornaments flag, so the same melody in the two levels counts as two
  exercises for "first check only".

## 7. Solver and generator

### 7.1 "Mostra soluzione"

The strict skeleton of `solveHarmony` is a valid ornamented answer (all chord tones, no ties) and is the fallback. On top of it,
`ornamentSolution(exercise, melody, seed, options)` in `src/generator/harmonyOrnaments.ts` (new) decorates it:

- candidates per written voice and slot (never the final): a passing tone where the voice moves a third between two skeleton
  notes; a neighbour where it holds the same pitch; an anticipation where it moves by step into the next beat; a cadential 4-3
  (or 7-6) suspension where the voice has, on the previous beat, the note a step above its note on the dominant beat (tie it
  over a quaver, resolve on the afterbeat); a chord skip where the voice leaps a fourth or more;
- a seeded random order; each candidate is kept only if `checkHarmony(..., { ornaments: true })` reports **no new error and no
  new suggestion** (so the decorated solution is at least as good as the skeleton);
- density: at most one ornamented voice per beat on most beats, target about a third of the non-final beats (`ORNAMENT_SHARE`,
  tune after measurement), never more than two voices on one beat (stays inside `busyBeat`).
- The job `harmonySolution` gets `ornaments?: boolean`; the screen passes it.

### 7.2 Completability

Unchanged: a melody is offered when `harmonizable(melody)` (the plain skeleton exists). Ornaments never make a melody
unsolvable because the plain skeleton is valid in the ornamented level.

### 7.3 The given melody (stage 6)

Famous melodies (chorales, lieder) are reduced to beat notes (`famousMeasuredMelodies`). In the ornamented level the melody
may keep **a second quaver inside a beat** where the original has two quavers on that beat (the commonest chorale decoration),
when that quaver is diatonic:
- `HarmonyMelody.afterbeats?: readonly (Pitch | undefined)[]` (per slot); `slotEvents` makes the slot two quavers there;
  `createEditor` must take the slot length from `slotDuration(metre, ...)` instead of the melody event (today `slotUnits` reads
  the event), and `melodyOf(state)` in `screens/harmony.ts` reads the melody by slot through `slotFrames`;
- the beat note stays a chord tone (no appoggiatura in the given melody); dotted figures and semiquavers are still reduced;
- the solver's move test also calls `classifyAfterbeat` for the melody's afterbeat with the candidate chords of `s` and `s+1`
  (same function as the checker); a melody whose afterbeat cannot be explained by any chord pair is simply not offered;
- `generateMeasuredMelody` gets an option to fill a third between two beat notes with a passing quaver (seeded, about one beat
  in four);
- measurement: share of famous melodies still harmonizable (today about 92%), solver time (today under 50 ms).

### 7.4 Rejected

- An ornament-aware search from scratch (chords and decorations together): the skeleton plus a checked decoration pass gives
  the same results for a fraction of the risk, and keeps the measured solver untouched.

## 8. Score, progress, badges

- Score: `scoreHarmony` with the same weights; the contrary-motion share is computed on `skeletonExercise` (one note per beat),
  so ornaments neither help nor hurt it and the numbers stay comparable with the plain level.
- A plain answer in the ornamented level: R `noOrnaments` (no score change) so the user knows the level was not used (Q8).
- Progress: skill `harmony:ornaments` (family `harmony` through `familyOf`); the Armonia card of "I miei progressi" gets a level
  filter (all / plain / with non-chord tones) like the counterpoint style filter. Rule names of the new ids in
  `it.progress.rules` (both languages) for the weak-spot recap.
- Badges: a new medal `clean/harmonyOrnaments` in the Armonia section (3 / 5 / 10 passed with no errors, green ribbon like
  Armonia, banner "Fioriture"/"Ornaments" or the owner's word; Q9). `recordEntry`/`awardFor` already work by skill.

## 9. Theory "?" page (`THEORY_HARMONY_ORNAMENTS_IT`, both languages, in `theory/content.italian.ts` and `content.en.ts`)

1. The idea: the chord on every beat is the skeleton; the quavers and ties decorate it and never change it.
2. What a voice can do on a beat: hold, two quavers, tie over the beat.
3. How the chord of a beat is read (the notes on the beat, a suspension or appoggiatura read as the note it goes to).
4. Passing tone, neighbour tone (with the minor-key rule for the 6th and 7th).
5. Anticipation, escape tone.
6. Suspension: preparation, dissonance, resolution; 4-3, 7-6, 9-8, 2-3 in the bass; the resolution note not sounding elsewhere;
   the retardation (leading tone rising).
7. Accented passing tone and appoggiatura (how the app treats them).
8. Parallels: decorations neither cause nor cure them (skeleton and surface).
9. Leading tone and seventh with decorations.
10. Pedal (stage 7).
11. Score and what is a suggestion here.
Examples: solver-built (worker job, as the other "?" pages): a melody with its decorated solution, and the same with one
deliberate mistake (an unexplained note or a suspension resolving upward), never textbook examples.

## 10. Stages, tests, measurements

| Stage | Content | Tests / measurement |
|---|---|---|
| 1 | `rules/harmonyOrnaments.ts`: `slotFrames`, recognition, classification (no wiring) | Hand-made fixtures per type, a correct and a faulty case each (suspension: unprepared, upward, by leap, doubled resolution, delayed with chord change; passing, neighbour, anticipation, escape, appoggiatura; minor 6/7); recognition ambiguities (cadential 6/4, 6-5, 9-8, 2-3 bass); `slotFrames` rejects events crossing a slot. |
| 2 | `checkHarmony`/`scoreHarmony`/`analysisLine` options, `moveFindings` split, surface rules, new ids and messages (it/en), placement | **Equivalence property**: for every plain exercise (the solver's solutions over 72 generated and 50 famous melodies, plus the existing harmony fixtures) `checkHarmony(ex, { ornaments: true })` equals `checkHarmony(ex)` plus exactly one `noOrnaments` remark; messages tests (every id has both languages). |
| 3 | Editor: `valuePolicy`, `canTieOrnament`, `stripOrnaments`, `Arrangement/EditorState.ornaments`, `SavedEditor.ornaments`, parse | Species 5 editor tests unchanged and green; new tests: palette greying per slot, ties allowed/refused, reduction, save round trip, a damaged ornamented save dropped, an old save loads. |
| 4 | Screen: setup row, palette, tie button, `checkHarmony` with the flag, progress skill and filter, fingerprint, the "?" text (plain examples) | Typecheck; by hand in the browser (four staves with quavers in "Scorri" and "Mostra intero", the phone width). |
| 5 | `ornamentSolution` + job flag; "?" examples with decorations | Over 72 generated + all famous melodies, 3 seeds: decorated solution has no errors and no more suggestions than the skeleton; share of decorated beats; time per solution (target under 200 ms on top of the solver). |
| 6 | Melody afterbeats (famous and generated), solver awareness, `createEditor` slot length from the metre | Share of famous melodies harmonizable (compare with today's ~92%), solver time, save round trip with a decorated melody. |
| 7 | Pedal (if the owner wants it), the medal | Pedal fixtures; badge tests. |

## 11. Risks

1. **False errors from recognition** (the biggest): a correct decoration read as another chord, or no interpretation found. The
   "fewest replacements" order and the fixtures mitigate it; any doubtful verdict should be a suggestion, not an error, until
   the owner has tried it.
2. **Equivalence of the plain path**: the split of `moveFindings` must not change the plain results (stage 2 property test).
3. **Places that assume event index = slot index**: `place()`, `barsOf`, `analysisLine`, `melodyOf` in `screens/harmony.ts`, the
   finding list fallback `(eventIndex ?? 0) + 1` for the bar, `createEditor`'s `slotUnits` (stage 6). Audit with a grep for
   `eventIndex` in the harmony files before stage 2.
4. **Notation width**: four staves with quavers need more room; "Scorri" handles it, "Mostra intero" may wrap more. Beams per beat
   in the user's voices (`render.ts`) to be checked.
5. **The species 5 editor** is shared code; the `valuePolicy` refactor must keep it identical.
6. **Solver time** in stage 6 (melody afterbeats add a test per move): measure before offering.
7. **Doubtful readings of the textbooks** (Q4-Q7) changing classes later: they are data in one file, cheap to move.

## 12. Open questions for the owner (with the recommended answer)

1. **Q1. One screen with a switch, or a separate level?** Recommended: the switch "Note di passaggio: No / Sì" in the Armonia
   setup, same save slot (`SavedEditor.ornaments`), default No.
2. **Q2. Which voices may decorate?** Recommended: all three written voices, the bass included; the given melody stays plain
   until stage 6.
3. **Q3. A suspension that resolves on the next beat: must the chord stay the same?** Recommended: yes (the next beat is the
   same chord, the resolution's chord); a resolution with a change of chord ("ornamental resolution with a moving bass") is left
   out for now and would be `unexplainedNote`.
4. **Q4. The resolution note sounding in another voice against a suspension (e.g. 4 and 3 together): error or suggestion?**
   Recommended: error for suspensions (most textbooks state it as a rule; the 9-8 with the bass excepted), suggestion for
   appoggiaturas and accented passing tones.
5. **Q5. Chromatic passing/neighbour notes?** Recommended: not in this level (error `unexplainedNote`); maybe a later step
   with secondary dominants.
6. **Q6. Appoggiatura and accented passing tone in chorale exercises?** Recommended: accepted; the appoggiatura gets a remark
   (some teachers forbid it in four-part exercises), the accented passing tone no finding.
7. **Q7. A limit on how busy a beat can be?** Recommended: a suggestion when all three written voices have a quaver on the same
   beat (`busyBeat`); no minimum or maximum number of decorations in an exercise.
8. **Q8. Is a plain answer acceptable in this level?** Recommended: yes, it is correct; a remark says no decoration was used,
   no score change.
9. **Q9. Progress and badge**: recommended: its own skill `harmony:ornaments` with a level filter in the Armonia card, and its
   own "senza errori" medal in the Armonia section (name and banner word to choose: "Fioriture"?).
10. **Q10. Parallels created by decorations (beat to afterbeat, afterbeat to beat)**: recommended: error, like the parallels
    between chords; parallels between two afterbeats with a beat between: not flagged.
11. **Q11. "Mostra soluzione"**: recommended: the decorated solution (checked: no new errors or suggestions), the plain one if
    the pass adds nothing.
12. **Q12. Melody decorations (stage 6)**: recommended: keep a quaver of the original inside a beat when it can be explained;
    never an accented non-chord tone in the given melody; dotted figures and semiquavers still reduced.
13. **Q13. Pedal**: recommended: later (stage 7), bass only, tonic or dominant, since a one-chord-per-beat chorale rarely
    uses it.
14. **Q14. Name**: "Note di passaggio" undersells suspensions and anticipations; recommended setup label "Note estranee"
    ("Non-chord tones") or "Fioriture" ("Decorations"), the owner to choose.

## 13. Owner's answers (2026-12-10)

Accepted as recommended: Q1 (switch on the same screen and save slot, off by default), Q2 (all three written voices may decorate; the given melody stays plain until stage 6), Q3 (a suspension resolves on the next beat with the chord unchanged), Q4 (resolution note against a suspension: error, the 9-8 with the bass excepted; suggestion for appoggiaturas and accented passing tones; the owner trusts Claude on this), Q5 (no chromatic non-chord tones in this level), Q6 (appoggiatura and accented passing tone accepted; the appoggiatura gets a remark), Q7 (`busyBeat` suggestion), Q8 (a plain answer is correct, with a remark and no score change), Q9 (own skill `harmony:ornaments` with a level filter, own "senza errori" medal), Q10 (parallels made by decorations are errors), Q11 (decorated solution, plain if the pass adds nothing), Q12 (melody decorations at stage 6 as recommended), Q13 (pedal later, stage 7). **Q14: the name is "Fioriture" / "Decorations"** (setup switch "Fioriture: No / Sì"; the skill/medal use the same word).
