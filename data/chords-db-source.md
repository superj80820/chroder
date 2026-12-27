# Guitar chord data source

The reviewed guitar-position subset in `../chord-data.js` is derived from:

- Project: <https://github.com/tombatossals/chords-db>
- Source file: `lib/guitar.json`
- Revision: `df06fa7b425cf5fd29485ff6591236b3557e3fac`
- Package release: `0.6.0`
- License: MIT, copyright David Rubert

The upstream generated guitar data uses six strings in low-to-high order
(`6` to `1`), `-1` for muted strings, `0` for open strings, and positive fret
numbers relative to `baseFret`. The local data converts positive values to
absolute frets and uses `null` for muted strings.

The first-release qualities are major, minor, 7, maj7, and m7. The local map
also includes reviewed augmented, diminished-seventh, ninth, suspended ninth,
major ninth, and thirteenth positions. The dim7 shape is transposed for every
root because the diminished-seventh voicing repeats every three semitones.
Each position was checked against its declared chord tones and standard
tuning. Theoretical chord tones are generated separately with explicit note
spelling, so they are not inferred from duplicated or omitted guitar strings.

The upstream project documents that its database is incomplete. This local
subset is therefore deliberately finite and does not infer a fingering for
an unknown chord name.

## Oolimo C-to-B import

The alternate-voicing import in `../oolimo-chord-data.js` was generated from
the Oolimo chord pages for the 12 roots used by this application:

- Chord pages: <https://www.oolimo.com/en/guitar-chords/>
- Database: <https://www.oolimo.com/data/chordsdb26.js>

The import contains 696 pages across C, C#, D, Eb, E, F, F#, G, Ab, A, Bb,
and B; it retains 9,555 displayed cards, including repeated `Must Know`
cards. Each card is converted to six absolute frets in 6-to-1 string order,
with `x` becoming `null`; its source interval tokens are retained as the
six-item `intervals` array. The normalized fret arrays contain 8,025 unique
entries. Oolimo does not provide explicit barre finger metadata, so `barres`
stays empty rather than being inferred.
