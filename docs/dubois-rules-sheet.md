# Tonal counterpoint and canon: the Dubois rule sheet

Théodore Dubois, *Traité de contrepoint et de fugue* (Italian translation, Ricordi). Owner's decision (2026-12-14): this
replaces Salzer & Schachter (`tonal-species-rules-sheet.md`, kept for history) as the source of the tonal setting. Written in
our own words; the book is private (`resources/`, gitignored) and never copied. "p." is the book's page. "PDF page" in the OCR
text is the book page + 4 (in part one).

## How a rule gets its class
- **E** (error): Dubois forbids it ("forbidden", "never", "only these are used", "must").
- **S** (suggestion): he says to avoid it, to prefer something else, or to use it sparingly.
- **R** (remark, no score change): he tolerates it.
- **Silent**: where he says nothing, an older rule is kept only if it is general melodic craft, and never as an error.
- "Si deve evitare" / "si eviterà" with no softening word is a ban (E), unless his own examples break it (then S). The severity
  audit of 2026-12-19 (`rule-check.md`, "Severity audit") moved crossing that gives the impression of fifths/octaves, more than
  three thirds/sixths in a row, the unison from a minor second, the final suspension (where the cantus allows it), the dotted
  minim in two voices, the doubled repetition, parallel thirds of the upper voices, sequences and arpeggios on one chord to E;
  where a row below says otherwise, that section wins.

## General rules (all species, p. 3-8)
| Topic | Rule | Class |
|---|---|---|
| Melodic intervals | m2, M2, m3, M3, P4, P5, m6, P8 only (M6 only with 7-8 parts) | E |
| Chromaticism | excluded (a chromatic LOWER neighbour note is fine, p. 14) | E |
| Tritone false relation | between the outer voices: bass 5 to 4 with the leading tone above not rising to the tonic; bass 4 to 3 (major) against the leading tone. Not with syncopations | E |
| Ornaments | only passing notes and neighbour notes | E |
| Fifths, octaves in a row | never, by similar or contrary motion | E |
| Hidden fifths, octaves | never between the outer voices | E |
| Range of a written line | not beyond an eleventh | S |
| Seventh or ninth outlined by two leaps the same way | proscribed in short values; allowed in long ones in difficulty | E (S in semibreves) |
| Augmented fourth / fifth outlined in one direction | avoid, unless it goes on up a semitone (or down a step) | S |
| Arpeggios | avoid | S (two leaps the same way) |
| Doubled leading tone | allowed | - |
| Unison on a first beat | only first and last bar | E |
| Voice crossing | never in the first and last bar (E); elsewhere tolerated, brief (R; S when longer than a bar) | |
| Contrary and oblique motion | preferred | score share |
| Repeated minims or crotchets | forbidden; only semibreves repeat | E |
| Note of a passing or neighbour minim a minor second from a real note | avoid | S |
| The same figure again at once (same notes): crotchets, two notes twice in ONE bar (across bars allowed); minims, a third return; three or four notes repeated in minims, a whole bar in crotchets | avoid | S |
| Crotchets: a third over the barline that goes on in the same direction | avoid | S |
| Penultimate bar | dominant harmony when the given melody is not in the bass | E |

## Two voices
- **First species (p. 9).** Opening: unison, fifth or octave (above or below). End: unison or octave. No dissonance. Unison only at
  the ends. Penultimate: major sixth (cantus below), minor third (cantus above), or a fifth (counterpoint below on the dominant).
  A note heard at most twice in a row (E). Frequent fifths and octaves: S. More than three thirds or sixths in a row: S.
- **Second species (p. 11).** Opens with a minim rest and a minim (E) on unison, fifth or octave. Strong beat consonant; weak beat
  consonant or passing. Fifths and octaves between real notes need two minims between them (E). A fifth needs only one when the
  second is a passing note or comes by contrary motion on a weak beat. Unison on a weak beat: R.
- **Third species (p. 13).** Opens with a crotchet rest and three crotchets (E). Minor sixth only inside a bar (E across).
  First crotchet consonant; the others consonant, passing or neighbour. Fifths and octaves need four crotchets between; with one to
  three between they are saved only when the second is not on a first beat and is a passing or neighbour note or comes by contrary
  motion; two fifths both in the second half of their bars are forbidden. Unison: not on the first crotchet; never ornamented (E);
  reached through a minor-second clash: S.
- **Fourth species (p. 16).** Minim rest first (E); first note unison, fifth or octave; end unison or octave. A dissonant suspension
  into the cadence when the cantus allows it (S). Consonant ties are free, dissonant ones preferred. Suspensions: above 4-3, 7-6,
  9-8; below 2-3, 9-10; 4-5 below with reserve (S); 2-1 above and 7-8 below are not in his list (E). Resolution by step down (E).
  Fifths and octaves on consecutive WEAK beats forbidden (E); fifths by contrary motion tolerated (R). On consecutive strong beats
  allowed (octaves weaker: R). Interrupting the syncopation: rarely (R once, S more). No repeated syncopated note. Unison: never on
  a strong beat.
- **Florid (p. 19).** The rules of each value. Quavers in conjunct pairs in the second half of a beat, at most two in a bar (four
  only as 2 + 2: S, `manyQuavers`). Two struck crotchets and then a minim that is not tied: with great reserve (S). Opening with
  one of four rest formulas (S without a rest). A suspension is prepared by a minim (E) and resolves by step down on the second half
  of the bar (E); a suspension shortened to a crotchet may be followed by a free variant (a crotchet or two quavers, by step or leap,
  consonant or not) whose fifths and octaves do not count; touching the resolution on the second crotchet and leaving it: E; touching
  it and striking it again: R ("little used"). Exception (R): a syncopated minor seventh above the bass resolving on the next bar,
  decorated above. The same values or figures not for more than two bars (S). Details and doubts: `docs/rule-check.md`.

## Three and four voices (p. 22-46)
- Chords consonant from the bass; first chord unison, third, fifth or octave over the bass; the last one the same; the penultimate
  complete. Not every chord has to be complete. Sixth chords: best to double the sixth; the third or the bass may be doubled (so
  the doubled-fifth suggestion is only for root-position chords).
- Hidden fifths and octaves: never between the outer voices, i.e. the highest and the lowest notes of the chord reached (a voice
  crossed by another is not outer there); elsewhere tolerated when one of the two moves by step, else S. A voice that only leaps an
  octave on the same note does not make a hidden fifth or octave (also in two voices).
- Do not repeat a note in two voices at once (S). Voices not far apart (S, once per exercise): outer voices beyond a seventeenth;
  neighbouring upper voices beyond an octave on more than two chords, or beyond a thirteenth. Both upper voices in thirds or sixths
  at once: at most two in a row (S). More than three thirds or sixths in a row between the outer voices (S; an inner voice with the
  bass is free). Fifths and octaves between the outer voices in the middle: more than a third of the chords (S).
- A leap of a fourth or more followed by another leap in the same direction is reported once, as two leaps in the same direction
  (`consecutiveLeaps`), not also as a leap without a turn (every tonal species).
- Thresholds measured on Dubois' fifteen first-species examples (PDF 27-28): see `docs/rule-check.md`.
- Second species: no repeated minim except into the last bar; the species voice starts on unison, fifth or octave; when it is the
  bass, the voice above starts on the tonic; a hidden octave into the end is tolerated between the outer voices when the upper one
  rises a semitone. The chord of the penultimate bar is read from the whole bar (any note the moving voice strikes there may give the
  chord; the reading with the fewest errors counts), and the perfect intervals between the outer voices use the three-voice share
  (a third). Checked on his six examples (PDF 29-30).
- Third species: as two voices, except two fifths the second diminished (allowed between the upper parts, even on the first beat).
  The cadence chord may be spread over the penultimate bar (semibreves plus the crotchets consonant with the bass). Between two upper
  voices the tritone of a diminished 6 chord is a consonance on any crotchet, and a passing note next to it or next to a supported
  fourth is accepted. A passing fifth, then a fifth by leap off the first beat, is saved (three and four voices only). Checked on his
  nine examples (PDF 31-33).
- Every species: a unison then an octave, or two fifths with the same pitch classes, by oblique motion (an octave leap under a held
  note) are not consecutive perfects.
- Fourth species: the diminished fifth may come from a syncope (the tied note a diminished fifth from a voice, falling a step to a
  consonance; or the note after the syncope, a step down from it and going on by step, making a diminished triad, also as the cadence
  chord); a tied tritone between upper voices in a diminished 6 chord is consonant; the six-four only at the end, as a retardation (a
  weak-half fourth over the dominant, tied into the penultimate bar and falling a step); an incomplete cadence chord over the syncope is
  a suggestion; with the cantus firmus on top and the syncopes in the second voice, a direct octave of the outer voices into the end
  when the bass's other way would meet the middle voice in unison; thirds in the two semibreve voices at most three in a row (S); the
  syncope that delays the doubled bass of the 6 chord on the 3rd or 7th degree of a major key (S, "debole").
- Fifth species (three manners: one florid part over two semibreves; semibreves, minims and a florid part; two florid parts): the two
  semibreve parts at most three thirds or three sixths in a row (S); the florid rules by species, plus: with two florid parts one may hold
  a semibreve, not in two successive bars; the part entering after a whole bar of rest is free in its opening; two crotchets and an
  untied minim are not "limping" when another part strikes the fourth crotchet; a crotchet rest between two notes on the first or third
  crotchet (three or four voices; the editor writes it); a florid crotchet striking a unison against a held note is a remark; in the
  mixtures fifths or octaves a whole bar apart, off the first beat, are tolerated. Checked on his nineteen examples (PDF 45-47).
- Mixtures of the fifth species (PDF 47: semibreves, crotchets and a florid part; semibreves, syncopes and a florid part): no new rule; the
  licences of the earlier mixtures apply (held syncope's fifths, the direct fifth of the lower parts, two chords in the penultimate bar under a
  tied syncope, rule 4 for dissonances struck by both moving parts). Checked on his 22 mixtures read with a florid part: no errors.
- Four voices: as three; tenor and bass may meet in unison, with reserve (S).
- Reread of the written rules (2026-12-22): in the third and fifth species too the species voice begins on a unison, fifth or octave with
  the bass (a third with four voices; if it is the bass, the voice above begins on the tonic); two florid parts make at most three thirds or
  sixths in a row (E; R with four voices); an octave leap in crotchets and straight back is S.
- Four voices, mixtures and fifth species (PDF 57-62): fifths and octaves are free when a foreign chord or at least two crotchets lie between
  them, the second not on a first beat; the parts may enter one after the other, a bar apart; with two or more florid parts the semibreve is
  used rather often (never twice running in one part, never in all the florid parts at once). Checked on his 17 examples.

## Imitation and canon (p. 73-84)
Regular (exact intervals) or irregular (diatonic) answers, at any interval; by contrary motion; retrograde; augmentation;
diminution; finite canon with a coda. The style is the freer one of his double-choir counterpoint, so in the canon the line may
use a major sixth (S) and may repeat figures (sequences).

In the app the canon is florid only: the semibreve level and the whole-piece crab canon are gone. All his types are built
(`dubois-canon-design.md`). What he allows in imitations and not in the species is in `src/rules/canon/licences.ts`; the table, with the
examples it comes from, is in `rule-check.md`, "Dubois, imitations and canons".

## Cantus firmus
Dubois gives a list of given melodies, no rules for writing one. The cantus rules keep the earlier ones, except that the major
sixth is now forbidden in the melody, as everywhere.

## The chords of a bar (species 3 and florid)
| Rule | Where | Class |
|---|---|---|
| The first bar holds one chord | general rule 20, p. 7 | E |
| Two chords in a bar of four crotchets take two crotchets each | third species, p. 14 | E |
| The penultimate bar of four crotchets holds one chord | third species, p. 14 (not second species, whose cadences move from a fifth to a sixth) | E |

Which notes make the chords (decided by Claude, to review): the held notes; in the moving voice the note on the first beat and
every consonant note reached or left by a leap. Notes moved through by step are ambiguous and are never counted, so the rule
only speaks when two chords are certain. A chord is any triad of the key, told by the note names.

## Mixed species (three and four voices; decided by Claude, to be reviewed)
Two or more written voices move, each in its own species (2-5), the others in semibreves, over a cantus firmus (`tonalMixedShape`,
`tonalMixedRules` in `src/rules/tonal/multiSpecies.ts`). A moving voice is judged against every voice that does not move by the rules of its
own species (its kit) and by the melodic rules of that species; two moving voices are judged against each other as two florid lines
(`pairFindings` in `rules/canon/pairs.ts`: a dissonance struck by both is an error, on the downbeat a suspension, elsewhere a passing or
neighbour note); the chords at the semibreve (each moving voice reduced to its chord note) go through the first-species rules for more voices;
`chordsInBar` applies when any voice is in species 3 or 5. No solver: "Correggi" only.

Mixture of minims and crotchets (Dubois p. 30-32, PDF 34-36; checked on his seven examples, `THREE_MIXED23`). When every moving voice is
in species 2 or 3, `mixtureLicence` relaxes the pair rules: a dissonance struck by both moving voices is accepted when they move in
contrary motion with the faster voice moving by step, or when both notes are passing; a second struck at the minim part's entry stays an
error, a seventh or ninth is accepted there (rules 4, 5, 7); a second is never accepted otherwise. Fifths and octaves separated by a note of
the other moving voice (a change of chord) are free; fifths by contrary motion between strong beats are free except between the outer voices
(rule 2). In species 2 with three and four voices the minim part may tie from the weak half of the third-last bar into the penultimate bar
(a remark; the tied downbeat is judged as a suspension). Not built: the "nota di cambio" and arpeggio cases of similar motion in rule 4.

Mixtures with syncopes (Dubois p. 36-39, PDF 40-43; checked on his fifteen examples, `THREE_MIXED24` and `THREE_MIXED34`). The licences
above apply to every mixture without a florid voice (species 2-4; a tied note is not a change of chord). Also: the second moving part may
enter a bar late (a whole-bar rest), not both; a fifth or octave made with the held note of a syncope does not count with another one; a
dissonance between two moving voices is judged by time only (the chords at the semibreve pair notes that do not sound together); the
preparation of a suspension is the point where the held note was struck; the seventh chord in root position or first or third inversion
is accepted for notes struck together and as the cadence chord (three notes with the leading tone and the seventh); the minor sixth of the
crotchets may cross the bar line while the syncope holds the chord; a unison struck by the crotchets off the downbeat is a remark; in the
penultimate bar two chords, two and two, when a syncope is tied into it; with crotchets and syncopes, fifths and octaves between the
crotchets and a semibreve voice are free with two or three crotchets between them unless the second is on a downbeat; a direct fifth
between the two lower parts is free.

## Not implemented (decided by Claude, to review)
Modulation to related keys (the app stays in one key); seventh chords and their preparation; the unresolved seventh tied with the bass (p. 20, 7 bis); five to eight voices and double choir.

## Differences from Salzer & Schachter
| Topic | S&S (before) | Dubois (now) |
|---|---|---|
| Sixth leaps | any sixth, sparingly | minor sixth only |
| Ornaments | passing, neighbour, double neighbour, cambiata, skipped passing note | passing and neighbour only |
| Opening, two voices | no fifth below; unison above only if the cantus descends | unison, fifth or octave, either side |
| Opening rest, species 2-4 | optional | required |
| Perfect intervals at a distance | mostly suggestions on downbeats | errors: two minims (four crotchets) must lie between |
| Species 4, weak beats | parallels wrong only across a dissonant tie | always wrong (contrary fifths tolerated) |
| Species 4, suspensions | 9-8 and 2-1 occasional | 9-8 good, 2-1 excluded |
| Species 5 | resolution on the 2nd crotchet occasional; any consonant note prepares; untied crotchet-crotchet-minim wrong | error; a minim prepares; a suggestion |
| Voice crossing | error | tolerated inside the exercise |
| Repeated notes | a suggestion | error for minims and crotchets; semibreves at most twice |
| Single high point | error | not in Dubois: a suggestion |
| Doubled leading tone | error | allowed |
| Three voices, last chord | outer voices octave or unison | any of unison, third, fifth, octave |
| Unison in four voices | suggestion | error, except tenor with bass |
| Tritone false relation | (cross relations only) | a new error in two cases |
| Outlined seventh, ninth; range | not checked in the line | checked |
| Dropped with S&S | simultaneous leaps, ottava and quinta battuta, subsidiary high point, place of the high point, unbalanced leap, counts of large leaps, tendency-tone leaps, runs of the same suspension, share of consonant ties, incomplete chords, position of the middle voice | - |
| Kept though Dubois is silent (suggestions) | leap recovery, consecutive leaps, leaps in a row, single high point, spacing, cross relation | - |
