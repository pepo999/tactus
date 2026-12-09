# Canon: design (two voices, tonal rules)

Status: DESIGN, nothing implemented. Owner's idea (CLAUDE.md, "Tonal counterpoint (planned...)"): the user writes the leader,
the program writes the follower from the chosen parameters, then "Genera" and "Correggi". Rule source: the tonal rule book
(`docs/tonal-species-rules-sheet.md`, the "sheet", and `docs/tonal-counterpoint-design.md`, the "tonal design"); what a canon adds
comes from `docs/tonal-counterpoint-rules-draft.md` section 6. Classes: **E** error, **S** suggestion, **R** remark.
Items marked **[Q n]** wait for the owner (section 11); each has a recommended answer, and the design below is written
with the recommendation in place, so a "yes" changes nothing.

Names used here: **leader** (Italian UI "Proposta", [Q 1]) is the voice the user writes; **follower** ("Risposta") is the voice
derived from it. The **canonic part** of a voice is the stretch that is imitated (leader) or derived (follower); the rest of a
voice is **free** (written by the user).

---

## 1. Scope and the user's flow

In scope (v1): two voices, major and minor keys (Ionian/Aeolian, as the tonal pilot), the tonal rule book only (the
Modale/Tonale setting does not change the canon), bars of a semibreve (4/4 felt in minims, like the species exercises), two
rhythm levels for the leader: **semibreves** (note against note) and **florid** (the tonal fifth-species values) [Q 3].
Out of scope: three or more voices, free accompanying voices, circular/modulating canons, the fugue, modal canons.

Flow (the "Canone" entry of the counterpoint menu, below the species):

1. **Setup** (a `<details>` like the exercise setup, all choices saved, no confirmation pop-ups):
   - "Valori": Semibrevi / Fiorito.
   - "Intervallo": unison, second ... octave; "sopra" / "sotto" (hidden while "Moto contrario" is on, see 3.4).
   - "Entrata della risposta" (delay): in minims, from 1 minim up to half the canonic length [Q 4].
   - "Risposta": Reale / Tonale.
   - Transformations, each a checkbox: "Moto contrario" (with "La tonica risponde con": tonica / dominante / mediante, and
     "sopra" / "sotto"), "Retrogrado (cancrizzante)" [Q 9], "Aumentazione" / "Diminuzione" (mutually exclusive, factor 2).
   - "Battute" 8-14 (default 10) and "Coda libera" 0-2 bars (default 1) [Q 11].
   - Mode (Maggiore / Minore) and tonic, as in the tonal exercises (`tonalityChoice.ts`).
2. The sheet shows two staves. The leader's staff is all empty cells; the follower's staff shows its entry rest, then the
   canonic cells (dashed, not tappable for pitch), then its free cells (normal empty cells). A thin marker on both staves shows
   where the canonic part ends.
3. The user writes the leader (same tap/toolbar/palette as the counterpoint editor). **"Genera"** fills the follower from the
   leader; from then on the follower follows every edit of the leader at once [Q 2]. The user may change the accidental of any
   canonic follower note (sharp / natural / flat) and writes the free cells of both voices (the leader's free tail, the coda,
   and in diminution the follower's own free tail).
4. **"Correggi"** (enabled when every cell of both voices is filled and the follower has been generated): score out of 100,
   passed or not (pass mark 60), every finding with its bar, notes coloured by their worst finding, exactly as the exercise
   screen. First check recorded in the progress; badges.
5. **"Mostra soluzione" / "Nascondi soluzione"**: writes a generated canon with the same setup (sheet locked, veil, accent
   colour, "Correggi" disabled, undo gives the user's work back: the same behaviour as the counterpoint exercise).
   **"Nuovo canone"**: empty sheet, new random key and seed (no confirmation; undo restores).
6. Playback: play all / play the leader only (`play`, `playPart`), pause, stop, playhead, tempo box with a unit select
   (`tempoUnits.canon`, default minim). The "?" opens the canon theory page; the gear opens the settings.

Every canon setup that is offered has a solution (owner's rule for the counterpoint exercises, applied here): see 5.5.

## 2. Model and where the code lives

### 2.1 Core types (`src/core/canon.ts`, new; pure, no rules)

```ts
export type CanonLevel = 'whole' | 'florid';
export type Transposition = 'real' | 'tonal';
export type InversionAxis = 1 | 3 | 5;          // the degree that answers the tonic (3.4)
export type Register = 'above' | 'below';

export interface CanonSpec {
  readonly level: CanonLevel;
  /** Straight canons: signed diatonic steps from a leader note to its answer (0 unison, +4 fifth above, -7 octave below). */
  readonly interval: number;                     // ignored when `inversion` is set
  readonly transposition: Transposition;
  readonly inversion?: { readonly axis: InversionAxis; readonly register: Register };
  readonly retrograde: boolean;
  readonly scale: 1 | 2 | 0.5;                   // 2 augmentation, 0.5 diminution
  /** The follower's entry, in eighths of a semibreve (the editor's unit; a multiple of 4 = a minim). */
  readonly delay: number;
  readonly bars: number;                         // 8-14
  readonly coda: 0 | 1 | 2;
}

/** Where each voice is canonic and where it is free, in eighths (8 = one bar). Computed, never stored. */
export interface CanonLayout {
  readonly total: number;                        // bars * 8
  readonly leaderCanonic: number;                // a: the leader's canonic part is [0, a)
  readonly followerStart: number;                // = delay
  readonly followerEnd: number;                  // delay + scale * a
  readonly codaStart: number;                    // (bars - coda) * 8
}
export function canonLayout(spec: CanonSpec): CanonLayout | undefined;   // undefined = the setup is impossible (3.1)

/** A note of a melody with its place in time (ties merged), and where it came from. */
export interface TimedPitch {
  readonly start: number; readonly length: number; readonly pitch: Pitch;
  readonly source?: number;                      // follower: index of the leader TimedPitch it answers
}
export type Derived =
  | { readonly ok: true; readonly notes: readonly TimedPitch[] }
  | { readonly ok: false; readonly unrepresentable: readonly number[] };   // leader notes whose answer needs a double accidental

export function leaderNotes(events: readonly VoiceEvent[], layout: CanonLayout): TimedPitch[];      // canonic part only
export function deriveFollower(leader: readonly TimedPitch[], spec: CanonSpec, tonality: Tonality, layout: CanonLayout): Derived;
/** Cuts timed notes into voice events at the bar lines (tied pieces), filling gaps with rests. */
export function toEvents(notes: readonly TimedPitch[], from: number, to: number): VoiceEvent[];
export function canonKind(spec: CanonSpec): CanonKind;   // 7.1
```

The transformations of section 3 are exported one by one (`transposeTonal`, `transposeReal`, `invertTonal`, `invertReal`,
`retrogradeTime`, `scaleTime`, `applyMinorInflections`) so they are tested alone.

### 2.2 The checkable form: `Exercise.canon`

```ts
// src/core/exercise.ts
export interface Exercise { ...; readonly canon?: CanonSpec }
```
- `exercise()` today demands exactly one cantus firmus. With `canon` set it demands instead **no cantus firmus and exactly two
  `counterpoint` voices**, both with `species` 1 (level whole) or 5 (florid). Everything else is unchanged. Precedent:
  `metre?` was added the same way for Armonia.
- Voice order follows the rule "highest first": the follower is voice 0 when it is above (interval > 0, or inversion "sopra"),
  otherwise the leader is voice 0 (unison: leader first). `canonVoices(exercise): { leader: 0 | 1; follower: 0 | 1 }` in
  `core/canon.ts` reads it from the spec, so rules and the editor never guess.
- Builder: `canonExercise(spec, tonality, leader: VoiceEvent[], follower: VoiceEvent[], source)`.
- `cantusFirmusOf` is never called on a canon exercise (the canon code paths do not reach the species code). The audit of
  stage 1 lists every caller (17 files today) and confirms none is on a canon path.

### 2.3 Layers

| Layer | New files | Changed |
|---|---|---|
| `core/` | `canon.ts`, `canon.test.ts` | `exercise.ts` (`canon?`, validation), `index.ts` (export) |
| `rules/` | `canon/structure.ts`, `canon/dissonance.ts`, `canon/pairs.ts`, `canon/lines.ts`, `canon/book.ts` (+ tests), `canon/clock.ts` | `ruleBook.ts` (dispatch on `exercise.canon`), `types.ts` (3 ids), `messages.it.ts`, `messages.en.ts`, factories in `tonal/species1.ts`, `tonal/species4.ts`, `tonal/species5.ts`, `species5.ts` (4.6) |
| `generator/` | `canon.ts`, `canon.test.ts` | `jobs.ts` (`CanonJob`), `index.ts`, `solver5.ts` (export its rhythm drawer) |
| `app/` | `editor/canon.ts` (+ test), `editor/serializeCanon.ts` (+ test), `screens/canon.ts` | `work.ts`, `screens/counterpointMenu.ts`, `screens/theory.ts`, `theory/content.*.ts`, `theory/examples.ts`, `solverJobs.ts`, `progressStore.ts`, `skillNames.ts`, `screens/progress.ts`, `settings.ts` (`tempoUnits.canon`), `strings.italian.ts`, `strings.en.ts`, `core/badges.ts` (single tier), `medal.ts` |

`ear/` is not touched.

### 2.4 Decision log

| Decision | Why (reasoning) |
|---|---|
| A canon is an `Exercise` with `canon` set and two `counterpoint` voices | The rules, the score (`scoreExercise` reads voices 0 and last), playback (`playbackEvents`), the progress fingerprint and the notation all take an `Exercise`. A separate type would duplicate all of them; a fake cantus firmus (the follower as `cantusFirmus`) would make every rule treat the follower as fixed and skip its lines. |
| The spec rides on the exercise, the layout is computed | The rules need the delay and the canonic bounds to tell derived notes from free ones; storing the layout as well would allow a spec and a layout that disagree. |
| The follower is re-derived by the rules (fidelity), not trusted | Saved data can be damaged and the editor can have bugs; the check must prove "the follower is the leader's answer" itself, from the same `deriveFollower` the editor uses (one function, two users). |
| Transformations in `core/` | The editor (live follower), the generator and the rules all need them; `core/` is the only layer all three may import. They are music arithmetic, not rules. |
| A separate editor state (`editor/canon.ts`), reusing `Cell`, `Track`, `metre.ts`, `hit.ts` | `EditorState` is built around a given cantus firmus (`cantus`, `cantusVoice`, `tracks` = written voices). A canon has no given voice and a voice that is half derived, half written. Generalising `EditorState` would touch the counterpoint, Armonia and dictation screens at once; a sibling model touches none of them. |
| Two rhythm levels (whole, florid), not the five species | With both voices in minims or crotchets and a delay on the same grid, every note is struck against a struck note, so "species 2/3 canons" are note-against-note canons in smaller values and teach nothing new; dissonance needs different rhythms in the two voices, which the florid level, the minim delays over semibreves (suspensions) and augmentation give. |
| Delay in minims | The canonic boundary then always falls on a minim, where every florid figure has a note start; crotchet delays would cut figures and put the follower's minims on the second crotchet (forbidden in the leader's own rhythm), a harder case left for later [Q 4]. |
| One rule set for both voices with echoes merged (4.5) | The follower repeats the leader, so a leader's mistake would be counted twice (−76 for one bad leap). A finding of the follower that is the image of a leader finding is reported once, on both places. |
| Generator: leader search with the follower derived on the fly, prefix rules = rule functions | CLAUDE.md: the generator never re-implements a rule. As in `solver.ts`/`solver5.ts`, partial exercises are checked with a list of rule functions whose findings on a prefix never disappear. |

### 2.5 Rejected alternatives

- **Follower as a `cantusFirmus` voice in `EditorState`** (reuse everything as is): rejected, the rules would skip the follower's
  lines, the cadence rules would treat it as the fixed voice, and alterations/free cells in it need editor support anyway.
- **Generalising `EditorState` for canon**: rejected for now (risk to three working screens); possible later when the free
  Armonia needs a general editor.
- **A table of all feasible setups computed offline**: rejected as the only mechanism (about 2 x 15 x 2 x 7 x 2 x 3 x 8 x 7 x 3
  combinations, times keys); kept as a coarse filter of what is offered (5.5) plus a runtime search.
- **Checking the follower's rhythm with the florid patterns**: rejected, a delay by a minim or an augmentation legitimately
  produces figures the leader may not write (tied semibreves across the bar, a minim on the weak half).
- **Live follower without a "Genera" button**: kept as an option [Q 2]; the owner asked for "Genera".
- **Modal (Fux) canon**: out of scope (the owner's plan puts the canon in the tonal setting).

## 3. Transformations

All times are in eighths of a semibreve (integers), pitches are `Pitch` (step, alter -1..1, octave). Degrees are 1-7 counted
from the tonic; `scalePitchClasses(tonality)` gives the spelling (natural minor in minor).

### 3.1 Layout (how long the canonic part is)

Inputs: `bars`, `coda`, `delay` d, `scale` f. Let `E = (bars - coda) * 8` (end of the canonic stretch of the piece) and `g` the
granularity of the leader's canonic end (whole: 8, florid: 4).

- **f = 1 or 2** (forward): `a = largest multiple of g with d + f*a <= E`. Leader: canonic `[0, a)`, free `[a, total)`.
  Follower: rest `[0, d)`, canonic `[d, d + f*a)`, free `[d + f*a, total)`.
- **f = 1/2**: the follower must never answer a note the leader has not sung yet (5.2), so `d >= E/2` is required and
  `a = 2 * (E - d)` (rounded down to g); the follower ends its canonic part at `E`, the leader is free in `[a, total)`.
- Impossible setups (`canonLayout` returns undefined, the option is disabled in the setup): `a < 24` (less than three bars
  imitated), `d > a` (the follower enters after the leader's canonic part ends; except retrograde, where `d` may be 0 and is
  then allowed), diminution with `d < E/2` or with a leader that has quavers (3.6).
- Example: 10 bars, coda 1, delay 1 bar, straight: E = 72, a = 64 (bars 1-8 imitated), the leader's bar 9 is free, the follower
  is canonic in bars 2-9, bar 10 is the coda in both voices. Same with augmentation: a = 32 (bars 1-4), follower bars 2-9 in
  doubled values, the leader is free in bars 5-9.
- With delay an odd number of minims and level whole, `a` is whole bars, so the follower's canonic part ends mid-bar and its
  free stretch starts with a minim cell.

### 3.2 Time maps

`leaderNotes` merges ties (a tied group is one `TimedPitch`) and takes only notes starting in `[0, a)`; a note crossing `a` is a
structure error (4.1) and the editor never makes one.

- Straight: `start' = d + f * start`, `length' = f * length`.
- Retrograde: `start' = d + f * (a - start - length)`, `length' = f * length` (the order of the notes is reversed, the durations
  stay with their notes; rests inside the canonic part: none, the leader has no rests).
- `toEvents` then cuts every note at the bar lines into tied pieces whose values `fillGap` can write (a semibreve starting on
  the second minim becomes minim + minim tied; an augmented semibreve becomes two tied semibreves). Each piece keeps `source`.

### 3.3 Transposition (straight canons)

- **Real**: every note moves by the same interval: `interval` diatonic steps and S semitones, where S is the size of the
  scale interval from the tonic to degree `1 + interval` in the key (fifth: 7, third above in major: 4, in minor: 3) [Q 12].
  Spelling: the step moves by `interval`, the alter is set so that `midi` moves by S. Alter outside -1..1 = unrepresentable.
- **Tonal**: every note moves by `interval` steps along the scale; the note's chromatic deviation from its own degree
  (`delta = alter - scaleAlter(degree)`) is carried to the new degree. In minor the raised 6th and 7th are **inflections, not
  chromatic notes**: their delta is dropped (they become natural 6/7 of the new degree), then `applyMinorInflections` raises the
  follower's own 6th/7th where the tonal rules need it (owner's Q 8 of the tonal design: raised 7 when it rises by step to the
  tonic, raised 6 when it rises by step to a raised 7; natural otherwise) [Q 7]. Interval sizes change (a fourth C-F answered a
  fifth above is G-C; answered a fourth above it is F-B, an augmented fourth, which the melodic rules then flag on the follower:
  this is the point of the exercise and why accidentals are editable).
- **Setup guard**: real transposition at an interval whose transposed key needs a double accidental
  (`scalePitchClasses(transposedKey)` throws) is disabled for that tonic. A single note may still overflow (a leader's
  chromatic note answered a step higher): `deriveFollower` returns `ok: false` with the notes; the screen marks them in red and
  says "Questa nota non si può imitare a questo intervallo" (no follower until fixed; "Correggi" disabled).

### 3.4 Inversion (contrary motion)

The degree map of an inversion is a mirror `deg' = A - deg (mod 7)`; the setup chooses it by **which degree answers the tonic**
(`axis`, so `A = 1 + axis`). The three offered schemes [Q 10] (with the degrees that answer each other):

| `axis` | answers | where the mirror's centre is |
|---|---|---|
| 1 | 1-1, 2-7, 3-6, 4-5 | the tonic stays; dominant and subdominant exchange |
| 5 | 1-5, 2-4, 3-3, 6-7 | tonic and dominant exchange; the third stays (the most used) |
| 3 | 1-3, 2-2, 4-7, 5-6 | the supertonic stays; in major this is also the exact (real) mirror of the scale |

(The other four sums exist; they make 4, 6, 7 or 2 answer the tonic and imply a foreign key: not offered.)

- Anchor and register: the leader's first canonic note `r` (degree `k`) is answered by the nearest note of degree `A - k` above
  (`register: 'above'`) or below `r`; if that degree is `k` itself, the answer is the octave above/below. All other notes:
  diatonic index `q = q(r') - (q(p) - q(r))`.
- **Tonal** inversion: spelled in the key; the chromatic delta is **negated** (a raised note that leans up becomes a lowered note
  that leans down); minor 6/7 inflections dropped and re-applied as in 3.3.
- **Real** inversion: exact semitone mirror `midi(q) = midi(r) + midi(r') - midi(p)`, the step from the diatonic mirror, alter
  set to match; unrepresentable as in 3.3. With axis 3 in major the real and tonal inversions coincide (test).
- The interval of imitation is derived (`r` to `r'`) and shown in the setup summary ("moto contrario, la tonica risponde con la
  dominante, sotto: alla quarta sotto"). If the user changes the leader's first note, the follower is re-derived.

### 3.5 Retrograde (crab)

The time map of 3.2 plus any pitch map (straight transposition or inversion; the anchor of an inversion stays the leader's
first note). With `delay` 0 both voices start together and the canonic parts cover the same span (the classic crab canon).
Ties: merged before reversing, re-cut after (3.2). The leader's opening rule (4.4) still applies to the leader; the follower
starts on the answer of the leader's last canonic note.

### 3.6 Augmentation and diminution

- Factor 2 or 1/2 on start offsets (from the canonic start) and lengths (3.2); the layout (3.1) shortens the canonic part.
- Augmentation: values up to a breve (cut into tied semibreves). Quavers become crotchets.
- Diminution: values down to a quaver; the leader may not write quavers (the palette greys the quaver; the structure rule
  reports one, 4.1), because semiquavers are not in the editor or the florid rules. Level whole: semibreves become minims.

## 4. Rules and severity classes

`ruleBookFor(style, exercise)` returns `canonRuleBook` when `exercise.canon` is set and the style is tonal (modal: undefined,
so `checkExercise` throws as for any unsupported shape). `RuleBook` gains `prefix?: readonly Rule[]` for the generator.

Notation of the tables: **L** leader, **F** follower (canonic part), **Ff** follower free cells, **P** the pair. "reuse" = same
`RuleId` and function; "reuse+" = same id through a factory (4.6); "new" = new `RuleId` with it/en messages.

### 4.1 Structure (if it reports anything, nothing else is checked)

| RuleId | Class | What | Kind |
|---|---|---|---|
| `canonStructure` | E | `reason`: `leaderRhythm` (whole: one semibreve per bar; florid: `floridPatternsFor(bar, bars, 'tonal')` per bar, ties by `floridTieAllowed`), `leaderRest` (any rest in the leader), `boundary` (a leader note or tie crossing `a`, or a free stretch not on its bounds), `quaverInDiminution`, `follower` (a canonic follower note that differs from `deriveFollower` in start, length, step or octave: only the alter may differ), `freeRhythm` (free cells of either voice: whole = the cells `fillGap` makes, florid = the florid patterns; the last bar one semibreve in both voices) | new |

### 4.2 Vertical rules (P), from the follower's entry

A **clock** replaces "where a cantus note starts": `rules/canon/clock.ts` gives `isDownbeat(offset)` (offset % 8 === 0),
`positionInBar`, `barOf`. The reused tonal rules that today read the cantus onsets get it through the factories of 4.6.

| RuleId | Class | What | Kind |
|---|---|---|---|
| `dissonance` | E | a dissonant point (the fourth included) where **both** notes are struck (`reason: 'together'`), or where the struck note falls on a downbeat and the held note is not a valid suspension (`reason: 'downbeat'`) | reuse id, new function `canonDissonance` |
| `weakBeatDissonance` | E | a dissonance struck off the downbeat against a held note that is not: a passing tone (minim: on the weak half only), a passing or neighbour tone or the cambiata (crotchet), a step in and out (quaver); a dissonant note longer than the time to the next point of the other voice is never passing (`params.tonal = 1`) | reuse id, classification shared with `tonalWeakDissonance5` (4.6) |
| `syncopation` | E | a held dissonance on a downbeat (the other voice strikes) that was not consonant where it was struck, or is not resolved by a step down onto a consonance at the next change of either voice; a 7-8 with the held voice below | reuse id, suspension test shared with tonal species 4/5 |
| `unusualSuspension` | S | 9-8 above, 2-1 above, 4-5 below (the held voice decides above/below by actual pitch) | reuse (tonal species 4) |
| `parallelFifths`, `parallelOctaves` | E | the same perfect interval on two neighbouring points where both voices strike, similar motion | reuse (`tonalPerfectMotion`) |
| `antiparallelPerfects` | E | the same perfect class by contrary motion | reuse |
| `hiddenFifths`, `hiddenOctaves` | E | a perfect interval reached by similar motion with both voices striking, except into the final octave/unison at the cadence | reuse (`tonalPerfectMotion`) |
| `downbeatPerfects` | E / S | the same perfect interval on consecutive downbeats: E with fewer than three notes between them in the moving voice, S otherwise (tonal species 5 semantics, now by clock) | reuse+ |
| `perfectsByLeap` | S / E | perfects in consecutive bars separated only by a dissonant suspension (E), reached by leap more than twice (S) | reuse+ (tonal species 4) |
| `unisonOctaveExchange` | E | unison to octave or back in the middle | reuse |
| `unisonInMiddle` | E | a unison on a downbeat where both strike, except first and last sonority; a held or tied unison, or one off the downbeat left by step, is free (tonal species 5 semantics) | reuse+ |
| `voiceCrossing` | S (R in canons at the unison or second) | the voices cross; one finding per crossed stretch [Q 5] | reuse+ (severity, stretch) |
| `voiceOverlap` | S | a voice moves beyond the note the other just left | reuse+ (severity) |
| `voiceSpacing` | S | more than a tenth apart | reuse |
| `consecutiveImperfect` | S | more than three thirds/sixths/tenths in a row, on downbeats | reuse (downbeat selector) |
| `simultaneousLeaps` | S | both voices leap at the same point | reuse |
| `crossRelation` | S | a chromatic pair split between the voices on adjacent notes (frequent in real canons: wanted, it teaches) | reuse |
| `perfectInMiddle` | S | more perfect consonances on the downbeats of the middle than the tonal limit | reuse+ (downbeat selector, exists: `perfectInMiddleOn`) |
| `closingInterval` | E | the last sonority is not an octave or unison on the tonic | reuse |
| `tonalCadence` | E (R for the V-I form) | the penultimate sonority holds the leading tone (raised in minor) and the 2nd degree, both moving by step to the tonic; the V-I form is accepted as R whichever voice is lower | reuse+ (`bassVoice` from pitch, not from the role) |

Not used: `tonalOpening` (the canon opens with the leader alone; the follower's entry is judged by `dissonance` like any
other point), the cantus-firmus rules, `penultimateBar`.

### 4.3 Melodic rules (each voice; follower echoes merged, 4.5)

Level whole: the line rules of `tonalSpecies1Rules`; level florid: those of `tonalSpecies5Rules`. Concretely:

| RuleId | Class | Applies to | Kind |
|---|---|---|---|
| `forbiddenLeap` | E (sixths allowed) | L, F, Ff | reuse (`tonalForbiddenLeap`) |
| `multipleClimax` | E | L, F, Ff (each voice whole) | reuse |
| `minorAlterations` | E | L, Ff; F only for notes the user altered | reuse |
| `tonalNonDiatonic` | E | L, Ff (F is exempt: its chromatic notes come from the leader, the real transposition or an alteration) | reuse |
| `repeatedNote` | whole: S beyond the tie-expedient limits; florid: S | L, F, Ff | reuse |
| `leapNotRecovered`, `consecutiveLeaps`, `leapsInRow`, `sixthLeaps`, `tendencyToneLeap` | S | L, F, Ff (`sixthLeaps` counts per voice) | reuse |
| `noSubsidiaryClimax`, `unbalancedLeap`, `fifthLeaps` | S | florid only, L and Ff | reuse |
| `eighthStep` (E), `eighthLeapIn` (S), `limpingCrotchets` (S), `monotonousRhythm` / `valueRun` (S) | as tonal species 5 | **user-written notes only** (L, Ff): the follower's rhythm is derived | reuse+ (voice and range selector) |

### 4.4 Canon-specific rules

| RuleId | Class | What | Kind |
|---|---|---|---|
| `canonLeaderStart` | E | the leader's first note is not the 1st, 3rd or 5th degree [Q 6] | new |
| `canonAlteration` | R | a canonic follower note whose accidental the user changed: "the answer is altered here (F♯ instead of F)"; any number, no score change [Q 8] | new |

New `RuleId`s: `canonStructure`, `canonLeaderStart`, `canonAlteration` (three; everything else reuses ids, so the weak-spot
names and messages already exist). Messages it/en, names in `it.progress.rules`.

### 4.5 Echo merging (`rules/canon/lines.ts`)

1. Run each melodic rule on the leader and on the follower separately (one-voice exercises are not needed: the rules already
   take `voiceIndex` lines; the canon book calls the `...Line` functions on `melodicLine(voice, index)`).
2. Map every follower `NoteRef` to its leader `NoteRef` through `source` (from `deriveFollower`).
3. A follower finding with the same `ruleId` whose mapped notes equal those of a leader finding is dropped, and its notes are
   added to the leader finding (the user sees both places coloured, one item in the list, one penalty).
4. Follower findings that do not match (the tonal answer changed an interval, an alteration created a leap) stay as they are.
   Findings touching the free cells are never merged. Retrograde: a leap reversed is the same leap; recovery rules are not
   symmetric, so they rarely match (correct: the follower's melody really differs).

### 4.6 Factories needed in the existing tonal rules (pure refactor, behaviour identical)

| Today | Factory | Canon use |
|---|---|---|
| `tonalWeakDissonance5`, `tonalSuspension5` (species 5, read the cantus note) | `weakDissonanceAgainst(otherNoteAt)`, `suspensionAgainst(otherNoteAt)` | the other voice's note at the point |
| `tonalSpecies5Perfects`, `perfectsAcrossSuspension5`, `tonalUnisonInMiddle5` | `...With(clock)`; the old constants use the cantus clock | the canon clock |
| `tonalCadence` (V-I form for "the counterpoint below") | `tonalCadenceWith({ bass: 'role' \| 'pitch' })` | `pitch` |
| `tonalVoiceCrossing`, `voiceOverlap` (E) | `...With(severity, { perStretch })` | S, per stretch |
| `eighthMotion`, `valueRun`, `monotonousRhythm`, `limpingCrotchets` | `...For(select: (voiceIndex, eventIndex) => boolean)` | user-written notes |
| `floridRhythm(style)` in `species5.ts` (per bar of a cantus) | `floridBarProblems(events, bars, style)` | the leader and the free cells |

Proof of "identical": the whole suite unchanged, plus the existing tonal tests.

### 4.7 Score

`scoreExercise(exercise, violations)` unchanged: error −38, suggestion −4, imperfect share target 50% and contrary share
target 40% on the points where both sound (the leader alone before the entry has no points), pass 60. Remarks free.

## 5. Generator of leaders (`src/generator/canon.ts`)

### 5.1 Contract

```ts
export interface CanonOptions { spec: CanonSpec; tonality: Tonality; seed: number; deadline?: number }
export interface CanonSolution { leader: VoiceEvent[]; follower: VoiceEvent[]; strict: boolean }   // follower includes its free cells
export function generateCanon(options: CanonOptions): CanonSolution | undefined;
export function canonWithMistake(solution, options, target: RuleId, seed): { exercise: Exercise; errors: NoteRef[] } | undefined;
```
Guarantee: `checkExercise(canonExercise(...), 'tonal')` of a returned solution has **no errors**; `strict` ones also have no
suggestions. Deterministic for a seed. No alterations in a generated canon (the follower is exactly the derived one), so a
solution shows that the setup works without help.

### 5.2 Search

1. **Rhythm first** (as `solver5.ts`): level whole = semibreves; florid = figures drawn per bar with the solver-5 drawer (export
   it, tonal patterns, no quavers in diminution, no limping crotchets, no figure more than three bars in a row), the free tail,
   the follower's free cells and the coda drawn the same way, the last bar a semibreve in both voices. The follower's canonic
   rhythm follows from the leader's.
2. **Variables**: the leader's notes (canonic and free tail), the follower's free notes, the coda notes of both voices. The
   follower's canonic notes are not variables: they are `deriveFollower` of the leader notes assigned so far.
3. **Order** = by time of onset over both voices. This is why only **forward** canons are searched this way: in a straight,
   inverted or augmented canon (and diminution with `d >= E/2`, 3.1) the follower's note at time t answers a leader note at time
   `<= t`, so assigning the leader up to time T fixes the whole two-voice texture up to T.
4. **Prefix check**: after each assignment build the partial exercise up to the onset just placed (follower derived and cut at
   that time) and run `canonPrefixRules` (rule functions of section 4 whose findings on a prefix never disappear, with the
   "pending on the last note" list of `solver2.ts`: a dissonance on the last placed note may still become a passing tone or a
   suspension). Members: `canonStructure` (prefix form), `canonLeaderStart`, `dissonance`, `weakBeatDissonance`, `syncopation`,
   `parallel*`, `antiparallelPerfects`, `hidden*`, `unisonOctaveExchange`, `unisonInMiddle`, `downbeatPerfects` (E part),
   `forbiddenLeap`, `minorAlterations`, `tonalNonDiatonic`, `multipleClimax`; in the strict round also the S rules that only
   grow (`voiceCrossing`, `voiceOverlap`, `simultaneousLeaps`, `crossRelation`, `consecutiveImperfect`, `leapsInRow`, `sixthLeaps`).
   The final full check (`checkExercise`) decides; the cadence and the closing interval are checked when the last bars exist.
5. **Candidates and taste**: diatonic pitches of the key (minor: raised 6/7 only where `applyMinorInflections` would raise them)
   within a range: the leader within a tenth around a start on 1, 3 or 5 (register: the follower's derived notes must fall in
   a singable range too, so candidates whose answer leaves `voiceRangeOf` widened by `RANGE_TOLERANCE` are dropped); order: steps
   first, then imperfect consonances with the other voice, then contrary motion, seeded shuffle among equals (variety).
6. **Memo** of dead ends: the key must hold everything the future depends on: time, the last note of each voice, the climax
   state of each voice (highest pitch, reached twice?), and **the leader notes still to be answered** (the leader stretch
   `[T - (T - d)/f ... T)` whose answers lie after T). Without that part the memo would be unsound (a test runs a fixed grid with
   and without memo and compares the yes/no answers).
7. **Rounds** (as the other solvers): strict (budgeted nodes), then errors only (node limit), then a new rhythm (florid), until
   `deadline` (default 20 s, the `newCantus` value).

### 5.3 Retrograde (later stage, 9)

The follower's note at time t answers the leader at `a - (t - d)`: the future. Order the leader's notes **outside in**
(first, last, second, second-last...) so that both ends of the texture become known; check two windows, the beginning
`[0, t1)` with `canonPrefixRules` and the end `[t2, total)` with `canonSuffixRules` (the same functions minus the opening ones,
run on a window exercise cut at a bar line; a held note entering the window is a plain note). If measurement shows that the
search cannot guarantee solutions for a setup, that setup is not offered (5.5) [Q 9].

### 5.4 Deliberate mistake (theory "?")

`canonWithMistake` changes one leader note of a generated canon (each note, each candidate pitch, seeded order), re-derives
the follower and returns the first version whose check has exactly one error of `target` and no new suggestions (it may mark
two places: the note and its answer). Targets: `parallelFifths` and `weakBeatDissonance` (florid) / `dissonance` (whole).

### 5.5 "Every canon offered has a solution"

- A worker job `CanonJob { kind: 'canon'; spec; tonality; seed }` (`generator/jobs.ts`, `isQuick` false) runs when the canon
  screen opens and whenever the setup changes; the screen shows the spinner after 150 ms (`runSlow`), "Annulla" ends it.
- Success: the solution is kept for "Mostra soluzione" until the next setup change. Failure (no solution before the deadline):
  the setup goes back to the previous one, and a line on the page (`say`) explains: "Con queste impostazioni non trovo un canone:
  prova un altro intervallo o un'altra entrata". No pop-up.
- To keep failures rare, stage 6 measures a grid (both levels, every interval, real/tonal, the three axes, delays, scales,
  10 seeds x major/minor) and writes the offered combinations as a table `CANON_OFFERED` (`core/canon.ts`); the setup disables
  what the table excludes. The runtime search stays the guarantee.

## 6. Editor (`src/app/editor/canon.ts`, pure, tested)

```ts
export type CanonVoice = 'leader' | 'follower';
export interface CanonCellRef { readonly voice: CanonVoice; readonly bar: number; readonly cell: number }
export interface CanonEditorState {
  readonly spec: CanonSpec;
  readonly tonality: Tonality;
  readonly seed: number;                       // the session seed: fingerprint and generator (7.1)
  readonly leader: Track;                      // every bar; a bar containing the canonic end is split there
  readonly followerFree: Track;                // only the follower's free bars/pieces; earlier time is not editable
  /** User accidentals on canonic follower notes, by the note's start in eighths. */
  readonly alterations: Readonly<Record<number, Alter>>;
  readonly generated: boolean;                 // "Genera" pressed
}
```
- Cells, values and bar filling reuse `Cell`, `Track` and `metre.ts` (`fillGap`, `overwrite`, `fitsSomePattern` with the tonal
  florid patterns). The canonic end `a` and the follower's free start are extra cut points: `fillGap` never makes a cell across
  them, `overwrite` refuses a value that would cross them, ties across `a` are refused (`floridTieAllowed` plus the bound).
- Operations, mirroring `editor/model.ts`: `placeNote`, `shiftNote`, `setAccidental`, `clearCell`, `setValue`,
  `placeNoteWithValue`, `toggleTie`, `nextEmptyCell` on leader and free follower cells. Spelling uses the same code as the
  counterpoint editor: extract `spell(state, diatonic)` into `spellIn(tonality, diatonic)` in `model.ts` (pure refactor) and use
  it in both.
- `generate(state)`: sets `generated`. `followerView(state)`: the follower's cells for drawing: the entry rest, the canonic
  cells from `deriveFollower` of the leader cells filled so far (an empty leader cell gives an empty, dashed, non-tappable
  follower cell; with inversion nothing is derived until the leader's first note exists), then `followerFree`. Alterations are
  applied on top; on every re-derivation an alteration is kept only if a canonic note still starts at its offset with the same
  step and octave (the user's accidental survives edits elsewhere, and silently disappears where its note changed).
- `setAlteration(state, ref, choice)`: only on canonic follower notes; sharp / natural / flat set the alter of that letter;
  choosing the derived alter removes the entry.
- Toolbar by selection: leader or free follower cell: everything (up, down, accidentals, rest only where 4.1 allows none: the
  leader never; tie and palette as florid; clear, undo); canonic follower note: the three accidentals and undo only.
- Setup changes: interval, transposition, inversion, retrograde, scale, delay **keep the leader** where it still fits (the
  canonic end moved: cells past it become free cells, notes crossing the new bound are cleared) and clear the alterations;
  level, bars and coda start an empty sheet (undo restores). No confirmation.
- `canonToExercise(state)`: undefined until complete; otherwise `canonExercise(...)` with voices ordered as 2.2.
  `canonPlaybackVoices(state, leaderOnly)`, `canonNotationEvents(state, voice)` for the player and the notation.
- Unrepresentable notes (3.3): `followerView` marks them; `isComplete` is false while any exist.
- Hit testing: `hitTest(geometry, voiceIndex, x, y)` as it is; the screen maps the voice index to leader/follower.
- Clefs: each staff by its notes (`clefFor`); the follower's staff starts in the leader's clef moved by the interval (bass when
  the follower is an octave or more below a treble leader).

Screen `src/app/screens/canon.ts`, built like `screens/harmony.ts` (setup, sheet with `createNotationView` and the overlay,
`createPlayer` / `transportButton`, `createVeil` and `solutionColor`, `runInWorker` / `cancelJobs`, `say`, undo history, the
same "solution on the page" rules including the `solutionDepth` fix). The canonic marker is drawn in the overlay at the x of
offset `a` (leader) and of the follower's free start.

## 7. Progress, badges, save, strings, theory

### 7.1 Progress

- Skill `canon:<kind>`, `kind = canonKind(spec)`: `retrograde` if retrograde, else `inversion` if inverted, else
  `augmentation` / `diminution` if scaled, else `simple` (five kinds; a mixed canon counts as its rarest feature) [Q 13].
  A new family `canon`: weak spots per family, the log cap per family, nothing to change in `core/progress.ts`.
- Fingerprint: `hashText(JSON of [spec, tonality, seed])`: a new canon (seed) or a new setup is a new exercise; repeated checks
  of the same one are not recorded (`alreadyRecorded`). "Correggi" is disabled while a solution is on the page, as everywhere.
- `skillName`: "Canone (semplice / per moto contrario / cancrizzante / per aumentazione / per diminuzione)"; the progress screen
  gets a "Canone" card with a kind dropdown (all kinds by default), like the counterpoint card.

### 7.2 Badges

- Single-tier medals (the owner's wish for tonal-style badges): `BadgeTier` gains `'single'`, `BadgeSlot.tiers?`, `tiersOf`
  reads it (the mechanism the tonal design specified in its section 5, not built yet: build it here if the tonal badges are
  still missing). Slots `clean/canon:<kind>`, threshold 10 exercises in a row without errors (the tonal value), tiers `['single']`.
- Badge screen: a "Canone" section after Contrappunto. Medal art (band colour, symbol, banner text) is the owner's [Q 13];
  placeholder: the counterpoint band, two semibreves offset like an imitation.
- Ad Parnassum and the tonal special badge do not count canons.

### 7.3 Save

- Key `counterpoint-trainer.canon`, one slot (the canon is one menu entry; switching kind is a setup change, not a slot):
  `SavedCanon { version: 1, spec, tonality, seed, leader, followerFree, alterations, generated }` in
  `app/editor/serializeCanon.ts`, read strictly like `serialize.ts` (a damaged slot is dropped, never a crash; `canonLayout`
  must accept the spec; the tracks must fit the layout). `loadCanonWork` / `saveCanonWork` in `app/work.ts`. Saved on every
  change; a solution on the page is not saved as the user's work (the state before it is). An empty sheet is re-made (new key and
  seed) when the screen opens, as the exercises do.

### 7.4 Strings (both `strings.italian.ts` and `strings.en.ts`; the compiler enforces it)

Menu: "Canone" / "Canon" and its subtitle. Setup: "Valori" (Semibrevi, Fiorito / Semibreves, Florid), "Intervallo" (Unisono,
Seconda ... Ottava / Unison ... Octave), "sopra" / "sotto", "Entrata della risposta" with the delay in bars and halves ("dopo 1
battuta e mezza" / "after 1½ bars"), "Risposta reale" / "Risposta tonale" (Real / Tonal answer), "Moto contrario" (Contrary
motion / Inversion), "La tonica risponde con" (The tonic is answered by), "Retrogrado (cancrizzante)" (Retrograde (crab)),
"Aumentazione" / "Diminuzione", "Battute", "Coda libera". Voices: "Proposta" / "Risposta" (Leader / Follower) [Q 1]. Buttons:
"Genera", "Correggi", "Mostra soluzione" / "Nascondi soluzione", "Nuovo canone". Messages: the unrepresentable note, the failed
setup, "La risposta segue la proposta" hint after "Genera", the canonic marker's tooltip ("fine del canone"). Rule messages for the
three new ids and the new `reason` values of reused ids (`dissonance.together`, `dissonance.downbeat` for two struck voices),
progress names, badge names. All of them in English too.

### 7.5 Theory ("?")

- `canonTheoryScreen()` in `screens/theory.ts`; texts `THEORY_CANON_IT` in `theory/content.italian.ts` and `content.en.ts`,
  re-exported by `content.it.ts`, written in our own words: what a canon is (leader, follower, interval, delay), real and tonal
  answer, the transformations with the three inversion schemes as a small table, what is free (tail, coda), how the check works
  (faithful copy + counterpoint; why a leader's mistake is reported once; alterations as remarks), the score.
- Examples built by the solver (sheet L: never book examples), through the worker job `examples` with `kind: 'canon'`
  (`app/solverJobs.ts`): a straight canon at the octave below after one bar (whole), a florid canon at the fifth above (tonal
  answer, showing an interval that changed), each correct, plus one deliberate mistake (5.4) with its notes in red.

## 8. Tests

Core (`core/canon.test.ts`), our own short cases in C major, A minor and one transposed key (G major / D minor):
- layout: the examples of 3.1, augmentation, diminution with `d < E/2` (undefined) and `d >= E/2`, the minimum length, odd minim
  delays at level whole (follower free minim).
- time maps: straight and retrograde with a tied note crossing a bar line, augmentation into tied semibreves, diminution;
  `toEvents` cuts at bar lines and round-trips through `leaderNotes`.
- tonal transposition: C D E F G at the fifth above -> G A B C D; C-F at the fourth above -> F-B (augmented fourth); a leader
  F♯ (chromatic) carried; minor: G♯-A at the fifth above -> D-E natural, re-inflected where it rises to the tonic; real transposition
  at the fifth: F -> C, B -> F♯; unrepresentable note detected; setup guard for a transposed key with doubles.
- inversion: each of the three axes (degree tables of 3.4), register above/below, tonal vs real; axis 3 in major: real = tonal;
  chromatic delta negated.
- `canonKind` for every combination.

Rules (`rules/canon/*.test.ts`, builders `canonEx(spec, leader, follower)`):
- for each row of 4.1-4.4: a passing and a failing case; boundaries: a suspension prepared/unprepared/resolved up; a weak
  minim passing vs neighbour (E) vs crotchet neighbour (fine); two struck notes dissonant (E); hidden octave into the final (fine)
  vs in the middle (E); crossing S vs R at the unison.
- echo merging: a forbidden leap in the leader gives one finding with four notes; a tonal answer that makes an augmented fourth gives
  a follower finding of its own; retrograde.
- fidelity: a follower differing only in alter passes with `canonAlteration` R; differing in step -> `canonStructure`.
- factories of 4.6: the whole existing suite unchanged (the proof that modal and tonal results did not move).
- messages: every new id and reason has it/en text (existing message tests extended).

Generator (`generator/canon.test.ts`, run alone while iterating; `testTimeout` 30 s):
- a grid (straight at 8ve/5th/4th/unison, inversion axes 1 and 5, augmentation; both levels; 2 seeds x major/minor): every result
  has no errors, `strict` ones no suggestions, the follower equals `deriveFollower`, determinism per seed, time per case logged.
- memo soundness (5.2 step 6).
- `canonWithMistake`: exactly one error of the target.

App: `editor/canon.test.ts` (cells split at bounds, live re-derivation, alterations kept/dropped, toolbar availability, setup
changes keep or clear the leader), `serializeCanon.test.ts` (round trip, damaged data dropped), `work.test.ts` (canon slot),
`progressStore` (skill and fingerprint), `badges.test.ts` (single tier), `theory/examples.test.ts` (canon examples exist and are
deterministic).

## 9. Staged plan

Each stage ends with `npm run typecheck` and `npm test` green; each fits one developer session.

1. **Core model**: `core/canon.ts` (types, layout, time maps, `toEvents`, `canonKind`), `Exercise.canon` and the validation,
   audit of the `cantusFirmusOf` callers. Tests of 8 (layout, time maps).
2. **Pitch maps**: tonal/real transposition, minor inflections, inversion (three axes, tonal/real), `deriveFollower` with
   unrepresentable notes. Tests of 8 (transposition, inversion).
3. **Factories** of 4.6 in the tonal rules and `species5.ts` (no behaviour change; suite unchanged) and the clock.
4. **Canon rule book**: structure, `canonDissonance`, pair rules, lines with echo merging, canon-specific rules, `ruleBookFor`
   dispatch, three new ids with it/en messages. Rule tests.
5. **Generator, forward canons**: rhythm, search, prefix rules, memo, rounds, `CanonJob`, `canonWithMistake`. Generator tests.
6. **Measurement**: the grid of 5.5, times and failures; `CANON_OFFERED`; adjust budgets. Report the numbers to the owner.
7. **Editor model and save**: `editor/canon.ts`, `spellIn` extraction, `serializeCanon.ts`, `work.ts`. Tests.
8. **Screen**: `screens/canon.ts`, menu entry, strings (it/en), tempo unit `canon`, player, solution veil, worker jobs, progress
   recording and the progress card, skill names. Check on a phone (layout of the setup, tap targets on two staves).
9. **Retrograde**: outside-in search with windows (5.3); measure; offer only what is guaranteed.
10. **Theory and badges**: canon theory page and examples; single-tier medals and the badge section.
11. CLAUDE.md update (a "Canon" section with the decisions); README through the technical-writer once verified.

## 10. Risks

- **Generalised dissonance** (both voices moving) is new territory for the rules: the tonal rules so far always had one voice in
  semibreves. Guard: the factories reuse the existing classification; tests with suspensions created by minim delays and
  passing tones in both voices; the owner should try real canons early (after stage 8) before the rules are tuned.
- **Feasibility and waiting**: some setups (canon at the second or seventh, half-bar delays at level whole, coda 0) may have few or no
  solutions; a 20 s search per setup change could feel slow. Guard: `CANON_OFFERED` from stage 6, the spinner with cancel, and
  keeping the last good setup.
- **Unsound memo** would make the generator say "no canon" wrongly (5.2): guarded by the memo test.
- **Double counting** of leader mistakes if the echo merge misses a case (retrograde, tonal answers that change one note): tested;
  the worst case is a lower score, not a false error.
- **Hidden fifths/octaves as E** (tonal rule book) plus crossing are hard in canons at small intervals: expect low scores at first;
  the owner may want them softened for canons after trying.
- **Editor complexity** (cut points, live follower, alterations surviving edits): kept pure and tested before any UI.
- **Notation**: the follower's tied notes across bar lines and breves cut into tied semibreves must render well with VexFlow
  (check in stage 8); empty canonic cells must not be tappable.
- **Exercise validation change** (no cantus when `canon` is set) could hide a bug where a canon reaches species code: the audit
  of stage 1 and `UnsupportedExerciseError` on unexpected shapes.

## 11. Open questions for the owner

Each has a recommendation; "yes" means the recommendation.

1. **Names of the voices**: "Proposta" / "Risposta" in Italian (it matches "risposta reale / tonale"), "Leader" / "Follower" in
   English. Recommended: yes (alternative: "Antecedente" / "Conseguente").
2. **"Genera" and then live**: after the first "Genera" the follower follows every edit of the leader at once (no second press).
   Recommended: yes.
3. **Two rhythm levels** for the leader: semibreves and florid (no minim or crotchet level: in a canon on the same grid they are
   note against note in smaller values). Recommended: yes.
4. **Delay in minims** (half bars) in v1; crotchet delays later. Recommended: yes.
5. **Crossing and overlap** are S in a canon (E in the tonal species), one finding per crossed stretch; in canons at the unison and
   the second crossing is only R (it cannot be avoided there). Recommended: yes.
6. **Leader's first note** on the 1st, 3rd or 5th degree (E otherwise), and no rests in the leader (the follower's entry is the only
   rest). Recommended: yes.
7. **Minor, tonal answer**: the leader's raised 6th/7th are answered by natural notes, and the follower's own 6th/7th are raised
   automatically where they rise to the tonic (the rule you gave for the tonal counterpoint); the user can change any of them.
   Recommended: yes.
8. **Alterations of the follower**: a remark each (no score change), any number. Recommended: yes.
9. **Retrograde (crab) canons**: built last (stage 9) and offered only for the setups where the generator always finds a
   solution (likely the semibreve level first). Recommended: yes.
10. **Inversion schemes offered**: three (the tonic answered by the tonic, the dominant, the mediant). Recommended: yes.
11. **Length and coda**: 8-14 bars, default 10; free coda 0-2 bars, default 1. Recommended: yes.
12. **Real answer size**: a real canon at a third, sixth, seventh or second uses the interval of the key's own scale from the
    tonic (a major third in major, a minor third in minor), so the follower is in that key. Recommended: yes (alternative: let the
    user choose major/minor for those intervals).
13. **Progress kinds and badges**: five kinds (simple, inversion, retrograde, augmentation, diminution; a mixed canon counts as its
    rarest feature), one single-tier medal each for 10 canons in a row without errors; the medal art is yours to decide.
    Recommended: yes.
14. **Waiting for a setup**: every setup change searches a solution in the background (spinner, cancel; usually seconds, up to
    about 20 s), and a setup with no solution is refused with a line on the page. Recommended: yes (alternative: offer only the
    precomputed table and skip the runtime search, with the small risk of a "no solution").

## 12. Owner's answers

All fourteen questions of section 11 were answered "yes, as recommended", with these clarifications:

1. Voice names: Proposta / Risposta (Italian), Leader / Follower (English).
2. **Explicit "Genera" button** (replaces the live follower of section 6): the user writes or changes the leader and the options, presses
   "Genera", the follower is written (resetting any accidentals he had edited), he adjusts accidentals, listens, then presses "Correggi".
   After any change to the leader or the options the follower is marked out of date and "Correggi" stays disabled until "Genera" is pressed
   again. The editor model (stage 7) is adapted to this flow; the core model does not change.
3. Two rhythm levels: whole (semibreves) and florid (the full tonal fifth species, `floridPatternsFor(..., 'tonal')`: minims, crotchets,
   quaver pairs, ties).
4. Delay in minims.
5. Crossing and overlap are suggestions in a canon (a remark at the unison or the second). All the rules and their exceptions are
   listed in the canon's "?" theory page.
6. The leader starts on the 1st, 3rd or 5th degree; no rests in the leader (no book instruction on rests was found).
7. Minor tonal answer as in the design.
8. Each accidental changed on the follower is a remark.
9. Retrograde is built last and offered only where the generator always finds a solution.
10. Three inversion schemes (axis 1, 3, 5).
11. 8-14 bars (default 10), coda 0-2 (default 1). With augmentation the total length stays fixed: the leader is imitated only in the first
    part (the follower's notes are twice as long) and writes freely afterwards; the boundary is marked on the sheet (the layout example
    of 3.1).
12. Intervals use the size in the key's own scale.
13. Five progress kinds, each with one medal (art decided later; a crab icon for the retrograde medal).
14. Background search on every setup change; setups without a solution are refused with a line on the page.
