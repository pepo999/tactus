# Rule check (owner's method, started 2026-12-17)

One rule at a time, from the books (page images, music examples included), against our code, the theory pages (both
languages) and the messages. A rule is "verified" only when source, code, test, theory text and message agree; anything less
clear goes under Doubts for the owner. Summaries in our own words: the books are private and never copied.

## Sources and method (owner, 2026-12-17)

Order of priority, from the closest to Dubois' way of writing counterpoint to the most different or incomplete. All are
private copies in the project root (gitignored); their text is in `resources/` (gitignored; OCR for the scans).
1. Dubois, *Trattato di contrappunto e fuga* (Ricordi), `DUBOIS-Theodore-trattato-di-contrappunto-e-fuga.pdf`. Decides.
2. Knapik & Ramsey, *Counterpoint* (1961), `counterpoint00knap.pdf`: the Paris Conservatoire / Ecole Normale method, the same
   school as Dubois; tonal strict species, two to eight parts, the "melange" (mixed species). Stricter in places (one chord per
   bar, no 6/4 at all).
3. Fux, *The Study of Counterpoint* (Mann), `Counterpoint, Fux, by Alfred Mann.pdf`: the source of the species method, strict,
   but modal; it counts on the mechanics of the species, not on key and harmony questions (minor alterations, cadences, chords).
4. *The Complete Guide to Counterpoint in Forty Lessons* (music-web.org edition), `Complete Guide To Counterpoint.pdf`: tonal
   species, brief and harmonic, looser (implied sevenths, species mixed freely).
5. Kennan, *Counterpoint* (4th ed.), `Kennan- Counterpoint_4th_ed.pdf` (PDF page = book page / 2 + 8): 18th-century style; the
   species ratios only as first exercises, then free writing.
6. Piston, *Counterpoint*, `Piston-Counterpoint.pdf`: free counterpoint, no species; rarely answers a species question.

Method. Where Dubois (text or examples) is clear, he decides. Where he is silent or unclear, the others decide by agreement:
all that speak forbid it -> error; they disagree, or they say "avoid" -> suggestion; most allow it -> no finding (a remark if
the closest one objects). The order breaks a tie. A rule that would flag one of Dubois' printed examples is wrong, or at most
a suggestion. Every result is checked against Dubois' other rules and his examples (the fixtures) before it is built. The owner
intervenes only in extreme cases; thresholds are measured on Dubois' examples.

"p." = the book's printed page; "PDF" = the page of the PDF file (Dubois part one: PDF = p. + 4).

## Open doubts (for the owner)

Only what the books cannot settle goes here (owner, 2026-12-17).
- **Which mixtures the app offers (2026-12-18).** The mixed-species setup offers only two moving voices with at least one florid
  (`isDuboisMixture`), because the solver could not complete the others. Dubois also describes minims with crotchets (PDF 34-36),
  minims with syncopes (PDF 40-41) and crotchets with syncopes (PDF 42-43), and the rules now accept his examples of all three. Offering
  them needs the solver to complete them. Settled by the owner (2026-12-22): offered, because every canto fermo given has a solution
  (measured again after the licences of the mixtures were added: all 390 arrangements can be completed; `generator/mixedBank.ts`).

- **Crotchet rests inside a florid line (2026-12-19).** Dubois writes a crotchet rest between two notes on the first or third crotchet
  in his three-voice fifth species (PDF 45 and 47); the rules accept it with three or four voices, but the editor lets a rest stand only
  as the very first event, so the user cannot write one. Settled by the owner (2026-12-19): allowed; the editor writes it (`midRest`).

- **Rests inside a canon (2026-12-22).** Dubois' imitations use rests all the time: the leader begins on a rest ("always preferable",
  PDF 85), stops for a bar, enters again. Our structure rule allows no rest in the leader and the editor writes none. The rules
  already judge lines with rests (his examples have them); the structure rule, the editor and the follower's derivation would have to
  accept them. A new feature: for the owner. Settled by the owner (2026-12-22): built. A crotchet, a minim or a bar, in the leader (the
  answer repeats it) and in the free parts. Errors (`canonRest`, `canonStructure` reason `cadenceRest`), limits taken from what his 38
  examples do, not from a sentence of his: every voice sounds at the end of the penultimate bar; the voices are never all silent once
  the canon has begun; the leader's opening rest is at most a bar; a silence inside a line is at most two and a half bars (his longest).

## Severity audit (2026-12-19)

Why: rule 14 of the fifth species ("Non impiegare gli stessi valori e gli stessi disegni durante più di due battute") was marked
"verified" as a suggestion: the check had looked at whether each rule exists, not whether its class matches Dubois' wording. The
owner found it by testing. So every rule of the chapters already checked (general rules, two voices species 1-5, three voices
species 1-5 and the mixtures) was read again for the strength of its wording, set beside the class in the code, and set beside
Dubois' own examples (`scratchpad` probe: every finding of the rule book on all the fixtures).

Reading of the wording (from Dubois' own use: he labels absolute bans "da evitarsi" too, e.g. species 3 rule 8 "Non si deve mai"):
- **ban -> error:** "proibito", "vietato", "non ... mai", "non si deve / devono", "si asterrà", "assolutamente", "deve sempre",
  "sono i soli", "non è usata ... che", "si deve evitare" / "si eviterà" with no softening word;
- **advice -> suggestion:** "per quanto possibile", "si procurerà", "si deve procurare", "in generale", "con riserbo", "preferibile",
  "raramente", "meno buono", "sgraziato";
- **tolerance -> remark:** "tollerato", "si può", "permesso".
A ban stays a suggestion only when Dubois' own examples break it (then the rule is narrowed if a reading fits both, as rule 14).

### Results (rules whose class does not match; the others match)
| Rule | Dubois' wording | Code now | His examples | Proposed |
|---|---|---|---|---|
| General 6, crossing that gives the impression of 5ths/8ves | "Si eviterà"; tolerated only above four parts | `crossedPerfects` S | never | **E** |
| Species 1 rule 4 (and every species but the 4th, two voices; three voices rule 10, outer voices): more than three 3rds/6ths in a row | "Si asterrà dal fare" | `consecutiveImperfect` S | never | **E** (species 4 stays free: "si è costretti sovente") |
| Species 3 rule 7: unison reached from a minor second | "Si deve evitare", example "da evitarsi" (leaving it so: "Buono") | `unisonByClash` S | never | **E** |
| Species 4 rule 2, species 5 rule 11: the penultimate bar a dissonant syncope, onto the leading tone | "deve sempre ... se il Canto dato lo consente" | `noFinalSuspension` S, without testing whether the cantus allows it | always followed | **E where a suspension is possible**, else nothing |
| Species 5 rule 3: dotted minim inside the bar, two voices | "non è usata a due parti che da una battuta all'altra", "da evitarsi a 2 parti" | `dottedMinim` S (S5-2, settled with the other books) | never | **E in two voices** (Dubois decides when clear) |
| Three voices species 1 rule 2: the penultimate chord complete | "deve avere la sua armonia completa" | `multiCadence` incomplete **already E**; S only in species 4-5 over a suspension (`syncopeCadence`, from his two examples) | broken in two examples (4th species, 5th species), both covered by the licence | **already matches** (first reading of the code was wrong) |
| Three voices species 1 rule 6: a note repeated in two voices at once | "Si deve evitare" | `doubleRepetition` S | never | **E** |
| Three voices species 1 rule 10: both upper voices in 3rds/6ths, more than two in a row | "non si deve farne più di due" | `parallelImperfects` S | never | **E** |
| Three voices species 5 rule 2: more than three 3rds/6ths in the semibreve voices (and between two florid voices) | "non devono fare" | `consecutiveImperfect` S (`semibreveThirds`, species 5) | never | **E** (species 4 rule 7 stays S: "si deve procurare") |
| General 13: an arpeggio on one chord | "devonsi evitare, specialmente sullo stesso accordo" (other chords: "non lo stesso rigore") | no rule of its own (only `leapsInRow`, `consecutiveLeaps` S); G9: three notes allowed | to be measured | **new rule: E for four or more notes of one chord in a row** (S on different chords contradicting the key: not built) |
| General 9: harmonic sequences | "Si devono evitare ... fino al Contrappunto a doppio coro" | `sequence` S (G1, the owner had decided the same) | never | **E** (owner, 2026-12-19: "it sounds clear it has to be an error") |

**Lost rule found by the audit:** tonal species 2, 3 and 5 in two voices had no rule for more than three thirds or sixths in a row
(species 1 rule 4 and three voices rule 10 send there). Counted on the downbeats only, Dubois' own examples break it (seven downbeat
thirds in a row in his second-species example A, four in the third species), so he counts the intervals really heard one after the
other: every point where a note starts (none of his species 2 and 3 examples breaks that). One of his florid examples has four
thirds in a row on every note, so in the fifth species it is a suggestion.

### Implementation (2026-12-19, owner approved: "for the other points yes you can implement them")
- `crossedPerfects` E (three and four voices; in the canon E when nothing is struck between the two chords, free otherwise).
- `consecutiveImperfect` E: two voices species 1 (`tonalConsecutiveImperfect`), species 2 and 3 on every point
  (`tonalConsecutiveImperfectPoints`), species 5 S on every point; species 4 free; three voices outer voices E, four voices R.
- `unisonByClash` E. `doubleRepetition` E, `parallelImperfects` E (three and four voices; the canon has no `doubleRepetition`, see its chapter).
- `noFinalSuspension` E only where the cantus firmus allows it: its penultimate note is the 2nd degree AND the tonic, on the
  counterpoint's side, is consonant with the cantus note before it (it can be prepared). With the cantus ending 7-2-1 and the
  counterpoint above, the tonic over the leading tone is a ninth: nothing is asked. The species 4 and 5 solvers now write the
  suspension when it is asked (`finalSuspensionNeeded` in `rules/tonal/dubois.ts`, used by `solver2.ts` and `solver5.ts`).
- `dottedMinim` E in two voices (`dottedMinimTwoVoices`); the editor no longer offers the dotted minim in two voices; with more voices S.
- `semibreveThirds`: E in the fifth species, S in the fourth.
- New `arpeggio` (E): four or more notes in a row, each reached by a leap, inside one bar (over one cantus firmus note, so on one
  chord), outlining a major, minor or diminished triad with at least three different notes. Across bars (different chords, "non lo
  stesso rigore") it is not judged: the first reading, over any notes, flagged 21 of Dubois' examples, all across bars; inside a bar
  none of his examples has one. Also a prefix rule (the solvers avoid it at once).
- `sequence` E.
- Dubois' examples: no new error (the tally probe; the only errors are the known key-change notes and one tritone relation in a
  passing modulation). Theory pages (both languages) list each of these under the errors.

### Checked and kept (wording milder, or Dubois breaks the ban himself)
- General 4: V-IV "si deve astenersi ... in qualsiasi caso" stays S: five of his three-voice examples have it; IV-V-IV ("assolutamente
  evitare") E and the outer-voice false relation ("vietato") E match. Rule 4's examples (PDF 7-8) confirm which progression is which.
- General 12: augmented 4th/5th outlined "devono essere evitati" stays S: three of his examples have it. 7th/9th outlined: G8 matches.
- General 18: a 6/4 sense "si deve evitare qualunque combinazione" stays S for the implied 6/4: his two-voice species 2 example C has it.
- General 22 and the monotony rules: S, his examples have them (5 and 2). General 11, 21, 23 ("per quanto possibile", "in generale"): S.
- General 2, major sixth: E in the species. The canon: Dubois writes the imitations "nello stile del Contrappunto a due cori" (PDF 77),
  where the major sixth (rule 2) and sequences (rule 9) are allowed, "with the greatest sobriety": a suggestion in the canon (settled with its chapter, 2026-12-22).
- Species 4 rule 5: fifths on weak halves "vietate" E; octaves on strong halves "meno buone" R; contrary fifths "tollerate" R; the 6-5
  chain above "bisogna evitare" is caught as weak-half fifths (E); unison on a strong beat "vietato" E. Rule 6: S (owner, "raramente").
- Species 5 rules 2, 6, 7: match (quavers by step E, at most two "per quanto possibile" S, limping crotchets "grande riserbo" S,
  resolution, preparation, "in nessun caso diminuire" E).
- Three voices: species 4 rule 7 ("si deve procurare") S, rule 8 ("con riserbo", "debole") S, species 2 rules 2-6 and the mixtures'
  rules match.

## Implementation of the settled doubts (2026-12-17)

- **Step 1, done:** score counts oblique as contrary motion (G10; Armonia unchanged); spacing suggestion only above a seventeenth,
  once per exercise (S1-2, tonal and canon); consonant-tie suggestion above 3/5 (S4-1) and interruption suggestion above 1 bar
  in 6 (S4-2), both measured on Dubois' fourth-species examples; `missedSuspension` removed. Two-voice species 4 only for S4-1.
- **Step 2, done** (code and theory pages, both languages): S2-1 (also species 4 interrupted bars, species 5 minims, canon),
  S2-2, G4, S2-4, S3-2, S3-1, S1-4, S1-1, S5-4. Dubois' examples now have no errors except notes of a key change the fixtures
  lack. G4's two cases are listed under the suggestions of the theory pages.
- **Step 3, done** (tonal setting; code, messages, theory pages, tests in `rules/tonal/formulas.test.ts`):
  - G1 `sequence` (S): a stretch of bars three times running, every voice moved by the same number of steps; not in the canon. A
    unit holding a tie is exempt: a chain of suspensions is the fourth species, and Dubois' fourth-species examples A and A' have one.
  - G3 `chordSuccession`: V-IV S, IV-V-IV E, three and four voices, only where the notes make both chords certain; not in the canon
    (its chapter is still to check). The three-voice fixture of `multivoice.test.ts` has a V-IV.
  - G6 `figureReturns` (S): a bar's figure of three or more notes (moves and rhythm) in a third bar out of five; no Dubois example
    reaches it. Two-note bars are not counted (a step up in minims would be flagged everywhere).
  - G8: a ninth or a major seventh outlined is E also in semibreves; minor (or diminished) seventh S.
  - G11 `impliedSixFour` (S): two voices, on a first beat. It flags one place of Dubois' second-species example C (a suggestion
    only, so it stays).
- **Step 4, done** with steps 2 and 3.
- **Step 5, done** (rules, editor, messages, theory pages, tests):
  - S2-5: tonal species 2, two voices, counterpoint above: the weak half of the third-last bar may be tied into the
    penultimate bar (`tonalSpecies2Rhythm`; any other tie, or the counterpoint below, is a rhythm error). The tie is a remark
    (`penultimateTie`); a dissonant tied downbeat is judged by the tonal species 4 suspension rule (`tonalDownbeat2`). The
    editor's tie button allows it there (`canTie`). Not in three or four voices (not settled) nor in mixed species.
  - S5-2: the dotted minim from the first beat, followed by a crotchet or two quavers (`DOTTED_PATTERNS`: the figures Knapik and
    Forty Lessons give); tonal species exercises only. A suggestion (`dottedMinim`) where every other voice is in semibreves
    (two voices, three or four voices with one florid voice); no finding in mixed species. Not in the canon: its follower is
    written in plain values (`toEvents`), so a dotted leader note would come out as a tie inside the bar. A dotted-minim button
    in the value palette (tonal only); the solvers never write it.
  - Also corrected: the tonal weak-beat dissonance messages (species 2, 4 and 5) still said "only as a passing note".

## Status

### Dubois, general rules (p. 3-8, PDF 7-12), all tonal species and the canon
| # | Topic (Dubois' margin title) | In our sheet / code | Status |
|---|---|---|---|
| 1 | Chords used (triads and first inversions, dim. triad only in first inversion, sevenths prepared and resolved; 2nd inversion of a seventh not when it makes a fourth with the bass) | not in the sheet | triads verified; sevenths: with species 4-5 |
| 2 | Melodic intervals allowed | yes | verified (wording fixed) |
| 3 | No chromatic genus | yes | verified (wording fixed); minor alterations: doubt |
| 4 | Tritone false relation (V-IV, and IV-iii in major, outer voices); the V-IV chain to avoid in general, never back to V | partly | false relation verified; V-IV chain: doubt |
| 5 | Only passing and neighbour notes as ornaments | yes | verified; minim neighbours: with species 2 and 5 |
| 6 | Consecutive fifths/octaves; crossing that gives the impression of them | yes (crossing part added) | verified |
| 6 NB | Change of position does not save fifths/octaves; a foreign chord between them does | separated perfects | with species 2-3 |
| 7 | Hidden fifths/octaves: never between outer voices; inner voices as in harmony | yes | outer verified; inner: doubt; species licences: with 3-4 voices |
| 8 | Modulation only to related keys | yes (modulation design) | verified (wording fixed) |
| 9 | Harmonic sequences to avoid (until double choir / 8 parts) | not in the code | doubt |
| 10 | The cantus firmus may be transposed (no rule to check) | - | nothing to check |
| 11 | Range: not beyond an eleventh "as far as possible" | yes | verified |
| 12 | Melodic: by step as far as possible; 7th/9th outlined by two leaps the same way; aug. 4th/5th outlined | yes | verified (code and wording fixed); two doubts |
| 13 | Arpeggios to avoid, above all on one chord; on different chords not contradicting the key | partly | verified; three-note outline: doubt |
| 14 | Doubled leading tone allowed | yes | verified |
| 15 | No unison on a first beat except first and last bar (up to four parts) | yes | verified |
| 16 | Crossing tolerated, not in first and last bar, short, with reserve | yes | verified |
| 17 | Contrary and oblique motion preferred | score | doubt (oblique motion in the score) |
| 18 | Avoid anything that gives the sense of a 6/4 chord | partly | vertical 6/4 verified; implied 6/4: with species 5 and three voices |
| 19 | No repeated minims or crotchets; only semibreves | yes | verified |
| 20 | Two chords per bar allowed (not in semibreve species), not in the first bar | yes (`chordsInBar`) | verified |
| 21 | Passing/neighbour minim a minor second against a real note: avoid (fine at a ninth, admissible in crotchets) | yes | verified (added to species 4 and the canon; wording fixed) |
| 22 | Immediate repeat of a figure; frequent return of the same formulas | partly (return of formulas missing) | immediate repeat fixed and verified; return of formulas: doubt |
| 23 | Crotchets: a third across the barline continuing the motion | yes | verified (code and wording fixed, added to the canon) |
| 24 | Penultimate bar: dominant harmony when the cantus is not in the bass | yes | two voices verified; three/four voices with the cantus in the bass: with the three-voice chapter |
| 25 | Exercises on given cantus firmi in semibreves (no rule to check) | - | - |

### Dubois, two voices, first species (p. 9-10, PDF 13-14)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Semibreves against the given melody | `species1Rhythm` | verified |
| 2 | Opening perfect consonance; closing octave or unison | `tonalOpening`, `closingInterval` | verified |
| 3 | Avoid frequent fifths and octaves (too empty) | `perfectInMiddle` (S) | verified |
| 4 | Not more than three thirds or sixths in a row | `consecutiveImperfect` (S) | verified |
| 5 | Unison only in the first and last bar | `unisonInMiddle` | verified |
| 6 | Consonances only (3, 5, 6, 8 and compounds) | `dissonance` | verified |
| 7 | Cadence: M6 with the given melody below, m3 with it above, or "relation of a fifth" | `tonalCadence` | verified; one extra case: doubt |
| 8 | Give the sense of a complete, clear harmony | - | nothing to check |
| 9 | A note heard at most twice in a row | `duboisRepeatedNote` | verified |
| Ex. | The two parts not too far apart | `voiceSpacing` (S above a tenth) | doubt (threshold) |
| Ex. | Dubois' six complete examples (PDF 14) | whole rule book | no errors (after the rule 4 fix); suggestions: doubt |

### Dubois, two voices, second species (p. 11-12, PDF 15-16)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Minims against the given melody | `species2Rhythm` | verified |
| 2 | Opening half-bar rest, then 5, 8 or unison; closing 8 or unison; formulas of the penultimate bar | `openingRest` (fixed rest), `tonalOpening`, `closingInterval`, `tonalCadence` | verified; extra cadence case: doubt (see species 1) |
| 2b | Exceptionally, with the given melody in the bass, a syncopation into the penultimate bar (7-6) | not allowed (ties are an error in species 2) | doubt (missing licence) |
| 3 | Downbeat consonant; weak beat consonant or a passing dissonance | `downbeatDissonance`, `tonalWeakBeatDissonance` | verified against the text; Dubois' examples use neighbour minims: doubt |
| 4 | Fifths and octaves between real notes separated by two minims | `separatedPerfects` | verified; octave then unison by contrary motion in his example: doubt |
| 5 | Fifths separated by one minim allowed in four cases | `separatedPerfects` | verified (his four examples pass) |
| 6 | The 3-2 tritone relation in minor is harmless | `tritoneRelation` (only V-IV and IV-iii in major) | verified (his example passes) |
| 7 | Unison tolerated on the weak beat | `tonalUnisonInMiddle` (remark) | verified |
| Ex. | The prescriptions of species 1 apply | species 1 rules on every point | see the doubts below |
| Ex. | Footnote: a ninth in two leaps when one is an octave and the line turns after it | no rule fires (`compoundOutline` only same-direction 7ths/9ths; `leapNotRecovered` asks the turn) | verified |
| Ex. | Dubois' four complete examples (PDF 16) | whole rule book | errors and low scores: doubts |

### Dubois, two voices, third species (p. 13-15, PDF 17-19)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Crotchets against the given melody | `species3Rhythm` | verified |
| 2 | Opening crotchet rest, then 5, 8 or unison; closing 8 or unison; ten formulas of the penultimate bar | `openingRest`, `tonalOpening`, `closingInterval`, `tonalCadence` | verified |
| 3 | Minor sixth only inside the bar, on one chord | `sixthAcrossBar` (barline only) | verified; change of chord inside the bar: doubt |
| 4 | First crotchet consonant; the others consonant or passing/neighbour dissonances | `downbeatDissonance`, `tonalWeakBeatDissonance3` | verified against the text; a fourth filled through a tritone in his examples: doubt |
| 5 | Fifths/octaves between real notes four crotchets apart; savings and limits | `separatedPerfects` | verified, one gap fixed (diminished fifth); "both in the second half": doubt |
| 6 | Two chords split 2+2; penultimate bar one chord | `chordsInBar` | verified |
| 7 | Unison tolerated, not on the first crotchet; not reached from a minor second | `tonalUnisonInMiddle3`, `unisonByClash` (S) | verified |
| 8 | No neighbour note around a unison | `unisonNeighbour` | verified |
| 9 | A leap away and back to the same note on a weak crotchet, without a 6/4 sense | no rule fires | verified (his formula passes) |
| 10 | Passing and upper neighbour notes not altered; a chromatic lower neighbour is fine | `tonalNonDiatonicLine` | verified |
| Ex. | Dubois' four complete examples (PDF 19) | whole rule book | errors: doubts |

### Dubois, two voices, fourth species (p. 16-18, PDF 20-22)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Syncopes: weak half tied to the next downbeat | `species4Rhythm` | verified |
| 2 | Opening half-bar rest, then 5, 8 or unison; closing 8 or unison; a syncopated dissonance in the penultimate bar if the cantus allows | `openingRest`, `tonalOpening`, `closingInterval`, `noFinalSuspension` (S) | verified (his two formulas pass) |
| 3 | Syncope consonant or dissonant, dissonant preferable; a consonant one may move by step or leap | no rule for "preferable" | consonant leap verified; "preferable" missing: doubt |
| 4 | 4-3, 7-6, 9-8 above; 2-3 (9-10) below; 4-5 below with reserve; augmented 2nd in minor; always down by step | `tonalSyncopation`, `unusualSuspension` (4-5, S) | verified (his examples pass) |
| 5 | Fifths/octaves on consecutive weak halves forbidden; on strong halves allowed (octaves weaker); fifths by contrary motion tolerated; 6-5 chain above to avoid, 5-6 below good | `perfectsOnWeakHalves` | verified, licence below added, struck downbeat between fixed; class of the 6-5 above: doubt |
| 6 | Interruption by a half-bar rest or a minim (minim preferable), only when nothing else works, rarely | `interruptedSyncopation` (R once, S more), `missedSuspension` (S) | verified; rest not supported; his examples interrupt twice and where a suspension was possible: doubt |
| 7 | More than three 3rds/6ths in a row often unavoidable | `consecutiveImperfect` left out of species 4 | verified |
| 8 | No repetition of a syncopated note | `duboisRepeatedNote` | verified |
| 9 | The tritone false relation is softened by syncopes | `tritoneRelation` (consecutive points only) | verified (his example passes) |
| 10 | Remove the syncopes to test hidden fifths/octaves | new `perfectsBehindSuspension` | corrected (was missing) |
| 11 | Direct fifths/octaves cannot occur with syncopes | `tonalPerfectMotion` (oblique motion never fires) | verified (his two passages pass) |
| Ex. | Dubois' complete examples (PDF 22) | whole rule book | errors and low scores: doubts |

### Dubois, two voices, fifth species (p. 19-21, PDF 23-25)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | A mixture of species 2-4, plus quavers and the dotted minim | `tonalSpecies5Rhythm`, rules by note value | verified |
| 2 | Quavers by step, may be entered by leap; at most two per bar "as far as possible", on the second half of the beats; four only split 2+2 ("admissible"), four in a row bad | `floridPatternsFor`, `eighthMotion`, new `manyQuavers` (S) | corrected (2+2 was an error); class of "must be on the second half" / "to avoid": doubt |
| 3 | Dotted minim only from bar to bar, written as a tie; inside the bar "to avoid in two parts" | rhythm rule (a dotted minim cannot be written) | verified for the tie; class of the dotted minim in the bar: doubt |
| 4 | Two variants that do not count as fifths/octaves | new `exemptDecorations` on the perfect-interval rules | corrected (both were errors) |
| 5 | Four opening formulas, all with a rest | `floridOpeningRest` (S without a rest) | verified; other openings after a rest accepted silently: doubt |
| 6 | Two crotchets + minim in a bar: graceless, with great reserve; excellent if the minim is tied | `limpingCrotchets` (S) | verified; a first crotchet tied over no longer counts (corrected) |
| 7 | Resolution on the second half of the bar, with or without a variant; never "diminish" the suspension; preparation by a minim; variants listed | `tonalSuspension5`, `shortPreparation`, `exemptDecorations` | corrected (most of his variants were errors); "little used" variant: remark, doubt |
| 7 bis | A syncopated minor 7th above the bass may resolve only on the next bar, decorated above | new `delayedSuspension` (R) | corrected (was an error) |
| 8 | A formula whose passing 4th/6 does not matter (short, weak place) | no rule fires (reading of a two-voice staff, partly unclear) | verified as far as read |
| 9 | The rules of each species apply by note value | rules by value | verified |
| 10 | Crossing exceptional | `duboisCrossing` (R) | verified |
| 11 | Final syncope as a suspension onto the leading tone, if the cantus allows | `noFinalSuspension` (S) | verified (his four examples end so) |
| 12 | After a minim, the first of two crotchets may be passing or neighbour | `tonalWeakDissonance5` | verified (his two examples pass) |
| 13 | Melodic, elegant, sober | no rule (taste) | n/a |
| 14 | Not the same values or figures for more than two bars | `floridMonotony` (E, identical figure), `valueRun` (S per bar, E over half: rule 1) | verified |
| Ex. | Dubois' four complete examples (PDF 25) | whole rule book | errors only where older doubts stand; low scores: doubt |

### Dubois, three voices, first species (p. 22, PDF 26; examples PDF 27-28)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Given melody and two parts in semibreves | `species1Rhythm` | verified |
| 2 | First chord complete or not; last often without a third; penultimate complete | `tonalMultiOpening`, `tonalMultiClosing`, `tonalMultiCadence` | verified (his 15 examples pass) |
| 3 | Sixth chords: the sixth best doubled, the third or the bass allowed | `tonalFifthDoubled` | corrected (a doubled third in a 6 chord was a suggestion) |
| 4 | Not every chord complete ("greater variety and elegance") | no rule (the message `incompleteChords` is no longer produced) | verified |
| 5 | Hidden fifths/octaves never between the outer parts; the others as in harmony | `tonalMultiPerfects` | corrected (outer = sounding outer notes; octave leap) |
| 6 | No note repeated in two parts at once | `tonalDoubleRepetition` (S) | verified |
| 7 | The top part need not end on the tonic | `tonalMultiClosing` (any tonic-triad note) | verified |
| 8 | Upper parts begin and end on unison, 3rd, 5th or 8ve | `tonalMultiOpening`, `tonalMultiClosing` | verified |
| 9 | Parts not too far apart; close or moderately open harmony | `tonalOuterSpacing`, `tonalUpperSpacing` (S) | corrected (thresholds from his examples, once per exercise) |
| 10 | Thirds/sixths and repetitions as in two parts; both upper parts in thirds/sixths: at most two in a row | `tonalMultiConsecutiveImperfect`, `tonalParallelImperfects`, `duboisRepeatedNote` | corrected (the run of thirds/sixths only between the outer voices) |
| Ex. | His fifteen complete examples (three combinations in major and minor, nine combinations in C, F, A, G, B flat, D, F, A flat, C) | whole rule book | no errors except notes of passing modulations; all pass (scores 64-100) |

### Dubois, three voices, second species (p. 25-26, PDF 29-30)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Given melody, a part in semibreves, a part in minims; the two-voice laws apply | `tonalMultiSpeciesRules` (species 2 kit: the two-voice pair rules against every voice) | verified |
| 2 | Repeated minims forbidden, except from the penultimate into the last bar | `repeatedNoteButLast` | verified |
| 3 | A syncope only to end | `species2Rhythm` (a tie only into the penultimate bar) | verified |
| 4 | Direct octave between the outer parts tolerated at the end when the upper part rises a semitone | `loosen` / `finalRise` | verified |
| 5 | The minims begin on a unison, fifth or octave; the end is free | `speciesStart` | verified |
| 6 | Minims in the bass: the part just above begins on the tonic | `speciesStart` (`reason: 'tonic'`) | added |
| Ch. | The chord of the penultimate bar (three-voice rule 2: complete) | `chordFindings` / `bestReading` | corrected (read from the whole bar) |
| Ex. | His six examples (the six combinations of one cantus firmus: C, D, G, D flat, E flat, B major) | whole rule book | no errors except notes of passing modulations; all pass (scores 68-92) |

### Dubois, three voices, third species (p. 27-29, PDF 31-33)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Given melody, a part in semibreves, a part in crotchets; the two-voice laws apply | `tonalMultiSpeciesRules` (species 3 kit) | verified |
| 2 | Two fifths, the second diminished, a crotchet apart: allowed between the upper parts, also on the first beat; the first diminished: a crotchet at least between them and the second not on the first beat | `separatedPerfects` (diminished case), `acceptedTritone` | verified (his four rule examples) |
| Ch. | The cadence chord spread over the penultimate bar | `withBarCadence` | corrected |
| P. | Pair rules that need the third voice: the tritone of the diminished 6 chord and the supported fourth around a passing note; a passing fifth, then a fifth by leap off the beat; oblique repetitions | `upperDissonanceAccepted`, `foreignThenOffBeat`, `separatedPerfects`, `unisonOctaveExchange` | corrected |
| Ex. | His nine examples (A, B, C: one cantus firmus in F, E, D major; the six combinations in C minor, two transposed to A and E minor) | whole rule book | no errors except two A sharps (towards B major); all pass (scores 80-90) |

### Dubois, three voices, fourth species (p. 33-35, PDF 37-39)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Given melody, a part in semibreves, a part in syncopes; the two-voice laws apply (rule 10) | `tonalMultiSpeciesRules` (species 4 kit) | verified |
| 2 | The diminished-fifth chord prepared by the syncope may be used | `syncopeLicence`, `syncopeChord` | added |
| 3 | Cantus firmus on top, syncopes in the second part: a direct octave of the outer parts into the last bar, to avoid a unison of the two lower parts | `finalOctaveTolerated` | added (test from his example) |
| 4 | Harmonies little used by the ancients may be used | no rule (they are consonant syncopes and suspensions the pair rules accept) | verified |
| 5 | The 4-3 delay in a 6 chord (not a real dissonance) to keep the syncopes going | no rule (consonant syncopes are free) | verified |
| 6 | The 6/4 chord at the end, the fourth prepared, only as a retardation | `cadentialSixFour` | added (test from his example) |
| 7 | No more than three thirds in a row in the two semibreve parts | `semibreveThirds` (S) | added |
| 8 | With reserve ("debole"): the syncope delaying the doubled bass of the 6 chord on the 3rd and 7th degree, major | `weakSuspension` (S, `chordDoubling`, reason `suspendedBass`) | added |
| 9 | The syncopes need not begin on an octave, a fifth or a unison | `speciesStart` (species 2 only) | verified (test from his example) |
| Ch. | The penultimate chord complete (three-voice rule 2) over a syncope | `syncopeCadence` | corrected (a suggestion) |
| Ex. | His six combinations (one cantus firmus: E flat major in the bass twice, C minor and C major in the middle, G and E flat major on top) | whole rule book | no errors; all pass (scores 71-90) |

### Dubois, three voices, mixture of minims and crotchets (p. 30-32, PDF 34-36)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | A part in minims, a part in crotchets over the given melody; the laws of each species apply | `tonalMixedRules` (species 2 and 3 kits, canon pair rules between the moving voices) | verified |
| 2 | Fifths or octaves separated by a change of chord no longer count; fifths by contrary motion between strong beats allowed, not in the outer parts | `mixtureLicence` | added |
| 3 | The minim part may tie into the penultimate bar (his examples) | `species2MultiRhythm`, `penultimateTie` (R) | added (all three- and four-voice species 2) |
| 4 | Conditions only for notes struck together: a dissonance between the two moving parts by contrary motion with the fast part moving by step, or both passing; sevenths and ninths fine, never inverted into a second | `mixtureLicence` | added (tests from rule 4's cases) |
| 5 | A change of chord on a non-harmonic note only by contrary motion and step | `mixtureLicence` (same test) | added |
| 6 | Fifths or octaves separated by a whole bar may be tolerated | already free in species 2 and 3 (`separatedFifths` counts closer points only) | verified |
| 7 | The minim part's entry: no second against the crotchets; a ninth is fine | `mixtureLicence` (entry note) | added |
| Ex. | The C major example (PDF 35) and the six combinations (PDF 36, one cantus firmus: G major in the bass twice, A major and F major in the middle, G and C major on top) | whole rule book | no errors; all pass (scores 72-92) |

### Dubois, three voices, mixture of minims and syncopes (p. 36-37, PDF 40-41)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | The cantus firmus, a part in minims, a part in syncopes; the laws of each species apply | `tonalMixedRules` (species 2 and 4 kits, canon pair rules between the moving voices) | verified |
| 2 | A dissonance of the syncope part sometimes resolves onto a chord other than the one announced | pair rules: the resolution is judged where the held voice moves (`canonDissonance`) | verified (his examples) |
| 3 | The seventh chord and its first and third inversions may often be used | `seventhChordAt` (notes struck together), `seventhCadence` (the cadence chord) | added |
| 4 | The previous rules stay | the species kits | verified |
| Fn. | A direct fifth between the two lower parts is tolerated in this species ("the rigour diminishes as the difficulty grows") | `mixtureLicence` (mixtures with syncopes) | added (tested on a changed example) |
| Ex. | His seven examples (PDF 40, C major; PDF 41, one cantus firmus transposed to six combinations) | whole rule book | no errors; all pass (scores 76-98) |

### Dubois, three voices, mixture of crotchets and syncopes (p. 38-39, PDF 42-43)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | The cantus firmus, a part in crotchets, a part in syncopes | `tonalMixedRules` (species 3 and 4 kits) | verified |
| 2 | Fifths and octaves between the crotchets and the semibreves tolerated with two or three crotchets between, not from the first or second crotchet to the next downbeat | `mixtureLicence` | added (his C major example of PDF 42 needs it; tested on a changed example) |
| 3 | The previous rules stay | the species kits, the licences of the earlier mixtures | verified |
| Fn. 1 | In difficult species two chords in the first bar; the alto may begin on a third | `chordsInBar` (first) does not fire in his examples; `speciesStart` | verified |
| Fn. 2 | Exceptionally a resolution onto a note other than the octave, by contrary conjunct motion | pair rules (the held note may wait while the other voice moves) | verified (his examples) |
| Ex. | His eight examples (PDF 42, A flat and C major; PDF 43, one cantus firmus in D minor and C minor, six combinations) | whole rule book | no errors; all pass (scores 64-91) |

### Dubois, three voices, fifth species (p. 41-43, PDF 44-47)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Three manners: one florid part over two semibreves; semibreves, minims and a florid part; one semibreve part and two florid | `SPECIES5_KIT` (one moving voice), `tonalMixedRules` (two) | verified (his examples of all three) |
| 2 | No more than three thirds or three sixths in a row between the two semibreve parts (first manner), or between the two florid parts | `semibreveThirds` (now species 5, thirds and sixths) | added for the semibreve parts; between two florid parts `floridImperfects`, counted wherever one of them strikes a note (reread, 2026-12-22): E, a remark with four voices |
| 3 | A dot after a minim (second and third manner) | `DOTTED_PATTERNS` | verified |
| 4 | Few quavers, at most two in a bar in one part, on the second half of the beat | tonal florid patterns | verified |
| 5 | Two florid parts may both enter in the first bar or one after the other; the later one is free in its opening degree | `lateEntry`, `openingOf` | added: a part entering after a whole bar of rest is not held to the opening rule (his F major example of PDF 45) |
| 6 | With two florid parts one may hold a semibreve, not in two successive bars | `floridSemibreve` | added (his A minor example of PDF 45, penultimate bar) |
| 7 | Direct fifths and octaves tolerated in difficult passages between parts that are not both outer, if one moves by step | `loosen` | verified |
| 8 | Two crotchets and an untied minim are fine if another part strikes the fourth crotchet | `fourthCrotchetStruck` | added |
| 9 | The earlier rules stay, by species | the kits and the mixture licences | verified |
| Ex. | His nineteen examples (PDF 45: four combinations; PDF 46: the first manner complete and five combinations, the second manner; PDF 47: two of the second manner, six of the third) | whole rule book | no errors but the notes of two passing modulations; all pass (scores 60-96) |
### Dubois, three voices, mixtures of the fifth species (p. 43, PDF 47)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Semibreves, crotchets and a florid part; semibreves, syncopes and a florid part, "no greater difficulty than the preceding ones" (no example) | `tonalMixedRules`, `mixtureLicence`; offered in the app (`isDuboisMixture`: two moving voices, one florid) | verified on his mixtures read with a florid part (below); the licences of the earlier mixtures now reach them |

### Dubois, four voices, first and second species (p. 44-47, PDF 48-51)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | The three-voice principles stay in force; the tenor-bass unison "with reserve" | `tonalMultiRules`, `tonalMultiUnison` (S between tenor and bass) | verified on his 2 examples |
| 2 | Second species: the three-voice rules; more than three thirds "can sometimes be softened" | `tonalMultiSpeciesRules`; four-voice thirds a remark | verified on his 12 examples (see "Corrections") |

### Dubois, four voices, mixtures and fifth species (p. 53-58, PDF 57-62)
| # | Topic | In our code | Status |
|---|---|---|---|
| 1 | Crotchets and minims with syncopes often allow two chords in a bar | `chordsInBar`, `mixtureLicence` | verified |
| 2 | Fifths and octaves separated by a foreign chord are no faults | `changeOfChord`, `fourVoiceLicence` | added for those of the syncopes |
| 3 | Two or three crotchets save fifths and octaves, the second never on the first crotchet of the bar | `crotchetsApart` | added (mixtures and fifth species) |
| 4 | The parts enter in succession, as far as possible | `lateEntry` | added: as many bars of rest as other moving parts have entered; not required ("as far as possible") |
| 5 | Note (1), PDF 58: doubling the resolution of a dissonance by similar motion becomes possible | no rule forbids it by name | nothing to do |
| 6 | Fifth species: the semibreve rather often when at least two parts are florid | `floridSemibreves`; the editor offers it with two florid voices | added |
| 7 | Two moving parts may meet in dissonance if both move by step | `canonDissonance`, `mixtureLicence` | verified |
| 8 | Mixtures with florid parts (PDF 62): no new rule, no example | `tonalMixedRules` | nothing to check against |
| Ex. | His five mixtures (PDF 58) and twelve florid examples (one, two and three florid parts) | whole rule book | no errors but the F sharp of a passing modulation; all pass (scores 61-100) |

### Dubois, imitations and canons (p. 73-85, PDF 77-89)
Checked 2026-12-22 on 38 examples (`CANON_TWO`, 29 in two voices; `CANON_MORE`, 9 in three and four), tests in `rules/canon/licences.test.ts`.
The four examples in three are in `CANON_TRIPLE` (below). His 4/2 bars are written as two of ours, so every other downbeat of
ours is a secondary beat of his. The licences are in `rules/canon/licences.ts` and apply to the canon only.

| Topic | Dubois | Our canon |
|---|---|---|
| Suspension | resolved after other notes, usually a minim later; sometimes a whole semibreve | free within the half bar, later a remark; never resolved: E |
| 4-5 suspension below | in most of his canons | remark (was S) |
| Repeating the note that forms the suspension (PDF 86 note) | allowed, "excellent effect" | remark; other repeated notes S; free after a rest |
| Dissonance struck together | by contrary motion, the faster voice (both, if equal) by step, off the downbeat | free there, otherwise E; a tritone resolved by step in both voices S |
| Two passing quavers in a row | used | free |
| Cadence, two voices | also V-I and V6-I with the leading tone, the 2nd or the 4th degree above | accepted when it resolves; no dominant: E |
| Cadence, more voices | with the seventh, or passing notes | accepted; dominant in the bass a remark, as before |
| Last interval | a third over the tonic in five examples | remark |
| Last chord in minor | raised third | accepted |
| Fifths, octaves a whole bar apart | used; the double-choir rule on changes of position | free |
| Fifths "across a suspension" | between upper voices | free unless the bass takes part |
| Direct octave of the last chord | tolerated | free with three voices or more |
| Unison in the middle | often | S on the downbeat, remark elsewhere |
| Tritone relation | five of 25 | S |
| Same figure or value three bars running | often | S |
| Two voices keeping their notes from one bar to the next | in all the imitations over a theme | `doubleRepetition` removed |
| Major sixth | three times | S, as before |
| Diminished leap made by the tonal answer | used | S in a follower, E in the leader |
| Thirds or sixths in a row, three and four voices | between inner voices | as in the species: outer voices only, a remark with four |

Known exceptions (errors we keep, listed in the test): Unison G major bar 12 (a repeated C against D), Unison A minor bar 15 (an escape
note), Contrary A minor bar 11 (a held leading tone), Third below (the bass goes on in the last bar), Infinite canon (no close), and the
four-voice imitation in D major (four dissonances counted by the breve; also the only one below the pass mark). All others pass
without errors.

**In three** (`CANON_TRIPLE`, tests in `rules/canon/triple.test.ts`): contrary motion in 3/2 (PDF 81), retrograde by bar in 3/2 (82), three
voices in 3/2 (87), four voices in 3/4 (88). In his 3/4 the quavers do what the crotchets do in 3/2, so our 3/4 is judged in doubled values,
with only the first beat strong. He writes two crotchets and a longer note without a tie in nearly all of them: the "limping" suggestion is
left out in three. All pass; exceptions: three voices bar 8 (a voice enters on a tritone, which resolves), four voices (it breaks off with
"etc.", so no close and an open dissonance in bar 9; fifths between the outer voices a beat apart in bar 6).

(The reread of Dubois' written rules, PDF 7-62, was done 2026-12-22, see Corrections.)

### Fux, the modal setting (Mann's edition, printed pages; 2026-12-22)
Checked on his text and on 51 of his examples: 28 in two voices (species 1-5) and 23 in three and four (Mann's figures 101, 104-106, 121-123, 130-133,
141, 154, 155; four voices 160, 173-177, 180, 200, 201). Before the check many of them had errors; now none has, but for the semibreve
of figures 173 and 174 (below). Scores: 72-100 in two voices, 74-96 in more.
E = error, S = suggestion, R = remark. The tonal setting and the canon do not use these rules.

| Topic | Fux | Our modal rule |
|---|---|---|
| Descending minor sixth | used, rarely | R `minorSixthDown` (was E; still E in a cantus firmus) |
| Crossing | recommended where it helps the line (p. 36 and note) | R in every species and number of voices (was S); our solutions still avoid it if they can |
| Fifth or octave from downbeat to downbeat by similar motion, second species | contrary motion required (p. 44); every such move of his leaps a fourth or more | E `hiddenPerfectsOnDownbeats`, saved by such a leap (new; two voices) |
| Lower neighbour note, third species and florid crotchets | not named, written three times | S; upper neighbours stay E |
| Octaves and unisons across a dissonant tie | forbidden (p. 57) | E |
| Fifths across a tie; octaves across a consonant one | accepted (p. 57 note, 95-97) and written | R `perfectsAcrossLigature` (was E) |
| Suspension into the cadence | required in the fourth species (p. 60); shown in all the florid examples | E in species 4 where the cantus firmus allows it, S in species 5 (new) |
| Ornamented ligatures | figures 79-80 (p. 62-63) | accepted: a crotchet between, the resolution announced and struck again, a lower neighbour quaver |
| Minim tied to a crotchet | in nearly every florid example | allowed, also by the editor |
| Fifths or octaves on downbeats, the second one tied in | written | nothing (was E) |
| Opening, more voices | triad of the final over the final | the final in the bass, the others a unison, third, fifth or octave (was: outer voices perfect) |
| Last chord, more voices | the third better left out, the minor one unfit (p. 80-82, 88) | major third S, minor third E |
| Cadence, more voices | made by any two voices, the bass may go V-I (p. 78-79) | the same (was: only with the bass) |
| Upper voices among themselves | intervals counted from the bass (about p. 115) | any fourth or a diminished fifth allowed |
| Complete triad | wherever nothing prevents it (p. 71-72); with ligatures imperfect harmony is excused (p. 102) | S; a sixth may stand for the fifth; all the notes of the moving voice count; R in species 4 |
| Repetitions, leaps, second high point, more voices | in every model, in the lower voices | asked of the top voice only |
| Ligature over a held bass | p. 98 | accepted |

Kept although Fux does not ask for them (owner's suggestions): leap recovery, consecutive leaps, repeated notes, more than three thirds
or sixths, one high point, spacing, outlined tritone. No rule made: sequences ("monotonia", p. 54 note), ternary time against one
note (p. 49), a whole bar of rest at the start of the fourth species with more voices (p. 100), a semibreve divided in the fourth and
fifth species with four voices (nearly all his four-voice examples of the fourth species do it, p. 129-134, so they were not read); a
semibreve in the penultimate bar of the second species with more voices (figures 134, 173, 174, p. 118: two minims are sometimes impossible
there): the editor always writes two minims, so no user meets the error; crotchets mixed with minims (figure 134), not offered.
## Verified
- **Rule 1, triads (2026-12-17).** Source p. 3 (PDF 7). Code: `tonalMultiDissonance` (`src/rules/tonal/multivoice.ts`): every
  voice consonant with the bass (fourth dissonant), upper voices consonant, a perfect fourth, or a tritone only in the diminished
  triad in first inversion (`isDiminishedSix`). Every case of a fourth or tritone between two upper voices that are consonant
  with the bass is a first-inversion triad, so exactly Dubois' chords pass; the 6/4, the root-position diminished triad and the
  augmented triad (III+ in minor) are errors. The same rule judges the chords of the canon and of species 2-5 in three/four voices.
  Theory text (both languages, all tonal three/four-voice pages) and message agree. Tests added (`multivoice.test.ts`: the three
  excluded chords). Left for later: the sevenths (prepared and resolved; no 4/3 with a fourth over the bass) belong to the
  suspensions of species 4 and 5; the harmonic tritone in two voices to the two-voice first species.
- **Rule 2, melodic intervals (2026-12-17).** Source p. 3 (PDF 7): only m2, M2, m3, M3, P4, P5, m6, P8; the M6 only with
  7-8 parts. Code: `forbiddenLeapLine` with `sixths: 'tonal'` (`src/rules/melodic.ts`, used by `tonalForbiddenLeap` in
  `src/rules/tonal/species1.ts`, every tonal species in 2-4 voices, mixed species, the canon and the tonal cantus firmus): error
  for augmented/diminished intervals, sevenths, more than an octave and the major sixth; the minor sixth allowed both ways
  (unlike Fux). Matches. Test added (`species1.test.ts`: every allowed interval up and down, every excluded one).
- **Rule 3, no chromaticism (2026-12-17).** Source p. 3 (PDF 7): the chromatic genus is excluded from strict counterpoint;
  it first appears at the end of part two (PDF 92), so the imitations and canons are diatonic too. Exception, third species rule
  10 (p. 14, PDF 18): an altered passing note or upper neighbour means a modulation, a chromatic lower neighbour does not disturb
  the key (his example D C# D). Code: `tonalNonDiatonicLine` (`src/rules/tonal/species1.ts`; all tonal species, 2-4 voices,
  mixed, canon): notes outside the key (of the bar, in a modulating exercise) are errors, except the raised 6th/7th in minor and a
  lower neighbour a minor second below, crotchet or shorter (`isChromaticLowerNeighbour`). Matches. Test added
  (`species3.test.ts`: lower neighbour allowed; upper neighbour, passing note and semibreves not).
- **Rule 4, tritone false relation (2026-12-17).** Source p. 3-4 (PDF 7-8): avoid it only in V-IV (both modes) between
  the outer voices, allowed when the leading tone rises to the tonic in the upper part; and IV-iii in major between the outer
  voices (examples: the bass falls 4-3 while the top goes to the leading tone). Species 2 rule 6 (PDF 15): the 4-3 relation in
  minor is harmless. Species 4 rule 9 (PDF ~21): syncopations take away most of the harshness. Code: `tritoneRelationOf`
  (`src/rules/tonal/dubois.ts`): top voice and bass, consecutive points, both cases (4-3 only in major); used in every tonal
  species and the canon except species 4 (two voices: not in the list; three/four voices: not in the species 4 kit, and a chord
  finding that touches the syncopating voice is dropped). Matches. Theory text (both languages) on every page but species 4;
  message by reason. There were no tests: added (`species1.test.ts`). Limit: in species 2, 3 and 5 the rule compares
  neighbouring sounding points, so a leading tone on the downbeat followed by other notes before the bass moves is not seen.
- **Rule 5, ornaments (2026-12-17).** Source p. 4 (PDF 8): passing notes and neighbour notes ("fioritura", a note a step
  above or below the real note, returning to it) are the only ornaments. Code: a dissonance off the downbeat must be reached and
  left by step, with consonances on both sides (`tonalWeakBeatDissonance3` in `src/rules/tonal/species3.ts`, `weakDissonanceFor`
  in `species5.ts`, used by the florid species, the canon and the kits for three/four voices); a step in and a step out is
  exactly a passing note (same direction) or a neighbour note (back to the same note, chromatic notes being excluded by rule 3),
  so the cambiata, the escape tone, the anticipation and the double neighbour are errors (tests in `species3.test.ts` already
  cover them). Dissonances on the downbeat are only suspensions (species 4 and 5, checked there). Matches. To examine with species
  2 and 5: a dissonant minim is accepted only as a passing note there, while general rule 21 speaks of passing *or neighbour*
  minims (to avoid against a minor second), which suggests that Dubois allows minim neighbour notes somewhere.
- **Rule 6, consecutive fifths and octaves (2026-12-17).** Source p. 4 (PDF 8): always forbidden, by similar or contrary
  motion. Code: two voices `tonalPerfectMotion` (similar motion, any size) and `antiparallelPerfects` (contrary motion into
  another size), `unisonOctaveExchange`; three/four voices the same inside `tonalMultiPerfects`, for every pair of voices. Matches.
  The second part (crossing voices must not give the impression of two fifths or octaves; tolerated only above four parts) was
  missing: added, see Corrections. The N.B. on p. 5 (a change of position or inversion of the same chord does not save the fifths,
  a foreign chord between them does) concerns fifths separated by other notes: with species 2 and 3.
- **Rule 7, hidden (direct) fifths and octaves (2026-12-17).** Source p. 4 (PDF 8): never between the outer voices. Code: two
  voices `tonalPerfectMotion` (error: both voices are outer); three/four voices `tonalMultiPerfects` (error between the top voice
  and the bass), species 2-5 in more voices `loosen` in `multiSpecies.ts`. Matches for the outer voices. Dubois himself makes
  exceptions in later chapters (OCR lines: three voices species 2 "the direct octave is tolerated to end, between the outer
  parts"; species 4 the same at the last bar; four voices a direct fifth when the upper part moves by step, a direct octave
  ascending and descending in some case), and our code has one (`finalRise`: octave into the last bar with the top rising a
  semitone, species 2 and 4): to verify with those chapters.
- **Rule 8, modulation (2026-12-17).** Source p. 6 (PDF 10): only to the related keys. Code: `relatedKeys`
  (`src/core/modulation.ts`): the five keys whose signature differs by at most one accidental (major: V, IV, vi, iii, ii; minor:
  III, v, iv, VII, VI); a section in any other key is refused; the generator uses only V, IV, vi in major and III, v in minor
  (a subset). Notes outside the key of the bar are errors (rule 3). Matches.
- **Rule 11, range (2026-12-17).** Source p. 6 (PDF 10): a counterpoint should not go beyond an eleventh "as far as possible".
  Code: `lineRange` (`src/rules/tonal/dubois.ts`), a suggestion when the line spans more than an eleventh; every tonal species in
  2-4 voices, mixed species and the canon. Matches ("as far as possible" = suggestion). Test added (`species1.test.ts`).
- **Rule 12, melodic outlines (2026-12-17).** Source p. 6 (PDF 10), text and all examples enlarged. (a) A seventh or ninth made
  by two leaps in the same direction: to be banned, above all in short values; admissible, mainly the minor seventh, in long values
  in difficult cases, above all in the outer voices (his "admissible" examples are minor sevenths in semibreves). Code
  `compoundOutline`: error when the middle note is shorter than a semibreve, suggestion in semibreves. Matches. (b) A figure whose
  ends make an augmented fourth or fifth in one direction: avoid, unless rising the last note goes up a semitone, falling it goes
  down a step. Code `augmentedOutline` (suggestion): fixed, see Corrections. Tests added for both (`species3.test.ts`, with
  Dubois' own good and bad shapes).
- **Rule 13, arpeggios (2026-12-17).** Source p. 6-7 (PDF 10-11): avoid arpeggios, above all on one chord (his example E G C E);
  on different chords less strictly, but the notes must not contradict the key (his bad example outlines D B G# in C major). No
  rule of its own, but covered: an arpeggio of four notes in one direction has two leaps in a row in the same direction
  (`consecutiveLeaps`, S) and three leaps in a row (`leapsInRow`, S); a note outside the key is an error (rule 3). See Doubts for
  the three-note outline (C E G).
- **Rule 14, doubled leading tone (2026-12-17).** Source p. 7 (PDF 11): frequently done in counterpoint, also because the values
  of the species often stop it rising to the tonic. Code: no tonal counterpoint rule forbids it (`chordDoubling` in
  `src/rules/tonal/multivoice.ts` only flags a tripled note and a doubled fifth; the "La sensibile non deve essere raddoppiata"
  line belongs to the Armonia page, which is harmony, not counterpoint). Matches. (An old note in CLAUDE.md said the doubled
  leading tone was an error in the tonal three/four voices: out of date, the code allows it.)
- **Rule 15, unisons on first beats (2026-12-17).** Source p. 7 (PDF 11): no unison on the first beat of a bar except the first
  and last bar, up to four parts; the four-part chapter (PDF 48) adds that a unison between tenor and bass may be used "with
  reserve". Code: two voices `unisonInMiddle` (error); three/four voices `tonalMultiUnison`: error, but a suggestion between tenor
  and bass with four voices. Matches. Weak-beat unisons belong to the species (species 2 rule 7: tolerated).
- **Rule 16, crossing (2026-12-17).** Source p. 7 (PDF 11): tolerated, except in the first and last bar, but short and used with
  reserve. Code `duboisCrossingOf` (`src/rules/tonal/dubois.ts`, two voices and every pair of neighbours in more): error in the
  first or last bar, remark when it lasts within one bar, suggestion when it lasts beyond it. Theory text (both languages) agrees.
- **Rule 19, repeated notes (2026-12-17).** Source p. 7 (PDF 11): repeating minims and crotchets is forbidden, only semibreves
  repeat; species 1 rule 9 (PDF 13): a note not heard more than twice. Three voices species 2 (PDF 29): a minim may be repeated
  from the penultimate into the last bar in real difficulty. Code: `duboisRepeatedNote` (error: a shorter note struck again, a
  semibreve three times); `repeatedNoteButLast` (`multiSpecies.ts`) allows the minim into the last bar in species 2 with more
  voices. Matches.
- **Rule 20, two chords in a bar (2026-12-17).** Source p. 7 (PDF 11): allowed except in the semibreve species, never in the
  first bar. Code: `chordsInBar` (`src/rules/tonal/dubois.ts`), in species 3 and 5 (two voices, more voices, mixed): one chord in
  the first bar, otherwise two chords of two crotchets each. In species 2 and 4 the first bar has the fixed opening rest, so one
  chord. Matches.
- **Rule 21, minor-second clash (2026-12-17).** Source p. 7 (PDF 11): in general avoid, at least in minims, a passing or neighbour
  note a minor second from a real note; a ninth apart is harmless; in crotchets admissible. Code `minorSecondClash`
  (`src/rules/tonal/dubois.ts`, suggestion): a minim struck off the downbeat a minor second (not a ninth) from the other voice; it was
  in species 2 and 5 (two voices and more), now also in species 4 (a free weak half) and the canon (see Corrections). Tests in
  `src/rules/canon/minorSecond.test.ts`.
- **Rule 22, immediate repeat (2026-12-17).** Source p. 8 (PDF 12): avoid the same design again at once; in minims, a third return
  to the same note with the same neighbour (C D C D C); in crotchets the same design twice in one bar; from one bar to the next
  it is fine. Code `repeatedFigure` (fixed earlier, see Corrections) matches all four examples. The canon does not use it on
  purpose (the sheet: Dubois' imitations may repeat figures, sequences). The "frequent return of formulas" stays a doubt.
- **Rule 23, a third across the barline (2026-12-17).** Source p. 8 (PDF 12): in crotchets avoid "as far as possible" a third from
  one bar to the next that continues the motion (his examples: A B C D | F, F E D C | A). Code `thirdAcrossBar` (suggestion),
  fixed (see Corrections). Tests added (`species3.test.ts`).
- **Rule 24, the penultimate bar (2026-12-17).** Source p. 8 (PDF 12): dominant harmony before the final chord when the given
  melody is not in the bass. Two voices: `tonalCadence` (`src/rules/tonal/species1.ts`) accepts, with the counterpoint below,
  only the leading tone or the dominant (leaping to the tonic) under the second degree, or the second degree under the leading
  tone (vii 6): all dominant harmony. Matches. Three/four voices: `tonalMultiCadence` requires a complete V, V6 or vii 6 whatever
  the voice of the cantus firmus; with the cantus firmus in the bass Dubois does not require the dominant, so ours may be
  stricter there: to check against his examples in the three-voice chapter (PDF 27). The three-voice chapter (PDF 26) also says:
  the penultimate chord complete (as ours).
- **Rule 25 (2026-12-17).** Exercises on given melodies in semibreves: no rule to check.

### First species, two voices (PDF 13-14)
- **Rules 1, 2, 4, 5, 6, 9 (2026-12-17).** Source p. 9 (PDF 13), text read with the page. Semibreves only (`species1Rhythm`); the
  first bar a perfect consonance, any of unison, fifth, octave (`tonalOpening`), the last an octave or unison (`closingInterval`);
  more than three thirds or sixths in a row a suggestion ("si asterrà", `consecutiveImperfect`); unison only in the first and last
  bar (`unisonInMiddle`, error); only 3, 5, 6, 8 and compounds (`dissonance`, error; the fourth is a dissonance); a note heard at
  most twice (`duboisRepeatedNote`, error). Theory page (both languages) and messages agree.
- **Rule 3, frequent fifths and octaves (2026-12-17).** "Si deve evitare" the frequent return of the fifth and octave, because the
  harmony is too empty. Code `perfectInMiddle` (suggestion): more perfect intervals between the first and last bar than
  max(2, a quarter of the bars); the theory page says "about one in four bars". A reasonable reading of "frequent"; none of
  Dubois' six examples goes beyond it.
- **Rule 7, the cadence (2026-12-17).** With the given melody (2-1) below, the penultimate bar a major sixth; above, a minor
  third; "to vary the endings" also "in relation of a fifth". His three examples (enlarged, C major): B-C over D-C (M6);
  D-C above B-C (m3); E-D-C above C-G-C, i.e. the bass on the dominant leaping up a fourth to the tonic under the second degree.
  Code `tonalCadence`: the leading tone and the second degree both moving by step to the tonic (either way up), or the lower voice
  on the dominant leaping to the tonic under 2-1. Matches; also right when a cantus firmus ends 7-1 (then the counterpoint takes
  2-1). One more case is accepted, see Doubts.
- **Dubois' six complete examples (PDF 14), checked with the rule book (2026-12-17).** Transcribed from the page (clefs read
  from the clef and the key signature, cross-checked by the consonances): C, G, B flat major with the counterpoint above, B flat,
  E flat, A major with it below. First run: example 1 had a `tritoneRelation` error (bars 7-8, B-D over G-F), which Dubois' rule
  does not forbid: fixed (see Corrections). Now none of the six has an error. Scores 60, 84, 100, 80, 72, 84, all from
  suggestions of rules Dubois does not state (see Doubts). The transcriptions are kept outside the project (the book's examples
  are not copied into the code).

### Second species, two voices (PDF 15-16)
- **Rules 1, 2, 3, 7 (2026-12-17).** Source p. 11 (PDF 15), text and examples read. Minims (`species2Rhythm`); the first bar a
  half-bar rest and a minim (he says "must": our editor puts a fixed rest, and `openingRest` is an error), the minim a fifth, octave
  or unison (`tonalOpening`), the last bar an octave or unison (`closingInterval`); the downbeat always consonant
  (`downbeatDissonance`), the weak beat consonant or a passing dissonance (`tonalWeakBeatDissonance`: by step in and out, same
  direction); a unison tolerated on the weak beat (`tonalUnisonInMiddle`, remark). Theory page (both languages) and messages agree.
- **The penultimate bar (2026-12-17).** Dubois gives six formulas (enlarged, C major): with the counterpoint above A-B over D; below
  B-G, G-B, G4-B3, G-B (to a unison), G4-G3, each going to C. All pass `tonalCadence`, which judges the weak beat (the leading tone
  over/under the second degree, or the dominant leaping to the tonic). The downbeat of the bar is not prescribed (formulas, not a rule).
- **Rules 4-5, fifths and octaves at a distance (2026-12-17).** Between real notes they must be separated by two minims; fifths may be
  separated by one when (1) the second is a passing note on the weak beat, (2) both are passing notes, (3) one is diminished, (4) by
  contrary motion on the weak beat. Code `separatedPerfects` (`src/rules/tonal/dubois.ts`): an error when the second comes no more
  than a bar after the first, a fifth saved on the weak beat by contrary motion or a note reached and left by step; an octave never
  saved in minims; a diminished fifth is not a perfect fifth. His four example pairs (A-E/F-C with C passing; the same both passing;
  B-F/C-G; G-D/C-G contrary) checked: no finding. Small difference: "reached and left by step" also accepts a consonant neighbour
  note, Dubois says passing note; to settle with species 3, where the same function serves.
- **Rule 6 (2026-12-17).** The tritone relation F-B natural in minor (D minor, bass F-E-D, top A-B-C#-D) is harmless: our rule only
  looks at V-IV and IV-iii in major, his example has no finding.
- **Footnote on p. 12.** A ninth covered in two leaps is acceptable when one of them is an octave and the line then turns (after a
  falling octave it rises, after a rising one it falls). Our rules agree: `compoundOutline` only looks at sevenths and ninths in the
  same direction, and `leapNotRecovered` asks for the turn after a leap of a fourth or more.
- **Dubois' four complete examples (PDF 16), checked with the rule book (2026-12-17).** Transcribed with a note grid laid over the
  enlarged page (clefs from the clef notch and the key signature, every note cross-checked by the consonance rules): A, D major, the
  given melody in the bass (21 bars, it touches B minor and A major: G#, A#); B, the same melody above, counterpoint in the bass; C, A
  minor, counterpoint above (17 bars); D, E minor, counterpoint in the bass (17 bars). Results: A score 0, B 7, C 0, D 0. Errors found,
  all doubts below: a dissonant neighbour minim (A bar 19, B bar 14), an octave followed by a unison one minim later (A bars 8-9),
  `minorAlterations` (C bar 7, D bars 7 and 16), and `tonalNonDiatonic` for the G# of the modulation to A (A and B; an app exercise
  with that modulation would carry the key section and pass). Suggestions: `voiceSpacing` (all four, 24 in example C alone),
  `sameDownbeatInterval` (A: seven tenths/thirds on downbeats), `leapsInRow`, `leapNotRecovered`, `consecutiveLeaps`.

### Third species, two voices (PDF 17-19)
- **Rules 1, 2, 4, 6, 7, 8, 10 (2026-12-17).** Source pp. 13-14 (PDF 17-18), text and examples read. Crotchets
  (`species3Rhythm`); the first bar a crotchet rest and three crotchets, the first a fifth, octave or unison; the last bar an octave or
  unison. His ten penultimate formulas (C major) all end with the leading tone over/under the second degree, or the dominant leaping
  to the tonic: all pass `tonalCadence`. First crotchet consonant (`downbeatDissonance`); the others consonant, passing or neighbour
  (`tonalWeakBeatDissonance3`). Two chords split two and two, one in the penultimate bar (`chordsInBar`). Unison tolerated except on
  the first crotchet (`tonalUnisonInMiddle3`, error there, remark elsewhere); reached from a minor second "to avoid"
  (`unisonByClash`, S), left that way is fine (no rule); never a neighbour around a unison (`unisonNeighbour`, E). Passing notes and
  the upper neighbour are not altered, the lower neighbour may be (D C# D): `tonalNonDiatonicLine`. Theory page (both languages) and
  messages agree.
- **Rule 9 (2026-12-17).** The "practicable" formula (tenor clef, read with the grid): over E4, C4 G3 C4 B3, then A3 G3 A3 F3 over
  F4. The leap down a fourth and back puts the fifth of the chord in the lower voice (the 6/4 Dubois means), on a weak crotchet and
  as a return to the same note. No rule fires: G3 is a sixth, consonant; the leap is recovered. Nothing to change. (Dubois does not
  say it is wrong on a first crotchet; we have no rule for that, and none is proposed.)
- **Rule 5, fifths and octaves (2026-12-17).** Between real notes four crotchets; by contrary motion one crotchet if the second is
  not on the first beat (octaves too); fifths between foreign notes, or real then foreign, or foreign then a real note that moves by
  step, saved by one to three crotchets; never the second on the first beat, never both in the second half; a diminished fifth with a
  perfect one saved by one to three crotchets, the second not on the first beat. `separatedPerfects` matched all of this except the
  diminished fifth (corrected, see Corrections). His "good" and "to avoid" examples, and the "both in the second half" ones (both
  fifths on the third crotchet of two bars in a row), give the expected findings. This also settles the small difference left open in species 2: Dubois says the real note must "proceed by step before and after, that is, have the character of a passing or neighbour note", so `steppedThrough` accepting a neighbour is right.
- **Dubois' four complete examples (PDF 19), checked with the rule book (2026-12-17).** Transcribed with the grid (fixtures
  `SPECIES3` in `src/rules/fixtures/dubois.ts`, test in `src/rules/dubois.test.ts`): A, F major, counterpoint above (alto clef, 17
  bars; the given melody touches D minor and C major: C#, B natural); B, the same melody above, counterpoint in the bass; C, D minor,
  counterpoint above (soprano clef, 16 bars); D, the same melody in G minor, counterpoint in the bass (tenor clef). No misreading
  turned up (every crotchet is consonant or an ornament). B has no errors. Errors in A, C, D, all doubts below: a fourth filled by
  step through a tritone (A bars 8 and 12, C bar 8), two fifths on beat 4 and the next beat 3 (C bars 4-5), `minorAlterations` (C
  bars 5 and 12; D bars 6, 11, 15). Suggestions: `voiceSpacing` (many in all four), `multipleClimax` (C, D), `leapsInRow`,
  `leapNotRecovered`, `consecutiveLeaps`, `sameDownbeatInterval` (A: four thirds/tenths on downbeats).

### Fourth species, two voices (PDF 20-22)
- **Rules 1, 2, 4 (2026-12-17).** Syncopes, opening rest and perfect consonance, closing octave/unison, the suspensions (4-3,
  7-6, 9-8 above; 2-3 and 9-10 below; 4-5 below with reserve = S; the augmented second in minor), resolution by step down:
  `species4Rhythm`, `openingRest`, `tonalOpening`, `closingInterval`, `tonalSyncopation`, `unusualSuspension`. His examples pass.
- **Rule 3 (2026-12-17).** A consonant syncope may leave by step or by leap: no rule fires on a consonant tied note leaving by leap
  (checked with his rule 11 passages, G4 tied over C4 leaping to C5). "Dissonant preferable": no rule, see the doubts.
- **Rule 5 (2026-12-17).** His fragments: "debole" gives a `separatedOctaves` remark, "ottimo" nothing, "tollerato" a `parallelFifths`
  remark; the 5-6 licence below and the struck downbeat between were corrections (see below).
- **Rule 6 (2026-12-17).** An interruption with a minim is a remark once (`interruptedSyncopation`), more than once a suggestion
  (`unsyncopatedShare`), and a suggestion where a suspension was possible (`missedSuspension`, Dubois' "exhaust every other way").
  The interruption with a half-bar rest cannot be written (the editor allows a rest only at the start, `species4Rhythm` reports it):
  not implemented, minor (he prefers the minim).
- **Rule 7 (2026-12-17).** Species 4 does not include `consecutiveImperfect`: runs of thirds/sixths are not flagged.
- **Rule 8 (2026-12-17).** `duboisRepeatedNote` judges the tied note by its own length (a minim), so a syncopated note struck again
  on the weak half is an error (tested: E5~E5 E5).
- **Rule 9 (2026-12-17).** His "praticabilissimo" (treble clef: G3, then G4~G4 F4~F4 D4~D4 C4 under B4 C5 D5 E5) gives only the 4-5
  below suggestion (bar 2: C5 over G4 resolving to F4), which is his "with reserve". The B-F relation across the syncope is not
  reported: `tritoneRelation` looks at consecutive points only.
- **Rule 11 (2026-12-17).** His two "very good" passages (treble clef: A4~A4 G4~G4 C5 over B3 C4; G4 A4~A4 C5 over C4 F4) give no
  motion finding: with a syncope one voice always holds, so two consecutive points never move in similar motion.
- **Dubois' complete examples (PDF 22), checked with the rule book (2026-12-17).** Transcribed with the grid (fixtures `SPECIES4`,
  test in `src/rules/dubois.test.ts`). A: C major, given melody in the bass, counterpoint above (alto clef, 15 bars). A': Dubois'
  alternative ("Oppure", alto clef) to A, written over bars 1-6 and 10-15 and joining A in bars 7-9; it avoids A's interruption
  of bars 10-11. B: the same melody above (soprano clef), counterpoint below (alto clef). C: D minor (not F major: the melody starts on
  D and the cadence has C#), counterpoint above (alto clef, 14 bars). D: C minor, given melody above in the tenor clef, counterpoint
  in the bass (14 bars). Every example interrupts the syncopation at least once (A bars 10-11; B bars 7-8 and 12-13; C bars 9-10; D
  bars 1-2 and 6-7). Errors: A and A' the F sharp of the passage through G major, D the leading tone leaping down to the dominant
  (both kinds already among the doubts); D also had octaves on two weak halves with a struck downbeat between (correction below).
  B and C have no errors. Scores: A 28, A' 19, B 54, C 57, D 16, see the doubts.

### Fifth species, two voices (PDF 23-25)
- **Rules 1-14 (2026-12-17).** Text and every music example enlarged and read with the grid (rule 8 is two voices on one staff and
  only partly readable). Each example run through the whole species 5 rule book as a fragment (opening, closing and cadence rules
  left out): see the table for what agrees. Rule 6 is a suggestion in our code already (`limpingCrotchets`; the `halfTie` reason in
  the messages is no longer produced). Rule 12: both his examples (C5 D5 E5 | F5 and C5 D5 C5 | B4 over E4 D4) pass. Rule 11: all four
  complete examples end with the suspension onto the leading tone. Rule 14 matches `valueRun` and `floridMonotony` (more than two
  bars). Leaving a quaver pair by a leap stays a suggestion (`eighthStep`, from "quavers must proceed by step"); the message
  `eighthLeapIn` is no longer used by any rule.
- **His four complete examples (PDF 25), checked with the rule book (2026-12-17).** Fixtures `SPECIES5` in
  `src/rules/fixtures/dubois.ts`. A: F major, counterpoint above (soprano clef), 11 bars. B: C major, given melody above in the
  tenor clef, counterpoint in the bass, 11 bars (bar 4 has the octave leap in crotchets of his footnote). C: C major, counterpoint
  above (tenor clef), 15 bars. D: C minor, given melody above (soprano clef), counterpoint in the tenor clef, 15 bars (a B in the
  tenor clef without a sign is B flat: the key signature). Every example shortens suspensions to a crotchet and resolves through a
  variant (A bar 2, B bars 9-10, C bars 4, 6, 13, D bars 5, 12, 13): before the corrections below these were all errors. Errors left:
  A, two fifths at the fourth crotchet of bar 5 and the third of bar 6 ("both in the second half", species 3 doubt); B, an octave
  on the third crotchet of bar 5 and a unison on the weak-half minim of bar 6 by contrary motion (species 2 doubt); D, the raised 7th
  leaving by a leap down to the dominant, twice (rule 3 doubt). C has none. Scores: A 15, B 40, C 78, D 0, see the doubts.

Noted on the way, for the three-voice chapter (PDF 26, first species): the first chord may be complete or incomplete; from three
parts on the top voice need not end on the tonic; the two upper voices may begin and end on a unison, third, fifth or octave.
Our `multiOpening` (tonic chord, only the tonic doubled) and `multiClosing` (outer voices octave/unison) look stricter than this:
to verify there, with his examples.

### First species, three voices (PDF 26-28)
- **Rules 1-10 (2026-12-17).** Text read (OCR and page). Rules 2, 4, 6, 7, 8 agree with the code as it was; rules 3, 5, 9 and 10
  were corrected (see Corrections). The note above on `multiOpening`/`multiClosing` being stricter than rules 2 and 8 does not hold:
  the opening asks only for the tonic triad over the tonic in the bass and the closing any tonic-triad note, as Dubois does.
- **His fifteen complete examples (PDF 27-28), fixtures `THREE_SPECIES1` in `src/rules/fixtures/dubois.ts`, test in
  `src/rules/dubois.test.ts`.** Six "three combinations" (C major cantus in the bass, G major cantus in the middle and on top, D minor
  cantus in the bass and in the middle, A minor cantus on top) and nine combinations on one cantus (C, F, A major cantus in the bass;
  G, B flat, D major cantus in the middle; F, A flat, C major cantus on top). Read with the grid overlay (labelled pitch lines on
  the enlarged page); clefs told by the position of the glyph and the key signature and confirmed by consonance: soprano, alto,
  tenor and bass clefs all occur, the middle staff mostly in the alto clef. Caution for the reading: a note on a ledger line above
  the staff is printed about half a step high; count the ledger lines. After the corrections no errors are left except the notes
  of passing modulations (F sharp, D sharp, B natural, D natural; no key section in the fixtures), as in two voices; every example
  passes (64-100) once those are set aside. The remaining suggestions are melodic (leaps in the bass and inner voices, which Dubois'
  rule 10 and Forty Lessons keep from two parts: "regard all rules for two-part counterpoint"), V-IV twice (rule G3, S), a few
  overlaps and hidden fifths with an inner voice where both voices leap.

### Second species, three voices (PDF 29-30)
- **Rules 1-6 (2026-12-18).** Text read (OCR and page). Rules 1-5 agree with the code; rule 6 was missing (added).
- **His six examples (PDF 29-30), fixtures `THREE_SPECIES2` in `src/rules/fixtures/dubois.ts`, test in `src/rules/dubois.test.ts`.**
  The exercise asks for the cantus firmus twice in each voice with the minims alternating (six combinations); his six examples are
  exactly these, on one cantus firmus (the one of the nine first-species combinations) transposed to C, D, G, D flat, E flat and B
  major, which settled the clefs (soprano, alto, tenor and bass clefs; the B major one has the minims in the tenor clef on the lowest
  staff, and five sharps, not four). Read with a one-staff grid at 600 dpi. Before the corrections three of them had errors
  (`multiCadence` twice, a diminished fifth with the bass) and failed (34, 54, 12). After them: only the notes of passing modulations
  (B flat towards F, C natural towards G, B sharp twice towards C sharp minor) and all pass (68-92). The remaining suggestions are
  melodic (leaps in the semibreve voice and the bass, an octave leap not followed by a turn), overlaps, one wide spacing, and the
  leading tone of G major struck on the downbeat of the penultimate bar and left by a skip (S).

### Third species, three voices (PDF 31-33)
- **Rules 1-2 (2026-12-18).** Text read (OCR and page). Rule 1: the two-voice laws, except rule 2. Rule 2: his four examples (P5 then d5
  on the first beat between the upper parts, "buono"; d5 then P5 a crotchet later off the beat "buono", on the beat "da evitarsi")
  agree with `separatedPerfects` (a diminished then a perfect fifth) and `acceptedTritone`; not made into fixtures.
- **His nine examples, fixtures `THREE_SPECIES3`, test in `src/rules/dubois.test.ts`.** A (F major, cantus firmus in the bass), B (E
  major, in the middle), C (D major, on top), then the complete example: one C minor cantus firmus in the six
  combinations (the fourth in A minor, the sixth in E minor). Clefs read from the C-clef glyph and confirmed by the harmony: the middle
  staff of C minor 2 and 4 and the lowest staff of C minor 5 are in tenor clef. Before the corrections seven had errors and four failed
  (8, 14, 14, 14). After them: only two A sharps in B (towards B major); scores 80-90. The remaining suggestions are melodic (leaps not
  recovered, a repeated figure, a second climax), spacing and overlaps, and two natural sevenths in minor.

### Fourth species, three voices (PDF 37-39)
- **Rules 1-10 (2026-12-18).** Text read (OCR and page) and the examples of rules 2, 3, 6, 8 and 9 read from the page. Rule 2's
  example: the bass C4 held under D5 and F4, then B3 (B D F), then C: the diminished chord comes on the note after the syncope. Rule 3's:
  top D5 to C5 with the bass G down to C ("permesso") where the bass going up would land on the middle voice's C4; the same with the
  middle voice ending elsewhere is "vietato". Rule 6's: G3, E4 and C5 on the weak half (C5 reached from the held D5), C5 held over G2
  and resolved to B4. Rule 9's: B4 over D4 and G3 at the start.
- **His six combinations, fixtures `THREE_SPECIES4`, test in `src/rules/dubois.test.ts`.** One cantus firmus: E flat major in the bass
  (syncopes on top, then in the middle), C minor in the middle (syncopes in the bass), C major in the middle (tenor clef, syncopes on
  top), G major on top (tenor clef at the bottom, syncopes in the middle), E flat major on top (alto clef on top, tenor clef in the middle,
  syncopes in the bass). Clefs from the C-clef glyph and the key signatures (three flats on S6, none on S4, one sharp on S5), confirmed
  by the harmony; uncertain notes zoomed at 600 dpi (S5 bar 9 middle C4, S6 bar 5 bass C4 over the tenor's A flat 3, S6 bars 3 and 9
  middle E flat 3 and A flat 3). Before the corrections three had errors and failed (42, 4, 0). After them: no errors; scores 71-90.
  The remaining suggestions are melodic (leaps, a second climax), spacing, overlaps, the lower 4-5 suspension, the incomplete cadence
  of the second combination; S6 has the bass crossing the tenor in bar 5 (a remark, as in two voices).

### Mixture of minims and crotchets, three voices (PDF 34-36)
- **Rules 1-7 (2026-12-18).** Text read (OCR and page). The "nota di cambio" and arpeggio cases of similar motion in rule 4 are not
  built (no example needs them; they stay errors).
- **His seven examples, fixtures `THREE_MIXED23`, test in `src/rules/dubois.test.ts`.** PDF 35: C major, its own cantus firmus in the
  bass, grand staff. PDF 36: one cantus firmus (G F sharp D E D B A G) transposed to each combination. Clefs from the C-clef glyph,
  measured against the staff lines (soprano, alto or tenor; two middle staves are in the tenor clef and were misread as alto at
  first), confirmed by the harmony; uncertain notes zoomed at 600 dpi. Before the corrections all failed (scores 0-62). After them: no
  errors; scores 72-92. Tests of rule 4: a second struck by similar motion, or not passing, is still an error; a tie elsewhere than into
  the penultimate bar is a rhythm error.

### Mixture of minims and syncopes, three voices (PDF 40-41)
- **Rules 1-4 and the footnote (2026-12-18).** Text read (OCR and page). The direct fifth between the two lower parts (footnote) is
  tolerated in the mixtures with syncopes; no example needs it, a changed one tests it.
- **His seven examples, fixtures `THREE_MIXED24`, test in `src/rules/dubois.test.ts`.** PDF 40: C major, cantus firmus in the middle.
  PDF 41: one cantus firmus (A E F sharp D C sharp D B A) transposed to six combinations. In each the second moving part enters a bar
  late (a whole-bar rest). Clefs measured and confirmed by the final chord and the suspensions (the middle staves of combinations 1, 5 and
  6 were first misread). Before the corrections: rhythm errors (the late entry), then separated octaves made with a held syncope. After
  them: no errors; scores 76-98. Tests: one part may enter late, not both; octaves with a held syncope are free, with its struck note
  they are errors.

### Mixture of crotchets and syncopes, three voices (PDF 42-43)
- **Rules 1-3 and the two footnotes (2026-12-18).** Text read (OCR and page).
- **His eight examples, fixtures `THREE_MIXED34`, test in `src/rules/dubois.test.ts`.** PDF 42: A flat major (cantus firmus on top,
  syncopes in the bass) and C major (cantus firmus on top, crotchets in the bass). PDF 43: one cantus firmus (D F E A F G E D, and C E
  flat D G E flat F D C) in six combinations. Clefs from the harmony (the middle staves are tenor in combinations 1 and 3, alto in the
  others); one note first misread (combination 1, bar 7: G4 on the ledger line, not A4). Before the corrections all failed (scores 0-45).
  After them: no errors; scores 64-91. Tests: each passes; a unison struck by the crotchets off the downbeat is a remark; rule 2 on a
  changed example (see the test).

### Fifth species, three voices (PDF 44-47)
- **Rules 1-9 (2026-12-19).** Text read (OCR and page).
- **His nineteen examples, fixtures `THREE_SPECIES5`, test in `src/rules/dubois.test.ts`.** Read from the scans with the harmony as the
  check (slanted minim heads often read a step high: G5 for A5 in the F major example, bar 2; F5 for G5 in bar 5). Open: G major (PDF 45,
  first manner) has a D sharp and a tritone relation of its passing modulation to E minor; F major (second manner) a B natural and a C
  sharp of its passages. Set aside, every example passes (scores 60-96). Tests: each example; rules 6 and 8 and rule 6 of the mixtures on
  changed examples; the late entry; four sixths between the semibreve parts.

### Mixtures of the fifth species, three voices (PDF 47)
- **The paragraph (2026-12-19).** Text read: two combinations, no example, no new rule. Check: a florid line may be written in minims or
  crotchets, so his 22 mixtures of PDF 34-43 with the minim part (or the crotchet part) read as a florid part are such mixtures with his
  notes. Test in `src/rules/dubois.test.ts` ("mixtures of the fifth species"): all 22 have no errors. They are not required to pass (one is
  at 56): a florid line of one value all along draws the florid suggestions, which is right.
## Corrections
- **Reread of the written rules, PDF 7-62 (2026-12-22).** The text of every finished chapter compared again with this log and the code.
  Missing or wrong: (1) the opening of the species voice (three voices, second species, rules 5 and 6: "the part that characterises the
  species, or in this case the part in minims") was asked only of the minims; the crotchets and the florid part obey it in all his
  examples, and only the syncopes are freed (PDF 38, rule 9): `speciesStart` now covers species 3 and 5 (E). His one exception, a third
  in the crotchets against syncopes (PDF 42, note 1, "quite exceptionally"), is a remark. (2) No more than three thirds or sixths
  between two florid parts (PDF 44, rule 2): `floridImperfects`, E; a remark from four voices (PDF 49, note 1). No example has more than
  three. (3) The octave leap in crotchets and back, "only with much discretion" (PDF 25, note 1): new `octaveReturn`, S; his examples
  have two. (4) A diminished fifth, then a perfect one on a first beat, was an error in minims too; the first-beat ban belongs to the
  third species (`separatedPerfects`). Left out on purpose: interrupting the syncopes with a half-bar rest (PDF 21, rule 6; he prefers the
  minim) and two minims in a semibreve part (PDF 54, rule 2; the owner agreed). Everything else matches.
- **Four voices, mixtures and fifth species (2026-12-22).** Fixtures `FOUR_MIXED` (PDF 58) and `FOUR_SPECIES5` (PDF 59-62). What his examples
  asked for, all with four voices only (`src/rules/tonal/multiSpecies.ts`): (1) `crotchetsApart`, his rule 3, read as at least two crotchets
  between the two intervals; (2) fifths and octaves around a suspension are free when the chord changes between them; (3) `heldIntoPerfect`:
  a tied florid note struck against another interval does not make a fifth on the next first beat (not between the outer voices);
  (4) `bassTouchesFifth`: the bass touching the fifth of its chord on an off-beat crotchet and coming back is no 6/4; (5) `floridSixFour`:
  the cadential 6/4 of the fourth species in a florid line; (6) `diminishedTritone`: the diminished 6 chord of the first beat lasts
  through the bar, a syncope falling a step left out; (7) the seventh chord on a first beat with a held note falling a step; (8) no
  direct motion into a note after a rest; (9) the tolerated final octave and the tied syncope into the penultimate bar reach the florid
  mixtures; (10) a unison of two moving voices off the first beat is a suggestion up to a minim; (11) the suggestions on leaps are remarks
  for every moving voice but the soprano, as already for the semibreve voices. Rhythm: `floridSemibreves` (three florid parts: not all at
  once, never twice running in one part; it may be tied onward), `lateEntry` over two bars. Limits tested in `dubois.test.ts`.
- **Owner's decisions after phone tests (2026-12-19).** (1) Fourth species (tonal, two and more voices): every interrupted syncopation is a
  suggestion (it was a remark), and missing more than half of the possible ties is the error `unsyncopatedShare` (it was a suggestion above a
  sixth): an exercise of untied minims scored 96 as a fourth species. Dubois (PDF 21, rule 6): interrupt "raramente", after "aver esauriti
  tutti i mezzi"; his examples miss at most 2 ties in 12, so they get at most two suggestions. (2) Fifth species: `valueRun` is charged in
  every bar past the second of a run of one value (it was one suggestion per run), so a florid line of crotchets only costs as it should.
  Dubois' examples are unchanged (no errors, all pass).
- **Owner's decision, fifth species variety (2026-12-19).** A random line of crotchets still passed. Rule 14 ("non impiegare gli stessi
  valori e gli stessi disegni durante più di due battute") is now an error, `floridMonotony` (`monotonousRhythm`, error): the identical bar
  figure a third time in a row, ties and rests part of the figure, the first and last bars left out. Making the prevailing value
  (`valueRun`) an error instead broke two of Dubois' three-voice florid examples (E flat major first manner and G major third manner, bars
  6-8: three bars of minims), but in both a tie changes the figure, so the identical-figure reading keeps them clean. Rule 1 ("una
  mescolanza delle specie precedenti") adds a second error, `valueRun` with reason `mixture`: the bars past the second of runs of one
  value are more than half of the bars (all but the last). `valueRun` per bar stays a suggestion, with the advice to change value in the
  middle of a bar. Both apply to two voices, more voices and the canon's leader (`canon/lines.ts`; one fixed "?" canon example was
  rewritten). Dubois' examples: no errors; the synthetic PDF 47 tests (lines of one value read as florid) leave the two variety rules out.
- **Syncope bars in `valueRun` (owner, 2026-12-20).** A bar of minims that begins with a tied note is a kind of its own (fourth
  species), so it does not add to a run of struck minims; a run of such bars is still charged. Our reading of rule 1, not stated
  by Dubois for this case.
- **Four voices, fourth species (2026-12-22).** Ten examples (PDF 54-56), eight in `FOUR_SPECIES4`: no errors, scores 62-92. Rules of the
  chapter: 1 (complete the chords, incomplete only to avoid a serious error): incomplete chords are suggestions, in the cadence as in three
  voices; 3 (the diminished triad from a syncope in the bass): already `syncopeLicence`; 4 (the other rules stay). Rule 2 ("in difficult
  cases" a voice in semibreves may write two minims in a bar) is **not built**: the exercise model and the editor give a semibreve voice
  one note per bar, and the solver offers no cantus firmus that needs it. The two examples that use it, for later: PDF 54, B flat major,
  tenor cantus: S `D5 D5 G5 F5 G5 Eb5 D5 G5 C5 D5 F5 F4`, A `F4 G4 G4 A4 Bb4 Bb4 (A4 Bb4) G4 (G4 C5) Bb4 F4 D4`, T `Bb3 D4 Eb4 F4 D4 G4
  F4 D4 Eb4 D4 C4 Bb3`, B `R Bb3~ Bb3 G3~ G3 Eb3~ Eb3 D3 G2 G3~ G3 C3~ C3 Bb2~ Bb2 Bb3~ Bb3 A3 Bb3 Bb2~ Bb2 A2 Bb2`; PDF 56, C minor,
  soprano cantus: S `C5 G5 F5 D5 Eb5 C5 D5 C5 B4 C5`, A `G4 Eb4 F4 Bb4 C5 Ab4 G4 C4 D4 Eb4`, T `Eb4 G3 Bb3 D4 C4 Eb4 D4 Eb4 (F4 G4) G3`,
  B `R C3~ C3 Eb3~ Eb3 D3 Bb2 Bb3~ Bb3 Ab3~ Ab3 C4~ C4 Bb3~ Bb3 Ab3~ Ab3 G3 C3`. Corrections: (1) the same two notes with an octave leap in
  both voices (B2-F sharp 5, then B3-F sharp 4, D major, bars 4-5) are no second fifth (`antiparallelPerfects`, every species). (2) The
  last minim of the penultimate bar after a consonant tie may be a dissonant passing or neighbour note (G held, F, E flat over G B D; A
  held, B, A over C sharp E): four voices, that bar only (`afterConsonantTie`). (3) A tied note an augmented fifth from another upper voice,
  a sixth over the bass, falling a step (F under C sharp over A, then E; D minor). (4) Two voices repeating their note under the cadential
  six-four (D and D under G-F sharp, G major). (3) and (4) with four voices only. (5) Found by a probe, not by an example: where the
  syncopation is interrupted the second minim may pass by step (theory page, and the second species), but with three and four voices the
  chord rule called it a dissonance (`passingWhereInterrupted`). (6) Found by a test, in species 2-5 and the mixtures: a note repeated
  by two semibreve voices was not reported when the moving voice's chord note repeated too, because the whole finding was dropped
  (`withoutOwnLines`); it is an error now, as the rule says.
- **Four voices, third species (2026-12-22).** Seven examples (PDF 52-53, `FOUR_SPECIES3`; the chapter has no rule of its own: "the rules of
  the same species in three parts stay in force"). Four passed at once (scores 68-87); five errors in the other three, now gone (final
  scores 68-95). (1) V to ii 6 is no V-IV: B flat major, bars 5-6, A over F, then G and C over E flat. `tritoneRelation` asks that no other
  voice has the second degree (`secondDegreeWith`), in every species with three or four voices; settled for two voices already (B-D over
  G-F). (2) An octave leap on a held note after the octave was reached properly is not a second octave: F major, bars 7-8, G over G, D4 by
  contrary motion, then D5 over the same D3 (`separatedPerfects`, not on a first beat). (3) Fifths by contrary motion with crotchets
  between, also on a first beat and on two third crotchets: B flat major with the tenor in crotchets, bars 3-5, soprano and tenor three
  times. Accepted with four voices, crotchets, not between the outer voices (`contraryCrotchets`); his mixture rule (PDF 34) says the same.
  Three voices keep the two-voice rule. (4) `repeatedFigure` in crotchets: two or three notes taken up again over the barline are free, as
  rule 22 says ("from one bar to the next the monotony disappears") and as he writes (E F G E | F G, bars 2-3); a whole bar repeated stays
  a suggestion (his monotonous example repeats bar-long figures). In minims the general ban stays, also for syncopes: none of his fourth-
  and fifth-species examples in two voices repeats a figure at once. Theory: the line on repeated figures reworded, and removed from the two
  first-species pages (the rule never applied to semibreves, S1-4).
- **Four voices, first and second species (2026-12-19).** (1) A dissonance "with the bass" is judged against the lowest sounding note:
  in PDF 51 (A minor, cantus firmus on top, bar 9) the tenor F lies under the bass A, and the soprano's D is a sixth over it, not a fourth
  (`againstBass` in `multivoice.ts`, `crossedBelow` in `multiSpecies.ts` for the pair rules). (2) The tolerated final octave between the
  outer voices (`finalOctaveTolerated`) holds in any species but the third and any number of voices, when the cantus firmus is on top and
  moves by step and the bass's other octave would make a unison with another voice's last note (PDF 51, the same example: B-A over E-A,
  the tenor on A). Also in this chapter so far: inner crossing a remark with four voices, the bass leap rules remarks with four voices,
  perfect intervals up to half of the middle chords with four voices, an overlap out of a unison not reported, III+ in minor accepted with
  stepwise notes (PDF 51 note 2). (3) With four voices the leap-pattern suggestions (`leapNotRecovered`, `consecutiveLeaps`,
  `leapsInRow`) are remarks for every voice but the soprano (`bassLeapsLoosened` in `multivoice.ts`; it was the bass only): Dubois'
  inner voices leap five or six times in a row and his last A minor example scored 59 with them; Fux p. 139 (more voices, rules less
  rigorous) and Kennan (the inner voice is less prominent) agree. Theory pages: a remark on the five tonal three/four-voice pages
  (both languages). Fixtures `FOUR_SPECIES1` (2) and `FOUR_SPECIES2` (12) in `fixtures/dubois.ts`, tests in `dubois.test.ts`: no
  errors but the F sharp of a passing modulation towards G (C major, alto), all pass (scores 60-80; 46 for that one with the note).
- **Three voices, mixtures with syncopes (2026-12-18).** (1) A late entry: the second moving part may rest through the first bar (his
  minims-and-syncopes examples), `lateEntry` in `tonalMixedRhythm`; not both moving parts. (2) A fifth or octave made with the held note
  of a syncope does not make separated fifths or octaves with another one (the struck note counts). (3) The chords at the semibreve paired
  notes that do not sound together (a crotchet part's downbeat with a syncope part's weak half): a dissonance between two moving voices is
  now judged only by the pair rules, by time (`mixedChordFindings`). (4) A suspension's preparation is the point where the held note was
  struck, not the point just before the bar line, where a crotchet may pass by it (`canonDissonance`, also in the canon). (5) The seventh
  chord and its first and third inversions (minims and syncopes, rule 3): accepted for notes struck together by the two moving voices
  (`seventhChordAt`) and as the cadence chord, three of its notes with the leading tone and the seventh (`seventhCadence`). (6) The minor
  sixth of the crotchet part across the bar line while the syncope part holds the chord (third species, rule 3: "for as long as the same
  chord lasts"). (7) A unison struck by the crotchet part off the downbeat is a remark, as in the third species (rule 7), also when left
  by leap (`crotchetUnison`). (8) Two chords, two and two, in the penultimate bar when a syncope is tied into it (its resolution changes
  the chord). (9) Crotchets and syncopes, rule 2; the direct fifth between the two lower parts (footnote of the minims and syncopes).
  (10) A tied note was counted as a change of chord between separated fifths or octaves (the minims-and-crotchets licence), which
  excused nearly every separated fifth in a mixture with syncopes; a tied note no longer counts.
  (11) In `mixtureLicence` the "slower" of two moving voices was the lower species number, so a syncope part (species 4) counted as
  faster than crotchets; it is now the one with longer notes. The licences of the minims-and-crotchets mixture apply to every mixture
  without a florid voice.
- **Three voices, mixture of minims and crotchets (2026-12-18).** Between the two moving voices the canon pair rules flagged every
  second or seventh struck together; Dubois' rule 4 allows a dissonance struck by contrary motion with the faster part moving by step,
  or between two passing notes, and the minim part's entry (rule 7). The separated fifths and octaves with a change of chord between
  them (another moving voice striking a note in between) and fifths by contrary motion between strong beats of inner parts (rule 2) are
  no longer errors. All this only when every moving voice is in species 2 or 3 (`mixtureLicence` in `rules/tonal/multiSpecies.ts`).
- **Three and four voices, second species: the tie into the penultimate bar (2026-12-18).** His mixtures tie the minim part from the
  weak half of the third-last bar into the penultimate bar (two of the six combinations), as two-voice species 2 does with the
  counterpoint above. Now allowed in any voice in species 2 with three and four voices (a remark, `penultimateTie`); the tied downbeat
  is judged as a suspension (`tonalDownbeat2`).
- **Three voices, fourth species: the diminished fifth and the syncope (2026-12-18).** Rule 2 (PDF 37) in his examples: S6 bar 3, the
  bass D3 held under A flat 4 (a diminished twelfth, and a second with E flat 3), then C3; S6 bar 9, E flat 3 held under A flat 3 and F4,
  then D3 (D F A flat, the cadence chord, then E flat); S5 bar 9, D4 held over F sharp 3, then C4 (F sharp A C), then B3. They were
  `syncopation` (type, resolution), `weakBeatDissonance`, the chord `dissonance` with the bass and `multiCadence` (not dominant) errors.
  Now, in species 4: a tied note a diminished fifth from another voice is accepted when it falls a step to a consonance with it; the note
  after the syncope (a step down from the tied note, going on by step) may make a diminished triad, also as the cadence chord (the
  leading-tone triad in root position). Test: the same bar 9 with the E flat struck instead of tied is an error.
- **Three voices, fourth species: a tied tritone between two upper voices (2026-12-18).** S5 bar 3: F sharp 4 held against the cantus C5
  over A3, the diminished 6 chord, was a `syncopation` of the wrong type. The tritone of that chord is a consonance between upper voices
  (as in species 2 and 3), so the held note is too (`upperDissonanceAccepted`, now also for `syncopation`).
- **Three voices, fourth species: an incomplete cadence chord over the syncope (2026-12-18).** S2 ends with E flat 4 held over F3 and
  resolved to D4, F5 on top: F D F, no fourth degree. The three-voice rule 2 (PDF 26) asks for a complete penultimate chord; his own
  fourth species shows the syncope excusing it. Now a suggestion when the voice in syncopes enters the penultimate bar tied
  (`syncopeCadence`), with its own message.
- **Three voices, fourth species: rules 3, 6, 7 and 8 (2026-12-18).** Not used by the six combinations; built from the text and the rule
  examples: the direct octave of rule 3 (only with the cantus firmus on top, the syncopes in the second voice, the top moving by step and
  the bass's contrary choice in unison with the middle voice's last note), the cadential 6/4 of rule 6 (accepted only in that form),
  rule 7 (S, more than three thirds in a row in the semibreve voices when they are not the outer pair, which the outer-voice rule already
  counts) and rule 8 (S). Tests from his examples for rules 3, 6 and 9, own cases for rule 8.
- **Three voices, second species: the penultimate chord (2026-12-18).** The chord of a bar takes the moving voice's downbeat, but
  in the penultimate bar its last note (the cadence note). Dubois writes the chord over both minims: a leading-tone chord with the
  third on the downbeat and the bass doubled on the weak half (C major, F4 D4 over D3 and B4), a dominant with the third on the
  downbeat (G major, F#4 A4 over D3 and A3), a V6 with a passing seventh on the weak half (E flat, B flat 3 A flat 3 over D3 and F4).
  The weak-half reading made them incomplete or dissonant cadences (errors). Three-voice rule 2 asks the penultimate chord to be
  complete, and a chord made by two minims is complete. The chord rules now read the penultimate bar on each note the moving voice
  strikes there and keep the reading with the fewest errors, then the fewest suggestions (`bestReading`, species 2-5 and mixtures).
  The real lines are still judged by the pair rules (the passing seventh by the weak-beat rule).
- **Three voices, second species: perfect intervals between the outer voices (2026-12-18).** When the moving voice is an outer
  voice, the outer pair counted the perfect downbeats with the two-voice share (a quarter); the chord rule uses the three-voice share
  (a third, measured on his first-species examples). His B major example has four in thirteen. The outer-pair rule now takes the
  three-voice share (`perfectInMiddleOn(select, share)`), species 2-5.
- **Three voices, second species rule 6 (2026-12-18).** "When the counterpoint is in the bass, the part immediately above must begin
  with the tonic": no rule had it (the comment said the cantus firmus always does, but the voice above may be a written voice).
  Added to `speciesStart` (error, `reason: 'tonic'`), with messages in both languages and a test.
- **Three voices, rule 5, the outer voices (2026-12-17).** Dubois' D major example (nine combinations, bars 9-10) reaches an octave
  between soprano and bass by similar motion while the cantus firmus in the alto sounds above the soprano. Rule 5 speaks of the
  outer parts, and there the soprano is not one: the hidden fifth/octave error now asks that the two voices be the highest and the
  lowest notes of the chord reached (`outerAt` in `src/rules/tonal/multivoice.ts`; on a unison the voice written outside counts,
  so a leading tone rising to a unison with the top voice is not taken for the outer part). Otherwise the inner-voice rule applies.
- **Three voices, rule 5, the octave leap (2026-12-17).** His A flat example (bars 8-9) has the bass leap F4-F3 under D flat-C, a
  fifth reached "by similar motion" between the outer voices. A leap of one octave keeps the note: it is treated as oblique motion,
  so it makes no hidden fifth or octave (`octaveLeap`, `hiddenMotion` in `src/rules/tonal/dubois.ts`; tonal species in two voices
  too). Parallel fifths and octaves are not affected.
- **Three voices, rule 3 (2026-12-17).** `tonalFifthDoubled` called the third of a 6 chord its "fifth" and flagged it doubled;
  Dubois allows doubling the third or the bass of a 6 chord. Now root-position chords only.
- **Three voices, rule 9, spacing (2026-12-17).** Outer voices: was a suggestion at every chord beyond two octaves; his examples
  reach a seventeenth often, a nineteenth twice and a twentieth once. Now one suggestion per exercise beyond a seventeenth (the
  two-voice limit, S1-2). Neighbouring upper voices: was a suggestion at every chord beyond an octave; his examples go beyond it
  once or twice each, up to a thirteenth, and Forty Lessons allows "a tenth for a chord or two". Now one suggestion per exercise
  when more than two chords are beyond an octave, or one beyond a thirteenth. The solver still keeps the outer voices within two
  octaves (`OUTER_MAX`). Messages and theory pages (both languages) changed.
- **Three voices, rule 10, thirds and sixths (2026-12-17).** "More than three thirds or sixths in a row" was checked between every
  pair; his examples have four and five thirds between an inner voice and the bass (C, G, A flat). Rule 10 refers to the two-voice
  rule, which is the outer pair; now only there. Theory pages changed.
- **Three voices, perfect intervals in the middle (2026-12-17).** The two-voice limit (a quarter of the bars) flagged four of his
  examples (three in ten chords, four in thirteen): in three parts the third of the chord is often in the middle voice. Now more
  than a third of the chords. Theory page changed.
- **One gesture, one finding (2026-12-17).** A leap of a fourth or more followed by a leap in the same direction gave both
  `leapNotRecovered` and `consecutiveLeaps` on the same three notes, charged twice. `tonalLeapNotRecovered` now leaves that case to
  `consecutiveLeaps` (every tonal species; Fux's rules unchanged).
- **Rule 8, wording (2026-12-17).** The modulation help said "in major the neighbouring keys are the dominant, the subdominant
  and the relative minor", as if there were only three: it now says that Dubois allows the related keys and which of them the
  cantus firmus goes to (both languages).
- **Rule 6, crossing (2026-12-17).** New suggestion `crossedPerfects` (`tonalCrossedPerfects` in `src/rules/tonal/multivoice.ts`):
  in three/four voices, the highest and lowest sounding notes of two neighbouring chords make the same perfect interval in
  similar motion, through a different pair of voices (Dubois' example: the alto crossed above the soprano makes an octave with
  the bass, then the soprano does). Class S because Dubois says "avoid". Used in first species, species 2-5 (kept by `CHORD_KEEP`),
  mixed species and the canon's chords (`src/rules/canon/chords.ts`). Messages (both languages), theory line on the five tonal
  three/four-voice pages and the canon page, tests in `multivoice.test.ts`. Not in two voices: crossing two voices cannot make it.
- **Rule 7, message (2026-12-17).** A hidden fifth/octave with an inner voice is a suggestion (when neither voice moves by step),
  but its message said "a fifth is not reached by similar motion". It now has its own wording (`params.inner`, both languages).
- **Rule 22, immediate repeat (2026-12-17).** Dubois (p. 8, PDF 12) forbids the same design twice in crotchets *in the same
  bar*; across the barline his own examples are marked good. Our rule ignored barlines and flagged e.g. F E | F E. Fixed in
  `repeatedFigure` (`src/rules/tonal/dubois.ts`), test in `src/rules/tonal/species3.test.ts`, theory text (both languages) and
  `docs/dubois-rules-sheet.md`.
- **Rule 2, wording (2026-12-17).** The theory pages said "leaps must not exceed the perfect fifth, except the minor sixth and
  the octave", which does not exclude augmented/diminished intervals (a tritone, an augmented second, a diminished fourth read as
  allowed), and the message listed "seconds, thirds" without "major or minor". Rewritten in both languages: the 10 tonal species
  pages and the canon page (`src/app/theory/content.italian.ts`, `content.en.ts`), the `forbiddenLeap` message
  (`src/rules/messages.it.ts`, `messages.en.ts`).
- **Rule 3, wording (2026-12-17).** Five theory pages (species 1, 2, 4 in two voices; species 2, 4 in three/four voices)
  mentioned the chromatic lower neighbour, which cannot occur in minims or semibreves: removed. The other pages (species 3, 5,
  canon) now say "in crotchets (D C# D)" instead of "a short lower neighbour". The `tonalNonDiatonic` message said that the raised
  leading tone is allowed "only just before the final note": that is the cantus firmus rule; in the counterpoint it may be used
  wherever it rises to the tonic. The message now has two versions (`params.cantus` set by `src/rules/tonal/cantusFirmus.ts`).
  Both languages.

- **Rule 12, augmented outline (2026-12-17).** Our rule judged a whole run in one direction by its two ends, so it flagged
  one of Dubois' "good" examples (G# E D C in semibreves: the fourth G#-D goes on down by step; the run's ends make a fifth).
  It now judges the first note where the outline from the start of the run becomes an augmented fourth or fifth, and whether the
  line goes on from there (`augmentedOutline`, `src/rules/tonal/dubois.ts`). Theory line (both languages, 10 tonal pages and the
  canon) now gives the exception: "unless the line then goes on up a semitone (rising) or down a step (falling)".

- **Rule 21, coverage and wording (2026-12-17).** The rule was missing in species 4 (two voices and the species 4 kit for more
  voices: a weak half in a bar without a tie may be a passing minim) and in the canon (new `canonMinorSecondClash` in
  `src/rules/canon/dissonance.ts`: a minim struck off the downbeat against a held note, in `canonRules` and every pair of the
  multi-voice canon). The message said "passing note" only and did not mention the ninth; the theory line ("a dissonant minim a
  semitone from the other voice") now reads "a passing or neighbour minim a minor second from a note of the other voice (a ninth
  apart is fine; in crotchets it is acceptable)", on species 2, 5, the multi-voice 2 and 5 pages, a version on the species 4
  pages ("in bars without a tie"), and the canon page. Both languages.
- **Rule 23, the note after the barline (2026-12-17).** `thirdAcrossBar` required the note after the barline to be a crotchet too,
  so a third into a longer note (e.g. into the last bar, as in Dubois' own examples) was missed; now only the crotchet before the
  barline matters. The canon did not check the rule at all: added to its line rules (`src/rules/canon/lines.ts`). Theory line made
  clearer, with an example (both languages, the four pages and the canon page).

- **Rule 4, V-IV narrowed (2026-12-17, found with Dubois' first-species examples).** Our rule called any upper leading tone
  over a bass falling 5-4 a false relation unless it rose to the tonic, so B-D over G-F (Dubois' own example 1, bars 7-8) was
  an error. Dubois' "forbidden" example has the leading tone going to the IV chord without rising (B-A over G-F); his allowed one
  rises B-C. In B-D over G-F the D is not a note of IV: the second chord is a V7/vii, no V-IV. Now the rule fires only when the
  upper voice lands on the 4th or 6th degree (a note of IV that is not the tonic) and the leading tone did not rise to
  the tonic (`tritoneRelationOf`, `src/rules/tonal/dubois.ts`). Message and theory line (9 pages, both languages) now say "going
  from the V chord to the IV chord". Test added (`species1.test.ts`: B-D over G-F passes).

- **Third species rule 5, a diminished fifth then a perfect one (2026-12-17).** Dubois: saved by one to three crotchets, but the
  perfect one must not fall on the first beat; his "bad" example (G4 F4 E4 D4 over B3, then E4 over A3: B-F on the second crotchet,
  A-E on the next downbeat) was not reported, because a diminished fifth is not a perfect fifth for the rule and the two are not
  neighbours. `separatedPerfects` now gives `separatedFifths` (error) when a perfect fifth on a first beat follows a diminished one
  within a bar (`params.diminished`, own message, both languages); off the first beat it stays saved. Tests in `species3.test.ts`
  (his "bad" and "good" examples). Theory line of the species 3 pages (two and more voices, both languages) rewritten: the octave
  is saved only by contrary motion (the old wording let it be saved by a passing note too, which the code never did, nor Dubois),
  and the diminished-fifth case is added.

- **Fourth species rule 5, the 5-6 licence below (2026-12-17).** Dubois marks "good" a chain of syncopes in the lower voice
  making 5-6, 5-6 (tenor clef: E3 F3~F3 G3~G3 A3~A3 F3 under C4 D4 E4 F4): "the sense of two chords, the impression of fifths
  vanishes". `perfectsOnWeakHalves` reported two parallel fifths. Now no finding when the counterpoint is the lower voice and the
  downbeat between the two weak-half fifths is a tied sixth. Test in `species4.test.ts`.
- **Fourth species rule 10, fifths and octaves hidden by a suspension (2026-12-17).** Dubois: "remove the syncope" to see whether
  the harmony is correct; his example is good with unbroken syncopes and bad when they are interrupted (C5 struck over C4, then
  E5 suspended over D4 resolving to D5: C-C then D-D). We had no rule for it. New error `perfectsBehindSuspension`
  (`src/rules/tonal/species4.ts`, also in the solver prefix and the species 4 pair rules of three/four voices): after a struck
  downbeat, the next bar's dissonant suspension stands for its resolution; the same perfect interval by similar motion is
  `separatedFifths`/`separatedOctaves` with `params.suspension` (own messages, both languages). Tests with his two versions.
  Theory pages updated with the rest of species 4 (see the next entry).
- **Fourth species, theory pages (2026-12-17).** The line "no fifths or octaves on the second beat of two neighbouring bars" now
  gives the 5-6 exception with the syncopated voice below, and a new line states rule 10 (remove the syncopes: no fifths or octaves
  may remain). Two-voice and three/four-voice species 4 pages, both languages.
- **Fourth species rule 5 against rule 10, a struck downbeat between (2026-12-17, found with Dubois' example D).** In D, bars 1-2,
  C3 under C4 on the weak half, then Ab2 struck under F4, then F2 under F4: `perfectsOnWeakHalves` reported parallel octaves. Rule
  5 forbids weak-half perfects because they are consecutive once the syncope is removed; rule 10 says this test is for fifths and
  octaves "not separated by a foreign chord", and a struck downbeat is such a chord. The rule now looks only at weak halves with a
  tied downbeat between. Test in `species4.test.ts` (his bars, and the same with the tie kept, still an error).
- **Fifth species rule 7, the resolution and its variants (2026-12-17).** Dubois: the resolution falls on the second half of the
  bar, with or without a variant before it; he lists the variants over one suspension: a crotchet above (E), two quavers (E D), a
  crotchet below (B), a leap down (G), two quavers down (C B), and, over another chord, two quavers (B A) and a dissonant crotchet (A
  over G). Our `tonalSuspension5` accepted only one consonant crotchet before the resolution, so the quaver variants, the leap and
  the dissonant variant were errors. Now the note that begins the second half must be a step down from the suspension and
  consonant; the notes before it are free (`exemptDecorations` removes them from the weak-dissonance, fifths/octaves, leap and outline
  rules). Touching the resolution on the second crotchet and then leaving it stays an error (`lateResolution`, his "never diminish
  the value"); touching it and striking it again on the second half ("little used") is a remark (it was an error, plus a repeated-
  note error, which is now dropped for that case). Tests in `species5.test.ts` with all his variants and his bad example.
- **Fifth species rule 7 bis (2026-12-17).** A syncopated minor seventh above the bass may resolve only on the next downbeat if the
  rest of its bar is decorated above it. It was an error; it is now the remark `delayedSuspension` (minor seventh, counterpoint above,
  every note of the bar at or above the held note, resolution by step down to a consonance on the next downbeat). His three
  examples pass; a major seventh or a decoration below stays an error. In three and four voices the pair rules apply it to the upper
  voice of any pair (Dubois speaks of the bass): see the doubts.
- **Fifth species rule 4, fifths and octaves of the variants (2026-12-17).** His two examples (G4~ | G4 A4-G4 F4 over C4 D4; C5~ |
  C5 D5-C5 B4) gave parallel fifths and octaves. The variant notes of a suspension no longer count for these rules.
- **Fifth species rule 2, four quavers (2026-12-17).** Four quavers split two and two (second and fourth crotchet) are
  "admissible"; the rhythm rule made them an error. Now accepted, with the suggestion `manyQuavers` (more than two quavers in a bar,
  "as far as possible" not). Four in a row stay a rhythm error. The editor offers the split bar too.
- **Fifth species rule 6 and the variants (2026-12-17).** `limpingCrotchets` flagged Dubois' own variants (a suspended crotchet, a
  variant crotchet, a minim). His "graceless" examples begin the bar with two struck crotchets; the rule now ignores a first crotchet
  tied over from the bar before (tonal setting and canon; Fux unchanged).
- **Fifth species, theory pages (2026-12-17).** Two-voice and three/four-voice florid pages, both languages: the suspension line
  states the resolution on the second half and the free variants; "resolve on the third crotchet, not the second" became "do not
  resolve on the second crotchet and then leave the resolution"; fifths/octaves of the variants do not count; the quaver lines and
  the limping-crotchet line follow the corrections; two new remarks (the little-used resolution, rule 7 bis).

- **Third species, three voices: the cadence chord over the bar (2026-12-18).** In A (F major) the penultimate bar has G and G over the
  cantus firmus G and the crotchets B flat C D E: the leading-tone chord G B flat E is made by the bar, by no single note, and
  `multiCadence` reported it incomplete (also C minor 1: D, D and F G A B). Now the cadence is complete when the semibreves and the
  moving notes consonant with the bass in that bar hold its degrees (`withBarCadence`, also mixed species); a moving bass still gives
  one chord note. Test: the same bar without B flat and E is an error.
- **Fifths repeated by an octave leap (2026-12-18).** C, bar 9: the bass A3 A2 under the held E5 counted as two separated fifths. The
  same pitch classes in both voices are now the same fifth (oblique motion), in every species.
- **A passing fifth, then a fifth by leap, in three voices (2026-12-18).** C, bars 2-3: A3 (passing, beat 4) against E4, then B3, then G3
  (by leap, beat 2) against D4. In two voices Dubois avoids it (PDF 18, the real note must move by step); in three voices he writes it.
  Fux p. 86 (more parts freer), Kennan p. 47-48 (fifths at different places of the bar good), Knapik p. 24 (fine over a change of
  chord): saved in three and four voices when the first fifth is on a passing or neighbour note and the second off the first beat, not
  both on the third crotchet (`foreignThenOffBeat`). Two voices unchanged. Test with the first note reached by leap: still an error.
- **Unison and octave by oblique motion (2026-12-18).** C minor 3: the bass C4 C3 under the held C4 was `unisonOctaveExchange`. Rule 6
  (PDF 8) speaks of similar and contrary motion; oblique motion is now exempt, in every species and the canon.
- **Upper-voice dissonances that the texture accepts (2026-12-18).** The pair rule saw only two voices: a D5 on beat 4 against A flat 4
  (C minor 1, the chord F A flat D), F4 against B4 (C minor 2, the chord D F B) were dissonances by leap, and the passing notes next to
  them or next to a supported fourth (E flat 4 against A flat 5 over C4, C minor 5) were "two dissonances in a row". Now, between two
  upper voices, the tritone of a diminished 6 chord counts as a consonance on any crotchet, and a passing or neighbour note is
  accepted when its neighbours are consonant with the other upper voice counting the perfect fourth and that tritone
  (`upperDissonanceAccepted`).

- **Fifth species in three voices (2026-12-19).** What his examples needed, each tested: the penultimate "bar of crotchets" means four
  real crotchets (`chordsInBar`); a crotchet rest between two notes on the first or third crotchet, only with more voices
  (`tonalMultiSpecies5Rhythm`; the editor writes it too, owner's decision 2026-12-19); a 4-5 or fifths around it when another voice makes the
  2-3 with the bass (`bassSecondSuspension`); a unison struck by a florid crotchet against a held note is a remark (`crotchetUnison`);
  a separated fifth onto a free minim (`foreignThenOffBeat`); a late "resolution" of a fourth between upper voices is no suspension;
  fifths between the two moving parts whose second is a passing note against a held one (`passingIntoHeld`); octaves a whole bar apart
  off the first beat tolerated in the mixtures (rule 6 of the minims and crotchets, PDF 35, `wholeBarApart`); and rules 5, 6 and 8 above.
- **Mixtures of the fifth species (2026-12-19).** (1) The florid branch of `mixtureLicence` returned early, so the licences of the syncope
  mixtures (the held syncope's fifths and octaves, its minor sixth, the direct fifth of the lower parts, two chords in the penultimate bar) and
  rule 2's contrary fifths never reached a mixture with a florid part; now only what is about the florid part itself is decided there and the
  rest falls through (three of his syncope mixtures read with a florid part had parallel fifths or octaves, one the penultimate chords).
  (2) A passing minim of a florid line between two upper voices: its neighbours a fourth from the other upper voice count as consonant, as for
  crotchets (`upperDissonanceAccepted`, reason `thirdBeat`; his F major mixture of PDF 35, B flat between A and C over the cantus firmus G).
  (3) The mixed-species page said that a dissonance struck by both moving voices is an error; it now gives rule 4 (not a second; contrary
  motion with the faster voice by step, or two passing notes), and lists the syncope licences.
- **Fux, modal setting (2026-12-22).** The table "Fux, the modal setting" under Status lists every change. The strict round of the solvers
  still refuses a crossing (`voiceCrossing`, only a remark now), so "Mostra soluzione" does not cross voices without need.

### Final comparison: book, code, "?" page, message (2026-12-22)

Every rule was compared across the four places, modal and tonal, in both languages. The classes (error, suggestion, remark) of the code
and of the "?" lists agree. What had drifted was mostly the text of the messages, corrected in `messages.it.ts` and `messages.en.ts`:

- modal: two upper voices may be any fourth or a diminished fifth apart; a florid minim may be tied to a crotchet; the descending minor
  sixth is no longer listed among the forbidden leaps; the cambiata is named (species 3 and 5); two fifths or octaves saved by a leap of a
  third with more voices (`params.third`, Fux p. 94) no longer read "a fourth or more";
- tonal: the florid figures and quavers as the rules have them now; a florid minim may be a passing or neighbour note; the cadence with the
  lower voice leaping from the dominant (it was described the wrong way round);
- bans are worded as bans (`sequence`, `arpeggio`, `unisonOctaveExchange`, `compoundOutline`), advice as advice (`unisonInMiddle`, `eighthStep`).
- English "?" pages: the modal upper-voice fourth and diminished fifth; the canon page (spacing is a seventeenth, not a tenth; two
  missing notes added; same order as the Italian).

Rule ids that no rule emits any more, kept with their texts because saved progress may name them: `eighthLeapIn`, `simultaneousLeaps`,
`sixthLeaps`, `tendencyToneLeap`, `restOpening`, `incompleteChords`, `middleVoiceLow`, `downbeatPerfects`, `ottavaBattuta`, `quintaBattuta`,
`neighborOnThirdBeat`, `skippedPassingTone`, `perfectDownbeatRun`, `unbalancedLeap`, `climaxBeat`, `fifthLeaps`, `noSubsidiaryClimax`,
`suspensionRun`, `perfectsByLeap`.

### Cantus firmus rules (2026-12-22)

The user never writes a cantus firmus, so these rules only choose what the app generates; stricter than the book is safe, looser is not.

- Modal: Fux's six cantus firmi have no errors (`cantusFirmus.test.ts`). Unchanged.
- Tonal: Dubois gives no rules but the ending, "generally" second degree then tonic (PDF 8, rule 7). His 43 different given melodies (our
  fixtures) were run through `tonalCantusRules`. Errors only for the notes of passing modulations (8), a repeated high point (6), two leaps
  the same way (4), an unrecovered fifth (2) and a natural seventh rising to the tonic in the middle of a minor line (2). The limits he
  passes often are those of taste (one note above a quarter of the line in 17, number of leaps in 13). All generated melodies lie inside
  what he writes; two in three end 2-1. Unchanged. He leaps an octave far less often than we do (2 in 43 melodies against about one in three).

### Armonia: Dubois' treatise on harmony (2026-12-22; § = his paragraphs, PDF page = printed page + 10)

The old rules were "the common core of the textbooks". They now follow Dubois (`resources/dubois-traite-harmonie.txt`, private), who is stricter.
Code: `rules/harmony.ts`, `rules/harmonyOrnaments.ts`; texts: `HARMONY_*` in both theory files.

| Rule | Dubois | Class before -> now |
|---|---|---|
| Crossing; more than an octave between S-A or A-T | §20 | S -> E |
| Voice ranges (`HARMONY_RANGES`) | §16 | S, his ranges |
| Doubled major third | §§22, 51: good on I, IV, V, or soprano with an inner voice | S, with his exceptions |
| Doubled fifth of ii° in minor | §22 | new S |
| vii° in root position | §60 | S -> E |
| Leaps: major sixth, augmented and diminished intervals | §17-18, with his tolerances | new E (R where he tolerates) |
| Seventh or ninth in two leaps; augmented fourth in two moves | §§17, 18 | new E; new S |
| Fifths and octaves in contrary motion | §24 | S -> E |
| Fifth or octave by similar motion, every pair of voices | §§25-30, 48-50, 59 | S (outer only) -> E, R where he tolerates |
| Perfect then diminished fifth | §§29, 51 | new E |
| Leading tone | §§19, 30: always up when the next chord has the tonic | R in inner voices -> E; R only in V-VI major |
| V-IV with the leading tone on top | §32 | new E |
| Four voices in one direction | §36 | new S |
| Unison | §20 | new S |
| Chord struck on a weak beat and repeated on the strong one | §63 | S, only when the chord is new there |
| iii in root position by step or after I; ii° not before V or IV | §§60-62 | new S |
| Six-four: degree, preparation, resolution, bass, none in a row | §§53-59 | S -> E |
| Seventh: approach, resolution, doubling of its resolution | §§81-82 | new E, R for V7 -> V |
| Plagal ending after a perfect cadence | §64 | E -> accepted |
| Overlap of neighbouring voices | not in Dubois | S -> R |
| Suspension: preparation as long as it, strong beat, no direct perfect from it, not doubled near | §112 | S or none -> E |
| Suspension resolved on another chord | §112, 5 | E -> accepted |
| Suspension that sounds vague (no 2nd, 7th, 9th) | §112, 2 | new S |
| Fifths hidden by a suspension; contrary perfects between two quavers | §§112, 45 | R |
| Escape tone; non-chord tone against the third | §§127-144 | new S |

- Settled by reading him: the ban on a suspension on a weak beat (§112, 3) is shown with one that resolves on a stronger beat; his eighth rule
  lets the resolution fall on the weak part of a beat. So on a weak beat it is an error when it resolves on the next beat, a suggestion inside the beat.
- His own realization of a bass (PDF 33) is a test: no errors, no suggestions.
- Not built: passing notes struck with real notes by similar motion (§132), limping rhythms (§133), fifths across changes of position (§41), his
  advice on how often to use the inversions.
- The third example of the "?" page of the decorations was rewritten (its cadence made a tolerated octave).

#### Second part: sevenths on every degree and ninths (§§78-98, PDF 79-123)

Always on. The solver still writes triads and V7 only, so every melody keeps its solution; the new chords are allowed, never required.
Tests with his own examples: `rules/harmonySevenths.test.ts`. The "?" page has two sections and three examples of our own.

| Rule | Dubois | Class |
|---|---|---|
| Chords: V9, viiø7 / vii°7, ii7 iii7 vi7 I7 IV7 (minor: iiø7 iv7 VI7); major borrows iiø7, vii°7, V♭9 from its minor | §§90-98 | accepted |
| Seventh outside the dominant prepared in the same voice (`seventhPreparation`) | §97 | E |
| Dissonance falls by step or stays; doubled only if it stays (`seventhResolution`, `seventhDoubled`) | §§81-97 | E; R for V9-V7-V, V4/3-I6 rising, and the doubled resolution of a rootless ninth |
| Seventh rising to the root inside its chord (`seventhToRoot`) | §88 | S |
| 4/3 with a perfect fourth over the bass: a common note (`fourThree`) | §§85, 97 | E without one, S when it is in another voice |
| Both outer voices still when a prepared seventh arrives on the strong beat (`outerSyncope`) | §97 | E, not in 4/3 |
| Ninth a ninth above the root, major ninth a seventh above the leading tone, not in the bass unless prepared (`ninthPosition`) | §§90-94 | E |
| Ninth by similar motion or from an octave (`ninthApproach`) | §92 | E |
| Inverted ninth with its root (`ninthInversion`); V9 just before the end (`ninthCadence`) | §§91, 96 | S |
| ii6/5 to I6/4 with the root falling on the fourth (`sixFour`, `sixth`) | §98 | E |
| Diminished then perfect fifth from vii°7 | §94 | E, R between alto and tenor |

- With decorations: a seventh that moves by step inside the beat, or that lacks its preparation, is read as a suspension or appoggiatura first.
- Not built: V-V7-I parallels when V7 is not longer (§85, 3), the preferred top voice (§98, 3), chromatic resolutions (with modulation).

#### Changes of key (§§65-73 and 86, PDF 56-70 and 86)

`rules/harmonyKeys.ts`: a key for every beat, home whenever the chord belongs there; a related key (§68: his five) only when it does not.
Of the wrong accidentals put one at a time into solved exercises, 94% are still errors; the others make a chord that does resolve.

| Rule | Dubois | Class |
|---|---|---|
| A foreign dominant goes to its tonic or to another dominant (`modulationUnresolved`) | §§67 bis, 70, 86 | E |
| New key without its dominant; beginning in another key (`modulationConfirm`) | §§70, 71 (2) | S |
| False relation (`falseRelation`) | §66 | E, R with the new note in the bass |
| Bass onto the new leading tone by falling 4th/5th dim., rising 2nd aug. | §66 bis | accepted |
| Chromatic note doubled (`chromaticDoubling`) | §67 | S, contrary motion accepted |
| Falling chromatic note goes on down or stays (`chromaticResolution`) | §67 ter | E |
| Chromatic note reached from the wrong side (`chromaticApproach`) | §67 quater | S |
| ii or IV to iii of the new key, minor chords a tone up, major to minor a semitone down (`keySuccession`) | §69 | E, S in first inversion |
| Minor key left from its second degree (`modulationExit`) | §71 (3) | S |
| Chain of dominants: constrained notes stay or move a semitone, leading tone up a tone too | §86 | accepted |

#### Altered chords and pedals (§§99-111 and 121-126, PDF 124-145 and 173-181)

Altered = the fifth of a chord with a major third (§100); the tables are `ALTERED` in `rules/harmony.ts`. The lowered fifth of the dominant
of the dominant is the same chord in the key of the dominant (`harmonyKeys.ts`), so its label is "6+/V". Pedals: `rules/harmonyPedals.ts`.
Tests with his own examples (§§102-104, 109): `rules/harmonyAltered.test.ts`. The solver writes neither. Of the wrong accidentals put one at a
time into solved exercises, about 88% are still errors.

| Rule | Dubois | Class |
|---|---|---|
| Raised fifth: V I IV of the major with their sevenths and ninths (minor: III+); lowered fifth: the dominant | §§104-105 | accepted |
| Altered note by step, held, or by its semitone (`alteredResolution`) | §§103, 103 bis | E; R for the bass of the augmented sixth that leaps (§109) |
| Altered note, or the note before it, doubled (`alteredDoubling`) | §103 ter (2) | S |
| Diminished third (`alteredPosition`) | §103 ter (3-4) | E; R lowered fifth coming from the plain note |
| Diminished tenth with the raised fifth, not from the plain note | §103 ter (5) | S |
| Raised fifth in the bass on a strong beat | §104 | S |
| Altered note reached by an augmented or diminished interval (`harmonyLeap`) | §15 | E |
| Fifths from 6+(5) to V (`harmonyParallel`) | §§105-107 | R, E with the soprano |
| Chromatic passing tone on the second quaver | §99 (2) | accepted |
| Pedal: tonic or dominant; ends on a chord it belongs to, or moves by step into one (`pedal`) | §§121-122 | E |
| Foreign to more than two chords in an upper voice | §§123, 126 ter | E |
| A voice a semitone away leaves it by step | §123 bis | E |
| Comes back now and then; the voice above it by step | §122 bis | S (our numbers: 4 beats; more leaps than steps) |

- Ours: a pedal lasts at least three beats; the four notes are read as a chord first, and only then without the pedal; with a foreign pedal
  the six-four and 4/3 rules are left out (his §126 ter example has a chain of six-fours over it).
- Not built: pedals on a degree taken for a moment as tonic (§126 bis), double pedals (§125 bis), chords of the raised fifth in minor resolving in major.
- Not built (changes of key): distant keys (§73), a number for "too many modulations" (§72: he gives none).

## Doubts settled by the sources (2026-12-17)

The owner intervenes only in extreme cases (owner, 2026-12-17); doubts are settled by the method in "Sources and method".
A number no book gives (a threshold) is the smallest one that none of Dubois' printed examples reaches. Each item: what
the books say, with pages, then the result. References: D = Dubois (part one, printed page), K = Knapik & Ramsey (printed
page), F = Fux/Mann (printed page), L = Forty Lessons (lesson), Ke = Kennan (printed page), "-" = silent. Earlier owner's
decisions are noted; every one of them agrees with the result. All implemented (2026-12-17).

### General rules

G1. **Rule 9, harmonic sequences.** D rules p. 3-8: avoid (until double choir). K p. 8: a sequential figure is anti-contrapuntal; p. 26: a
  two-bar sequence is dull. F p. 54 n. 6: avoid sequences as far as possible. L II: frequent repetition of a figure is not good.
  Ke p. 16 (free style): a main device. **Settled: S** for a unit stated three times (same intervals in every voice, moved by
  the same step); the canon exempt (D's free style there). (Owner had decided the same.)

G2. **Rule 7, hidden fifths/octaves with an inner voice.** D: "as in harmony". K p. 37-38: inner with outer only when one voice
  moves by step. L XI: three parts all forbidden except I-V, V-I; L XXIII: four parts as in harmony. F p. 103 n. 7: allowed in
  three parts when the voice leading is good. **Settled: as now** (nothing when one voice moves by step, S otherwise).

G3. **Rule 4, V-IV.** D rules p. 3-8: abstain from V-IV; IV-V-IV absolutely avoided. K p. 11: only the false relation. Others -.
  **Settled: V-IV S, IV-V-IV E, in three and four voices; nothing in two voices** (chords only implied).

G4. **Rule 3, raised and natural 6th/7th in minor.** D's examples: natural 7th rising to the tonic (species 2 C, D; species 3 C,
  D), raised 7th leaving by leap (species 2 D; 3 C, D; 5 D) or falling by step (species 3 D). K p. 10: natural and melodic
  minor, never the augmented second. L IV: raised up and down over the leading-tone harmony, natural over the 6th-degree
  harmony, raised going up otherwise; L II: the raised 6th goes on up to the raised 7th. Ke p. 12-13: melodic minor; the raised
  form also descending to imply V; raised degrees tend up, natural down. **Settled:** (a) augmented second between 6 and 7: E;
  (b) raised 7th leaving by leap or falling: allowed; (c) natural 7th rising to the tonic: S; (d) raised 6th not going on to
  the raised 7th: S. `minorAlterations` changes accordingly. **Exception to (c) (owner, 2026-12-20):** no
  suggestion when another voice (the cantus firmus included) has that natural 7th in the same bar or a neighbouring one:
  raising the note would make a chromatic clash.

G5. **Rule 2, major sixth leap.** D rules p. 3-8: only with 7-8 parts. K p. 9: the minor sixth is the only sixth. F p. 37: forbidden.
  L I: allowed. **Settled: E in the species, S in the canon (chapter checked 2026-12-22).**

G6. **Rule 22, a figure that returns.** D rules p. 3-8: his "bad" example. K p. 10, 25-26: no repeated figure; inside a bar bad, across a
  barline acceptable. L II: frequent repetition not good. **Settled: S** when the same figure (intervals and rhythm) comes
  three times in five bars (the owner's number, no book gives one; check it against D's examples); an immediate repeat across
  a barline stays allowed (already fixed).

G7. **Rule 12, the "avoid" example G# F# E D C.** Only flagged through G4; **settled by G4 (b)**: leave the rule as it is.

G8. **Rule 12, seventh or ninth outlined in semibreves.** D rules p. 3-8: mainly the minor seventh in long values. K p. 10-11: sevenths and
  ninths outlined must be avoided; in semibreves a seventh occasionally. L I: minor seventh leap only over one harmony, the
  major never. **Settled: major seventh and ninth E, minor seventh S** (semibreves).

G9. **Rule 13, the three-note arpeggio.** D rules p. 3-8: his example has four notes. K p. 10: avoid arpeggios. L II: not more than three
  notes of one chord in a row. Ke p. 14: leaps the same way within one chord. **Settled: three notes allowed** (as now).

G10. **Rule 17, oblique motion.** D rules p. 3-8: contrary and oblique better than similar. F p. 65: recommends oblique motion.
  **Settled: the score counts oblique as contrary** (target unchanged; to be measured on D's examples).

G11. **Rule 18, a 6/4 heard across notes.** K p. 9: no 6/4, nor a passage that sounds like a move to one; K p. 21: in two
  parts avoid a sixth without its third on the 2nd and 5th degrees when the chord before holds the note that would make the
  fourth. L XI: 6/4 only over a passing bass. **Settled: S for K's two-part case**; the accepted 6/4s of D (two-voice florid,
  three-voice fourth species) to be read in those chapters.

### First species, two voices

S1-1. **Cadence with a fifth above the 2nd degree.** L I: the voices reach the final unison or octave by step. F p. 28: 6-8 or 3-1.
  Ke p. 28: authentic cadences imply V or vii6. **Settled: E**; drop its theory sentence.

S1-2. **Distance between the parts.** D p. 9-10: not too far apart; his examples reach a seventeenth (species 2: a twentieth). Ke p.
  38: at most two octaves, more briefly. L I: within the compass of the voices. **Settled: S once per exercise, above the
  widest distance D's examples hold for more than a moment** (a seventeenth, the owner's number too; check the species 2
  twentieth).

S1-3. **Melodic suggestions with no D source.** `multipleClimax`: Ke p. 7. `consecutiveLeaps`: L I, Ke p. 14-15. `leapNotRecovered`:
  Ke p. 15. `leapsInRow`: K p. 10 (as conjunct as possible), L II (avoid frequent skipping). **Settled: S, as now.**

S1-4. **`repeatedFigure` in semibreves.** K p. 25-26 speaks of crotchets only. **Settled: minims and shorter only** (D's example 4
  passes).

### Second species, two voices

S2-1. **Neighbour minims.** D: text "passing" (p. 11-12), but examples A and B use them and general rule 21 names them. K p.
  18: the embellishment is allowed. L II: allowed (above a tone or semitone, below a semitone). Ke p. 47: allowed. F p. 41: only
  passing (modal). **Settled: allowed, no finding.**

S2-2. **Octave then unison one minim later.** D example A; L II: fifths/octaves on weak beats reached from opposite directions are
  good; K p. 21: octaves not a problem here. **Settled: unison and octave count as different intervals.**

S2-3. **Raised and natural 7th.** Settled by G4.

S2-4. **Thirds/sixths on downbeats.** K p. 10, L I, Ke p. 37: not more than three (Ke: three or four) of one interval in a row, said
  of note against note. D example A: seven tenths on downbeats. **Settled: drop `sameDownbeatInterval` in species 2** (and
  wherever only downbeats are counted).

S2-5. **The tie into the penultimate bar.** D p. 11-12: exceptionally, cantus firmus in the bass. K p. 17: suspensions allowed there to
  vary the endings. L II: first species sometimes in that bar. **Settled: allowed as R, with D's limit (counterpoint above,
  cantus in the bass)**, judged like a species 4 suspension. Needs the editor.

### Third species, two voices

S3-1. **A fourth filled by step through a tritone.** D: five times in his examples (p. 13-15, one marked "good"). K p. 25: crotchets may
  strike any note by step while the downbeat is a chord note. Ke p. 46: a fourth filled by two passing notes. F p. 50: first,
  third, fifth consonant. **Settled: allowed** (by step in one direction between two consonances).

S3-2. **"Both in the second half".** D example C. K p. 24: fifths fine over a change of chord. Ke p. 47-48: parallels at
  corresponding places bad, at different places good. L IV: forbidden between prominent notes of neighbouring bars.
  **Settled: both on the third crotchet** (D's example passes).

S3-3. **Minor sixth across a change of chord.** No source treats it. **Settled: add nothing.**

### Fourth species, two voices

S4-1. **Dissonant syncopes preferable.** D p. 16-18, L VI: preferable. K p. 27: consonant or dissonant. **Settled: S on the share of
  consonant ties, above the highest share in D's four examples.**

S4-2. **Interruptions; `missedSuspension`.** D p. 16-18: rarely, yet his examples interrupt twice, where a tie was possible. K p. 30:
  only if impossible despite every effort. F p. 103: a ligature in every bar only where possible. **Settled: drop
  `missedSuspension`; `unsyncopatedShare` S above the highest share in D's examples.**

S4-3. **The score.** Settled by G10; measure again on D's examples.

S4-4. **The 6-5 chain above.** D p. 16-18: to avoid (and weak-half fifths forbidden). K p. 30-31: a chain of 6-5 makes consecutive
  fifths. **Settled: E, as now.**

### Fifth species, two voices

S5-1. **Quavers off the second half.** D p. 19-21; F p. 63; L IX: only on the 2nd and 4th crotchet. **Settled: E, as now.**

S5-2. **Dotted minim inside the bar.** D p. 19-21: not in two parts. L X: good against a voice not in semibreves. K p. 32-34: allowed.
  **Settled: S in two voices, allowed where another voice moves (mixed species).** Needs a new value in the editor.

S5-3. **The "little used" resolution.** K p. 33: resolves on the second half. L IX: the suspension may be struck again on the second
  crotchet. **Settled: R, as now.**

S5-4. **Rule 7 bis in three and four voices.** D p. 19-21: "with the bass"; no other source. **Settled: the seventh over the lowest
  sounding voice only.**

S5-5. **Other openings.** D p. 19-21: "may begin"; K p. 32; L IV. **Settled: free, no finding.**

S5-6. **The score.** Measure again on D's examples after the changes above.

## Waiting

- **Implementation**: done (2026-12-17), see "Implementation of the settled doubts" at the top.
- **For the owner (extreme cases only)**: none at the moment.
