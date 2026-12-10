# Keyboard (Tastiera) and Temperament (Accordatura): design

Status: BUILT (see "Implementation notes" at the end for what differs from the text below). Owner's requests:

- **A.** A "Tastiera" / "Keyboard" entry in Strumenti / Tools: a piano keyboard on screen that plays with the global sound
  (oscillators, presets, vibrato, master volume) and with the temperament of B.
- **B.** A global setting "Accordatura" / "Temperament": a tuning other than equal temperament, used by every playback
  (counterpoint, Armonia, canon, dictation, intervals, keyboard) and by the tuner.

Items marked **[Q n]** wait for the owner (section 10). Each one has a recommended answer, and the design below is written
with that answer, so a "yes" changes nothing.

Words used here:
- **ET**: 12-tone equal temperament, what the app plays today.
- **Deviation**: how many cents a note is above (+) or below (-) the same note in ET with the same A4.
- **Line of fifths position `n`** of a spelled note: C = 0, G = 1, D = 2, A = 3, E = 4, B = 5, F = -1, and a sharp adds
  7, a flat takes 7 away (F# = 6, C# = 7, G# = 8, Bb = -2, Eb = -3, Ab = -4, Db = -5). Formula:
  `fifths(step, alter) = [0, 2, 4, -1, 1, 3, 5][step] + 7 * alter`.

---

## 1. Decisions in short

| # | Decision | Why |
|---|---|---|
| D1 | Two kinds of temperament. **Fixed** ones (Werckmeister III, Kirnberger III, Vallotti, Young) are tables of 12 values in C. **Tonic** ones (Pythagorean, quarter-comma meantone, just) are turned to the tonic of the music and use the note's spelling. Equal is both. [Q1] | Well temperaments were made to play in every key, and their key colour (C purer than F#) is the reason to choose them, so they stay in C as in the historical tables. Meantone, Pythagorean and just intonation have a wolf or bad thirds a few fifths from their centre. In C they make an exercise in F# major or C# minor (the app offers these keys) sound out of tune. Turned to the tonic, every exercise sounds the way the temperament means it to sound. Just intonation only makes sense relative to a tonic. |
| D2 | Tonic temperaments use the **spelling** (G# is not Ab) when the note has one (every exercise note has one: `Pitch`). When a note has only a MIDI number (keyboard, tuner, the settings test note), they use a **12-key window** of fifths positions `-4..+7` from the tonic. | Meantone and just intonation are not 12-note systems. G# and Ab differ by 41 cents in meantone. The spelling is already in the model, so singers, ensembles and exercises get the right note. The window `-4..+7` (Ab..C# for C) covers b6 and b3 of minor and the leading tone of major and minor. The historical window Eb..G# (`-3..+8`) would make the b6 of every minor key a wolf. The same window gives the tuner's own note names (C#, Eb, F#, Ab, Bb). |
| D3 | **Reference note.** A fixed temperament keeps **A4 at the "Intonazione" frequency** exactly, and the other notes move. A tonic temperament keeps **the tonic at its ET frequency** (with that A4). | A fixed table is tuned from the A of a fork, as a harpsichordist does. With a tonic temperament, the key centre stays the same whichever temperament is chosen, so changing the temperament does not move the whole exercise up or down. With equal temperament both rules give 0, so the sound is unchanged. |
| D4 | The audio layer gets **cents per note** (`TimedNote.cents`, worked out by a pure function). Audio only multiplies the frequency by `2^(cents/1200)`. No engine is restructured. | The engines, buffers and look-aheads were tuned on the owner's phone (CLAUDE.md, audio rounds). Adding a number to each note changes nothing in timing or node count. Equal temperament gives `cents = 0`, so the frequencies are exactly the same as today. |
| D5 | Interval questions are tempered **from the lower note** (tonic temperaments: the lower note is the tonic and the upper note is spelled as the interval's name), or from the C table (fixed temperaments). [Q3] | The answer buttons are interval names (m3, M3...). Spelling the upper note from the name (a m3 is a third, not an augmented second) gives the interval the temperament means, for example a 5/4 third in just intonation and a 386-cent third in meantone. |
| D6 | The tuner **follows the temperament**: the target of each note is the tempered frequency. For tonic temperaments it uses the "tonica degli strumenti" setting. Note names follow the 12-key window (same names as today for the window `-4..+7`). [Q2] | A musician who chooses Werckmeister wants to tune the harpsichord to it. The tuner and the keyboard share the same mapping, so a key that sounds right on the keyboard reads "in tune". |
| D7 | The keyboard has its own **voice pool of monophonic `Tone.Synth`s** on the **'preview' engine**, with real note-on / note-off (`keyDown`, `keyUp`). It does not use PolySynth. | Today every note has a fixed length (`triggerAttackRelease`). A key must sound until it is lifted. PolySynth matches a release to a voice by the **rounded MIDI number** of the frequency (Tone 15.1, `PolySynth._triggerRelease`: `new MidiClass(...).toMidi()`). With temperament cents, oscillator cents and an A4 other than 440, two held keys can round to the same number, and lifting one would release the other. An own pool, addressed by key, cannot mix them up. It is built when the screen opens (CLAUDE.md: building voices while music plays glitched on the phone). The 'preview' engine is the lowest latency that did not crackle on the phone ('playback' buffer, 0.02 s look-ahead). |
| D8 | Scrolling and hit testing are **done by the app** (a translated strip of keys, `touch-action: none`). The browser's native scroll is not used. | Native scrolling cancels the pointers of a held note (`pointercancel`) and fights multitouch. A pure geometry module can be tested. |
| D9 | The key size is saved as a **key width in px**, not as a number of keys. | The same width gives about 8 keys in portrait and about 18 in landscape, and the keys stay the right size for a finger in both. A count of keys would make keys huge in landscape or tiny in portrait. |
| D10 | Full screen: the Fullscreen API on the keyboard screen element, then `screen.orientation.lock('landscape')` when it exists. If either is missing (iPhone Safari has no element full screen), a CSS "pseudo full screen" covers the viewport. Nothing is rotated by CSS. The manifest stays `portrait`. [Q6] | A CSS rotation would break the pointer coordinates and the hit test. Locking only while in full screen keeps the rest of the app in portrait, as it is now. |

---

## 2. Temperament tables (exact)

### 2.1 Constants (cents)

```
PURE_FIFTH        = 1200 * log2(3/2)               = 701.955000865
SYNTONIC_COMMA    = 1200 * log2(81/80)             =  21.506289597
PYTHAGOREAN_COMMA = 1200 * log2(531441/524288)     =  23.460010385
SCHISMA           = PYTHAGOREAN_COMMA - SYNTONIC_COMMA = 1.953720788
MEANTONE_FIFTH    = 1200 * log2(5) / 4             = 696.578428466   (pure fifth - SYNTONIC_COMMA/4)
```

Compute everything from these formulas in code. The tables below are only there to check against (tests: equal within
0.001 cent).

### 2.2 Tonic temperaments (by line of fifths)

`n` = fifths position of the note minus fifths position of the tonic (both spelled; no reduction, `n` can be any integer).

- **Pythagorean**: `dev(n) = n * (PURE_FIFTH - 700)`
- **Quarter-comma meantone**: `dev(n) = n * (MEANTONE_FIFTH - 700)`
- **Just intonation (5-limit)**: `dev(n) = n * (PURE_FIFTH - 700) - k(n) * SYNTONIC_COMMA`, with `k(n) = floor((n + 1) / 4)`.
  This gives the classic ratios from the tonic: 16/15, 9/8, 6/5, 5/4, 4/3, 45/32, 3/2, 8/5, 5/3, 9/5, 15/8. The remote
  sharps are 25/24 (C#), 25/16 (G#) and 75/64 (D#), and Gb is 36/25. The minor seventh is 9/5, not 16/9 [Q8].

The deviation of a note is from ET of the same MIDI number with the tonic at its ET frequency (D3). So the frequency is
`ET(midi, a4) * 2^(dev/1200)` and nothing else needs reducing by octaves. Check table, tonic C:

| note | n | Pythagorean | Meantone 1/4 | Just k | Just dev | Just cents above tonic |
|---|---|---|---|---|---|---|
| Cb | -7 | -13.685 | +23.951 | -2 | +29.328 | 1129.328 |
| Gb | -6 | -11.730 | +20.529 | -2 | +31.283 | 631.283 |
| Db | -5 | -9.775 | +17.108 | -1 | +11.731 | 111.731 |
| Ab | -4 | -7.820 | +13.686 | -1 | +13.686 | 813.686 |
| Eb | -3 | -5.865 | +10.265 | -1 | +15.641 | 315.641 |
| Bb | -2 | -3.910 | +6.843 | -1 | +17.596 | 1017.596 |
| F | -1 | -1.955 | +3.422 | 0 | -1.955 | 498.045 |
| C | 0 | 0 | 0 | 0 | 0 | 0 |
| G | +1 | +1.955 | -3.422 | 0 | +1.955 | 701.955 |
| D | +2 | +3.910 | -6.843 | 0 | +3.910 | 203.910 |
| A | +3 | +5.865 | -10.265 | 1 | -15.641 | 884.359 |
| E | +4 | +7.820 | -13.686 | 1 | -13.686 | 386.314 |
| B | +5 | +9.775 | -17.108 | 1 | -11.731 | 1088.269 |
| F# | +6 | +11.730 | -20.529 | 1 | -9.776 | 590.224 |
| C# | +7 | +13.685 | -23.951 | 2 | -29.328 | 70.672 |
| G# | +8 | +15.640 | -27.373 | 2 | -27.373 | 772.627 |
| D# | +9 | +17.595 | -30.794 | 2 | -25.418 | 274.582 |
| A# | +10 | +19.550 | -34.216 | 2 | -23.463 | 976.537 |
| E# | +11 | +21.505 | -37.637 | 3 | -43.014 | 456.986 |

**12-key window** (notes with no spelling: keyboard, tuner, test note): for pitch class `p` and tonic pitch class `t`, `n`
is the only value in `-4..+7` with `(7 * n) mod 12 == (p - t) mod 12`.

Wolf on the 12-key window (from the tonic): the fifth from `n = +7` (#1) to `n = -4` (b6), for example C#-Ab in C.
It is 678.495 cents in Pythagorean and 737.637 in meantone. In just intonation the fifth 2-6 (D-A in C) is 680.449 even
with spelling.

### 2.3 Fixed temperaments (12 values in C)

Built along the chain of fifths C-G-D-A-E-B-F#-C#-G#-Eb-Bb-F-(C). Every fifth is `PURE_FIFTH` except the ones listed:

- **Werckmeister III** (1691): C-G, G-D, D-A and B-F# narrowed by `PYTHAGOREAN_COMMA / 4`.
- **Kirnberger III** (1779): C-G, G-D, D-A, A-E narrowed by `SYNTONIC_COMMA / 4` (meantone fifths, so C-E is a pure 5/4).
  F#-C# narrowed by `SCHISMA`.
- **Vallotti** (c. 1754): F-C, C-G, G-D, D-A, A-E, E-B narrowed by `PYTHAGOREAN_COMMA / 6`.
- **Young** (1799, Young's "No. 2"): C-G, G-D, D-A, A-E, E-B, B-F# narrowed by `PYTHAGOREAN_COMMA / 6`.

Algorithm: `c[C] = 0`. For each fifth, `next = (previous + fifth) mod 1200`. Test that the twelve fifths add up to
7 x 1200 exactly. Table `cents[pc]` (C = 0 ... B = 11) is the cents above C. `devC[pc] = cents[pc] - 100 * pc`. Because of
D3 (A is the reference), the deviation used is `dev[pc] = devC[pc] - devC[9]`.

Cents above C:

| | C | C# | D | Eb | E | F | F# | G | G# | A | Bb | B |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Werckmeister III | 0 | 90.225 | 192.180 | 294.135 | 390.225 | 498.045 | 588.270 | 696.090 | 792.180 | 888.270 | 996.090 | 1092.180 |
| Kirnberger III | 0 | 90.225 | 193.157 | 294.135 | 386.314 | 498.045 | 590.224 | 696.578 | 792.180 | 889.735 | 996.090 | 1088.269 |
| Vallotti | 0 | 94.135 | 196.090 | 298.045 | 392.180 | 501.955 | 592.180 | 698.045 | 796.090 | 894.135 | 1000.000 | 1090.225 |
| Young | 0 | 90.225 | 196.090 | 294.135 | 392.180 | 498.045 | 588.270 | 698.045 | 792.180 | 894.135 | 996.090 | 1090.225 |

Deviation used (`dev`, relative to ET with A fixed):

| | C | C# | D | Eb | E | F | F# | G | G# | A | Bb | B |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Werckmeister III | +11.730 | +1.955 | +3.910 | +5.865 | +1.955 | +9.775 | 0 | +7.820 | +3.910 | 0 | +7.820 | +3.910 |
| Kirnberger III | +10.265 | +0.490 | +3.422 | +4.400 | -3.422 | +8.310 | +0.488 | +6.843 | +2.445 | 0 | +6.355 | -1.467 |
| Vallotti | +5.865 | 0 | +1.955 | +3.910 | -1.955 | +7.820 | -1.955 | +3.910 | +1.955 | 0 | +5.865 | -3.910 |
| Young | +5.865 | -3.910 | +1.955 | 0 | -1.955 | +3.910 | -5.865 | +3.910 | -1.955 | 0 | +1.955 | -3.910 |

Fixed temperaments ignore spelling (G# and Ab are the same key). They have no wolf.

### 2.4 Equal

`dev = 0` everywhere. Code path: `temperNotes` returns the notes untouched (no `cents` field), so playback is the same
as today down to the bit.

### 2.5 Where the tonic comes from

| Playback | Tonic for tonic temperaments |
|---|---|
| Counterpoint exercise, its note previews, the theory examples | `tonicOf(exercise tonality)` |
| Armonia, canon (all their playback and previews) | the exercise's tonality |
| Melodic dictation (melody, tonic chord, previews, "my notes") | `melody.tonality` |
| Intervals | the lower note of the question (D5) |
| Keyboard, tuner, settings test note | `AppSettings.temperament.tonic` ("Tonica degli strumenti") |
| Solfeggio guide note, metronome | not tempered (unpitched / one fixed C5; no musical meaning) |

---

## 3. Data model and settings

### 3.1 `core/temperament.ts` (new, pure)

```
export type TemperamentId = 'equal' | 'pythagorean' | 'meantone' | 'werckmeister3' | 'kirnberger3' | 'vallotti' | 'young' | 'just';
export const TEMPERAMENT_IDS: readonly TemperamentId[]   // this order is the order of the select
export const DEFAULT_TEMPERAMENT: TemperamentId = 'equal';
export type TemperamentAnchor = 'fixed' | 'tonic';
export function anchorOf(id): TemperamentAnchor          // equal: 'fixed' (irrelevant)
export function isTemperamentId(value: unknown): value is TemperamentId

/** Settings value: the temperament and the tonic of the instruments (keyboard, tuner, test note) for the tonic ones. */
export interface TemperamentSettings { readonly id: TemperamentId; readonly tonic: PitchClass }
export const DEFAULT_TEMPERAMENT_SETTINGS = { id: 'equal', tonic: C natural }
export function parseTemperamentSettings(data: unknown): TemperamentSettings   // strict: unknown id -> equal; tonic must be one of INSTRUMENT_TONICS, else C
export const INSTRUMENT_TONICS: readonly PitchClass[]    // the tonics offered by tonalityChoice.ts: C D E F G A B Bb Eb Ab F# C#

export function fifthsOf(pc: PitchClass): number
export function deviation(id, note: { midi: number; pitch?: Pitch }, tonic: PitchClass): number   // cents, D1-D3
export function windowSpelling(pitchClass: number, tonic: PitchClass): PitchClass               // 12-key window -4..+7 (may give a double sharp for remote tonics: callers that print names fall back to the tuner's name)
export function keyDeviations(id, tonic: PitchClass): readonly number[]                         // 12 values by pitch class, for keyboard/tuner/test note
export function intervalDeviation(id, lowerMidi: number, semitones: number): { lower: number; upper: number }
export const INTERVAL_FIFTHS = { 1: -5, 2: 2, 3: -3, 4: 4, 5: -1, 6: 6, 7: 1, 8: -4, 9: 3, 10: -2, 11: 5, 12: 0 }  // spelling of each answer (the tritone as an augmented fourth)
export function temperNotes(notes: readonly TimedNote[], id, tonic: PitchClass): TimedNote[]   // equal: same array
export function wolfOf(id): { from: number; to: number } | undefined                             // for the description line (fifths positions from the tonic)
```

For a note without `pitch`, `deviation` uses `windowSpelling`. For fixed temperaments, `pitch` and `tonic` are ignored.

### 3.2 `core/tuning.ts`

Add `temperedFrequency(midi, a4, cents) = frequencyOf(midi, a4) * 2 ** (cents / 1200)`. `frequencyOf` is unchanged.

### 3.3 `core/playback.ts`

- `PlaybackEvent.pitch?: Pitch` (optional; `playbackEvents` sets it from the held note).
- `TimedNote.pitch?: Pitch` and `TimedNote.cents?: number` (absent = 0). `toSeconds` copies `pitch`.
- No other change. `toSeconds` stays "the one place every playback goes through" for timing. The tempering is one
  more pure step after it.

### 3.4 `core/keyboard.ts` (new, pure: the keyboard's saved options)

```
export type KeyColors = 'classic' | 'inverted' | 'theme';
export interface KeyboardSettings {
  readonly colors: KeyColors;        // default 'classic'
  readonly names: boolean;           // default false
  readonly keyWidth: number;         // px of a white key, 28..96, whole numbers, default 46
  readonly lock: boolean;            // swipe disabled, default false
  readonly first: number;            // MIDI of the leftmost visible white key, 21..108, a white key, default 48 (C3)
}
export const MIN_KEY_WIDTH = 28, MAX_KEY_WIDTH = 96, DEFAULT_KEY_WIDTH = 46;
export function parseKeyboardSettings(data: unknown): KeyboardSettings   // field by field; a black-key `first` moves down to the white key below
```

`first` is saved so that the keyboard opens where it was left. The screen clamps it to the visible width at run time,
not in the parser.

### 3.5 `app/settings.ts`

- `AppSettings.temperament: TemperamentSettings` (parsed by `parseTemperamentSettings`; missing = equal, C).
- `AppSettings.keyboard: KeyboardSettings` (parsed by `parseKeyboardSettings`).
- Both added to `DEFAULT_APP_SETTINGS` and `parseAppSettings`. Old saves load with equal temperament and the default
  keyboard.

### 3.6 `app/main.ts`

`update`: nothing new for audio (the temperament is applied per playback, not kept in audio). Deep link `keyboard:
keyboardScreen`.

---

## 4. Applying the temperament to playback

### 4.1 Pure step + one app helper

`app/temper.ts` (new, small): `tempered(context, notes, tonality?: Tonality)` reads `context.settings().temperament` and
calls `temperNotes(notes, id, tonality ? tonicOf(tonality) : settings.tonic)`. Every screen calls it right after
`toSeconds` (or on the one preview note), before `player.play` / `playNotes`.

Call sites (from `grep playNotes( / toSeconds(`):

| File | Line today | Change |
|---|---|---|
| `screens/exercise.ts` | preview `playNotes([{ midi: pitchMidi, ... }])` (~455); play request (~469) | add `pitch`, wrap with `tempered(..., tonality)` |
| `screens/harmony.ts` | preview (~389), play (~396) | same |
| `screens/canon.ts` | previews (~301, ~389), play (~307) | same |
| `screens/dictation.ts` | preview (~211), melody (~220), mine (~231) | same; `ear/dictation.ts` `sequenceEvents` and the tonic chord set `pitch` |
| `screens/intervals.ts` | `playNotes(toSeconds(intervalEvents(q), ...))` (~48) | apply `intervalDeviation` to the two notes (D5) |
| theory examples (`screens/theory.ts` and the canon/ornament example players, if they play) | their `toSeconds` | same, with the example's tonality |
| `audio.ts` `playTestNote` | `frequencyOf(60, tuning)` | `temperedFrequency(60, tuning, keyDeviations(...)[0])`. The cents are passed in by the caller (settings screen), so audio stays free of settings |

A developer must grep again at implementation time. The ornament work in progress (`harmonyOrnaments`) may add play
sites.

### 4.2 `app/audio.ts` (minimal)

- `playNotes`: `const frequency = temperedFrequency(timed.midi, tuning, timed.cents ?? 0)`. Nothing else changes.
- `playRhythm` guide note and the metronome: unchanged.
- Known risk, not new: `triggerAttackRelease` releases by rounded MIDI (D7). Two notes held at once in one PolySynth
  whose tempered frequencies round to the same MIDI number can swap their releases. This already happens today with
  unisons between voices. With cents it can also happen between two different notes a semitone apart when A4 is
  moved toward the ±50-cent edge. The effect is that one note ends early or late by the length of the overlap; nothing
  clicks. Not fixed in this design. If the owner hears it, the fix is a per-voice PolySynth (one per written voice) or
  an own pool as in 5.4.

### 4.3 Melodic and harmonic intervals

`intervalDeviation(id, lower, semitones)`:
- tonic temperaments: `lower = 0`, `upper = dev(INTERVAL_FIFTHS[semitones])` (an octave: 0);
- fixed: `lower = dev[lower mod 12]`, `upper = dev[(lower + semitones) mod 12]` from the C table, so the same interval
  differs a little by place (up to about ±12 cents, the colour of the temperament);
- equal: both 0.
The answer and the check (by semitones) do not change. The interval screen shows nothing new. The temperament name is
on the settings screen [Q3].

---

## 5. The keyboard (Tastiera)

### 5.1 Entry and screen

- `screens/toolsMenu.ts`: a third card "Tastiera" / "Keyboard", subtitle "Suona con il suono e l'accordatura scelti" /
  "Play with the chosen sound and tuning". Deep link `#keyboard`. New icon `piano` in `icons.ts` (three white keys with
  two black keys, line style like the others).
- `screens/keyboard.ts` (new). Layout from top to bottom (not in full screen):
  1. header: back arrow, title, and on the right three icon buttons: **lock** (`lock` / `unlock` icons, `aria-pressed`),
     **full screen** (`fullscreen` icon), **gear** (`gear`);
  2. **range bar**: a thin strip (about 22 px) with all 88 keys drawn small and a frame showing the visible part. Drag
     or tap it to move the keyboard. It works even when the swipe is locked;
  3. **the keys**, as tall as the space left (at least 40% of the viewport height).
- Full screen: only the keys, plus two small round icon buttons at the top corners, a bit transparent: **exit**
  (`fullscreenExit`, top left, does what back would do to full screen) and **gear** (top right). This is the owner's
  "only the gear and a back/exit button". The lock is reached in the gear sheet [Q5].
- All controls are icons with `aria-label` and `title` in both languages. No pop-ups.

### 5.2 Gear sheet (options)

A panel that slides up from the bottom, inside the keyboard screen element (in full screen only the subtree of the
full-screen element is visible, so the sheet must be inside it). The same pattern as the badge sheet. A tap outside or
on the gear again closes it. Contents, each saved at once in `AppSettings.keyboard`:
- "Colori dei tasti" / "Key colours": select or three chips: "Bianco e nero" (classic), "Nero e bianco" (inverted,
  Hammond style), "Colori del tema" (theme).
- "Nomi delle note" / "Note names": switch.
- "Larghezza dei tasti" / "Key width": slider 28..96 px, with the result "≈ n tasti visibili" / "≈ n keys in view"
  next to it.
- "Blocca lo scorrimento" / "Lock scrolling": switch (the same state as the lock icon).
- A muted line with the temperament in use and, for a tonic temperament, its tonic. Tapping it does nothing: the setting
  lives on the global settings screen (one source of truth).

### 5.3 Pure geometry: `app/keyboard/layout.ts` (+ tests)

- Range: MIDI 21 (A0) to 108 (C8), 52 white keys and 36 black keys.
- `whiteIndex(midi)` (A0 = 0), `isBlack(midi)`.
- Black key: width `0.58 * W`, height `0.62 * H`, centred on the line between its two white keys and moved by
  `[C# -0.10, D# +0.10, F# -0.12, G# 0, A# +0.12] * W` (the usual piano look; simple constants).
- `layout(first, keyWidth, viewWidth)` -> visible keys with x, w, h, and `maxFirst` (the last white key that still fills
  the view).
- `keyAt(x, y, layout)`: black keys first (they lie on top), then white keys. Returns a MIDI number or undefined.
- `offsetFor(first, keyWidth)` and the reverse `firstAt(offsetPx)` (snap to a white key).
- Range bar: `barWindow(first, visibleWhites)` -> share of the bar, and `firstFromBar(share)`.

### 5.4 Pure gestures: `app/keyboard/gestures.ts` (+ tests)

A small state machine keyed by `pointerId`. Input: `down(id, x, y, t)`, `move(id, x, y)`, `up(id)`, `cancel(id)`.
Output: a list of actions `press(midi, id)`, `release(id)`, `scrollBy(dx)`, `snap()`.

- `down`: the key under the finger is pressed at once (no wait, so there is no latency).
- `move`:
  - **locked**, or more than one pointer down: glissando. When the key under the finger changes, release the old key and
    press the new one (only if the finger is on a key).
  - **unlocked** and this is the only pointer: if the finger has moved more than `SWIPE_SLOP = 12 px` horizontally (and
    more horizontally than vertically), the gesture becomes a scroll. The note is released, `scrollBy(dx)` follows the
    finger, and `snap()` on `up` snaps to a white key. No momentum (kept simple).
- `up` / `cancel`: release.
- Also release everything (`allKeysUp`) on `visibilitychange` (hidden), `blur`, leaving the screen, leaving full
  screen, and opening the gear sheet.
- The keys element has `touch-action: none` and `user-select: none`, listens to `pointerdown/move/up/cancel` and calls
  `setPointerCapture` on down (so `move` keeps coming when a finger leaves the element). The key under the finger is
  found with `keyAt`, not with `elementFromPoint`.

### 5.5 Sound: sustained notes in `app/audio.ts`

New exports (the only new audio path):

```
export async function keyboardOn(settings: SoundSettings): Promise<void>  // ready('preview'), build or refresh the key pool, setVoices(KEYBOARD_VOICES)
export function keyDown(key: number, frequency: number): void             // key = MIDI number; a key already down is first released
export function keyUp(key: number): void
export function allKeysUp(): void
```

- Key pool (field `keys` on the 'preview' `Engine`): for each of the `OSCILLATOR_COUNT` oscillators, `KEY_VOICES = 12`
  monophonic `Tone.Synth`s with `oscillatorFor(waveform)`, the envelope, and `volume = levelOf(o, onCount)`. All are
  connected to the engine's `master` (so the vibrato, the master volume and the limiter apply as for any note). A voice
  `v` is shared by all oscillators, so pressing a key uses `synths[o][v]` for every oscillator that is on, at
  `frequency * semitoneRatio(semitones, cents)`.
- Allocation: a free voice, otherwise the one released longest ago, otherwise the oldest held one (stolen). `Map<key, v>`.
- `keyDown`: `synth.triggerAttack(f, Tone.now())` on the preview context (look-ahead 0.02 s: about 20 ms more than the
  output buffer. An attack at `currentTime` could start in the past and cut the attack ramp, so it is not used).
- `keyUp`: `triggerRelease(Tone.now())`.
- `applySound` also refreshes the key pool when it exists, with the same "only if waveform or envelope changed" rule
  (`applied`) as the PolySynths, so nothing rebuilds a sounding voice.
- It is built only by `keyboardOn` (called from the click that opens the screen, which is a user gesture, so
  `Tone.start` is allowed) and kept afterwards (as the click players are). Built in the 'preview' context: `keyboardOn`
  calls `ready('preview')` first. This avoids the known quirk where `applySound` builds another engine's nodes under the
  current context (CLAUDE.md, vibrato bug).
- Level: `setVoices(KEYBOARD_VOICES = 4)` (-4.5 dB, the four-voice level) when the screen opens. Ten fingers with four
  oscillators will lean on the limiter. Stage 6 measures it offline. If it distorts, `KEYBOARD_VOICES` goes up (lower
  level).
- The keyboard does **not** call `stopPlayback` on a key press, so the metronome can keep playing under it ("keep
  playing" option). Opening the keyboard screen stops other music (`stopPlayback` once, keeping a running metronome is
  [Q11]).
- `stopPlayback` and `resetAudio` also release and dispose the key pool (`resetAudio` rebuilds it lazily on the next
  `keyboardOn`).
- Frequency of a key: `temperedFrequency(midi, tuning, keyDeviations(id, tonic)[midi % 12])`, computed by the screen
  from the settings (audio keeps knowing only A4).

### 5.6 Colours and names

CSS variables on the keys element (`--key-white`, `--key-black`, `--key-white-text`, `--key-black-text`,
`--key-down`):
- classic: white `#f7f5ef`, black `#161616`;
- inverted: white keys `#161616`, black keys `#f7f5ef` (the Hammond look);
- theme: white keys `var(--surface)`, black keys `var(--accent)`, text `var(--text)` / `var(--accent-text)`.
Pressed key: a mix toward `var(--accent)` (classic/inverted) or toward `var(--text)` (theme). A 1 px border uses
`var(--border)`. No blur and no animation on the keys (page work while playing was a suspect on the phone).

Names (when on): on white keys at the bottom, and small on black keys. The spelling is the 12-key window of the
temperament's tonic (for ET and fixed temperaments: the tuner's names, `NOTE_SOLFEGE` in Italian, the English list in
English). The C keys add the octave number (Do4 / C4) even when names are off, as a landmark [Q9].

### 5.7 Full screen and orientation: `app/keyboard/fullscreen.ts`

```
enter(element): Promise<'native' | 'pseudo'>
  if element.requestFullscreen exists: await element.requestFullscreen({ navigationUI: 'hide' }) (catch -> pseudo)
  else pseudo: add class 'kb-full' (position: fixed; inset: 0; height: 100dvh; z-index above everything; header hidden)
  then try screen.orientation.lock('landscape') (await; catch and ignore: iOS, desktop)
exit(): document.exitFullscreen() if native, remove 'kb-full', screen.orientation.unlock?.()
```
- `fullscreenchange` (the user swiped full screen away): leave the full-screen layout, unlock, `allKeysUp`.
- The back button of the app header is hidden in full screen. The Android back gesture leaves native full screen by
  itself.
- When pseudo full screen is used and the window is portrait, one muted line on the keys area says "Gira il telefono per
  avere più tasti" / "Turn the phone for more keys" (text, not a pop-up), and it is gone in landscape. On an iPhone the
  installed PWA follows the device rotation. The manifest `portrait` keeps the rest of the app upright [Q6].
- Wake lock: not requested (see [Q10]).
- On a key-width or rotation change (`resize`), clamp `first` to `maxFirst`.

### 5.8 Latency

The 'preview' engine: 'playback' buffer plus 0.02 s look-ahead. The owner said previews are now "a little late". For a
keyboard this may be noticed. This design does **not** add an engine ([Q4]). If the phone test finds it too slow, the
next step is a 'keys' engine with `latencyHint: 'interactive'`, used only by the keyboard and selectable by the user
("Risposta rapida"). It is the same kind of change as the 'preview' engine, with the known risk that 'interactive'
crackled on that phone.

### 5.9 Feasibility: notes that sound while the key is held (owner's requirement)

Requirement: a key sounds as long as the finger stays on it. A sound with full sustain holds without end; a sound with
sustain 0 fades out by its decay, as on a real instrument. On lift (`pointerup`, `pointercancel`, or the finger sliding
off the keys) the release phase plays. A short tap is an attack, then the release at the lift. Several keys can sound at
once, and a glide from key to key is possible. **This is doable** with what Tone already offers. Nothing in today's
playback has to change, because the new path sits beside `playNotes`.

How the note's life maps to Tone:
- press = `triggerAttack(frequency, time)` on every oscillator that is on (each oscillator is its own synth, at
  `frequency x semitoneRatio(semitones, cents)`). The envelope runs attack, decay, then holds at the sustain level for
  as long as the key is down. Tone has no time limit on a held note.
- lift = `triggerRelease(time)` on the same voices, so the release phase plays from wherever the envelope is (also in
  the middle of the attack, for a very short tap).
- the vibrato, master gain (master volume and voice level) and limiter apply unchanged, because the voices connect to
  the engine's `master` like the PolySynths do: synths -> master gain -> [vibrato] -> limiter -> output.
- glide (5.4): the old key gets `triggerRelease`, the new key gets `triggerAttack`, at the same `Tone.now()`. Its tail
  and the new attack overlap as on a piano played legato.
- multitouch: each pointer holds its own key (`Map<pointerId, midi>` in the gestures, `Map<midi, voice>` in audio).
  Pressing a key that is already sounding, from another finger, releases it first and strikes it again.

**With PolySynth (the direct way), and why the design uses a pool of `Tone.Synth` instead.** The direct way is to call
`polySynth.triggerAttack(f, now)` on press and `polySynth.triggerRelease(f, now)` on lift, for each of the (up to) four
oscillator PolySynths of the 'preview' engine. It works, and could even reuse the existing instrument. But
`PolySynth.triggerRelease(f)` does not know which voice you mean. It finds the first unreleased voice whose frequency
**rounds to the same MIDI number** (Tone 15.1.22, `PolySynth._triggerRelease`, `MidiClass.toMidi()`). With temperament
cents, oscillator cents (±100) and an A4 between 400 and 480, two held keys can round to the same number. For example,
just intonation with A4 = 452: Eb and E of C both round to MIDI 64. Lifting one finger would then stop the other key, and
the key really lifted would hang until it was released by accident. A hanging note on a keyboard is a serious fault.
An own pool of monophonic `Tone.Synth` (12 voices x the oscillators that exist) does the same work as PolySynth's
internal pool. Tone's PolySynth is itself a pool of `Tone.Synth`, so the cost is the same. The pool is addressed by key,
so a release can never hit the wrong voice. That is why D7 and 5.5 choose it. If the owner prefers the PolySynth way,
it is acceptable only with equal temperament, or if the frequencies given to the PolySynth are kept on exact semitones
and the temperament is applied as `detune`. PolySynth applies `set({ detune })` to all its voices at once, so this does
not work per note. Not recommended.

**Engine**: 'preview' (the 'playback' buffer that did not crackle, a 0.02 s look-ahead). A keyboard press is not
scheduled music, so the 'music' engine (0.3 s buffer, 0.4 s look-ahead) would be far too late. The 'live' engine
(0.1 s look-ahead) is late too, and it is the metronome's engine, so the metronome can keep running under the keyboard.

**Voice limits with four oscillators**: 12 voices per oscillator, so at most 48 `Tone.Synth` (each an oscillator, an
envelope and a gain). Only the oscillators that are on are triggered, and an idle Synth has its oscillator stopped (no CPU
cost). Ten fingers plus the tails of the keys just released fit in 12. When all 12 are busy, the voice released longest
ago is reused, then the oldest held key is stolen (its note stops). The voices are built before the first note
(`keyboardOn`) and never built or disposed while playing. Building voices while sound was playing caused the last-bar
crackle on the phone.

**Risks**:
- crackle on the phone: many held keys x four oscillators is the heaviest case the app has played live, and it runs on
  the small-buffer engine, where the owner heard crackle before only with 'interactive' (not with 'playback'). Stage 6
  measures the level, and the phone test covers 1-4 oscillators with chords of 4-10 fingers. Fallbacks, in this order:
  fewer voices per oscillator (8), the "Buffer audio" size for the keyboard too (more delay), or limiting the keyboard
  to the first two oscillators that are on;
- latency: the output buffer ('playback', about 40-100 ms on Android, browser dependent) plus 20 ms of look-ahead. This
  is the same as today's note preview, which the owner found "a little late". It is playable for practice and may feel
  slow for fast passages: [Q4];
- stuck notes: every way a finger can leave ends in `keyUp` (pointer capture, `pointercancel`, `lostpointercapture`,
  `visibilitychange`, `blur`, full-screen change, leaving the screen, opening the gear sheet). `allKeysUp` is the safety
  net, and the gesture tests (stage 5) cover each case;
- a long release with many glides adds overlapping tails: this is limited by the 12-voice pool and the limiter.

---

## 6. Settings screen and the tuner

### 6.1 Settings card "Accordatura" / "Temperament"

Placed right after the "Intonazione" card (they belong together):
- select with the eight names;
- under it, a muted line with the one-line description of the chosen one, and for a temperament with a wolf a second
  muted line;
- for tonic temperaments only: "Tonica di tastiera e accordatore" / "Tonic for the keyboard and the tuner": a select of
  `INSTRUMENT_TONICS` with a hint: "Gli esercizi usano la loro tonica." / "Exercises use their own tonic.";
- a small play icon button "Ascolta" / "Listen" that plays a I-IV-V-I cadence in four voices on the instrument tonic
  (pure: `core/temperament.ts` `demoCadence(tonic)` -> PlaybackEvents with pitch; tempered, on the 'music' engine because
  it is longer than 2 s) [Q7].

Texts (`it.temperament`, both languages):

| id | Italian name | Italian line | English name | English line |
|---|---|---|---|---|
| equal | Equabile | Tutti i semitoni uguali: ogni tonalità suona allo stesso modo. | Equal temperament | All semitones equal: every key sounds the same. |
| pythagorean | Pitagorico | Quinte pure; terze maggiori larghe e brillanti. Riferito alla tonica. | Pythagorean | Pure fifths; wide, bright major thirds. Built on the tonic. |
| meantone | Mesotonico (1/4 di comma) | Terze maggiori pure e quinte un po' strette: dolce nelle tonalità vicine. Riferito alla tonica. | Quarter-comma meantone | Pure major thirds, slightly narrow fifths: sweet in nearby keys. Built on the tonic. |
| werckmeister3 | Werckmeister III | Temperamento circolare (1691): tutte le tonalità si possono suonare, quelle vicine a Do più pure. La = Intonazione. | Werckmeister III | Well temperament (1691): every key is playable, those near C purer. A = your reference. |
| kirnberger3 | Kirnberger III | Do-Mi è una terza pura; le tonalità con pochi diesis o bemolli sono più dolci. La = Intonazione. | Kirnberger III | C-E is a pure third; keys with few sharps or flats are sweeter. A = your reference. |
| vallotti | Vallotti | Temperamento circolare dolce (sec. XVIII), molto usato oggi per la musica barocca. La = Intonazione. | Vallotti | Gentle well temperament (18th century), much used today for Baroque music. A = your reference. |
| young | Young | Come il Vallotti spostato di una quinta (1799). La = Intonazione. | Young | Like Vallotti moved by a fifth (1799). A = your reference. |
| just | Naturale (giusta) | Rapporti puri dalla tonica (5/4, 3/2...); alcune quinte, come Re-La in Do, sono stonate. | Just intonation | Pure ratios from the tonic (5/4, 3/2...); some fifths, like D-A in C, are out of tune. |

Wolf line (Pythagorean, meantone): "Su tastiera e accordatore la quinta tra il 1° grado alzato e il 6° abbassato
(Do♯-La♭ in Do) è il «lupo»: molto stonata." / "On the keyboard and the tuner the fifth between the raised 1st and the
lowered 6th degree (C♯-A♭ in C) is the 'wolf': badly out of tune." Exercises never hear it, because spelled notes use
the line of fifths.

### 6.2 Tuner (`core/tuner.ts`, `screens/tuner.ts`)

- `noteOfFrequency(frequency, a4, deviations: readonly number[] = ZERO12)`: `exact = 69 + 12 log2(f / a4)`. The
  candidates are `round(exact) - 1 .. + 1`. For each, `target = temperedFrequency(m, a4, deviations[m mod 12])`, and the
  one with the smallest |cents| wins. `cents` and `targetHz` are against that target. With zeros the result is the same
  as today (test).
- The screen passes `keyDeviations(temperament.id, temperament.tonic)`. The reference line becomes "La4 = 440 Hz ·
  Werckmeister III" (tonic temperaments: "· Mesotonico, tonica Do").
- Names: the window spelling (`windowSpelling`), the same list as today for the window `-4..+7`. If the spelling would
  need a double accidental, the plain tuner name is used.
- The colour mode (twelve colours by pitch class) is unchanged.

---

## 7. Files

New:
- `src/core/temperament.ts`, `src/core/temperament.test.ts`
- `src/core/keyboard.ts`, `src/core/keyboard.test.ts`
- `src/app/temper.ts`
- `src/app/keyboard/layout.ts`, `layout.test.ts`, `gestures.ts`, `gestures.test.ts`, `fullscreen.ts`
- `src/app/screens/keyboard.ts`

Changed:
- `src/core/tuning.ts` (`temperedFrequency`), `src/core/playback.ts` (`pitch`, `cents`), `src/core/tuner.ts`
  (`noteOfFrequency` deviations), `src/core/index.ts` (exports), tests next to each
- `src/ear/dictation.ts` (`pitch` on events), `src/ear/intervals.ts` (unchanged events; `intervalDeviation` lives in core)
- `src/app/audio.ts` (cents in `playNotes`, `playTestNote` takes cents, key pool and `keyboardOn/keyDown/keyUp/allKeysUp`,
  pool cleanup in `stopPlayback`/`resetAudio`)
- `src/app/settings.ts`, `settings.test.ts` (`temperament`, `keyboard`)
- `src/app/main.ts` (deep link)
- `src/app/screens/settings.ts` (card), `screens/tuner.ts`, `screens/toolsMenu.ts`, `screens/exercise.ts`, `harmony.ts`,
  `canon.ts`, `dictation.ts`, `intervals.ts`, `theory.ts` (play sites)
- `src/app/icons.ts` (`piano`, `lock`, `unlock`, `fullscreen`, `fullscreenExit`)
- `src/app/strings.italian.ts`, `strings.en.ts` (`it.temperament`, `it.keyboard`, `it.tools.keyboard`)
- `src/app/style.css` (keys, range bar, sheet, `.kb-full`)
- `CLAUDE.md` (a short section once built), `NOTICE.md` (nothing to add: the tables are computed from formulas, no
  outside data)

---

## 8. Stages and tests

1. **Temperament core** (`core/temperament.ts`, `tuning.temperedFrequency`). Tests:
   - every value of the tables in 2.2 and 2.3 within 0.001 cent;
   - the twelve fifths of each fixed temperament add up to 8400 cents;
   - A has deviation 0 in every fixed temperament, and the tonic has 0 in every tonic temperament (any tonic of
     `INSTRUMENT_TONICS`);
   - G# vs Ab in meantone differ by 41.059 cents (`(MEANTONE_FIFTH - 700) * -12 + 1200 - 1200`, i.e. 12 x 3.4216);
   - just intonation: the ratios of 2.2 (5/4 = 386.314, 6/5 = 315.641, 9/5 = 1017.596...);
   - `windowSpelling` gives -4..+7 for all 12 pitch classes and every tonic;
   - `INTERVAL_FIFTHS` gives each interval its right number (m3 is a third, the tritone is an augmented fourth);
   - `temperNotes` with 'equal' returns the same notes (and no `cents` key);
   - transposition invariance: a tonic temperament gives the same deviations of the degrees for tonic C and tonic F#.
   - `parseTemperamentSettings` with junk, an old save, an unknown id and a bad tonic.
2. **Playback plumbing**: `pitch` on events, `cents` in `playNotes`, `app/temper.ts`, every call site, settings card
   and strings. Tests: `playbackEvents` carries `pitch` (ties merged keep the first pitch); `toSeconds` keeps it;
   settings round trip. Check by ear on a PC: ET is unchanged, meantone in C major vs F# major sounds the same (tonic
   temperament), Werckmeister in C vs F# sounds different.
3. **Tuner**: `noteOfFrequency` with deviations. Tests: zeros equal today's results; in meantone with tonic C, a
   tone at 5/4 above C4 reads E4 at 0 cents; in Werckmeister with A4 = 440, 440 Hz reads A4 at 0 cents and C4 at
   ET + 11.73 cents reads C4 at 0.
4. **Intervals**: `intervalDeviation`. Tests: just M3 upper = -13.686, meantone m2 upper = +17.108, fixed
   Werckmeister C-E = devs of C and E from the table.
5. **Keyboard pure parts**: `core/keyboard.ts` parse, `layout.ts`, `gestures.ts`. Tests: 88 keys, 52 white keys,
   `keyAt` at the boundaries (a black key wins over the white key under it, the lower part of a white key under a black
   key), `maxFirst` for some widths, snapping; gestures: press at once, glissando when locked, scroll after 12 px when
   unlocked with one pointer, no scroll with two pointers, cancel releases, glissando outside the keys releases.
6. **Key pool in audio.ts**: `keyboardOn`, `keyDown/keyUp/allKeysUp`. Measure offline (OfflineContext, or by a page
   test in a desktop browser as was done for the voice level): ten keys held with four oscillators (sine, triangle,
   sawtooth, square) at the default master volume. The peak before the limiter must be noted, and if the limiter works
   more than about 6 dB, raise `KEYBOARD_VOICES`. Also check that `keyUp` releases the right key when two keys are close
   in frequency (the reason for D7).
7. **Screen**: tools entry, deep link, icons, gear sheet, range bar, full screen and orientation, colours, names, CSS.
   Check in a desktop browser with touch emulation (several pointers are hard to emulate: at least one pointer for
   glissando and swipe).
8. **Phone test checklist for the owner**: latency of a key press (compare with a note preview); crackle with chords of
   4-10 fingers and 1-4 oscillators; full screen and rotation, both in the installed app and in the browser; glissando
   with the lock; swiping; the metronome under the keyboard; a temperament heard in Armonia (cadence) and in the tuner.

`npm run typecheck` and `npm test` after each stage.

---

## 9. Risks

- **Phone audio** (the main one). The design adds no engine and changes no buffer or look-ahead. The only new audio
  path is the key pool on the 'preview' engine, built before use and never rebuilt while sounding. Remaining unknowns:
  the level of many held keys (stage 6), and whether a 'playback' buffer feels late on a keyboard ([Q4]). Tempered
  playback only changes frequency numbers.
- **Release matching in PolySynth** with cents (4.2): low, already present with unisons. The keyboard avoids it by
  design.
- **Engines built under the wrong context** (the known quirk): the key pool is built after `ready('preview')`, and the
  refresh in `applySound` only changes parameters of existing nodes, so no connection between contexts is made.
- **Full screen on iOS**: no element full screen and no orientation lock on iPhone, so it uses the pseudo full screen.
  It works but the browser bars may remain in Safari (not in the installed app).
- **Manifest `portrait`**: on Android the installed app may refuse to turn without the lock. The lock is tried every
  time full screen is entered. If it fails, the keyboard is still usable in portrait.
- **Many play sites**: a forgotten one simply plays in ET. Stage 2 must grep `playNotes(` and `toSeconds(` and list
  them in the commit.
- **Spelling of remote tonics**: tonic F# or C# with `n` up to ±13 stays correct numerically. Only the key labels may
  need a double accidental, and they fall back to plain names.

---

## 10. Open questions for the owner (recommended answer first)

1. **[Q1] Fixed in C or turned to the tonic?** Recommended: as D1. Well temperaments fixed in C (A = Intonazione),
   Pythagorean, meantone and just turned to the tonic of each exercise. Alternative: everything fixed in C like the
   historical tables (exercises in remote keys then sound very out of tune in meantone), or a switch "Riferita alla
   tonica / Fissa su Do".
2. **[Q2] Does the tuner follow the temperament?** Recommended: yes, with the "tonica di tastiera e accordatore" for
   meantone, Pythagorean and just.
3. **[Q3] Interval ear training in a temperament?** Recommended: yes, tempered from the lower note (D5). Alternative:
   intervals always in ET, because most players are trained on ET.
4. **[Q4] Keyboard latency and held notes** (feasibility in 5.9: held notes are doable, with an own `Tone.Synth` pool
   and not PolySynth's release-by-frequency): start on the existing 'preview' engine. Add a "Risposta rapida" ('interactive' buffer)
   option only if the phone test finds it late. Recommended: yes, in that order.
5. **[Q5] In full screen, only gear + exit** (lock in the gear sheet, no range bar)? Recommended: yes, as asked. If
   scrolling while locked feels awkward, add the thin range bar to full screen too.
6. **[Q6] Orientation**: keep the manifest `portrait` and lock landscape only in the keyboard's full screen.
   Recommended: yes.
7. **[Q7] A "Listen" cadence button** in the temperament card? Recommended: yes (I-IV-V-I on the instrument tonic: the
   difference is hard to hear on single notes).
8. **[Q8] Just intonation choices**: minor seventh 9/5 (not 16/9), the second degree 9/8 (so D-A in C is a wolf fifth).
   Recommended: yes. An adaptive just intonation that retunes each chord is out of scope.
9. **[Q9] Octave number on the C keys even with names off**? Recommended: yes (a landmark when scrolling).
10. **[Q10] Keep the screen on** (Wake Lock API) while the keyboard is in full screen? Recommended: yes, released on
    exit. It is small and the phone would otherwise dim during long playing.
11. **[Q11] A running metronome** ("keep playing") stays on when the keyboard opens and while keys are played?
    Recommended: yes.
12. **Sustain pedal, velocity, recording**: not in this design. A sustain toggle (a pedal icon) would be easy to add
    later on the same key pool.
13. **Default key width** 46 px (about 8 white keys in portrait, 18 in landscape) and default start C3. Recommended:
    yes, tune after the phone test.


---

## 11. Implementation notes (owner's decisions and what was built)

Owner's decisions applied: fixed temperaments in C (Werckmeister III, Kirnberger III, Vallotti, Young; A exactly at "Intonazione")
and tonic temperaments (Pythagorean, quarter-comma meantone, 5-limit just) turned to the tonic, as in D1-D3 (a first owner message
asked for everything fixed in C; it was withdrawn before release, the design stands). The tuner follows the temperament (Q2);
intervals are tempered from the lower note (Q3/D5); the keyboard starts on the 'preview' engine and has the "Risposta rapida"
option (a 'keys' engine, `latencyHint: 'interactive'`, setting `KeyboardSettings.fast`, off by default: the owner may remove it
after trying it; Q4); in full screen only the gear and an exit button show, the lock is in the gear sheet (Q5); Q6-Q11 and item 13
as recommended (the metronome keeps playing when the keyboard opens; wake lock in full screen; the C keys always show their octave).

Differences from the text above:
- `app/temper.ts` is `tempered(context, notes, tonality?)`, called after `toSeconds` at the play sites; `TimedNote.cents` carries the
  result and `audio.ts` only multiplies the frequency (`temperedFrequency`). `playTestNote(settings, cents)` takes the cents from the
  settings screen.
- `core/temperament.ts` exports `hasTonicWolf` (the wolf line is shown for Pythagorean and meantone only) and `parseTemperamentSettings`
  (the setting is `AppSettings.temperament = { id, tonic }`). `INSTRUMENT_TONICS` is the same list the exercises offer.
- `core/keyboard.ts` has one more field, `fast`.
- Voice table logic is pure (`app/keyboard/voices.ts`, tested); `stopPlayback` releases the held keys but does not dispose the pool,
  `resetAudio` disposes it.
- Names on the keys use `noteLabel` (`app/noteLabel.ts`): the window spelling of the tonic temperaments, else the tuner's names.
- Not measured: the offline level of ten held keys with four oscillators (stage 6); nothing was tried on a phone.
