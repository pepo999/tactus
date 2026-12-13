# Canon in three (and later four) voices: design

Status: design only, nothing built. Extends `docs/canon-design.md` (two voices, stages 1-10 built) and the "Canon, live follower"
notes in CLAUDE.md. Tonal setting only, like the two-voice canon. Section numbers [Q n] point to the open questions (section 12).

## 0. Sources consulted (read, never copied into the app)

| Source | Where (`reference/`) | What it gives us |
|---|---|---|
| Gauldin, ch. 16 "Further study of canon", pp. 202-203 | `gauldin-18th-century-counterpoint.txt` ~lines 7550-7600 | Strict canons of three or more voices are rare as whole pieces. A canon at the unison with evenly spaced entries (a round) has no special difficulty; with different intervals and distances the problems grow. A three-voice example enters on 1, 5, 1 with distances of one and two bars. Cadences must be planned ahead; working backwards from the final cadence is easier; few accidentals. |
| Gauldin, p. 207 and assignment 1 | ~lines 7700-7720 | Double canon (4 in 2) = two different two-part canons in a four-voice texture. Assignment: a strict three-part canon about ten bars long, entries on tonic, dominant, tonic, distance free, the voices may become free at the final cadence. |
| Gauldin, ch. 10, p. 119 | ~lines 4771-4778 | In a strict canon the cadence formula has to be anticipated in the leader (applies to every follower). |
| Piston, ch. 11 "Other types of canon", pp. 208-209 | `piston-counterpoint.txt` ~lines 3297-3310 | The relation of voices 2-3 is not that of 1-2; the third voice is in canon with the first as well as with its neighbour; a three-part canon is easy to follow when the entries are neither too close nor too far apart and the parts are rhythmically distinct. |
| Piston, pp. 214-217 | ~lines 3366-3398 | Double canon: two canons of equal weight, or a canon accompanied by a subordinate one. More than four voices: effectiveness is lost after a few bars. |
| Piston, p. 220 | ~lines 3429-3436 | In diminution the leader soon becomes the follower; a three-part canon with diminution in two voices exists (Art of Fugue). |
| Piston, exercises p. 227 | ~lines 3527-3536 | Three parts, entries one bar apart, second voice an octave above the first, third an octave below the first; three parts two bars apart at the fifth and the octave above; one in contrary motion; four parts; double canons. **Intervals are stated against the first voice** (the leader). |
| Salzer & Schachter | `salzer-schachter-...txt` ~line 14552 | No canon exercises; only the remark that a transposed statement in new contrapuntal surroundings has a new meaning. The three-part rules come from our sheet, sections K (three parts) and O (four voices) of `docs/tonal-species-rules-sheet.md`, which keep priority for the vertical rules. |

## 1. Scope and decisions in one view

- **Three voices = one leader + two followers.** The user writes only the leader (and the free tails and the coda of every voice);
  both followers are derived live, exactly as today's single follower.
- **Every follower imitates the leader**, not the previous voice (decision log 1). Follower k has its own interval and its own
  entry (delay from the leader's start). The relation follower 1 -> follower 2 is derived and shown in the setup summary
  (Piston's "each pair has its own relation").
- **Three-voice canons are straight or inverted, forward, at scale 1.** Retrograde, augmentation and diminution stay two-voice
  (decision log 5).
- **No solver in the user's flow.** The generator is extended (whole level first) only to measure which setups are offered (the
  owner's "every offered exercise has a solution" rule) and to build the "?" examples. There is no "Mostra soluzione".
- **Four voices**: one leader + three followers falls out of the same N-voice model at little extra cost (stage 5). The double
  canon (two leaders) is a different structure and is not planned [Q 1].

## 2. Model (`src/core/canon.ts`, pure)

### 2.1 Spec, backward compatible

```ts
/** A follower after the first one. */
export interface FollowerSpec {
  readonly interval: number;                       // as CanonSpec.interval, ignored with `inversion`
  readonly inversion?: { readonly axis: InversionAxis; readonly register: Register };
  readonly delay: number;                          // eighths from the LEADER's start, > previous follower's delay
}
export interface CanonSpec {
  ...every existing field unchanged (they describe the leader and follower 1)...
  /** Followers 2 (and 3): absent or empty = the two-voice canon of today. */
  readonly more?: readonly FollowerSpec[];
}
```

- The first follower keeps living in the old fields, so every two-voice spec, save, table (`canonOffered.ts`), generator call and
  test is untouched. `transposition` is shared by all followers (one "Risposta: Reale / Tonale" select).
- With `more` non-empty: `retrograde === false`, `scale === 1`, delays strictly increasing, every delay a multiple of 8 (whole
  bars) [Q 7]. `canonLayout` returns `undefined` otherwise.
- `followerView(spec, k): CanonSpec` returns a **two-voice spec** for follower k (k = 0 is the spec itself without `more`; k >= 1
  copies level, transposition, bars, coda, scale 1, no retrograde, and the follower's interval/inversion/delay). It is the key
  reuse: `mapTime`, `mapPitches`, `deriveFollower`, `applyMinorInflections`, `inversionAnchor` run unchanged per follower.
- `followerCount(spec) = 1 + (more?.length ?? 0)`.

### 2.2 Layout

```ts
export interface CanonLayoutN {
  readonly total: number; readonly codaStart: number;
  readonly leaderCanonic: number;                         // one canonic end for the leader, common to all followers
  readonly followers: readonly { start: number; end: number }[];   // [delay_k, delay_k + leaderCanonic)
}
export function canonLayoutN(spec: CanonSpec): CanonLayoutN | undefined;
export function layoutView(layout: CanonLayoutN, k: number): CanonLayout;   // the two-voice layout for follower k
```

- `leaderCanonic = min over k of canonLayout(followerView(spec, k)).leaderCanonic` = the value set by the **last** entry
  (`floor((E - dmax) / g) * g`, E = (bars - coda) * 8). Same impossibility tests as today (`< 24` eighths, `dmax > a`).
- Each follower: entry rests `[0, d_k)`, canonic `[d_k, d_k + a)`, free `[d_k + a, total)`. So the leader has the longest free
  tail, the last follower only the coda. Example: 10 bars, coda 1, entries after 1 and 3 bars (Gauldin's distances 1 and 2):
  E = 72, a = 48 (bars 1-6 imitated); follower 1 canonic in bars 2-7, free in 8-9; follower 2 canonic in bars 4-9; bar 10 free in
  all voices.
- For one follower `canonLayoutN` gives the same numbers as `canonLayout` (test).

### 2.3 Derivation and voice order

- `deriveFollowers(leader, spec, tonality, layout): Derived[]` = `deriveFollower(leader, followerView(spec, k), tonality,
  layoutView(layout, k))` for every k. No new pitch or time arithmetic.
- `canonOrder(spec): { leader: number; followers: number[] }` replaces nothing (`canonVoices` stays for two voices and is
  `canonOrder` restricted). Voices are sorted highest first by a **nominal offset**: leader 0, straight follower = its interval,
  inverted follower = +-gap of the anchor of degree 1 (axis 1: 7, axis 3: 2, axis 5: 4; sign from the register). Ties: leader
  first, then the earlier entry. The order is fixed by the spec (not by the notes), so the staves never jump while writing.
  Actual crossing is judged by the rules (section 4).
- `canonExercise(spec, tonality, leader, followers[], source)`; `exercise()` validation: with `canon` set, `followerCount + 1`
  counterpoint voices of the level's species (was "exactly two").

## 3. Decision log and rejected alternatives

| # | Decision | Why |
|---|---|---|
| 1 | Followers imitate the leader, not the previous voice | (a) Piston's exercises state each voice's interval against the first voice; Gauldin's entries 1-5-1 are degrees of the key, i.e. against the leader. (b) A chain would derive follower 2 from follower 1, so the user's accidental overrides and the minor inflections of follower 1 would propagate into follower 2 (a tonal answer of an already inflected answer is not the tonal answer of the leader); deriving from the leader keeps one source of truth, and `issue` cells always point at leader notes. (c) For straight tonal canons both give the same pitches anyway (diatonic steps add), so the chain gains nothing. |
| 2 | First follower stays in the old fields, extra followers in `more` | Every built and tested two-voice path (generator, offered table, editor, save v1, rules) keeps compiling and passing without edits. A `followers[]` rewrite of `CanonSpec` would touch ~15 files for no musical gain. |
| 3 | Per-follower two-voice views (`followerView`, `layoutView`) | The derivation and structure checks exist and are tested for one follower; running them k times is cheaper and safer than generalising their internals. |
| 4 | Vertical rules = the two-voice canon pair rules on every pair + chord rules on the sonorities where all voices sound | Matches S&S for more parts ("the rules of two parts apply to each voice pair, dissonances right against every other voice", sheet K/O) and reuses `rules/canon/*` and `rules/tonal/multivoice.ts`. |
| 5 | Retrograde and augmentation/diminution stay two-voice | Retrograde already needs its own outside-in search and solved only 7 setups at delay 0 in two voices; three voices would multiply the failures, and Gauldin calls even the two-voice crab "fraught with obstacles". Mixed speeds make the leader become a follower (Piston p. 220), i.e. a follower would answer leader notes not yet written (the reason `canonLayout` already demands `d >= E/2` in diminution); not worth a third voice. |
| 6 | Entries on whole bars only in three voices | Keeps every downbeat a moment where all entered voices restart the same figure grid; half-bar entries in two voices already measured badly (crab: 10 of 16). Can be added later by measurement. |
| 7 | Generator extended, but only offline / "?" | The owner's rule needs a proof per offered setup; a hand-made table cannot prove it. The live flow keeps needing no solver. |

Rejected:
- **Chain imitation** (decision 1).
- **A separate `Canon3` type or screen**: duplicates editor, save, playback, notation, progress; the N-voice generalisation of the
  existing canon modules is smaller.
- **Generalising `EditorState`** (same reason as in the two-voice design: three working screens at risk).
- **An exact dynamic-programming feasibility test** (states = the last `dmax` leader notes, whole level only): exact and fast,
  but it re-implements the vertical rules outside the rule book (CLAUDE.md: never duplicate rules) and covers only one level.
- **Offering setups from static guards only** (no double accidentals, no off-grid notes): guarantees the editor never gets stuck,
  not that a correct leader exists; it would break the owner's rule. Static guards stay as a first filter (section 6).
- **Double canon in stage A/B**: needs a second writable leader, two structures and two echo maps; Piston says four voices is
  already the useful limit. Left for an explicit owner request [Q 1].

## 4. Rule book for N voices (`src/rules/canon/`)

`ruleBookFor('tonal', exercise)` returns `canonRuleBook` for one follower (unchanged) and `canonMultiRuleBook` when
`exercise.canon.more` is non-empty. Classes: S&S first (sheet K and O), Gauldin/Piston where S&S is silent.

### 4.1 Structure (`structure.ts`, generalised)

`analyseUncached` loops over the followers: per follower the same checks (exact answer through `deriveFollower` with the views,
entry rests, free rhythm with a half bar when the canonic part ends mid-bar, only accidentals may differ). `CanonContext` keeps its
fields for follower 1 (compat) and gains `followers: FollowerContext[]` (index, layout view, `leaderOf`, `followerCanonic`,
`alterations`). Same `canonStructure` reasons; the note refs name the follower voice. Nothing else runs if it fails.

### 4.2 Pair rules (every pair of voices)

New `pairs.ts`: `pairView(exercise, i, j)` = a two-voice canon exercise of voices i, j (higher first) carrying a synthetic two-voice
`canon` spec (only to pass `exercise()` validation; rules that need `canonContext` are never run on a view), and `remap` (from
`rules/multiSpecies.ts`) back to the real indexes. On every view:

| Rule (existing) | Class in 3 voices | Class in 4 voices | Note |
|---|---|---|---|
| `canonDissonance`, `canonWeakDissonance` | E | E | A perfect fourth (and a tied fourth) between two voices neither of which is the lowest sounding voice at that point is dropped when the lowest sounding voice is consonant with both (sheet K: the fourth between upper voices is consonant when supported; same filter as the tonal multi-species code, `syncopation` included). A suspension or passing note must be right against every other voice: falls out of the per-pair run. |
| `tonalSpecies5PerfectsWith(CANON_CLOCK)` parallels / antiparallels | E | E | any pair (sheet K/O) |
| hidden fifths/octaves (same rule) | outer pair E; inner-outer accepted under the S&S exception, else E (level whole) / S (florid); inner-inner S | as 3 voices, but the "else" is S | reuse the exception test (`hiddenAccepted` in `tonal/multivoice.ts`, `hiddenException` in `tonal/multiSpecies.ts`: other outer voice in contrary motion, top voice by step); "outer" = the pair holding the highest and lowest sounding notes at both points (by pitch, not by index) [Q 9] |
| `perfectsAcrossSuspension5With` | E | E | any pair |
| `unisonOctaveExchange` | E | E | any pair |
| `canonUnisonInMiddle` | E (both struck on a downbeat) | S | sheet K / owner's rule O |
| `canonCrossing` | S per stretch; R when the pair's own relative interval is a unison or second (a round) | same | the pair's interval = difference of the two voices' nominal offsets |
| `voiceOverlapWith` | S | S | neighbouring voices only |
| `crossRelation` | S | S | any pair |
| `consecutiveImperfect` | S (more than three thirds/sixths in a row) | S | any pair (sheet K) |
| `simultaneousLeaps` | dropped | dropped | the tonal multi-voice rules have none (CLAUDE.md, tonal first species 3-4 voices) |
| `voiceSpacing` (tenth) | replaced by 4.3 | replaced | |

### 4.3 Chord rules (new `chords.ts`)

A **sonority view**: one chord per downbeat from the bar where the last voice has entered to the end (all voices sounding), each
chord made of the notes sounding on the downbeat **sorted by pitch** (index 0 = highest sounding note, last = actual bass). It is
built as a first-species N-voice exercise (one semibreve per bar, a `cantusFirmus` role on one rank voice only to pass validation,
as `chordExercise` does) and its findings are mapped back to the real voice/event that sounds each note. Static rules only (motion
rules are the pair rules, which follow real voices across crossings):

| Rule (from `tonal/multivoice.ts`) | Class | Note |
|---|---|---|
| `tonalMultiDissonance` (consonant with the bass, no 6/4, no root-position diminished) | dropped as a duplicate of the pair rules for struck notes; **kept for the downbeat 6/4** (`fourthOverBass` reason) | a held downbeat fourth over the bass is a suspension and is judged by the pair rules |
| `tonalChordDoubling` (leading tone doubled E, tripled note in the middle E) | E | |
| `tonalFifthDoubled`, `tonalIncompleteChords` (more than two in a row) | S | |
| `tonalOuterSpacing` (at least a fifth in the middle, at most two octaves E, above a thirteenth S) | E / S | [Q 8]: this excludes setups with one follower an octave above and one an octave below |
| `tonalUpperSpacing`, `tonalMiddleVoiceHigh` (3 voices) | S | |
| `tonalMultiPerfectInMiddle` | S | |
| `tonalMultiClosing` on the final chord | E | tonic in the bass, outer voices octave/unison, tonic-triad notes only |
| `tonalMultiCadence` on (last sonority where all voices sound before the final chord starts, final chord) | E; V in root position R | Gauldin p. 119: the cadence is anticipated in the leader; with coda >= 1 it is written freely in every voice [Q 5] |
| `tonalMultiOpening` | not used | a canon opens with the leader alone; each entry is judged by the pair rules |

### 4.4 Lines and canon rules

- `canonLines` per voice as today; **echo merging over all followers**: a follower finding whose notes map (through that
  follower's `leaderOf`) to a leader finding with the same id is merged into it; one finding, all places coloured, one penalty.
  Findings that differ (tonal answer, inversion, user's accidental) stay.
- `canonLeaderStart` (E) unchanged; `canonAlteration` (R) per follower.
- Score: `scoreExercise` unchanged (outer voices by index, as for every multi-voice exercise).

## 5. Editor, save, screen (`src/app/`)

### 5.1 Editor model (`editor/canon.ts`)

- `CanonEditorState.follower: Track` becomes `followers: readonly Track[]` (length 1-3); `CanonVoice` becomes
  `'leader' | 'follower' | 'follower2' | 'follower3'` so every existing `'follower'` literal keeps meaning follower 1;
  `trackOf(state, voice)` and `followerIndexOf(voice)` helpers. `AccidentalOverride` gains `follower: number` (default 0).
- `followLeader` derives every follower (one `deriveFollowers` call); `issue` collects the leader cells of all followers' problems.
- `regionOf`, `isWritable`, `boundaryMarks` (one start/end pair per follower), `staffOfVoice`/`voiceOfStaff`, `hitCell`,
  `canonClefs` (clef per staff from the nominal offset, treble for the upper half), `playbackVoices`, `canonNotationEvents`,
  `isComplete`, `canCheck`, `toExercise`: loop over the followers. `setSpec` keeps leader bars that stay valid; a change of the
  number of voices rebuilds the followers.
- **Aid** (new, pure): `echoCellsOf(state, ref): CanonCellRef[]` = the follower cells that answer the selected leader cell, and
  `soundsAgainst(state, ref)` = the follower cells sounding under it. The screen tints them faintly while the cell is selected.
  It tells where a note will come back, never whether it is right, so the first check stays honest. Writing left to right, the
  answers under each new leader bar are already on the page (they come from earlier bars): Piston's fragment-by-fragment method.
  Live clash marks are not built [Q 10].

### 5.2 Save (`editor/serializeCanon.ts`, key `counterpoint-trainer.canon`)

- Two-voice canons are written exactly as today (v1, `follower`), so an older app on a phone still reads them.
- Three/four voices: version 2, `followers: Track[]`, `spec.more`. `parseCanon` reads v1 (followers = [follower]) and v2;
  `specOf` accepts an optional `more` (strict: whole-bar increasing delays, interval range, inversion shape); `adoptFollower`
  per follower. Damaged slot = dropped, as now. One slot for the canon screen, as now.

### 5.3 Screen (`screens/canon.ts`) and choices (`editor/canonChoices.ts`)

- Setup: a new first row "Voci" (2 / 3; 4 in stage 5). With 3: "Prima risposta" (interval, entry) and "Seconda risposta"
  (interval, entry shown as "dopo la prima risposta"; stored as the absolute delay), "Moto contrario" per follower in stage B;
  retrograde, augmentation and diminution rows hidden. `applyChoice` moves to the nearest offered setup as now.
- Summary line: also the derived relation of the two followers ("tra le risposte: alla quarta, dopo 2 battute").
- Three staves (the sheet code already draws N staves for counterpoint); measure numbers; "Ascolta solo il leader" stays.
- Tempo unit key `canon` unchanged. Progress: skill `canon:<kind>:3` (family `canon`, so the canon card and weak spots include it;
  the existing `canon:inversion` / `canon:retrograde` badges match exact skills and are not affected); the canon card gets a voices
  filter; the fingerprint hashes `spec` with `more`.

### 5.4 "?" page

`THEORY_CANON_IT` (both languages) gets a "Canone a tre voci" section: each follower imitates the leader, how the layout ends,
the method (left to right, the answers under each bar are known; plan the cadence in the coda; Gauldin's 1-5-1 entries), what
"Correggi" adds (chords, spacing, the fourth between upper voices). Examples: until the generator is extended, **hand-made
fixtures** (C major, round at the unison and a 1-5-1 canon), with a test that they pass `checkExercise(..., 'tonal')` without
errors and that the "wrong" version has exactly one error (as `ornamentExamples.ts`). Then solver-built, as the two-voice families.

## 6. How a setup is offered

1. **Static guards** (pure, cheap, `core/canonOffered.ts`): `canonLayoutN` defined; tonal answers only in stage A (a diatonic
   leader then never needs a double accidental; a chromatic leader note that does is the existing `issue`); no diminution so no
   off-grid notes; nominal outer span of the voices at most two octaves (excludes octave above + octave below, [Q 8]).
2. **Measured existence**: `generateCanon` extended to N followers (section 7), run by a measurement script in the test style of
   the two-voice table: C major, A minor, G major, D minor, at least 6 seeds, 20 s limit; a setup is offered only if every run
   finds a canon with no errors and none takes over 8 s (the two-voice retrograde criterion). Result: `isCanonOffered` reads a new
   table `MULTI_*` for specs with `more`.
3. Candidate grid to measure (stage A, whole level, tonal, bars 8/10/12, coda 1-2, entries 1+1 and 1+2 bars, as Gauldin):
   round at the unison (0, 0); 1-5-1 down (fourth below, octave below); 1-5-1 up (fifth above, octave above, Piston's second
   exercise); fifth above + octave below; octave below + unison. Florid three-voice and inversions only after these.

## 7. Generator extension (`generator/canon.ts`, for measurement and "?" only)

The forward search already writes the leader in time order and derives the follower of the prefix. Changes: derive every
follower (`deriveFollowers`); the known frontier is the leader's (followers lag behind it, so everything sounding before the
frontier is known); judge a beginning with the N-voice prefix lists (`canonMultiPendingRules`, `...PrefixHard`, `...PrefixSoft`:
the pair rules of 4.2 over the pair views, the chord rules 4.3 that only grow: doubling, spacing, fifth doubled); the early cadence
test uses each follower's last answer; the free notes of every follower are drawn as today's follower free notes. The final full
`checkExercise` still decides. `canonWithMistake` unchanged (it alters a leader note). Worth it: without it no setup can be offered
under the owner's rule; it does not enter the user's flow.

## 8. Files

| Layer | New | Changed |
|---|---|---|
| `core/` | | `canon.ts` (`FollowerSpec`, `more`, `followerView`, `followerCount`, `canonLayoutN`, `layoutView`, `deriveFollowers`, `canonOrder`, `canonExercise` N), `exercise.ts` (validation), `canonOffered.ts` (+ `MULTI_*`), tests |
| `rules/` | `canon/pairs.ts`, `canon/chords.ts`, `canon/multi.test.ts` | `canon/structure.ts` (loop over followers), `canon/lines.ts` (merge over followers), `canon/dissonance.ts` (fourth filter hook), `canon/book.ts` (`canonMultiRuleBook`, prefix lists), `ruleBook.ts` (dispatch), `tonal/multivoice.ts` and `tonal/multiSpecies.ts` (export the hidden-perfect exception and the sonority helpers, behaviour unchanged) |
| `generator/` | | `canon.ts` (N followers), `canon.test.ts` |
| `app/` | | `editor/canon.ts`, `editor/serializeCanon.ts`, `editor/canonChoices.ts`, `screens/canon.ts`, `screens/progress.ts`, `theory/content.italian.ts`, `theory/content.en.ts`, `theory/examples.ts`, `strings.italian.ts`, `strings.en.ts`, tests |

## 9. Tests (pure, hand-made fixtures)

- `core`: `canonLayoutN` equals `canonLayout` for one follower; the 10-bar example of 2.2; impossible setups (non-increasing
  delays, half-bar delay, retrograde with `more`); `deriveFollowers` = `deriveFollower` per view; `canonOrder` for a round, 1-5-1
  down, an inverted follower; minor tonal answers inflected per follower independently.
- `rules`: a correct three-voice round (C major, 8 bars, whole) with no errors; one fixture per change: a fourth between the upper
  voices supported by the bass (no finding) and unsupported (error); parallel fifths between the two followers; hidden octave
  inner-outer with and without the exception; outer voices beyond two octaves; doubled leading tone; wrong final chord; a leader
  leap echoed in both followers = one finding with three places; a user accidental on follower 2 = one remark; structure error
  when follower 2 is not the answer; two-voice suite unchanged.
- `editor`/`save`: three-voice state derives both followers; overrides per follower dropped when their leader note changes;
  `echoCellsOf`; v1 save loads; v2 round trip; a v2 with a wrong follower 2 is dropped; a two-voice state still saves as v1.
- `generator`: one three-voice seed per stage-A setup finds a canon with no errors (slow test, one file).

## 10. Implementation order (suite green after each step)

1. `core`: spec, views, layout, derivation, order, validation (two-voice code untouched).
2. `rules`: structure loop, pair views, fourth filter, chord view, merge over followers, `canonMultiRuleBook` + fixtures.
3. Hand-made "?" fixtures and their test (proves the rules on real canons before any UI).
4. `generator` N followers + measurement script -> `MULTI_*` table (stage A grid).
5. Editor model + save v2 + choices; screen and strings; theory section; progress skill. **Stage A ships here** (straight, tonal,
   whole level, plus florid setups if measured).
6. Stage B: inversion per follower (setup row + measurement; no new core work).
7. Stage C: four voices with one leader (`more` length 2, four staves, sheet O classes, measurement). Double canon only on request.

## 11. Risks

- **Few feasible setups or slow measurement** for three voices (spacing and doubling rules bite in whole notes): then stage A
  offers only rounds and 1-5-1 canons; that already covers Gauldin's and Piston's main exercises.
- **Frustration**: a hand-written leader against two answers gathers many findings; mitigated by the echo tint, the theory method,
  coda >= 1 and whole-bar entries. Check the pass rate with the owner after phone tests.
- **Phone layout**: three staves (four in stage C) need the "Scorri" view; check on a phone.
- **Crossing in rounds**: voice index order is nominal; chord rules use pitch rank, motion rules use real voices. Fixtures must
  cover a crossed round.
- **Save downgrade**: an older cached app drops a v2 slot (strict parse); harmless, two-voice saves stay v1.
- **Rule interplay**: the fourth filter must run on the pair findings before echo merging and dedupe (`unique`).

## 12. Open questions for the owner (recommended answer in brackets)

1. How far: three voices only, four voices with one leader, or also the double canon (4 in 2)? [Three now; four with one leader as
   stage C; double canon not planned unless you ask.]
2. Each follower imitates the leader (interval and entry measured from the leader), not the previous follower? [Yes.]
3. Florid level in three voices? [Only the setups the measurement proves; semibreves first.]
4. Real answers in three voices? [Not in stage A: tonal only; real at the fifth/fourth later if measured.]
5. Coda in three voices: always at least one free bar (Gauldin lets the voices become free at the final cadence)? [Yes, coda 1-2.]
6. Bars 8-14 as now, default 10 (Gauldin: about ten bars)? [Yes.]
7. Entries only on whole bars, 1 or 2 bars apart? [Yes for three voices.]
8. Keep S&S "outer voices at most two octaves" as an error in canons, which rules out Piston's "octave above + octave below"
   exercise? [Yes, keep the error and do not offer that setup.]
9. Hidden fifths/octaves between an inner and an outer voice when the S&S exception does not hold: error in semibreves (as tonal
   first species, three voices), suggestion in florid (as tonal species 2-5)? [Yes, follow the level.]
10. A live "show clashes while writing" aid, off by default, that makes the check not recorded (like the dictation's sound while
    writing)? [Not now; only the echo tint, which gives no verdict.]
11. Progress and badges: skill `canon:<kind>:3`; a "Canone a 3 voci" medal with the canon goals (2/4/6)? [Skill yes; medal after
    the phone test, with your design.]
12. Unison in the middle (both voices strike it on a downbeat) is an error with three voices even in a round at the unison? [Yes,
    S&S; it is avoidable.]
