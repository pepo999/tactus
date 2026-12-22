# Canon after Dubois: design

Status: all stages built (A, B and C 2026-12-14, D 2026-12-15); rules checked on his examples 2026-12-22 (`rule-check.md`). Replaces the scope of `canon-design.md` and `canon-multivoice-design.md`; their editor, save
format and live follower stay. Source: Dubois, part two, pp. 73-84 (private copy, nothing is copied into the app).

## 1. The exercises, in Dubois' order of difficulty

The setup gets one "Type" choice listing these, then only the settings that type needs. Nothing is locked.

| # | Type | Voices | Today | Work |
|---|---|---|---|---|
| 1 | Similar motion: unison, every interval above and below, octave | 2 | built | - |
| 2 | Contrary motion (inversion) | 2 | built | - |
| 3 | Retrograde bar by bar, or by two-bar phrase; with or without inversion | 2 | built | - |
| 4 | Augmentation | 2 | built | - |
| 5 | Diminution | 2 | built | - |
| 6 | Counter-time: the answer enters after an odd number of crotchets, so strong and weak beats swap | 2 | built | - |
| 7 | Two voices in imitation over a given cantus firmus | 3 | built | - |
| 8 | Canon in three voices | 3 | built (semibreves) | florid |
| 9 | Two voices in imitation and one free voice over a cantus firmus | 4 | no | new |
| 10 | Three voices in imitation over a cantus firmus | 4 | no | new |
| 11 | Canon in four voices | 4 | built (semibreves) | florid |

Later, not now: interrupted imitation (every note followed by an equal rest), periodic imitation (voices swap roles), the
the double canon.

## 2. Rules of the game

- **Rests (2026-12-22).** Allowed in the leader and the free parts (crotchet, minim, whole bar); the answer repeats the leader's.
  Limits in `rules/canon/rests.ts` and `cadenceRest` in `structure.ts`.
- **Infinite canon (2026-12-22, PDF 84).** Two to four voices, similar or contrary motion, no cantus firmus: no close, no free bars; the end
  of the leader is its beginning again. `rules/canon/infinite.ts`.
- **In three (2026-12-22).** A 3/4 canon for every type and number of voices, without a cantus firmus. Judged in doubled values, as the
  3/2 he writes. `rules/canon/triple.ts`, `figures.ts`.
- **Florid only.** The semibreve level goes (your decision), and with it the whole-piece crab canon.
- The user writes the leader; the followers are derived live; **Correggi only**.
- "Real" answer = Dubois' regular imitation (same intervals exactly); "tonal" answer = irregular (within the key). As now.
- The strict imitation stops 1-4 bars before the end; those bars are free, for the cadence. As now.
- Cantus firmus forms: the cantus is given in semibreves, 8-14 notes, and every voice must be right against it. The other
  rules are the canon's Dubois rules already built; chords are judged once all voices have entered.

## 3. What gets simpler

With no solver and no semibreve level, the measured tables of offered setups (`core/canonOffered.ts`) and the two canon
generators are needed only for the "?" examples. I propose to **delete them**: every setup that is structurally possible is
offered, and the examples are a few short ones I write myself, checked by the rules in the tests. The risk: a student can pick a
setup, or be given a cantus firmus, that is very hard or impossible to complete. "New cantus firmus" is the way out.

## 4. Stages

| Stage | Content |
|---|---|
| A | Florid only; "Type" setup; all setups offered; new examples and theory text; old semibreve saves dropped |
| B | Retrograde by bar and by phrase; counter-time |
| C | Types 7 and 8 (three voices) |
| D | Types 9, 10 and 11 (four voices) |

Each stage leaves the app usable and can be released on its own.

## 5. Owner's decisions (2026-12-14)

1. The canon generators and offered tables are deleted. A setup is disabled only when it is provably impossible (or the owner
   finds it impractical).
2. The "?" examples are fixed text (`app/theory/canonExamples.ts`), drafted with our generator before it was removed, never
   taken from Dubois.
3. The cantus firmus may be in any voice (soprano, alto, tenor, bass), bass by default. "Nuovo canto fermo" appears only for
   canons that have one.
4. Retrograde by one bar and by two bars.
5. Both tonal and real answers.
6. Saved semibreve canons may be dropped.
