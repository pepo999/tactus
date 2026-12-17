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
| The same figure again at once (same notes): crotchets, two notes twice in ONE bar (across bars allowed); minims, a third return; three or four notes repeated | avoid | S |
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
  complete. Not every chord has to be complete. Sixth chords: best to double the sixth.
- Hidden fifths and octaves: never between the outer voices; elsewhere tolerated when one of the two moves by step, else S.
- Do not repeat a note in two voices at once (S). Voices not far apart (S). Both upper voices in thirds or sixths at once: at most
  two in a row (S).
- Second species: no repeated minim except into the last bar; the species voice starts on unison, fifth or octave; when it is the
  bass, the voice above starts on the tonic; a hidden octave into the end is tolerated between the outer voices when the upper one
  rises a semitone.
- Fourth species: the diminished fifth and the six-four may come from a suspension; thirds in the two semibreve voices at most
  three in a row (S).
- Four voices: as three; tenor and bass may meet in unison, with reserve (S).

## Imitation and canon (p. 73-84)
Regular (exact intervals) or irregular (diatonic) answers, at any interval; by contrary motion; retrograde; augmentation;
diminution; finite canon with a coda. The style is the freer one of his double-choir counterpoint, so in the canon the line may
use a major sixth (S) and may repeat figures (sequences).

In the app the canon is florid only: the semibreve level and the whole-piece crab canon are gone. Retrograde by bar or phrase
and counter-time are not built yet (`dubois-canon-design.md`).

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

## Not implemented (decided by Claude, to review)
Modulation to related keys (the app stays in one key); seventh chords and their preparation; the unresolved seventh tied with the bass (p. 20, 7 bis); five to eight voices and double choir; the infinite canon.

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
