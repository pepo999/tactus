# Tonal counterpoint: draft rule sheet (for the owner's review)

Status: DRAFT, nothing here is implemented or decided. Written in our own words from what Claude read in Piston's
*Counterpoint* (consulted privately, not stored in the repository; only the ideas are used, none of its wording or
examples) and from general knowledge of 18th-century practice. Each item says where it comes from:

- **[P]** stated or clearly shown by Piston;
- **[C]** common practice in tonal-counterpoint teaching, NOT from Piston (to be cross-checked with another manual);
- **[?]** a decision for the owner.

The classes are the app's own: **error** (hard rule), **suggestion** (style, lowers the score), **remark** (explains, never
changes the score).

## 0. What Piston changes about the design

Piston's book is not a species course. He teaches free Bach-style writing and says openly that no inviolable rules exist
for most details (even the hidden fifths and octaves "have no rules supported by the practice of composers"). What he
does teach is a set of **qualities to judge**:

1. independence of the melodic curves (high points and low points do not arrive together; contrary and oblique motion);
2. independence of rhythm (the lines do not move in the same rhythm and do not stress the same beats);
3. balance of rhythmic activity (when one line is busy, the other rests or holds);
4. a sound harmonic background (tonal degrees prominent, roots organised, harmonic rhythm coordinated with the melodic one);
5. each line a good melody (see section 2).

Consequences: the tonal setting needs very few errors (mostly the ones every manual shares) and more suggestions and
remarks than the modal one. The score can keep its two shares (imperfect consonances, contrary motion) and could add
a share for rhythmic independence in the faster species. **[?]** Species are Fux's device, not Piston's: the
tonal species ladder is our own construction on top of these principles (as Kennan and others do), so each step's
limits are a design choice, listed in section 4.

## 1. Vertical rules (two voices) [P unless marked]

Intervals against each other:
- Consonances: thirds, sixths, perfect fifths, octaves and unisons. In two voices the perfect fourth is a dissonance. [P]
- Dissonances (seconds, sevenths, fourths, augmented and diminished intervals): allowed only in the ways of section 3.
- With three or more voices a perfect fourth between two upper voices is not a dissonance when a third or fifth lies
  below it; against the lowest voice it still is. [P]

Parallel and direct motion:
- Parallel perfect octaves/unisons and perfect fifths between independent voices: **error** (Piston: avoided as they destroy
  independence; each complicated case is judged by the rhythm between the two voices; in species 1 every note is a beat,
  so there is no ambiguity). Fifths with a diminished fifth first (dim -> perfect) are avoided in two voices because of the
  unnatural resolution; perfect -> diminished is fine. [P]
- Octaves/fifths on the beat separated by shorter notes: judged by rhythm; a note between them at least as long as the
  first note of the lower voice makes it acceptable, a very short one does not. [P] (our modal rule: "remark"; **[?]** keep
  remark or suggestion)
- Direct (hidden) fifths and octaves (similar motion into a perfect interval, one voice leaping): **suggestion** at most,
  never an error; weaker when one of the notes is short or an inner voice. [P] (differs from the modal species 1, where it is
  an error: **[?]**)
- Many parallel thirds or sixths in a row: suggestion (the two voices act as one), counted like the modal rule. [P: "almost
  as dependent as octaves"; the count of three is ours]
- Similar motion into a dissonant interval: suggestion (it over-emphasises the dissonance). [P]
- A dissonance does not resolve by similar motion onto an octave or unison. [P] error where it is a resolution, so
  species 2 and later.
- Both voices leaping in the same direction at once: rare, suggestion. [P]

Unisons and crossing:
- Voices may cross freely in two-part writing but must not stay crossed long (each keeps its own pitch location). [P] suggestion.
- Short unisons are normal, usually when one voice is rhythmically weak. Approaching a unison from a second while the other
  note is held is avoided (the moving voice seems to vanish); leaving a unison by a second, or approaching it by a skip,
  is fine. [P] suggestion.
- Overlapping (a voice moving beyond the note the other has just left) is avoided in strict counterpoint. [P] suggestion.

Opening and closing [C, not in Piston as exercises of this kind]:
- Open on a perfect consonance (unison, octave, fifth) or, in the upper voice, a third; the lowest voice starts on the tonic
  or dominant. **[?]**
- Close on the tonic: unison or octave, preceded by the leading tone (raised in minor) resolving to the tonic, with the
  other voice approaching the tonic by step from above or the dominant by leap. **[?]**
- The penultimate sonority implies the dominant (V or vii). **[?]**

## 2. Melodic rules (each voice) [P]

- Stepwise motion is the rule, skips are for variety; most intervals are seconds. After a skip as large as a seventh or
  an octave the line almost always turns back the other way. Larger skips than an octave: rare. [P]
- Augmented intervals tend to expand and diminished ones to contract; leading tone and chromatically raised notes go up,
  lowered notes go down (tendency tones; not doubled). [P]
- One main high point (and low point), reached once; the high points of two voices should not coincide. [P]
- A pitch location (centre of gravity) for the phrase: the line stays balanced around it; a change of location breaks the
  line. [P]
- Avoid too many repeated notes or too much prominence on one note; avoid melodic movement in half steps for long. [P]
- The tritone: the leading tone going to the tonic in one voice while the fifth degree goes down to the fourth in the
  other (cross relation, "diabolus") is avoided unless the fourth degree continues downward; in an inner voice it is free.
  [P] suggestion.
- Cross relations of raised/lowered 6th and 7th degrees in minor: common; chromatic movement in one voice against diatonic
  in the other is the stronger effect; do not move both voices chromatically at the same time. [P] remark.
- The ear hears the compound line when a melody alternates between registers; allowed. [P]

## 3. Dissonance and non-harmonic tones (species 2 and later) [P]

Allowed forms, each with its conditions (in a first draft these are the only ways to place a dissonance):
- **Passing tone**: between two chord tones, by step in one direction; may fall on the beat but has no rhythmic weight. [P]
- **Neighbour (auxiliary)**: leaves a note by step and returns to it. [P] (modal species: an error; tonal: allowed)
- **Appoggiatura**: has rhythmic weight, usually approached by leap (or by step in the opposite direction), resolves by step,
  up or down; stronger when long. [P] **[?]** allowed already in species 2/3 or only from species 5.
- **Suspension**: prepared by a consonance (note tied over), dissonant on the strong beat, resolved by step (down usually; up
  for leading tones and raised notes). The held note is normally a chord tone; the dissonance lasts at least a short beat. [P]
- **Anticipation**: shorter than the note it anticipates; weak. [P]
- **Escape tone (echappee)**: leaves by step, returns by a leap of a third. [P]
- **Cambiata**: approached by a leap of a third, resolves by step into the final note. [P]
- A dissonance resolves by its tendency; the resolution note is not doubled in the other voice in a way that forces the
  first voice against its tendency, and the note of resolution is not placed a second above or below the dissonance. [P]
- Dissonant intervals as vertical sonorities (seconds, sevenths, ninths, stacked fourths) are normal in good counterpoint,
  provided the notes are non-harmonic tones against a simple chord. [P]

## 4. Proposed ladder for the tonal species (our own construction) [?]

Two voices first (the pilot). The cantus firmus is a tonal melody (major or minor, harmonic or melodic minor).

1. **Note against note**: consonance on every note; implied harmony must be tonally sound (sequence of sonorities that
   can be read as roots with tonic and dominant prominent); rules of sections 1-2; the cadence of section 1.
2. **Two against one**: strong beat consonant; weak beat consonant or passing tone or neighbour; no suspensions yet.
3. **Four against one** (quarter notes): as above, plus the cambiata and the escape tone; the first beat consonant.
4. **Syncopation** (suspensions): the suspension chain with its resolutions, the common ones (7-6, 4-3, 9-8, and 2-3 in the
   bass); a missed suspension where it could be used is a suggestion as in the modal rule.
5. **Free (florid)**: all of section 3 and mixed rhythm; the check follows the five qualities of section 0, with more
   suggestions than errors.

Three and four voices later (voices enter at different times, the third voice adds only pairs of the two-voice rules; the
fourth is relaxed when a third or fifth lies below; doublings are free except tendency tones; spacing has no rule beyond
clarity). [P]

## 5. Decisions for the owner

1. The reference for tonal rules where manuals differ: Piston only, or Piston plus a second source (Kennan / Gauldin /
   Prout, which would then be consulted the same way).
2. Hidden fifths/octaves: suggestion (Piston) or error (stricter manuals)?
3. Opening and closing formulas (section 1, [C]): which to impose as errors.
4. Strictness of the first species: must the sonority sequence be analysable as chords, or only checked loosely?
5. Appoggiaturas, neighbours and cambiata in species 2 and 3: from which species?
6. Minor: which forms of the 6th and 7th are allowed where (melodic minor ascending/descending vs. harmonic), and the
   cross-relation policy.
7. Does the score add a rhythmic-independence share (species 3-5)?

## 6. Canon (from Piston, chapter on canon; for the later canon design)

- The canon is defined by the **time interval** (delay) and the **harmonic interval** (transposition); a second voice may
  follow at any interval and any delay. [P]
- Easiest to hear and to write: the octave (or unison) at one or two bars; the shorter the delay, the harder to write;
  the second voice should enter on a similar metric position. [P]
- Octave canons tend to stay on the same chord (the answer asks for the same harmony); other intervals shift the harmony
  and change the size of some melodic intervals (a transposition in the scale, not exact), so the leader must be written
  with the resulting harmony in mind, and accidentals can be introduced in the follower for secondary dominants or a
  mode change. [P] (this is the "tonal" transposition the owner asked for; "real" transposition keeps exact intervals)
- The prominent degrees of the leader are answered by other degrees (a canon at the fifth below answers the tonic by the
  subdominant): too much of the answered degree implies the wrong key. [P]
- **Contrary motion (inversion)**: the answer mirrors the leader's direction; the choice of the axis (which degree answers
  the tonic) fixes which degrees correspond; Piston lists six standard schemes (tonic answered by tonic, by the dominant,
  by the third degree, ... and the minor-mode versions), the most used being the one where tonic and dominant exchange, and the
  one where the tonic stays the tonic with dominant and subdominant exchanged. Chromatic alterations are used freely to improve
  the harmony. [P] The inversion axis should be an option.
- The canon may be at any harmonic interval, with or without free accompanying voices. The final form: the second voice is a
  true reproduction of the first, except for chromatic alterations (so the correction of a canon has two tasks: is the
  follower still a faithful reproduction, and does the result work as counterpoint). [P]
- Method he recommends (useful for a generator): write a bit of the leader, copy it into the follower, write the next bit
  of the leader against the follower, and so on; avoid a mechanical symmetry where a later bit repeats the first.
- Other types (augmentation, diminution, retrograde / crab, circular, with free parts) are in the following chapter, not
  yet read.
