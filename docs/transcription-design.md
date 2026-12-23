# Melody transcription ("Trascrivi una melodia"), design draft

Status: draft, nothing built. Entry in the Strumenti menu. One voice, voice or instrument, microphone only.

## Owner's decisions so far
- Own detector (YIN of `core/tuner.ts`) plus onset detection; no model, no new dependency.
- Pitches rounded to the nearest note of the 12-note grid, after removing the singer's mean offset (median of the cents deviations); A4 and temperament from the settings.
- No octave-error fix in the first version.
- A note is written only when it has ended. While recording the sheet shows a piano-roll of what is heard; on stop (button, 3 s of silence, 60 s limit) the key, tempo and metre are deduced (wait pop-up like the generator's), then the notation is laid out.
- Alternative start: the user chooses key and metre first (with a metronome click and count-in) and nothing is guessed.
- The recording is not kept, only the notes. The user can change everything afterwards, with one voice only.
- Rhythm grid: quaver by default, user choice of crotchet or semiquaver; no triplets at first.
- Rests are written (a silence longer than one grid step); gaps shorter than that (breaths, consonants) are absorbed by the previous note. Needs a one-voice free-rhythm editor with rests.
- Result: play back, save as PDF, a saved list of named melodies (notepad).
- Recording: up to 60 s, stops after 3 s of silence (silence length a setting); the limit is tested on an old phone.

## Pipeline (all pure, in `core/transcribe/`, tested with synthesized signals)
1. Frames (about 30 per second): pitch (`detectPitch`), level, clarity. Frames below the gate or clarity are "silent".
2. Segmentation: a note = a run of frames with a stable rounded pitch; a change of pitch of one semitone or more held for 60 ms starts a new note; a dip in level (a re-articulation of the same pitch) starts a new note when the level falls below 50% of the note's peak and rises again. Runs shorter than 80 ms are dropped (merged into the neighbour).
3. Pitch per note: median of the frame frequencies, offset removed, rounded to the grid.
4. Tempo: from the inter-onset intervals (autocorrelation of the onset times, candidates 50-160 bpm, preferring the one where most onsets fall on the grid); the user may correct it.
5. Metre: 4/4 or 3/4 by where the long notes and the downbeats fall; default 4/4 when unclear. The first note may be an upbeat.
6. Key: the major/minor key whose scale fits the pitch classes best (weighted by note length, with the first and last notes and the tonic triad counting more); if the best two are too close, no key signature and accidentals written on the notes.
7. Quantisation: onsets and ends rounded to the grid; durations cut into writable values (ties across the bar line).
8. Output: a one-voice `Exercise`-like model for the editor.

## Screens and editor
- `screens/transcribe.ts`: setup (key/metre/tempo auto or manual, grid, click on/off), record button with level meter and piano-roll while recording, wait pop-up, then the sheet with the one-voice editor (notes, rests, values, ties, accidentals, undo/redo), play/pause/stop, PDF, save with a name.
- Editor: a new free-rhythm one-voice editor built on `editor/metre.ts` (bar filling) like the canon and species 5 ones; values semibreve to the chosen grid, dotted values, rests.
- Notepad: `app/notepad.ts`, key `counterpoint-trainer.melodies`, a list of `{ id, name, date, melody }`, strict reading (a damaged entry is dropped).
- Microphone: `startMicrophone` as in the tuner (echo cancellation, noise suppression and gain off; the phone's own microphone first, never the Bluetooth one). The app's own playback is stopped while recording, and the audio is reset after use as the tuner does.

## Risks
- Voices glide and vibrate: the rounding and the 60 ms rule handle it, but notes will be wrong in places; the user edits.
- Octave jumps of the detector (YIN on a voice): left in on purpose for the first test.
- Tempo/metre guessing is the weakest part; hence the manual start.
- Memory/CPU on old phones for 60 s: frames only (about 1800 readings), not audio.

## Open questions
- See the message that came with this draft.

## Owner's decisions, round 2
- Each setting (tempo, key, metre) is either fixed by the user or "Auto". A fixed one is never guessed and the others are fitted around it; with all fixed no guessing and no wait pop-up; with one fixed the rest are guessed. The guess is applied to the sheet directly, no confirmation (undo and the settings are the safety net).
- The melody is stored as sounding notes at absolute times. Changing the key re-spells only (notes do not move or change pitch); tempo changes only the speed; changing the metre redraws bar lines over the same notes (ties across new bar lines).
- Shift buttons (move the melody against the bar lines): step configurable (quaver, crotchet, semiquaver; default crotchet). Backward limit: the first note cannot go before bar 1 beat 1. Forward limit: the first note may go up to the last step of bar 2 (so bar 1 can be empty). An upbeat is written as rests at the start of a full first bar; there is no short first bar and no separate upbeat setting.

## Rewrite of 2026-12-23
The detection, segmentation, tuning and rhythm described above were replaced: see "Transcription, hearing and rhythm rewritten" in `CLAUDE.md`. No click and no tapping (owner: the user only sings).
