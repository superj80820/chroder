import assert from "node:assert/strict";
import test from "node:test";

import {
  createTextFile,
  DEFAULT_SCORE_LIST,
  DEFAULT_SOURCE,
  downloadTextFile,
  getScoreTitle,
  getDisplayChordName,
  formatFretValue,
  getDocumentChordNames,
  parseDocument,
  readSavedState,
  readCustomScores,
  retainSelectedChords,
  CUSTOM_SCORES_STORAGE_KEY,
  STORAGE_KEY,
  transposeChordName,
  toggleChordSelection,
  writeSavedState,
  writeCustomScores,
} from "../app.js";
import {
  CANONICAL_CHORD_NAMES,
  CHORD_MAP,
  getChordVoicings,
  getSelectableChordVoicings,
  getChordData,
  OOLIMO_CHORD_DATA,
  OOLIMO_CHORD_NAMES,
  OOLIMO_DISPLAYED_VOICING_COUNT,
  OOLIMO_UNIQUE_VOICING_COUNT,
} from "../chord-data.js";

function createMemoryStorage(initialValue = null) {
  const values = new Map([[STORAGE_KEY, initialValue]]);

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, nextValue) {
      values.set(key, nextValue);
    },
  };
}

function pitchClass(note) {
  const naturalPitches = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const accidental = [...note.slice(1)].reduce(
    (total, symbol) => total + (symbol === "#" ? 1 : -1),
    0,
  );
  return (naturalPitches[note[0]] + accidental + 12) % 12;
}

test("provides the reviewed first-release chord map", () => {
  assert.equal(CANONICAL_CHORD_NAMES.length, 80);

  for (const name of CANONICAL_CHORD_NAMES) {
    const chord = getChordData(name);
    assert.ok(chord, name);
    assert.equal(chord.frets.length, 6, name);
    assert.ok(chord.frets.every((fret) => fret === null || Number.isInteger(fret)));
    assert.ok(chord.frets.every((fret) => fret === null || fret >= 0));
    assert.equal(chord.notes.length, chord.solfege.length, name);
  }
});

test("imports all displayed Oolimo C-to-B voicings into the local shape format", () => {
  const tuning = [4, 9, 2, 7, 11, 4];
  const intervalPitches = {
    1: 0,
    2: 2,
    m3: 3,
    3: 4,
    4: 5,
    5: 7,
    b5: 6,
    "#5": 8,
    6: 9,
    7: 10,
    maj7: 11,
    dim7: 9,
    b9: 1,
    9: 2,
    "#9": 3,
    11: 5,
    "#11": 6,
    b13: 8,
    13: 9,
  };

  assert.equal(OOLIMO_CHORD_NAMES.length, 696);
  for (const root of ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]) {
    assert.equal(
      OOLIMO_CHORD_NAMES.filter(
        (name) => OOLIMO_CHORD_DATA[name].root === root,
      ).length,
      58,
      root,
    );
  }
  assert.equal(
    OOLIMO_CHORD_NAMES.reduce(
      (total, name) => total + OOLIMO_CHORD_DATA[name].voicings.length,
      0,
    ),
    OOLIMO_DISPLAYED_VOICING_COUNT,
  );
  assert.equal(
    OOLIMO_CHORD_NAMES.reduce(
      (total, name) =>
        total +
        new Set(
          OOLIMO_CHORD_DATA[name].voicings.map((voicing) =>
            voicing.frets.join(","),
          ),
        ).size,
      0,
    ),
    OOLIMO_UNIQUE_VOICING_COUNT,
  );
  assert.equal(getChordVoicings("C").length, 30);
  for (const root of ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]) {
    assert.ok(getChordVoicings(root).length > 0, root);
  }
  assert.equal(getChordVoicings("C/D").length, 9);
  assert.equal(getChordVoicings("C#/F").length, 15);
  assert.equal(getChordVoicings("C~_slash_F").length, 15);
  assert.deepEqual(getChordVoicings("C7/Bb"), []);

  for (const name of OOLIMO_CHORD_NAMES) {
    const chord = OOLIMO_CHORD_DATA[name];
    for (const voicing of chord.voicings) {
      assert.equal(voicing.frets.length, 6, name);
      assert.equal(voicing.intervals.length, 6, name);
      assert.ok(Number.isInteger(voicing.baseFret) && voicing.baseFret >= 1, name);
      assert.ok(
        ["must-know", "open", "transposable", "capo"].includes(
          voicing.category,
        ),
        name,
      );

      for (const [index, fret] of voicing.frets.entries()) {
        if (fret === null) {
          assert.equal(voicing.intervals[index], null, name);
          continue;
        }

        assert.ok(Number.isInteger(fret) && fret >= 0, name);
        assert.ok(voicing.intervals[index] in intervalPitches, name);
        assert.equal(
          (tuning[index] + fret) % 12,
          (pitchClass(chord.root) + intervalPitches[voicing.intervals[index]]) %
            12,
          name,
        );
      }
    }
  }
});

test("deduplicates selectable voicings and puts Must Know first", () => {
  const voicings = getSelectableChordVoicings("C");
  const uniqueFrets = new Set(voicings.map(({ frets }) => frets.join(",")));
  const firstNonMustKnow = voicings.findIndex(({ mustKnow }) => !mustKnow);

  assert.equal(voicings.length, 26);
  assert.equal(uniqueFrets.size, voicings.length);
  assert.equal(firstNonMustKnow, 5);
  assert.ok(voicings.slice(0, firstNonMustKnow).every(({ mustKnow }) => mustKnow));
  assert.deepEqual(
    getSelectableChordVoicings("G+"),
    [
      {
        frets: getChordData("G+").frets,
        baseFret: getChordData("G+").baseFret,
        barres: getChordData("G+").barres,
        category: "default",
        mustKnow: false,
        capo: null,
      },
    ],
  );
  assert.deepEqual(getSelectableChordVoicings("H7"), []);
});

test("provides the reviewed special augmented and diminished seventh chords", () => {
  assert.deepEqual(getChordData("G+"), {
    name: "G+",
    root: "G",
    quality: "augmented",
    notes: ["G", "B", "D#"],
    solfege: ["1", "3", "♯5"],
    frets: [3, 2, 1, 0, 0, 3],
    baseFret: 1,
    barres: [],
  });
  assert.deepEqual(getChordData("F#dim"), {
    name: "F#dim",
    root: "F#",
    quality: "diminished",
    notes: ["F#", "A", "C"],
    solfege: ["1", "♭3", "♭5"],
    frets: [null, null, 4, 2, 1, null],
    baseFret: 1,
    barres: [],
  });
  assert.deepEqual(getChordData("Cm7b5"), {
    name: "Cm7b5",
    root: "C",
    quality: "halfDiminished7",
    notes: ["C", "Eb", "Gb", "Bb"],
    solfege: ["1", "♭3", "♭5", "♭7"],
    frets: [null, 3, 4, 3, 4, null],
    baseFret: 1,
    barres: [],
  });
  assert.deepEqual(getChordData("D#dim7"), {
    name: "D#dim7",
    root: "D#",
    quality: "diminished7",
    notes: ["D#", "F#", "A", "C"],
    solfege: ["1", "♭3", "♭5", "♭♭7"],
    frets: [null, null, 1, 2, 1, 2],
    baseFret: 1,
    barres: [],
  });
});

test("keeps every reviewed voicing inside its declared chord tones", () => {
  const tuning = [4, 9, 2, 7, 11, 4];

  for (const name of CANONICAL_CHORD_NAMES) {
    const chord = getChordData(name);
    const declaredTones = new Set(chord.notes.map(pitchClass));
    const playedTones = chord.frets
      .map((fret, index) =>
        fret === null ? null : (tuning[index] + fret) % 12,
      )
      .filter((tone) => tone !== null);

    assert.ok(playedTones.includes(pitchClass(chord.notes[0])), name);
    assert.ok(
      playedTones.every((tone) => declaredTones.has(tone)),
      name,
    );
  }
});

test("keeps G theory separate from its guitar voicing", () => {
  assert.deepEqual(getChordData("G"), {
    name: "G",
    root: "G",
    quality: "major",
    notes: ["G", "B", "D"],
    solfege: ["1", "3", "5"],
    frets: [3, 2, 0, 0, 0, 3],
    baseFret: 1,
    barres: [],
  });
});

test("shares enharmonic guitar shapes but preserves note spelling", () => {
  const sharp = getChordData("C#");
  const flat = getChordData("Db");

  assert.deepEqual(flat.frets, sharp.frets);
  assert.deepEqual(flat.barres, sharp.barres);
  assert.deepEqual(flat.notes, ["Db", "F", "Ab"]);
  assert.deepEqual(flat.solfege, ["1", "3", "5"]);
});

test("keeps absolute high-position frets and verified barre ranges", () => {
  assert.deepEqual(getChordData("C#m7"), {
    name: "C#m7",
    root: "C#",
    quality: "minor7",
    notes: ["C#", "E", "G#", "B"],
    solfege: ["1", "♭3", "5", "♭7"],
    frets: [null, 4, 6, 4, 5, 4],
    baseFret: 4,
    barres: [{ fret: 4, fromString: 5, toString: 1 }],
  });
  assert.deepEqual(getChordData("F").barres, [
    { fret: 1, fromString: 6, toString: 1 },
  ]);
  assert.deepEqual(getChordData("F#m7").barres, []);
});

test("labels chord tones relative to the chord root", () => {
  assert.deepEqual(getChordData("Abm7").solfege, ["1", "♭3", "5", "♭7"]);
  assert.deepEqual(
    getChordData("Cdim7").solfege,
    ["1", "♭3", "♭5", "♭♭7"],
  );
});

test("provides the requested extended chord voicings", () => {
  assert.deepEqual(getChordData("G9sus4"), {
    name: "G9sus4",
    root: "G",
    quality: "dominant9sus4",
    notes: ["G", "C", "D", "F", "A"],
    solfege: ["1", "4", "5", "♭7", "9"],
    frets: [3, null, 3, 2, 1, 3],
    baseFret: 1,
    barres: [],
  });
  assert.deepEqual(getChordData("Am9"), {
    name: "Am9",
    root: "A",
    quality: "minor9",
    notes: ["A", "C", "E", "G", "B"],
    solfege: ["1", "♭3", "5", "♭7", "9"],
    frets: [null, 0, 2, 4, 1, 3],
    baseFret: 1,
    barres: [],
  });
  assert.deepEqual(getChordData("Cmaj9"), {
    name: "Cmaj9",
    root: "C",
    quality: "major9",
    notes: ["C", "E", "G", "B", "D"],
    solfege: ["1", "3", "5", "7", "9"],
    frets: [null, 3, 2, 4, 3, 0],
    baseFret: 1,
    barres: [],
  });
  assert.deepEqual(getChordData("G13"), {
    name: "G13",
    root: "G",
    quality: "dominant13",
    notes: ["G", "B", "D", "F", "A", "E"],
    solfege: ["1", "3", "5", "♭7", "9", "13"],
    frets: [3, null, 3, 4, 5, 5],
    baseFret: 3,
    barres: [],
  });
  assert.ok(getChordData("Em7"));
  assert.ok(getChordData("Fmaj7"));
});

test("keeps a slash chord separate from the root-position chord", () => {
  const slashChord = getChordData("C/G");

  assert.equal(slashChord.bass, "G");
  assert.deepEqual(slashChord.frets, [3, 3, 2, 0, 1, 0]);
  assert.notEqual(slashChord, getChordData("C"));
  assert.equal(CHORD_MAP["C/G"], slashChord);
});

test("displays slash chords as their root chord", () => {
  const documentModel = parseDocument("[Bm/F#]歌 [C/G]唱");

  assert.equal(getDisplayChordName("Bm/F#"), "Bm");
  assert.deepEqual(getDocumentChordNames(documentModel), ["Bm/F#", "C/G"]);
  assert.deepEqual(toggleChordSelection([], "Bm/F#"), ["Bm/F#"]);
  assert.deepEqual(toggleChordSelection(["Bm/F#"], "Bm/F#"), []);
});

test("transposes chord roots and slash bass notes by semitones", () => {
  assert.equal(transposeChordName("Bm/F#", 1), "Cm/G");
  assert.equal(transposeChordName("E7#9", 1), "F7#9");
  assert.equal(transposeChordName("Bb7", -1), "A7");
  assert.equal(transposeChordName("Cm7b5", 0), "Cm7b5");
});

test("does not invent data for an unknown chord", () => {
  assert.equal(getChordData("F#quartal"), null);
});

test("formats muted and open strings for the fingering text", () => {
  assert.deepEqual([null, 0, 3].map(formatFretValue), ["×", "0", "3"]);
});

test("keeps chord selections unique and in insertion order", () => {
  let selected = [];
  selected = toggleChordSelection(selected, "C");
  selected = toggleChordSelection(selected, "Am");
  selected = toggleChordSelection(selected, "C");
  selected = toggleChordSelection(selected, "C");

  assert.deepEqual(selected, ["Am", "C"]);
  assert.deepEqual(toggleChordSelection(["Am", "Am", 7, ""], "G"), [
    "Am",
    "G",
  ]);
  assert.deepEqual(
    toggleChordSelection(["C", "Am", "G"], "Am"),
    ["C", "G"],
  );
  assert.deepEqual(
    toggleChordSelection(["C", "G"], "Am"),
    ["C", "G", "Am"],
  );
});

test("retains only chord selections still present in the parsed score", () => {
  const documentModel = parseDocument("[C]你 [Am]好\n\n[G] [Am]");

  assert.deepEqual(getDocumentChordNames(documentModel), ["C", "Am", "G"]);
  assert.deepEqual(
    retainSelectedChords(["G", "F#sus4", "C", "G", 7, ""], documentModel),
    ["G", "C"],
  );
});

test("parses a title, sentences, and paragraph boundaries", () => {
  const documentModel = parseDocument(
    "# 歌名\n第一句，仍然是同一句\n第二句！\n\n副歌",
  );

  assert.equal(documentModel.title, "歌名");
  assert.deepEqual(
    documentModel.paragraphs.map((paragraph) =>
      paragraph.map((sentence) => sentence.source),
    ),
    [
      ["第一句，仍然是同一句", "第二句！"],
      ["副歌"],
    ],
  );
});

test("handles an empty document and a title without lyrics", () => {
  assert.deepEqual(parseDocument(""), {
    title: null,
    paragraphs: [],
    errors: [],
  });
  assert.deepEqual(parseDocument("# 只有歌名"), {
    title: "只有歌名",
    paragraphs: [],
    errors: [],
  });
});

test("parses chord-only interlude lines without orphan errors", () => {
  const documentModel = parseDocument(
    "前一句\n  [Cmaj7]  [Bm7] [Am7]  \n後一句",
  );
  const interlude = documentModel.paragraphs[0][1];

  assert.equal(interlude.kind, "chord-only");
  assert.equal(interlude.source, "  [Cmaj7]  [Bm7] [Am7]  ");
  assert.deepEqual(
    interlude.characters
      .filter(({ standaloneChord }) => standaloneChord)
      .map(({ text, chord }) => ({ text, chord })),
    [
      { text: "", chord: "Cmaj7" },
      { text: "", chord: "Bm7" },
      { text: "", chord: "Am7" },
    ],
  );
  assert.deepEqual(documentModel.errors, []);
});

test("accepts trailing interlude chords after the lyrics end", () => {
  const source =
    "我{o.}不{b.~}唱{r.~}[Cm]聲{o.}嘶{b.}力{b.}竭{o.~}[D7]的{o.~}情{b.~}歌{o~}[Gmaj7]";
  const sentence = parseDocument(source).paragraphs[0][0];

  assert.deepEqual(
    sentence.characters
      .filter(({ standaloneChord }) => standaloneChord)
      .map(({ chord }) => chord),
    ["Gmaj7"],
  );
  assert.equal(sentence.characters.at(-1).text, "");
  assert.deepEqual(sentence.errors, []);
});

test("preserves spaces between standalone chords", () => {
  const sentence = parseDocument(
    "[G] [Cm] [Cmaj7] [Bm7] [Am7] [Ebmaj7] [D]",
  ).paragraphs[0][0];

  assert.equal(sentence.kind, "chord-only");
  assert.deepEqual(
    sentence.characters
      .filter(({ standaloneSpace }) => standaloneSpace)
      .map(({ text }) => text),
    [" ", " ", " ", " ", " ", " "],
  );
  assert.deepEqual(
    sentence.characters
      .filter(({ standaloneChord }) => standaloneChord)
      .map(({ chord }) => chord),
    ["G", "Cm", "Cmaj7", "Bm7", "Am7", "Ebmaj7", "D"],
  );
});

test("binds a chord before English text to the complete word", () => {
  const sentence = parseDocument(
    "[Em7]Baby I'm so [G13]bad at [Cmaj9]hanging here",
  ).paragraphs[0][0];

  assert.deepEqual(
    sentence.characters
      .filter(({ chord }) => chord !== null)
      .map(({ text, chord }) => ({ text, chord })),
    [
      { text: "Baby", chord: "Em7" },
      { text: "bad", chord: "G13" },
      { text: "hanging", chord: "Cmaj9" },
    ],
  );
  assert.deepEqual(parseDocument("[D]I'm").paragraphs[0][0].characters, [
    {
      text: "I'm",
      mouth: null,
      technique: null,
      chord: "D",
      error: false,
    },
  ]);
});

test("keeps malformed chord-only lines on the normal error path", () => {
  const documentModel = parseDocument("[C] [Am");

  assert.deepEqual(
    documentModel.errors.map(({ code, line }) => ({ code, line })),
    [{ code: "unclosed-chord", line: 1 }],
  );
});

test("preserves spaces, punctuation, combining characters, and non-BMP characters", () => {
  const combiningCharacter = "e\u0301";
  const source = `  前後空白  \n標點，。！？ ${combiningCharacter} 😀`;
  const sentence = parseDocument(source).paragraphs[0][0];

  assert.equal(sentence.source, "  前後空白  ");
  assert.equal(
    parseDocument(source).paragraphs[0][1].characters
      .map((character) => character.text)
      .join(""),
    `標點，。！？ ${combiningCharacter} 😀`,
  );
  assert.deepEqual(
    parseDocument(`[C]${combiningCharacter}{r}👩‍🎤{w}`).paragraphs[0][0].characters
      .map((character) => ({
        text: character.text,
        mouth: character.mouth,
        technique: character.technique,
        chord: character.chord,
      })),
    [
      { text: combiningCharacter, mouth: "r", technique: null, chord: "C" },
      { text: "👩‍🎤", mouth: null, technique: "w", chord: null },
    ],
  );
});

test("supports the configured singing technique symbols", () => {
  const characters = parseDocument(
    "甲{w}乙{*}丙{~}丁{.}戊{.~}己{r.~}舊{^}",
  ).paragraphs[0][0].characters;

  assert.deepEqual(
    characters.map(({ text, mouth, technique }) => ({
      text,
      mouth,
      technique,
    })),
    [
      { text: "甲", mouth: null, technique: "w" },
      { text: "乙", mouth: null, technique: "*" },
      { text: "丙", mouth: null, technique: "~" },
      { text: "丁", mouth: null, technique: "." },
      { text: "戊", mouth: null, technique: ".~" },
      { text: "己", mouth: "r", technique: ".~" },
      { text: "舊", mouth: null, technique: null },
      { text: "{", mouth: null, technique: null },
      { text: "^", mouth: null, technique: null },
      { text: "}", mouth: null, technique: null },
    ],
  );
  assert.deepEqual(
    parseDocument("舊{^}").errors.map(({ code }) => code),
    ["unknown-annotation"],
  );
});

test("renders mouth, technique, and chord markers without inheritance", () => {
  const characters = parseDocument(
    "[C]你{r.}的{o}眼{b~}[Am]睛{rw} "
      + "甲{r}乙{w}丙",
  ).paragraphs[0][0].characters;

  assert.deepEqual(
    characters.map((character) => ({
      text: character.text,
      mouth: character.mouth,
      technique: character.technique,
      chord: character.chord,
    })),
    [
      { text: "你", mouth: "r", technique: ".", chord: "C" },
      { text: "的", mouth: "o", technique: null, chord: null },
      { text: "眼", mouth: "b", technique: "~", chord: null },
      { text: "睛", mouth: "r", technique: "w", chord: "Am" },
      { text: " ", mouth: null, technique: null, chord: null },
      { text: "甲", mouth: "r", technique: null, chord: null },
      { text: "乙", mouth: null, technique: "w", chord: null },
      { text: "丙", mouth: null, technique: null, chord: null },
    ],
  );
});

test("supports escaped reserved characters as ordinary lyrics", () => {
  const source =
    String.raw`\# 歌詞 \[C\] \{r\} \\` + '\n<script>alert("not run")</script>';
  const documentModel = parseDocument(source);

  assert.equal(documentModel.title, null);
  assert.equal(
    documentModel.paragraphs
      .flat()
      .map((sentence) =>
        sentence.characters.map((character) => character.text).join(""),
      )
      .join("\n"),
    '# 歌詞 [C] {r} \\\n<script>alert("not run")</script>',
  );
});

test("reports malformed markers with line numbers while preserving the text", () => {
  const documentModel = parseDocument(
    "# 標題\n正常\n未知{z}\n重複{r}{o}\n{r}孤立\n和弦[C]{r}",
  );

  assert.deepEqual(
    documentModel.errors.map(({ line, code }) => ({ line, code })),
    [
      { line: 3, code: "unknown-annotation" },
      { line: 4, code: "duplicate-mouth" },
      { line: 5, code: "orphan-annotation" },
      { line: 6, code: "orphan-chord" },
    ],
  );
  assert.equal(
    documentModel.paragraphs
      .flat()
      .map((sentence) =>
        sentence.characters.map((character) => character.text).join(""),
      )
      .join("\n"),
    "正常\n未知{z}\n重複{o}\n{r}孤立\n和弦[C]",
  );
});

test("reports unclosed markers and recovers on later lines", () => {
  const documentModel = parseDocument("未完{r\n未完[C\n] 結束");

  assert.deepEqual(
    documentModel.errors.map(({ line, code }) => ({ line, code })),
    [
      { line: 1, code: "unclosed-annotation" },
      { line: 2, code: "unclosed-chord" },
      { line: 3, code: "unexpected-close" },
    ],
  );
  assert.equal(
    documentModel.paragraphs[0][2].characters
      .map((character) => character.text)
      .join(""),
    "] 結束",
  );
});

test("distinguishes missing storage from an explicitly saved empty document", () => {
  const storage = createMemoryStorage();

  assert.deepEqual(readSavedState(storage), { status: "missing" });
  assert.deepEqual(writeSavedState(storage, "", 18), {
    ok: true,
    status: "saved",
  });
  assert.deepEqual(readSavedState(storage), {
    status: "saved",
    source: "",
    minimumFontSize: 18,
    lineHeight: 1.5,
    pagesPerSpread: 2,
    selectedChords: [],
  });
});

test("stores and reads a separate custom score list", () => {
  const storage = createMemoryStorage();
  const scores = [
    { id: "one", title: "第一首", source: "# 第一首\n歌詞" },
    { id: "two", title: "第二首", source: "# 第二首\n歌詞" },
  ];

  assert.deepEqual(readCustomScores(storage), {
    status: "missing",
    scores: [],
  });
  assert.deepEqual(writeCustomScores(storage, scores), {
    ok: true,
    status: "saved",
  });
  assert.deepEqual(readCustomScores(storage), {
    status: "saved",
    scores,
  });
  assert.notEqual(storage.getItem(CUSTOM_SCORES_STORAGE_KEY), null);
  assert.equal(storage.getItem(STORAGE_KEY), null);
});

test("derives a custom score title from its document title", () => {
  assert.equal(getScoreTitle("# Gatekeeper - Feist\n歌詞"), "Gatekeeper - Feist");
  assert.equal(getScoreTitle("沒有標題的歌詞"), "未命名譜");
});

test("keeps Gatekeeper in the frontend default score list", () => {
  assert.deepEqual(DEFAULT_SCORE_LIST, [
    {
      id: "gatekeeper-feist",
      title: "Gatekeeper - Feist",
      source: DEFAULT_SOURCE,
    },
  ]);
});

test("round-trips raw text and reading settings without parsing it", () => {
  const source = "未完成{r\n<script>alert('not run')</script>";
  const storage = createMemoryStorage();

  writeSavedState(storage, source, 16, 1.8, 4, ["Am", "C", "Am", 7, ""]);

  assert.deepEqual(readSavedState(storage), {
    status: "saved",
    source,
    minimumFontSize: 16,
    lineHeight: 1.8,
    pagesPerSpread: 4,
    selectedChords: ["Am", "C"],
  });
  assert.equal(parseDocument(source).paragraphs[0][0].source, "未完成{r");
});

test("defaults line spacing for older saved states", () => {
  const storage = createMemoryStorage(
    JSON.stringify({
      version: 1,
      source: "舊資料",
      minimumFontSize: 16,
    }),
  );

  assert.deepEqual(readSavedState(storage), {
    status: "saved",
    source: "舊資料",
    minimumFontSize: 16,
    lineHeight: 1.5,
    pagesPerSpread: 2,
    selectedChords: [],
  });
});

test("ignores malformed saved chord selections without rejecting the score", () => {
  const storage = createMemoryStorage(
    JSON.stringify({
      version: 1,
      source: "[C]歌",
      selectedChords: ["C", 7, "C", "", null],
    }),
  );

  assert.deepEqual(readSavedState(storage), {
    status: "saved",
    source: "[C]歌",
    minimumFontSize: 14,
    lineHeight: 1.5,
    pagesPerSpread: 2,
    selectedChords: ["C"],
  });

  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      source: "[C]歌",
      selectedChords: { chord: "C" },
    }),
  );
  assert.deepEqual(readSavedState(storage).selectedChords, []);
});

test("validates and saves the number of pages per group", () => {
  const storage = createMemoryStorage();
  for (const pages of [2, 3, 4]) {
    writeSavedState(storage, "歌詞", 14, 1.5, pages);
    assert.equal(readSavedState(storage).pagesPerSpread, pages);
  }
  for (const pages of [0, 5, 2.5, "invalid", null]) {
    writeSavedState(storage, "歌詞", 14, 1.5, pages);
    assert.equal(readSavedState(storage).pagesPerSpread, 2);
  }
});

test("reports unavailable, invalid, and failing storage without throwing", () => {
  assert.deepEqual(readSavedState(null), { status: "unavailable" });
  assert.deepEqual(writeSavedState(null, "內容", 14), {
    ok: false,
    status: "unavailable",
  });

  const invalidStorage = createMemoryStorage("{not json");
  assert.deepEqual(readSavedState(invalidStorage), { status: "error" });

  const failingStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("full");
    },
  };
  assert.deepEqual(readSavedState(failingStorage), { status: "error" });
  assert.deepEqual(writeSavedState(failingStorage, "內容", 14), {
    ok: false,
    status: "error",
  });
});

test("creates an exact UTF-8 text backup", async () => {
  const source = "# 備份 😀\n  \\[C\\]未完成{r\n<script>alert('not run')</script>";
  const file = createTextFile(source);

  assert.equal(file.type, "text/plain;charset=utf-8");
  assert.equal(await file.text(), source);
});

test("downloads the raw source as a text file without requiring storage", async () => {
  const source = "空白  \n換行\n\\{r}";
  const link = {
    clickCalled: false,
    removed: false,
    click() {
      this.clickCalled = true;
    },
    remove() {
      this.removed = true;
    },
  };
  let downloadedBlob = null;
  let revokedUrl = null;
  const documentRef = {
    body: {
      append(element) {
        assert.equal(element, link);
      },
    },
    createElement(tagName) {
      assert.equal(tagName, "a");
      return link;
    },
  };
  const urlApi = {
    createObjectURL(blob) {
      downloadedBlob = blob;
      return "blob:test";
    },
    revokeObjectURL(url) {
      revokedUrl = url;
    },
  };

  downloadTextFile(source, documentRef, urlApi);

  assert.equal(link.href, "blob:test");
  assert.equal(link.download, "lyrics-score.txt");
  assert.equal(link.clickCalled, true);
  assert.equal(link.removed, true);
  assert.equal(revokedUrl, "blob:test");
  assert.equal(await downloadedBlob.text(), source);
});
