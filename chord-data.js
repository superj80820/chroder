/*
 * Guitar positions are a reviewed local subset of:
 * https://github.com/tombatossals/chords-db
 * Source revision: df06fa7b425cf5fd29485ff6591236b3557e3fac
 * License notice: data/chords-db-LICENSE.txt
 */

import {
  OOLIMO_CHORD_DATA,
  OOLIMO_CHORD_NAMES,
  OOLIMO_DISPLAYED_VOICING_COUNT,
  OOLIMO_UNIQUE_VOICING_COUNT,
  getOolimoChordData,
} from "./oolimo-chord-data.js";

const ROOTS = Object.freeze([
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
]);

const QUALITY_DEFINITIONS = Object.freeze({
  major: Object.freeze({
    suffix: "",
    intervals: [0, 4, 7],
    degrees: [0, 2, 4],
    degreeLabels: ["1", "3", "5"],
  }),
  minor: Object.freeze({
    suffix: "m",
    intervals: [0, 3, 7],
    degrees: [0, 2, 4],
    degreeLabels: ["1", "♭3", "5"],
  }),
  dominant7: Object.freeze({
    suffix: "7",
    intervals: [0, 4, 7, 10],
    degrees: [0, 2, 4, 6],
    degreeLabels: ["1", "3", "5", "♭7"],
  }),
  major7: Object.freeze({
    suffix: "maj7",
    intervals: [0, 4, 7, 11],
    degrees: [0, 2, 4, 6],
    degreeLabels: ["1", "3", "5", "7"],
  }),
  minor7: Object.freeze({
    suffix: "m7",
    intervals: [0, 3, 7, 10],
    degrees: [0, 2, 4, 6],
    degreeLabels: ["1", "♭3", "5", "♭7"],
  }),
  diminished7: Object.freeze({
    suffix: "dim7",
    intervals: [0, 3, 6, 9],
    degrees: [0, 2, 4, 6],
    degreeLabels: ["1", "♭3", "♭5", "♭♭7"],
  }),
});

const SOURCE_SHAPES = Object.freeze({
  C: {
    major: { frets: [null, 3, 2, 0, 1, 0], baseFret: 1, barres: [] },
    m: { frets: [null, 3, 1, 0, 1, 3], baseFret: 1, barres: [] },
    "7": { frets: [null, 3, 2, 3, 1, 0], baseFret: 1, barres: [] },
    maj7: { frets: [3, 3, 2, 0, 0, 0], baseFret: 1, barres: [] },
    m7: { frets: [null, 3, 1, 3, 4, null], baseFret: 1, barres: [] },
  },
  "C#": {
    major: {
      frets: [null, 4, 3, 1, 2, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    m: { frets: [null, 4, 2, 1, 2, null], baseFret: 1, barres: [] },
    "7": {
      frets: [null, 4, 3, 4, 2, null],
      baseFret: 1,
      barres: [],
    },
    maj7: {
      frets: [null, 4, 3, 1, 1, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    m7: {
      frets: [null, 4, 6, 4, 5, 4],
      baseFret: 4,
      barres: [{ fret: 4, fromString: 6, toString: 1 }],
    },
  },
  D: {
    major: { frets: [null, null, 0, 2, 3, 2], baseFret: 1, barres: [] },
    m: { frets: [null, null, 0, 2, 3, 1], baseFret: 1, barres: [] },
    "7": { frets: [null, null, 0, 2, 1, 2], baseFret: 1, barres: [] },
    maj7: {
      frets: [null, null, 0, 2, 2, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    m7: {
      frets: [null, null, 0, 2, 1, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
  },
  Eb: {
    major: { frets: [null, null, 1, 3, 4, 3], baseFret: 1, barres: [] },
    m: { frets: [null, null, 1, 3, 4, 2], baseFret: 1, barres: [] },
    "7": { frets: [null, null, 1, 3, 2, 3], baseFret: 1, barres: [] },
    maj7: {
      frets: [null, 1, 1, 3, 3, 3],
      baseFret: 1,
      barres: [
        { fret: 1, fromString: 6, toString: 1 },
        { fret: 3, fromString: 6, toString: 1 },
      ],
    },
    m7: { frets: [null, null, 1, 3, 2, 2], baseFret: 1, barres: [] },
  },
  E: {
    major: { frets: [0, 2, 2, 1, 0, 0], baseFret: 1, barres: [] },
    m: { frets: [0, 2, 2, 0, 0, 0], baseFret: 1, barres: [] },
    "7": { frets: [0, 2, 0, 1, 0, 0], baseFret: 1, barres: [] },
    maj7: { frets: [0, 2, 1, 1, 0, 0], baseFret: 1, barres: [] },
    m7: { frets: [0, 2, 0, 0, 0, 0], baseFret: 1, barres: [] },
  },
  F: {
    major: {
      frets: [1, 3, 3, 2, 1, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    m: {
      frets: [1, 3, 3, 1, 1, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    "7": {
      frets: [1, 3, 1, 2, 1, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    maj7: {
      frets: [null, null, 3, 2, 1, 0],
      baseFret: 1,
      barres: [],
    },
    m7: {
      frets: [1, null, 1, 1, 1, null],
      baseFret: 1,
      barres: [],
    },
  },
  "F#": {
    major: {
      frets: [2, 4, 4, 3, 2, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    m: {
      frets: [2, 4, 4, 2, 2, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    "7": {
      frets: [2, 4, 2, 3, 2, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    maj7: {
      frets: [2, 4, 3, 3, 2, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    m7: {
      frets: [2, null, 2, 2, 2, null],
      baseFret: 1,
      barres: [],
    },
  },
  G: {
    major: { frets: [3, 2, 0, 0, 0, 3], baseFret: 1, barres: [] },
    m: { frets: [3, 1, 0, 0, 3, 3], baseFret: 1, barres: [] },
    "7": { frets: [3, 2, 0, 0, 0, 1], baseFret: 1, barres: [] },
    maj7: { frets: [3, 2, 0, 0, 0, 2], baseFret: 1, barres: [] },
    m7: { frets: [3, null, 3, 3, 3, null], baseFret: 1, barres: [] },
  },
  Ab: {
    major: {
      frets: [4, 3, 1, 1, 1, null],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    m: {
      frets: [4, 6, 6, 4, 4, 4],
      baseFret: 4,
      barres: [{ fret: 4, fromString: 6, toString: 1 }],
    },
    "7": {
      frets: [null, null, 1, 1, 1, 2],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    maj7: {
      frets: [4, 6, 5, 5, 4, 4],
      baseFret: 4,
      barres: [{ fret: 4, fromString: 6, toString: 1 }],
    },
    m7: {
      frets: [4, null, 4, 4, 4, null],
      baseFret: 1,
      barres: [],
    },
  },
  A: {
    major: { frets: [null, 0, 2, 2, 2, 0], baseFret: 1, barres: [] },
    m: { frets: [null, 0, 2, 2, 1, 0], baseFret: 1, barres: [] },
    "7": { frets: [null, 0, 2, 0, 2, 0], baseFret: 1, barres: [] },
    maj7: { frets: [null, 0, 2, 1, 2, 0], baseFret: 1, barres: [] },
    m7: { frets: [null, 0, 2, 0, 1, 0], baseFret: 1, barres: [] },
  },
  Bb: {
    major: {
      frets: [null, 1, 3, 3, 3, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    m: {
      frets: [null, 1, 3, 3, 2, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    "7": {
      frets: [null, 1, 3, 1, 3, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    maj7: {
      frets: [null, 1, 3, 2, 3, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
    m7: {
      frets: [null, 1, 3, 1, 2, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 6, toString: 1 }],
    },
  },
  B: {
    major: {
      frets: [2, 2, 4, 4, 4, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    m: {
      frets: [2, 2, 4, 4, 3, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    "7": {
      frets: [null, 2, 1, 2, 0, 2],
      baseFret: 1,
      barres: [],
    },
    maj7: {
      frets: [2, 2, 4, 3, 4, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
    m7: {
      frets: [2, 2, 4, 2, 3, 2],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 6, toString: 1 }],
    },
  },
});

const SPECIAL_CHORDS = Object.freeze({
  "G+": Object.freeze({
    name: "G+",
    root: "G",
    quality: "augmented",
    notes: Object.freeze(["G", "B", "D#"]),
    solfege: Object.freeze(["1", "3", "♯5"]),
    frets: Object.freeze([3, 2, 1, 0, 0, 3]),
    baseFret: 1,
    barres: Object.freeze([]),
  }),
  "F#dim": Object.freeze({
    name: "F#dim",
    root: "F#",
    quality: "diminished",
    notes: Object.freeze(["F#", "A", "C"]),
    solfege: Object.freeze(["1", "♭3", "♭5"]),
    frets: Object.freeze([null, null, 4, 2, 1, null]),
    baseFret: 1,
    barres: Object.freeze([]),
  }),
  "Cm7b5": Object.freeze({
    name: "Cm7b5",
    root: "C",
    quality: "halfDiminished7",
    notes: Object.freeze(["C", "Eb", "Gb", "Bb"]),
    solfege: Object.freeze(["1", "♭3", "♭5", "♭7"]),
    frets: Object.freeze([null, 3, 4, 3, 4, null]),
    baseFret: 1,
    barres: Object.freeze([]),
  }),
  "D#dim7": Object.freeze({
    name: "D#dim7",
    root: "D#",
    quality: "diminished7",
    notes: Object.freeze(["D#", "F#", "A", "C"]),
    solfege: Object.freeze(["1", "♭3", "♭5", "♭♭7"]),
    frets: Object.freeze([null, null, 1, 2, 1, 2]),
    baseFret: 1,
    barres: Object.freeze([]),
  }),
  G9sus4: Object.freeze({
    name: "G9sus4",
    root: "G",
    quality: "dominant9sus4",
    notes: Object.freeze(["G", "C", "D", "F", "A"]),
    solfege: Object.freeze(["1", "4", "5", "♭7", "9"]),
    frets: Object.freeze([3, null, 3, 2, 1, 3]),
    baseFret: 1,
    barres: Object.freeze([]),
  }),
  Am9: Object.freeze({
    name: "Am9",
    root: "A",
    quality: "minor9",
    notes: Object.freeze(["A", "C", "E", "G", "B"]),
    solfege: Object.freeze(["1", "♭3", "5", "♭7", "9"]),
    frets: Object.freeze([null, 0, 2, 4, 1, 3]),
    baseFret: 1,
    barres: Object.freeze([]),
  }),
  Cmaj9: Object.freeze({
    name: "Cmaj9",
    root: "C",
    quality: "major9",
    notes: Object.freeze(["C", "E", "G", "B", "D"]),
    solfege: Object.freeze(["1", "3", "5", "7", "9"]),
    frets: Object.freeze([null, 3, 2, 4, 3, 0]),
    baseFret: 1,
    barres: Object.freeze([]),
  }),
  G13: Object.freeze({
    name: "G13",
    root: "G",
    quality: "dominant13",
    notes: Object.freeze(["G", "B", "D", "F", "A", "E"]),
    solfege: Object.freeze(["1", "3", "5", "♭7", "9", "13"]),
    frets: Object.freeze([3, null, 3, 4, 5, 5]),
    baseFret: 3,
    barres: Object.freeze([]),
  }),
});

const NOTE_LETTERS = Object.freeze(["C", "D", "E", "F", "G", "A", "B"]);
const NATURAL_PITCH_CLASSES = Object.freeze({
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
});
const ROOT_ALIASES = Object.freeze({
  Db: "C#",
  "D#": "Eb",
  Gb: "F#",
  "G#": "Ab",
  "A#": "Bb",
});

function mod(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function parseNote(note) {
  const letter = note[0];
  const accidental = note.slice(1);
  const accidentalValue = [...accidental].reduce(
    (total, symbol) => total + (symbol === "#" ? 1 : -1),
    0,
  );

  return {
    letter,
    accidentalValue,
    pitchClass: mod(NATURAL_PITCH_CLASSES[letter] + accidentalValue, 12),
  };
}

function createDiminishedSeventhShape(root) {
  const diminishedRoot = parseNote("D#").pitchClass;
  const offset = mod(parseNote(root).pitchClass - diminishedRoot, 12);
  const firstFret = 1 + offset;

  return {
    frets: [null, null, firstFret, firstFret + 1, firstFret, firstFret + 1],
    baseFret: firstFret,
    barres: [],
  };
}

function formatAccidental(value, sharp = "#", flat = "b") {
  if (value > 0) {
    return sharp.repeat(value);
  }
  return flat.repeat(-value);
}

function spellInterval(root, interval, degreeOffset) {
  const parsedRoot = parseNote(root);
  const rootLetterIndex = NOTE_LETTERS.indexOf(parsedRoot.letter);
  const letter = NOTE_LETTERS[(rootLetterIndex + degreeOffset) % 7];
  const targetPitchClass = mod(parsedRoot.pitchClass + interval, 12);
  const naturalPitchClass = NATURAL_PITCH_CLASSES[letter];
  let accidentalValue = targetPitchClass - naturalPitchClass;

  while (accidentalValue > 6) {
    accidentalValue -= 12;
  }
  while (accidentalValue < -6) {
    accidentalValue += 12;
  }

  return {
    note: `${letter}${formatAccidental(accidentalValue)}`,
  };
}

function normalizeBarres(shape) {
  return Object.freeze(
    shape.barres.map(({ fret }) => {
      const strings = shape.frets
        .map((value, index) => (value === fret ? index : null))
        .filter((index) => index !== null);

      if (strings.length === 0) {
        return Object.freeze({ fret, fromString: 6, toString: 1 });
      }

      return Object.freeze({
        fret,
        fromString: 6 - Math.min(...strings),
        toString: 6 - Math.max(...strings),
      });
    }),
  );
}

function createChordData(name, root, qualityName, sourceRoot = root) {
  const quality = QUALITY_DEFINITIONS[qualityName];
  const theory = quality.intervals.map((interval, index) =>
    spellInterval(root, interval, quality.degrees[index]),
  );
  const shape =
    qualityName === "diminished7"
      ? createDiminishedSeventhShape(root)
      : SOURCE_SHAPES[sourceRoot][quality.suffix || "major"];

  return Object.freeze({
    name,
    root,
    quality: qualityName,
    notes: Object.freeze(theory.map(({ note }) => note)),
    solfege: Object.freeze([...quality.degreeLabels]),
    frets: Object.freeze([...shape.frets]),
    baseFret: shape.baseFret,
    barres: normalizeBarres(shape),
  });
}

function createChordMap() {
  const map = {};

  for (const root of ROOTS) {
    for (const [qualityName, quality] of Object.entries(QUALITY_DEFINITIONS)) {
      const name = `${root}${quality.suffix}`;
      map[name] = createChordData(name, root, qualityName);
    }
  }

  for (const [alias, sourceRoot] of Object.entries(ROOT_ALIASES)) {
    for (const [qualityName, quality] of Object.entries(QUALITY_DEFINITIONS)) {
      const name = `${alias}${quality.suffix}`;
      map[name] = createChordData(name, alias, qualityName, sourceRoot);
    }
  }

  map["C/G"] = Object.freeze({
    name: "C/G",
    root: "C",
    bass: "G",
    quality: "major",
    notes: Object.freeze(["C", "E", "G"]),
    solfege: Object.freeze(["1", "3", "5"]),
    frets: Object.freeze([3, 3, 2, 0, 1, 0]),
    baseFret: 1,
    barres: Object.freeze([]),
  });

  Object.assign(map, SPECIAL_CHORDS);

  for (const [name, chord] of Object.entries(OOLIMO_CHORD_DATA)) {
    if (!map[name] && chord.voicings.length > 0) {
      map[name] = chord;
    }
  }

  return Object.freeze(map);
}

export const CHORD_MAP = createChordMap();

export const CANONICAL_CHORD_NAMES = Object.freeze([
  ...ROOTS.flatMap((root) =>
    Object.values(QUALITY_DEFINITIONS).map(
      ({ suffix }) => `${root}${suffix}`,
    ),
  ),
  ...Object.keys(SPECIAL_CHORDS),
]);

export const GUITAR_STANDARD_TUNING = Object.freeze([
  "E2",
  "A2",
  "D3",
  "G3",
  "B3",
  "E4",
]);

export {
  OOLIMO_CHORD_DATA,
  OOLIMO_CHORD_NAMES,
  OOLIMO_DISPLAYED_VOICING_COUNT,
  OOLIMO_UNIQUE_VOICING_COUNT,
};

export function getChordData(name) {
  const chord = CHORD_MAP[name] ?? getOolimoChordData(name);
  return chord?.voicings?.length === 0 ? null : chord;
}

// getChordVoicings returns every imported Oolimo card for a chord name.
// It resolves both the source URL slug and normal slash-chord aliases, then
// returns an empty list when the source page has no matching fingering.
export function getChordVoicings(name) {
  return getOolimoChordData(name)?.voicings ?? [];
}

export function getSelectableChordVoicings(name) {
  const chord = getChordData(name);
  const imported = getChordVoicings(name);
  const candidates =
    imported.length > 0
      ? imported
      : chord === null
        ? []
        : [
            {
              frets: chord.frets,
              baseFret: chord.baseFret,
              barres: chord.barres,
              category: "default",
              mustKnow: false,
              capo: null,
            },
          ];
  const unique = new Map();

  for (const voicing of candidates) {
    const key = JSON.stringify(voicing.frets);
    const current = unique.get(key);
    if (
      current === undefined ||
      (!current.mustKnow && voicing.mustKnow)
    ) {
      unique.set(key, voicing);
    }
  }

  return [...unique.values()].sort(
    (left, right) => Number(right.mustKnow) - Number(left.mustKnow),
  );
}
