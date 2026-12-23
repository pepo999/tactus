# Sources and licences of what the app contains

- **Rules:** Johann Joseph Fux, *Gradus ad Parnassum* (1725), public domain.
- **Bach chorale melodies and harmonizations** (`src/ear/chorales.ts`, `src/app/assets/choraleHarmonies.json`, `src/app/assets/bachChorales.json`, generated): notes extracted from Craig Stuart Sapp's digital edition
  (github.com/craigsapp/bach-370-chorales), licence CC BY-NC-SA 4.0. The tunes are public domain; the encoding is not,
  so this file is shared under the same licence: attribution, non-commercial, share-alike.
- **Roman numerals of the Bach chorales** (the `chords` of `src/app/assets/bachChorales.json`, generated): analyses by Dmitri Tymoczko, Andrew Jones,
  Hamish Robb and others, taken from the When in Rome corpus (github.com/MarkGotham/When-in-Rome; Gotham et al.). The corpus is CC BY-SA 4.0 for its
  own content; for analyses that come from elsewhere, as these do, it refers to their authors, and we found no explicit licence.
- **Songs** (`src/ear/lieder.ts`, generated): openings of vocal lines from the OpenScore Lieder corpus
  (github.com/OpenScore/Lieder), CC0 1.0.
- **Metre statistics** (`src/core/transcribe/metreData.ts`, `metre.ts`): only counts and weights, no melodies. Counted from the two collections above,
  the Nottingham Music Database (github.com/jukedeck/nottingham-dataset, GPL) and TheSession (github.com/adactio/TheSession-data, ODbL).
- **Famous melodies** (`src/ear/famous.ts`): public-domain tunes, transcribed by hand from scores in the public domain.
- **Fonts** (`src/app/assets/fonts/`): Hanken Grotesk and Source Serif 4, SIL Open Font License 1.1. The treble clef icon (`src/app/icons.ts`) is the glyph of Bravura (Steinberg), SIL Open Font License 1.1.
- **Clouds** (`src/app/assets/cloud1.webp` ... `cloud13.webp`): drawn by code (`scripts/makeCloud.py`), no outside image, so no licence to care about (the owner wants the app to be usable commercially; CC BY pictures were tried and dropped).
