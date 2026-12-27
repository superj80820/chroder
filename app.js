import {
  getChordData,
  getSelectableChordVoicings,
} from "./chord-data.js";

export const DEFAULT_SOURCE = `# Gatekeeper - Feist

[Am7]Well it's time to begin as the [Dm7]summer sets in
It's the [Bm7b5]scene
You set for new [E7]lovers
You play [Am7]your part painting in [Dm7]a new start
But each [Bm7b5]gate will open [E7]another

[Dm7]June July and August [Cmaj7]said
"It's [Bb7]probably hard to plan ahead"[E7#9]
[Dm7]June July and August said[Cmaj7]
"It's [Bm7b5]better to bask in each [E7]others"

[F]Gatekeeper [G7]seasons wait for your nod[Am7]
[F]Gatekeeper you [Bb7]held your breath
Made the summer go on and on[G7]

[Am7]Well they tried to stay in [Dm7]from the cold and wind
Making love [Bm7b5]and making their [E7]dinner
[Am7]Only to find that the [Dm7]love that they grew in the [Bm7b5]summer
[E7]Froze

[Dm7]February April [Cmaj7]said
"Don't be [Bb7]fooled by the summer [E7#9]again"
[Dm7]February April [Cmaj7]said
"That [Bm7b5]half of the year, well we'll [E7]never be friends"

[F]Gatekeeper [G7]seasons wait for your nod[Am7]
[F]Gatekeeper you [Bb7]held your breath
Made the winter go on and on[G7]

[Am7]Gatekeeper,[Dm7]
[Am7]Gatekeeper,[Dm7]
[Am7]Gatekeeper, [Dm7]Seasons [G7]wait for your [Cmaj7]nod`;

export const DEFAULT_SCORE_LIST = Object.freeze([
  Object.freeze({
    id: "gatekeeper-feist",
    title: "Gatekeeper - Feist",
    source: DEFAULT_SOURCE,
  }),
]);

const MOUTH_TYPES = Object.freeze({
  r: { label: "開口音", className: "mouth-r" },
  o: { label: "半閉口音", className: "mouth-o" },
  b: { label: "閉口音", className: "mouth-b" },
});

const TECHNIQUES = Object.freeze({
  w: "顫音",
  "*": "假音",
  "~": "氣音",
  ".": "實音",
  ".~": "實氣音",
});

const ESCAPABLE_CHARACTERS = new Set(["[", "]", "{", "}", "\\", "#"]);
const graphemeSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

const MAX_READING_FONT_SIZE = 24;
const MIN_READING_FONT_SIZE = 12;
const DEFAULT_MIN_READING_FONT_SIZE = 14;
const MIN_READING_LINE_HEIGHT = 1;
const MAX_READING_LINE_HEIGHT = 2.5;
const DEFAULT_READING_LINE_HEIGHT = 1.5;
const FONT_SIZE_SEARCH_PRECISION = 0.25;
const FONT_SIZE_SEARCH_ITERATIONS = 12;
const SAVED_STATE_VERSION = 1;
const CUSTOM_SCORES_VERSION = 1;
const TEXT_FILE_TYPE = "text/plain;charset=utf-8";
const TEXT_FILE_NAME = "lyrics-score.txt";
export const STORAGE_KEY = "lyrics-reader:current-score";
export const CUSTOM_SCORES_STORAGE_KEY = "lyrics-reader:custom-scores";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const CHORD_NOTE_NAMES = Object.freeze([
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
const CHORD_NOTE_PITCHES = Object.freeze({
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
});

const ERROR_MESSAGES = Object.freeze({
  "unknown-annotation": "未知或格式錯誤的唱法標記",
  "duplicate-mouth": "同一字重複設定口型",
  "duplicate-technique": "同一字重複設定唱法",
  "annotation-order": "唱法標記順序錯誤，口型必須放在唱法前",
  "orphan-annotation": "唱法標記沒有目標字",
  "unclosed-annotation": "唱法標記未閉合",
  "empty-chord": "和弦名稱不可為空",
  "orphan-chord": "和弦沒有綁定目標字",
  "unclosed-chord": "和弦標記未閉合",
  "unexpected-close": "未預期的結束括號",
  "unclosed-escape": "反斜線沒有要跳脫的字元",
  "unknown-escape": "未知的跳脫字元",
});

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

export function getDisplayChordName(chordName) {
  if (typeof chordName !== "string") {
    return chordName;
  }

  const slashIndex = chordName.indexOf("/");
  return slashIndex > 0 ? chordName.slice(0, slashIndex) : chordName;
}

export function transposeChordName(chordName, semitones = 0) {
  if (typeof chordName !== "string" || !Number.isFinite(Number(semitones))) {
    return chordName;
  }

  const match = /^([A-G](?:#|b)?)([^/]*)(?:\/([A-G](?:#|b)?))?$/.exec(
    chordName,
  );
  if (match === null) {
    return chordName;
  }

  const shift = Math.trunc(Number(semitones));
  if (shift === 0) {
    return chordName;
  }

  const transposeNote = (note) => {
    const pitch = CHORD_NOTE_PITCHES[note];
    if (pitch === undefined) {
      return note;
    }

    const shiftedPitch = ((pitch + shift) % 12 + 12) % 12;
    return CHORD_NOTE_NAMES[shiftedPitch];
  };

  return `${transposeNote(match[1])}${match[2]}${
    match[3] === undefined ? "" : `/${transposeNote(match[3])}`
  }`;
}

function transposeDocument(documentModel, semitones) {
  const shift = Math.trunc(Number(semitones));
  if (!Number.isFinite(shift) || shift === 0) {
    return documentModel;
  }

  return {
    ...documentModel,
    paragraphs: documentModel.paragraphs.map((paragraph) =>
      paragraph.map((sentence) => ({
        ...sentence,
        characters: sentence.characters.map((character) =>
          character.chord === null
            ? character
            : {
                ...character,
                sourceChord: character.chord,
                chord: transposeChordName(character.chord, shift),
              },
        ),
      })),
    ),
  };
}

function normalizeSelectedChords(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  const selected = [];
  const seen = new Set();

  for (const chordName of value) {
    if (
      typeof chordName !== "string" ||
      chordName.length === 0 ||
      seen.has(chordName)
    ) {
      continue;
    }

    seen.add(chordName);
    selected.push(chordName);
  }

  return selected;
}

function segmentText(text) {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment);
  }

  return Array.from(text);
}

function readGrapheme(text, start) {
  const remaining = text.slice(start);

  if (graphemeSegmenter) {
    const first = Array.from(graphemeSegmenter.segment(remaining), ({ segment }) => segment)[0];
    return { text: first, end: start + first.length };
  }

  const first = Array.from(remaining)[0];
  return { text: first, end: start + first.length };
}

function splitLines(source) {
  return String(source).split(/\r\n?|\n/);
}

function readDelimited(source, start, closer) {
  let value = "";

  for (let index = start + 1; index < source.length; index += 1) {
    const character = source[index];

    if (character === "\\") {
      const escaped = source[index + 1];
      if (escaped !== undefined && ESCAPABLE_CHARACTERS.has(escaped)) {
        value += escaped;
        index += 1;
        continue;
      }
    }

    if (character === closer) {
      return {
        end: index + 1,
        name: value,
        raw: source.slice(start, index + 1),
      };
    }

    value += character;
  }

  return null;
}

function parseAnnotationContent(content) {
  if (content.length === 0) {
    return { errorCode: "unknown-annotation" };
  }

  let mouth = null;
  let technique = null;

  const symbols = segmentText(content);

  for (let index = 0; index < symbols.length; index += 1) {
    const symbol = symbols[index];

    if (hasOwn(MOUTH_TYPES, symbol)) {
      if (mouth !== null) {
        return { errorCode: "duplicate-mouth" };
      }
      if (technique !== null) {
        return { errorCode: "annotation-order" };
      }
      mouth = symbol;
      continue;
    }

    let techniqueSymbol = symbol;
    if (symbol === "." && symbols[index + 1] === "~") {
      techniqueSymbol = ".~";
      index += 1;
    }

    if (hasOwn(TECHNIQUES, techniqueSymbol)) {
      if (technique !== null) {
        return { errorCode: "duplicate-technique" };
      }
      technique = techniqueSymbol;
      continue;
    }

    return { errorCode: "unknown-annotation" };
  }

  return { mouth, technique };
}

function createCharacter(
  text,
  {
    mouth = null,
    technique = null,
    chord = null,
    error = false,
    standaloneChord = false,
    standaloneSpace = false,
  } = {},
) {
  const character = {
    text,
    mouth,
    technique,
    chord,
    error,
  };

  if (standaloneChord) {
    character.standaloneChord = true;
  }
  if (standaloneSpace) {
    character.standaloneSpace = true;
  }

  return character;
}

function isEscapedCharacter(source, index) {
  let slashCount = 0;

  for (let cursor = index - 1; cursor >= 0 && source[cursor] === "\\"; cursor -= 1) {
    slashCount += 1;
  }

  return slashCount % 2 === 1;
}

function isAsciiLetter(character) {
  return character !== undefined && /^[A-Za-z]$/.test(character);
}

function isEnglishLetterGrapheme(text) {
  if (typeof text !== "string" || text.length === 0) {
    return false;
  }

  if (!isAsciiLetter(text[0])) {
    return false;
  }

  return Array.from(text.slice(1)).every((character) =>
    /^\p{Mark}$/u.test(character),
  );
}

function readEnglishWord(source, start) {
  const first = readGrapheme(source, start);
  if (!isEnglishLetterGrapheme(first.text)) {
    return null;
  }

  let index = first.end;

  while (index < source.length) {
    const grapheme = readGrapheme(source, index);

    if (isEnglishLetterGrapheme(grapheme.text)) {
      index = grapheme.end;
      continue;
    }

    if (
      (grapheme.text === "'" ||
        grapheme.text === "’" ||
        grapheme.text === "-") &&
      isEnglishLetterGrapheme(
        readGrapheme(source, grapheme.end).text,
      )
    ) {
      index = grapheme.end;
      continue;
    }

    break;
  }

  return {
    text: source.slice(start, index),
    end: index,
  };
}

function readChordSequence(source, start) {
  const characters = [];
  let hasChord = false;
  let index = start;

  while (index < source.length) {
    const whitespaceStart = index;
    while (index < source.length && /\s/.test(source[index])) {
      index += 1;
    }

    if (index > whitespaceStart) {
      characters.push(
        createCharacter(source.slice(whitespaceStart, index), {
          standaloneSpace: true,
        }),
      );
    }

    if (index === source.length) {
      break;
    }

    if (source[index] !== "[") {
      return null;
    }

    const chord = readDelimited(source, index, "]");
    if (chord === null || chord.name.length === 0) {
      return null;
    }

    characters.push(
      createCharacter("", {
        chord: chord.name,
        standaloneChord: true,
      }),
    );
    hasChord = true;
    index = chord.end;
  }

  return hasChord ? characters : null;
}

function parseChordOnlySentence(source, line) {
  const characters = readChordSequence(source, 0);

  if (characters === null) {
    return null;
  }

  return {
    kind: "chord-only",
    line,
    source,
    characters,
    errors: [],
  };
}

function findTrailingChordSequence(source) {
  for (let index = 0; index < source.length; index += 1) {
    if (
      source[index] !== "[" ||
      isEscapedCharacter(source, index) ||
      source.slice(0, index).trim() === ""
    ) {
      continue;
    }

    const characters = readChordSequence(source, index);
    if (characters !== null) {
      return { start: index, characters };
    }
  }

  return null;
}

function parseSentence(source, line) {
  const trailing = findTrailingChordSequence(source);
  const bodySource = trailing === null ? source : source.slice(0, trailing.start);
  const sentence = parseSentenceContent(bodySource, line);

  if (trailing !== null) {
    sentence.characters.push(...trailing.characters);
    sentence.source = source;
  }

  return sentence;
}

function parseSentenceContent(source, line) {
  const characters = [];
  const errors = [];
  let pendingChord = null;

  const addError = (code, fragment) => {
    errors.push({
      line,
      code,
      message: ERROR_MESSAGES[code],
      fragment,
    });
  };

  const appendRaw = (text, error = false) => {
    for (const character of segmentText(text)) {
      characters.push(createCharacter(character, { error }));
    }
  };

  const flushPendingChord = () => {
    if (pendingChord === null) {
      return;
    }

    addError("orphan-chord", pendingChord.raw);
    appendRaw(pendingChord.raw, true);
    pendingChord = null;
  };

  const appendTextUnit = (text) => {
    const chord = pendingChord?.name ?? null;
    pendingChord = null;
    characters.push(createCharacter(text, { chord }));
  };

  let index = 0;
  while (index < source.length) {
    const current = source[index];

    if (current === "[") {
      flushPendingChord();
      const chord = readDelimited(source, index, "]");

      if (chord === null) {
        const fragment = source.slice(index);
        addError("unclosed-chord", fragment);
        appendRaw(fragment, true);
        break;
      }

      if (chord.name.length === 0) {
        addError("empty-chord", chord.raw);
        appendRaw(chord.raw, true);
      } else {
        pendingChord = chord;
      }

      index = chord.end;
      continue;
    }

    if (current === "{") {
      flushPendingChord();
      const annotation = readDelimited(source, index, "}");

      if (annotation === null) {
        const fragment = source.slice(index);
        addError("unclosed-annotation", fragment);
        appendRaw(fragment, true);
        break;
      }

      const parsed = parseAnnotationContent(annotation.name);
      const previous = characters.at(-1);

      if (parsed.errorCode !== undefined) {
        addError(parsed.errorCode, annotation.raw);
        appendRaw(annotation.raw, true);
      } else if (previous === undefined) {
        addError("orphan-annotation", annotation.raw);
        appendRaw(annotation.raw, true);
      } else if (parsed.mouth !== null && previous.mouth !== null) {
        addError("duplicate-mouth", annotation.raw);
        appendRaw(annotation.raw, true);
      } else if (parsed.technique !== null && previous.technique !== null) {
        addError("duplicate-technique", annotation.raw);
        appendRaw(annotation.raw, true);
      } else {
        previous.mouth ??= parsed.mouth;
        previous.technique ??= parsed.technique;
      }

      index = annotation.end;
      continue;
    }

    if (current === "]" || current === "}") {
      flushPendingChord();
      addError("unexpected-close", current);
      appendRaw(current, true);
      index += 1;
      continue;
    }

    if (current === "\\") {
      const escaped = source[index + 1];

      if (escaped === undefined) {
        flushPendingChord();
        addError("unclosed-escape", current);
        appendRaw(current, true);
        index += 1;
        continue;
      }

      if (!ESCAPABLE_CHARACTERS.has(escaped)) {
        flushPendingChord();
        addError("unknown-escape", source.slice(index, index + 2));
        appendRaw(source.slice(index, index + 2), true);
        index += 2;
        continue;
      }

      appendTextUnit(escaped);
      index += 2;
      continue;
    }

    const englishWord =
      pendingChord === null ? null : readEnglishWord(source, index);
    if (englishWord !== null) {
      appendTextUnit(englishWord.text);
      index = englishWord.end;
      continue;
    }

    const grapheme = readGrapheme(source, index);
    appendTextUnit(grapheme.text);
    index = grapheme.end;
  }

  flushPendingChord();

  return {
    line,
    source,
    characters,
    errors,
  };
}

export function parseDocument(source) {
  const lines = splitLines(source);
  let title = null;
  let contentStart = 0;

  if (lines[0]?.startsWith("# ")) {
    title = lines[0].slice(2);
    contentStart = 1;
  }

  const paragraphs = [];
  const errors = [];
  let sentences = [];

  for (let index = contentStart; index < lines.length; index += 1) {
    const line = lines[index];

    if (line === "") {
      if (sentences.length > 0) {
        paragraphs.push(sentences);
        sentences = [];
      }
      continue;
    }

    const sentence =
      parseChordOnlySentence(line, index + 1) ??
      parseSentence(line, index + 1);
    sentences.push(sentence);
    errors.push(...sentence.errors);
  }

  if (sentences.length > 0) {
    paragraphs.push(sentences);
  }

  return { title, paragraphs, errors };
}

export function getDocumentChordNames(documentModel) {
  const names = [];
  const seen = new Set();

  for (const paragraph of documentModel?.paragraphs ?? []) {
    for (const sentence of paragraph) {
      for (const character of sentence.characters) {
        if (
          typeof character.chord !== "string" ||
          character.chord.length === 0 ||
          seen.has(character.chord)
        ) {
          continue;
        }

        seen.add(character.chord);
        names.push(character.chord);
      }
    }
  }

  return names;
}

export function retainSelectedChords(selectedChords, documentModel) {
  const available = new Set(getDocumentChordNames(documentModel));
  return normalizeSelectedChords(selectedChords).filter((chordName) =>
    available.has(chordName),
  );
}

export function toggleChordSelection(selectedChords, chordName) {
  const next = normalizeSelectedChords(selectedChords);

  if (typeof chordName !== "string" || chordName.length === 0) {
    return next;
  }

  const index = next.indexOf(chordName);
  if (index >= 0) {
    next.splice(index, 1);
  } else {
    next.push(chordName);
  }

  return next;
}

export function formatFretValue(fret) {
  if (fret === null) {
    return "×";
  }
  return String(fret);
}

function createSvgElement(ownerDocument, name, attributes = {}) {
  const element = ownerDocument.createElementNS(SVG_NAMESPACE, name);

  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, String(value));
  }

  return element;
}

function appendSvgText(ownerDocument, svg, text, attributes) {
  const element = createSvgElement(ownerDocument, "text", attributes);
  element.textContent = text;
  svg.append(element);
  return element;
}

function createGuitarDiagram(ownerDocument, chord) {
  const stringCount = 6;
  const fretCount = 4;
  const left = 32;
  const top = 38;
  const stringGap = 24;
  const fretGap = 24;
  const width = left + (stringCount - 1) * stringGap + 24;
  const height = top + fretCount * fretGap + 28;
  const svg = createSvgElement(ownerDocument, "svg", {
    class: "chord-diagram",
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    "aria-label": `${chord.name} 吉他指型圖，左至右為 6 弦到 1 弦，按法 ${chord.frets
      .map(formatFretValue)
      .join("-")}`,
  });

  for (let index = 0; index < stringCount; index += 1) {
    const x = left + index * stringGap;
    svg.append(
      createSvgElement(ownerDocument, "line", {
        class: "chord-diagram-string",
        x1: x,
        y1: top,
        x2: x,
        y2: top + fretCount * fretGap,
      }),
    );
    appendSvgText(ownerDocument, svg, String(6 - index), {
      class: "chord-diagram-label",
      x,
      y: 17,
      "text-anchor": "middle",
    });
  }

  for (let index = 0; index <= fretCount; index += 1) {
    const y = top + index * fretGap;
    svg.append(
      createSvgElement(ownerDocument, "line", {
        class:
          index === 0 && chord.baseFret === 1
            ? "chord-diagram-nut"
            : "chord-diagram-fret",
        x1: left,
        y1: y,
        x2: left + (stringCount - 1) * stringGap,
        y2: y,
      }),
    );
  }

  appendSvgText(ownerDocument, svg, `${chord.baseFret}品`, {
    class: "chord-diagram-fret-label",
    x: 7,
    y: top + 15,
    "text-anchor": "start",
  });

  for (const barre of chord.barres) {
    const row = barre.fret - chord.baseFret;
    if (row < 0 || row >= fretCount) {
      continue;
    }

    const fromIndex = 6 - barre.fromString;
    const toIndex = 6 - barre.toString;
    const startIndex = Math.min(fromIndex, toIndex);
    const endIndex = Math.max(fromIndex, toIndex);
    const y = top + row * fretGap + fretGap / 2;

    svg.append(
      createSvgElement(ownerDocument, "rect", {
        class: "chord-diagram-barre",
        x: left + startIndex * stringGap - 7,
        y: y - 7,
        width: (endIndex - startIndex) * stringGap + 14,
        height: 14,
        rx: 7,
      }),
    );
  }

  chord.frets.forEach((fret, index) => {
    const x = left + index * stringGap;

    if (fret === null) {
      appendSvgText(ownerDocument, svg, "×", {
        class: "chord-diagram-muted",
        x,
        y: top - 9,
        "text-anchor": "middle",
      });
      return;
    }

    if (fret === 0) {
      svg.append(
        createSvgElement(ownerDocument, "circle", {
          class: "chord-diagram-open",
          cx: x,
          cy: top - 10,
          r: 5,
        }),
      );
      return;
    }

    const row = fret - chord.baseFret;
    if (row < 0 || row >= fretCount) {
      return;
    }

    svg.append(
      createSvgElement(ownerDocument, "circle", {
        class: "chord-diagram-dot",
        cx: x,
        cy: top + row * fretGap + fretGap / 2,
        r: 7,
      }),
    );
  });

  return svg;
}

function createChordCard(
  ownerDocument,
  chordName,
  transposeSemitones = 0,
  voicingIndex = 0,
) {
  const transposedName = transposeChordName(chordName, transposeSemitones);
  const displayName = getDisplayChordName(transposedName);
  const card = ownerDocument.createElement("article");
  card.className = "chord-card";
  card.dataset.chordCard = chordName;

  const heading = ownerDocument.createElement("div");
  heading.className = "chord-card-heading";

  const title = ownerDocument.createElement("h3");
  title.textContent = displayName;
  heading.append(title);

  const clearButton = ownerDocument.createElement("button");
  clearButton.type = "button";
  clearButton.className = "chord-card-clear";
  clearButton.dataset.clearChord = chordName;
  clearButton.textContent = "×";
  clearButton.setAttribute("aria-label", `取消顯示和弦 ${chordName}`);
  heading.append(clearButton);
  card.append(heading);

  if (displayName !== transposedName) {
    const note = ownerDocument.createElement("p");
    note.className = "chord-card-unavailable";
    note.textContent = `轉位和弦（低音 ${transposedName.slice(
      transposedName.indexOf("/") + 1,
    )}），請自行轉換根音。`;
    card.append(note);
  }

  const chord = getChordData(displayName);
  if (chord === null) {
    const unavailable = ownerDocument.createElement("p");
    unavailable.className = "chord-card-unavailable";
    unavailable.textContent =
      "尚未收錄組成音、和弦級數與吉他指型。";
    card.append(unavailable);
    return card;
  }

  const info = ownerDocument.createElement("div");
  info.className = "chord-card-info";

  const notes = ownerDocument.createElement("p");
  notes.className = "chord-card-notes";
  notes.textContent = chord.notes.join(", ");
  notes.setAttribute("aria-label", `組成音：${notes.textContent}`);
  info.append(notes);

  const solfege = ownerDocument.createElement("p");
  solfege.className = "chord-card-solfege";
  solfege.textContent = chord.solfege.join(", ");
  solfege.setAttribute("aria-label", `和弦級數：${solfege.textContent}`);
  info.append(solfege);
  card.append(info);

  const voicings = getSelectableChordVoicings(displayName);
  const selectedVoicingIndex = Math.min(
    Math.max(Number.isInteger(voicingIndex) ? voicingIndex : 0, 0),
    voicings.length - 1,
  );
  const selectedVoicing = voicings[selectedVoicingIndex];
  const diagramChord = {
    ...chord,
    ...selectedVoicing,
  };
  card.dataset.voicingIndex = String(selectedVoicingIndex);
  card.dataset.voicingCount = String(voicings.length);

  if (voicings.length > 1) {
    const controls = ownerDocument.createElement("div");
    controls.className = "chord-card-voicing-controls";

    const previousButton = ownerDocument.createElement("button");
    previousButton.type = "button";
    previousButton.className = "chord-card-voicing-button";
    previousButton.dataset.voicingStep = "-1";
    previousButton.dataset.voicingChord = chordName;
    previousButton.textContent = "‹";
    previousButton.disabled = selectedVoicingIndex === 0;
    previousButton.setAttribute(
      "aria-label",
      `上一個 ${displayName} 吉他指型`,
    );

    const status = ownerDocument.createElement("span");
    status.className = "chord-card-voicing-status";
    status.textContent = `${selectedVoicingIndex + 1} / ${voicings.length}`;
    status.setAttribute(
      "aria-label",
      `第 ${selectedVoicingIndex + 1} 個，共 ${voicings.length} 個吉他指型`,
    );
    status.setAttribute("aria-live", "polite");

    const nextButton = ownerDocument.createElement("button");
    nextButton.type = "button";
    nextButton.className = "chord-card-voicing-button";
    nextButton.dataset.voicingStep = "1";
    nextButton.dataset.voicingChord = chordName;
    nextButton.textContent = "›";
    nextButton.disabled = selectedVoicingIndex === voicings.length - 1;
    nextButton.setAttribute("aria-label", `下一個 ${displayName} 吉他指型`);

    controls.append(previousButton, status, nextButton);

    if (selectedVoicing.mustKnow) {
      const label = ownerDocument.createElement("span");
      label.className = "chord-card-voicing-label";
      label.textContent = "Must Know";
      controls.append(label);
    }

    card.append(controls);
  }

  const figure = ownerDocument.createElement("figure");
  figure.className = "chord-card-figure";
  figure.append(createGuitarDiagram(ownerDocument, diagramChord));
  card.append(figure);

  return card;
}

export function renderChordDetails(
  root,
  chordNames = [],
  transposeSemitones = 0,
  voicingIndexes = new Map(),
) {
  const names = Array.isArray(chordNames)
    ? normalizeSelectedChords(chordNames)
    : chordNames === null
      ? []
      : normalizeSelectedChords([chordNames]);

  root.replaceChildren();
  root.hidden = names.length === 0;

  if (names.length === 0) {
    return;
  }

  const ownerDocument = root.ownerDocument;
  const list = ownerDocument.createElement("div");
  list.className = "chord-card-list";
  for (const chordName of names) {
    list.append(
      createChordCard(
        ownerDocument,
        chordName,
        transposeSemitones,
        voicingIndexes.get(chordName) ?? 0,
      ),
    );
  }
  root.append(list);
}

function createEmptyCell(ownerDocument) {
  const cell = ownerDocument.createElement("span");
  cell.className = "annotation-cell annotation-cell--empty";
  cell.setAttribute("aria-hidden", "true");
  return cell;
}

function createChordTrigger(
  ownerDocument,
  chordName,
  className,
  sourceChordName = chordName,
) {
  const chord = ownerDocument.createElement("button");
  chord.type = "button";
  chord.className = `${className} chord-trigger`;
  chord.textContent = chordName;
  chord.dataset.chordTrigger = sourceChordName;
  chord.setAttribute(
    "aria-label",
    `和弦 ${chordName}，點擊顯示或取消詳細資料`,
  );
  chord.setAttribute("aria-pressed", "false");
  return chord;
}

function createCharacterUnit(ownerDocument, character, hasTechnique, hasChord) {
  const unit = ownerDocument.createElement("span");
  unit.className = "character-unit";

  const lyricCharacter = ownerDocument.createElement("span");
  lyricCharacter.className = "lyric-character";
  lyricCharacter.textContent = character.text;

  if (character.mouth !== null) {
    const mouth = MOUTH_TYPES[character.mouth];
    lyricCharacter.classList.add(mouth.className);
    lyricCharacter.setAttribute(
      "aria-label",
      `${character.text}，${mouth.label}`,
    );
  }

  if (character.error) {
    lyricCharacter.classList.add("parse-error-character");
  }

  unit.append(lyricCharacter);

  if (hasTechnique) {
    if (character.technique === null) {
      unit.append(createEmptyCell(ownerDocument));
    } else {
      const technique = ownerDocument.createElement("span");
      technique.className = "annotation-cell singing-technique";
      technique.textContent = character.technique;
      technique.setAttribute(
        "aria-label",
        `${TECHNIQUES[character.technique]}（${character.technique}）`,
      );
      unit.append(technique);
    }
  }

  if (hasChord) {
    if (character.chord === null) {
      unit.append(createEmptyCell(ownerDocument));
    } else {
      unit.append(
        createChordTrigger(
          ownerDocument,
          character.chord,
          "annotation-cell chord-name",
          character.sourceChord,
        ),
      );
    }
  }

  return unit;
}

function createChordOnlyUnit(ownerDocument, character) {
  const unit = ownerDocument.createElement("span");
  unit.className = "character-unit chord-only-unit";

  unit.append(
    createChordTrigger(
      ownerDocument,
      character.chord,
      "chord-name chord-only-name",
      character.sourceChord,
    ),
  );

  return unit;
}

function createChordOnlySpaceUnit(ownerDocument, character) {
  const unit = ownerDocument.createElement("span");
  unit.className = "character-unit chord-only-space-unit";
  unit.textContent = character.text;
  return unit;
}

function createTrailingChordUnit(ownerDocument, character, hasTechnique) {
  const unit = ownerDocument.createElement("span");
  unit.className = "character-unit trailing-chord-unit";

  const lyricCharacter = ownerDocument.createElement("span");
  lyricCharacter.className = "lyric-character chord-only-placeholder";
  lyricCharacter.setAttribute("aria-hidden", "true");
  unit.append(lyricCharacter);

  if (hasTechnique) {
    unit.append(createEmptyCell(ownerDocument));
  }

  unit.append(
    createChordTrigger(
      ownerDocument,
      character.chord,
      "annotation-cell chord-name chord-only-name",
      character.sourceChord,
    ),
  );

  return unit;
}

function renderSentenceLine(ownerDocument, sentence, characters = sentence.characters) {
  const line = ownerDocument.createElement("div");
  line.className = "lyric-line";

  if (sentence.kind === "chord-only") {
    line.classList.add("chord-only-line");
    for (const character of characters) {
      line.append(
        character.standaloneSpace
          ? createChordOnlySpaceUnit(ownerDocument, character)
          : createChordOnlyUnit(ownerDocument, character),
      );
    }
    return line;
  }

  const hasTechnique = sentence.characters.some(
    (character) => character.technique !== null,
  );
  const hasChord = sentence.characters.some(
    (character) => character.chord !== null,
  );

  for (const character of characters) {
    if (character.standaloneSpace) {
      line.append(createChordOnlySpaceUnit(ownerDocument, character));
    } else if (character.standaloneChord) {
      line.append(
        createTrailingChordUnit(
          ownerDocument,
          character,
          hasTechnique,
        ),
      );
    } else {
      line.append(
        createCharacterUnit(
          ownerDocument,
          character,
          hasTechnique,
          hasChord,
        ),
      );
    }
  }

  return line;
}

function renderSentence(ownerDocument, sentence) {
  const element = ownerDocument.createElement("div");
  element.className = "lyric-sentence";
  element.append(renderSentenceLine(ownerDocument, sentence));
  return element;
}

function createSentenceFragment(ownerDocument, sentence, characters) {
  const fragment = ownerDocument.createElement("div");
  fragment.className = "lyric-sentence";
  fragment.append(renderSentenceLine(ownerDocument, sentence, characters));
  return fragment;
}

function getVisualLineCharacters(sentenceElement, sentence) {
  const units = Array.from(sentenceElement.querySelectorAll(".character-unit"));
  const rows = [];
  let rowTop = null;

  for (const [index, unit] of units.entries()) {
    const top = Math.round(unit.getBoundingClientRect().top * 10) / 10;

    if (rowTop === null || Math.abs(top - rowTop) > 0.5) {
      rows.push([]);
      rowTop = top;
    }

    rows.at(-1).push(sentence.characters[index]);
  }

  return rows;
}

function createPageSpread(ownerDocument, spreadIndex, pagesPerSpread) {
  const spread = ownerDocument.createElement("div");
  spread.className = "page-spread";
  spread.dataset.spreadIndex = String(spreadIndex);

  const pages = Array.from({ length: pagesPerSpread }, (_, pageIndex) => {
    const page = ownerDocument.createElement("article");
    page.className = "reading-page";
    page.setAttribute(
      "aria-label",
      `第${spreadIndex * pagesPerSpread + pageIndex + 1}頁`,
    );

    const content = ownerDocument.createElement("div");
    content.className = "reading-page-content";
    page.append(content);
    spread.append(page);

    return { page, content };
  });

  return { spread, pages };
}

function createParagraph(ownerDocument, continuation = false) {
  const paragraph = ownerDocument.createElement("div");
  paragraph.className = "lyric-paragraph";

  if (continuation) {
    paragraph.classList.add("lyric-paragraph--continuation");
  }

  return paragraph;
}

function pageHasContent(page) {
  return page.content.childElementCount > 0;
}

function pageFits(page) {
  return page.content.scrollHeight <= page.content.clientHeight + 1;
}

function removeEmptyParagraph(paragraph) {
  if (paragraph.childElementCount === 0) {
    paragraph.remove();
  }
}

function createPaginator(root, pagesPerSpread) {
  const ownerDocument = root.ownerDocument;
  const pagesRoot = ownerDocument.createElement("div");
  pagesRoot.className = "reading-pages";
  root.replaceChildren(pagesRoot);

  const spreads = [];
  let spreadIndex = -1;
  let pageIndex = 0;
  let currentSpread = null;
  let currentPage = null;

  const createNextSpread = () => {
    if (currentSpread !== null) {
      currentSpread.spread.hidden = true;
    }

    spreadIndex += 1;
    currentSpread = createPageSpread(ownerDocument, spreadIndex, pagesPerSpread);
    currentSpread.spread.hidden = false;
    pagesRoot.append(currentSpread.spread);
    spreads.push(currentSpread);
    pageIndex = 0;
    currentPage = currentSpread.pages[pageIndex];
  };

  const advancePage = () => {
    if (pageIndex < pagesPerSpread - 1) {
      pageIndex += 1;
      currentPage = currentSpread.pages[pageIndex];
      return;
    }

    createNextSpread();
  };

  createNextSpread();

  return {
    ownerDocument,
    pagesRoot,
    spreads,
    get currentPage() {
      return currentPage;
    },
    createParagraph(continuation = false) {
      const paragraph = createParagraph(ownerDocument, continuation);
      currentPage.content.append(paragraph);
      return paragraph;
    },
    advancePage,
    pageHasContent,
    pageFits,
  };
}

function appendLongSentence(paginator, sentence, paragraph) {
  const probe = renderSentence(paginator.ownerDocument, sentence);
  paragraph.append(probe);
  const rows = getVisualLineCharacters(probe, sentence);
  probe.remove();

  if (rows.length <= 1) {
    paragraph.append(probe);
    return paragraph;
  }

  let currentParagraph = paragraph;
  let sentenceFragment = null;

  for (const characters of rows) {
    if (sentenceFragment === null) {
      sentenceFragment = createSentenceFragment(
        paginator.ownerDocument,
        sentence,
        characters,
      );
      currentParagraph.append(sentenceFragment);
      continue;
    }

    const line = renderSentenceLine(
      paginator.ownerDocument,
      sentence,
      characters,
    );
    sentenceFragment.append(line);

    if (paginator.pageFits(paginator.currentPage)) {
      continue;
    }

    line.remove();
    if (sentenceFragment.childElementCount === 0) {
      sentenceFragment.remove();
      sentenceFragment = null;
    }
    removeEmptyParagraph(currentParagraph);

    if (paginator.pageHasContent(paginator.currentPage)) {
      paginator.advancePage();
      currentParagraph = paginator.createParagraph(true);
      sentenceFragment = createSentenceFragment(
        paginator.ownerDocument,
        sentence,
        characters,
      );
      currentParagraph.append(sentenceFragment);
    } else {
      if (sentenceFragment === null) {
        sentenceFragment = createSentenceFragment(
          paginator.ownerDocument,
          sentence,
          characters,
        );
        currentParagraph.append(sentenceFragment);
      } else {
        sentenceFragment.append(line);
      }
    }
  }

  return currentParagraph;
}

function appendSentence(paginator, sentence, paragraph) {
  const element = renderSentence(paginator.ownerDocument, sentence);
  paragraph.append(element);

  if (paginator.pageFits(paginator.currentPage)) {
    return paragraph;
  }

  element.remove();
  const continuesParagraph = paragraph.childElementCount > 0;
  removeEmptyParagraph(paragraph);

  if (!paginator.pageHasContent(paginator.currentPage)) {
    const emptyParagraph = paragraph.isConnected
      ? paragraph
      : paginator.createParagraph(continuesParagraph);
    return appendLongSentence(paginator, sentence, emptyParagraph);
  }

  paginator.advancePage();
  const nextParagraph = paginator.createParagraph(continuesParagraph);
  const nextElement = renderSentence(paginator.ownerDocument, sentence);
  nextParagraph.append(nextElement);

  if (paginator.pageFits(paginator.currentPage)) {
    return nextParagraph;
  }

  nextElement.remove();
  return appendLongSentence(paginator, sentence, nextParagraph);
}

function appendTitle(paginator, title) {
  if (title === null) {
    return;
  }

  const titleElement = paginator.ownerDocument.createElement("h3");
  titleElement.className = "preview-title";
  titleElement.textContent = title;
  paginator.currentPage.content.append(titleElement);
}

function paginateDocument(root, documentModel, pagesPerSpread) {
  const paginator = createPaginator(root, pagesPerSpread);
  appendTitle(paginator, documentModel.title);

  if (documentModel.paragraphs.length === 0) {
    const emptyState = paginator.ownerDocument.createElement("p");
    emptyState.className = "empty-state";
    emptyState.textContent = "尚未輸入歌詞";
    paginator.currentPage.content.append(emptyState);
  } else {
    for (const sentences of documentModel.paragraphs) {
      let paragraph = paginator.createParagraph();

      for (const sentence of sentences) {
        paragraph = appendSentence(paginator, sentence, paragraph);
      }
    }
  }

  const showSpread = (index) => {
    const spreadIndex = Math.max(0, Math.min(index, paginator.spreads.length - 1));

    paginator.spreads.forEach(({ spread }, currentIndex) => {
      spread.hidden = currentIndex !== spreadIndex;
    });

    paginator.pagesRoot.dataset.currentSpread = String(spreadIndex);
    return spreadIndex;
  };

  showSpread(0);

  return {
    pagesRoot: paginator.pagesRoot,
    spreads: paginator.spreads,
    spreadCount: paginator.spreads.length,
    currentSpread: 0,
    showSpread(index) {
      this.currentSpread = showSpread(index);
      return this.currentSpread;
    },
  };
}

export function renderDocument(root, documentModel, initialSpread = 0, pagesPerSpread = 2) {
  pagesPerSpread = normalizePagesPerSpread(pagesPerSpread);
  root.style.setProperty("--pages-per-spread", String(pagesPerSpread));
  const layout = paginateDocument(root, documentModel, pagesPerSpread);
  layout.showSpread(initialSpread);
  return layout;
}

function normalizeMinimumFontSize(value) {
  const fontSize = Number(value);

  if (!Number.isFinite(fontSize)) {
    return DEFAULT_MIN_READING_FONT_SIZE;
  }

  return Math.min(
    MAX_READING_FONT_SIZE,
    Math.max(MIN_READING_FONT_SIZE, fontSize),
  );
}

function normalizeReadingLineHeight(value) {
  const lineHeight = Number(value);

  if (!Number.isFinite(lineHeight)) {
    return DEFAULT_READING_LINE_HEIGHT;
  }

  return Math.min(
    MAX_READING_LINE_HEIGHT,
    Math.max(MIN_READING_LINE_HEIGHT, lineHeight),
  );
}

function normalizePagesPerSpread(value) {
  const pages = Number(value);
  return Number.isInteger(pages) && pages >= 2 && pages <= 4 ? pages : 2;
}

export function getScoreTitle(source) {
  const title = parseDocument(String(source)).title;
  return title?.trim() || "未命名譜";
}

function normalizeCustomScores(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  const ids = new Set();
  return value
    .map((score, index) => {
      if (
        score === null ||
        typeof score !== "object" ||
        typeof score.source !== "string" ||
        typeof score.title !== "string"
      ) {
        return null;
      }

      const fallbackId = `legacy-${index}`;
      let id =
        typeof score.id === "string" && score.id.length > 0
          ? score.id
          : fallbackId;
      if (ids.has(id)) {
        id = `${fallbackId}-${ids.size}`;
      }
      ids.add(id);

      return {
        id,
        title: score.title.trim() || getScoreTitle(score.source),
        source: score.source,
      };
    })
    .filter((score) => score !== null);
}

function createCustomScoreId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `score-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function readCustomScores(storage) {
  if (storage === null || typeof storage?.getItem !== "function") {
    return { status: "unavailable", scores: [] };
  }

  try {
    const serialized = storage.getItem(CUSTOM_SCORES_STORAGE_KEY);
    if (serialized === null) {
      return { status: "missing", scores: [] };
    }

    const saved = JSON.parse(serialized);
    if (
      saved === null ||
      typeof saved !== "object" ||
      saved.version !== CUSTOM_SCORES_VERSION ||
      !Array.isArray(saved.scores)
    ) {
      return { status: "invalid", scores: [] };
    }

    return { status: "saved", scores: normalizeCustomScores(saved.scores) };
  } catch {
    return { status: "error", scores: [] };
  }
}

export function writeCustomScores(storage, scores) {
  if (storage === null || typeof storage?.setItem !== "function") {
    return { ok: false, status: "unavailable" };
  }

  try {
    storage.setItem(
      CUSTOM_SCORES_STORAGE_KEY,
      JSON.stringify({
        version: CUSTOM_SCORES_VERSION,
        scores: normalizeCustomScores(scores),
      }),
    );
    return { ok: true, status: "saved" };
  } catch {
    return { ok: false, status: "error" };
  }
}

export function readSavedState(storage) {
  if (storage === null || typeof storage?.getItem !== "function") {
    return { status: "unavailable" };
  }

  try {
    const serialized = storage.getItem(STORAGE_KEY);

    if (serialized === null) {
      return { status: "missing" };
    }

    const savedState = JSON.parse(serialized);
    if (
      savedState === null ||
      typeof savedState !== "object" ||
      savedState.version !== SAVED_STATE_VERSION ||
      typeof savedState.source !== "string"
    ) {
      return { status: "invalid" };
    }

    return {
      status: "saved",
      source: savedState.source,
      minimumFontSize: normalizeMinimumFontSize(savedState.minimumFontSize),
      lineHeight: normalizeReadingLineHeight(savedState.lineHeight),
      pagesPerSpread: normalizePagesPerSpread(savedState.pagesPerSpread),
      selectedChords: normalizeSelectedChords(savedState.selectedChords),
    };
  } catch {
    return { status: "error" };
  }
}

export function writeSavedState(
  storage,
  source,
  minimumFontSize,
  lineHeight,
  pagesPerSpread,
  selectedChords = [],
) {
  if (storage === null || typeof storage?.setItem !== "function") {
    return { ok: false, status: "unavailable" };
  }

  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: SAVED_STATE_VERSION,
        source: String(source),
        minimumFontSize: normalizeMinimumFontSize(minimumFontSize),
        lineHeight: normalizeReadingLineHeight(lineHeight),
        pagesPerSpread: normalizePagesPerSpread(pagesPerSpread),
        selectedChords: normalizeSelectedChords(selectedChords),
      }),
    );
    return { ok: true, status: "saved" };
  } catch {
    return { ok: false, status: "error" };
  }
}

export function createTextFile(source) {
  return new Blob([String(source)], { type: TEXT_FILE_TYPE });
}

export function downloadTextFile(
  source,
  documentRef = globalThis.document,
  urlApi = globalThis.URL,
) {
  const url = urlApi.createObjectURL(createTextFile(source));
  let link = null;

  try {
    link = documentRef.createElement("a");
    link.href = url;
    link.download = TEXT_FILE_NAME;
    link.hidden = true;
    documentRef.body.append(link);
    link.click();
  } finally {
    link?.remove();
    urlApi.revokeObjectURL(url);
  }
}

function getLocalStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function formatFontSize(fontSize) {
  return `${Math.round(fontSize * 100) / 100}px`;
}

function autoFitDocument(
  root,
  documentModel,
  minimumFontSize,
  lineHeight,
  pagesPerSpread,
  initialSpread,
) {
  const minimum = normalizeMinimumFontSize(minimumFontSize);
  const normalizedLineHeight = normalizeReadingLineHeight(lineHeight);
  const renderAtSize = (fontSize) => {
    root.style.setProperty("--reading-font-size", formatFontSize(fontSize));
    root.style.setProperty("--reading-line-height", String(normalizedLineHeight));
    return renderDocument(root, documentModel, initialSpread, pagesPerSpread);
  };

  let layout = renderAtSize(MAX_READING_FONT_SIZE);
  if (layout.spreadCount === 1) {
    return { layout, fontSize: MAX_READING_FONT_SIZE };
  }

  layout = renderAtSize(minimum);
  if (layout.spreadCount > 1) {
    return { layout, fontSize: minimum };
  }

  let low = minimum;
  let high = MAX_READING_FONT_SIZE;

  for (
    let iteration = 0;
    iteration < FONT_SIZE_SEARCH_ITERATIONS &&
    high - low > FONT_SIZE_SEARCH_PRECISION;
    iteration += 1
  ) {
    const middle = (low + high) / 2;
    layout = renderAtSize(middle);

    if (layout.spreadCount === 1) {
      low = middle;
    } else {
      high = middle;
    }
  }

  layout = renderAtSize(low);
  return { layout, fontSize: low };
}

export function updateSpreadNavigation(layout, previousButton, nextButton, status) {
  const lastSpread = layout.spreadCount - 1;
  previousButton.disabled = layout.currentSpread <= 0;
  nextButton.disabled = layout.currentSpread >= lastSpread;
  status.textContent = `第 ${layout.currentSpread + 1} / ${layout.spreadCount} 組`;
  status.dataset.spreadCount = String(layout.spreadCount);
}

export function renderErrors(root, errors) {
  root.replaceChildren();
  root.hidden = errors.length === 0;

  if (errors.length === 0) {
    return;
  }

  const heading = root.ownerDocument.createElement("h3");
  heading.textContent = "標記提示";
  root.append(heading);

  const list = root.ownerDocument.createElement("ul");
  for (const error of errors) {
    const item = root.ownerDocument.createElement("li");
    item.textContent = `第${error.line}行：${error.message}（${error.fragment}）`;
    list.append(item);
  }
  root.append(list);
}

function renderScoreList(root, scores, custom = false) {
  root.replaceChildren();

  if (scores.length === 0) {
    const empty = root.ownerDocument.createElement("li");
    empty.className = "score-list-empty";
    empty.textContent = custom ? "尚未儲存自訂譜。" : "尚無預設譜。";
    root.append(empty);
    return;
  }

  for (const score of scores) {
    const item = root.ownerDocument.createElement("li");
    item.className = "score-list-item";

    const loadButton = root.ownerDocument.createElement("button");
    loadButton.type = "button";
    loadButton.className = "score-load-button";
    loadButton.textContent = score.title;
    loadButton.dataset[custom ? "loadCustomScore" : "loadDefaultScore"] =
      score.id;
    loadButton.setAttribute("aria-label", `載入${custom ? "自訂" : "預設"}譜 ${score.title}`);
    item.append(loadButton);

    if (custom) {
      const deleteButton = root.ownerDocument.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "score-delete-button";
      deleteButton.textContent = "刪除";
      deleteButton.dataset.deleteCustomScore = score.id;
      deleteButton.setAttribute("aria-label", `刪除自訂譜 ${score.title}`);
      item.append(deleteButton);
    }

    root.append(item);
  }
}

function renderScoreLibrary(defaultRoot, customRoot, customScores) {
  renderScoreList(defaultRoot, DEFAULT_SCORE_LIST);
  renderScoreList(customRoot, customScores, true);
}

export function insertAtSelection(input, text) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  input.setRangeText(text, start, end, "end");
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus();
}

function start() {
  const appShell = document.querySelector("#app-shell");
  const input = document.querySelector("#source-input");
  const preview = document.querySelector("#preview");
  const readingTools = document.querySelector("#reading-tools");
  const readingToolsSummary = document.querySelector("#reading-tools-summary");
  const chordDetails = document.querySelector("#chord-details");
  const errors = document.querySelector("#parse-errors");
  const previousSpread = document.querySelector("#previous-spread");
  const nextSpread = document.querySelector("#next-spread");
  const spreadStatus = document.querySelector("#spread-status");
  const minimumFontSize = document.querySelector("#minimum-font-size");
  const minimumFontSizeValue = document.querySelector(
    "#minimum-font-size-value",
  );
  const readingLineHeight = document.querySelector("#reading-line-height");
  const readingLineHeightValue = document.querySelector(
    "#reading-line-height-value",
  );
  const pagesPerSpread = document.querySelector("#pages-per-spread");
  const pagesPerSpreadValue = document.querySelector("#pages-per-spread-value");
  const fontSizeStatus = document.querySelector("#font-size-status");
  const storageStatus = document.querySelector("#storage-status");
  const scoreLibrary = document.querySelector("#score-library");
  const defaultScoreList = document.querySelector("#default-score-list");
  const customScoreList = document.querySelector("#custom-score-list");
  const saveCustomScoreButton = document.querySelector("#save-custom-score");
  const scoreLibraryStatus = document.querySelector("#score-library-status");
  const importButton = document.querySelector("#import-text");
  const importFile = document.querySelector("#import-file");
  const exportButton = document.querySelector("#export-text");
  const backupStatus = document.querySelector("#backup-status");
  const copyPrompt = document.querySelector("#copy-prompt");
  const promptText = document.querySelector("#conversion-prompt-text");
  const copyPromptStatus = document.querySelector("#copy-prompt-status");
  const readingModeToggle = document.querySelector("#reading-mode-toggle");
  const fullscreenToggle = document.querySelector("#fullscreen-toggle");
  const fullscreenStatus = document.querySelector("#fullscreen-status");
  const transposeDown = document.querySelector("#transpose-down");
  const transposeUp = document.querySelector("#transpose-up");
  const transposeStatus = document.querySelector("#transpose-status");

  if (
    !appShell ||
    !input ||
    !preview ||
    !readingTools ||
    !readingToolsSummary ||
    !chordDetails ||
    !previousSpread ||
    !nextSpread ||
    !spreadStatus ||
    !readingModeToggle ||
    !fullscreenToggle ||
    !fullscreenStatus
  ) {
    return;
  }

  copyPrompt?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(promptText.value);
      copyPromptStatus.textContent = "已複製提示詞。";
    } catch {
      promptText.focus();
      promptText.select();
      copyPromptStatus.textContent = "無法自動複製，已選取文字，請手動複製。";
    }
  });

  const setStorageStatus = (message, state = "info") => {
    if (!storageStatus) {
      return;
    }

    storageStatus.textContent = message;
    storageStatus.dataset.state = state;
  };

  const setBackupStatus = (message, state = "info") => {
    if (!backupStatus) {
      return;
    }

    backupStatus.textContent = message;
    backupStatus.dataset.state = state;
  };

  const setScoreLibraryStatus = (message, state = "info") => {
    if (!scoreLibraryStatus) {
      return;
    }

    scoreLibraryStatus.textContent = message;
    scoreLibraryStatus.dataset.state = state;
  };

  const storage = getLocalStorage();
  const savedState = readSavedState(storage);
  const savedCustomScores = readCustomScores(storage);
  let customScores = savedCustomScores.scores;

  if (
    customScores.length === 0 &&
    savedState.status === "saved" &&
    !DEFAULT_SCORE_LIST.some((score) => score.source === savedState.source)
  ) {
    customScores = [
      {
        id: "legacy-current-score",
        title: getScoreTitle(savedState.source),
        source: savedState.source,
      },
    ];
    writeCustomScores(storage, customScores);
  }

  if (defaultScoreList && customScoreList) {
    renderScoreLibrary(defaultScoreList, customScoreList, customScores);
  }
  if (savedCustomScores.status === "error" || savedCustomScores.status === "invalid") {
    setScoreLibraryStatus("無法讀取自訂譜列表；仍可建立新的自訂譜。", "warning");
  }

  if (savedState.status === "saved") {
    input.value = savedState.source;
    if (minimumFontSize) {
      minimumFontSize.value = String(savedState.minimumFontSize);
    }
    if (readingLineHeight) {
      readingLineHeight.value = String(savedState.lineHeight);
    }
    if (pagesPerSpread) {
      pagesPerSpread.value = String(savedState.pagesPerSpread);
    }
    setStorageStatus(
      "已從此瀏覽器還原原始文字與閱讀設定。",
      "saved",
    );
  } else {
    if (input.value === "") {
      input.value = DEFAULT_SOURCE;
    }

    if (savedState.status === "missing") {
      setStorageStatus("尚未儲存；輸入內容後會自動儲存。", "pending");
    } else {
      setStorageStatus(
        "無法讀取本機儲存；未覆寫原有資料。內容仍可編輯。",
        "warning",
      );
    }
  }

  let layout = null;
  let refreshFrame = null;
  let fullscreenWasActive = false;
  let pendingChordFocus = null;
  let transposeSemitones = 0;
  let selectedChords =
    savedState.status === "saved"
      ? normalizeSelectedChords(savedState.selectedChords)
      : [];
  const voicingIndexes = new Map();

  const refreshNavigation = () => {
    if (layout === null) {
      return;
    }

    updateSpreadNavigation(
      layout,
      previousSpread,
      nextSpread,
      spreadStatus,
    );
  };

  const refreshChordTriggerStates = () => {
    for (const trigger of preview.querySelectorAll("[data-chord-trigger]")) {
      const selected = selectedChords.includes(trigger.dataset.chordTrigger);
      trigger.setAttribute("aria-pressed", String(selected));
    }
  };

  const refreshChordSelection = () => {
    renderChordDetails(
      chordDetails,
      selectedChords,
      transposeSemitones,
      voicingIndexes,
    );
    refreshChordTriggerStates();
  };

  const reconcileChordSelection = (documentModel) => {
    const retained = retainSelectedChords(selectedChords, documentModel);
    const changed =
      retained.length !== selectedChords.length ||
      retained.some((chordName, index) => chordName !== selectedChords[index]);
    selectedChords = retained;
    return changed;
  };

  const focusChord = (chordName) => {
    const matchingTrigger = Array.from(
      preview.querySelectorAll("[data-chord-trigger]"),
    ).find((trigger) => trigger.dataset.chordTrigger === chordName);
    const fallback =
      matchingTrigger ??
      chordDetails.querySelector("[data-clear-chord]") ??
      preview.querySelector("[data-chord-trigger]");
    fallback?.focus();
  };

  const queueChordFocus = (chordName) => {
    pendingChordFocus = chordName;
    focusChord(chordName);
  };

  const refreshMinimumFontSizeValue = () => {
    if (!minimumFontSize || !minimumFontSizeValue) {
      return;
    }

    minimumFontSizeValue.textContent = formatFontSize(
      normalizeMinimumFontSize(minimumFontSize.value),
    );
  };

  const refreshReadingLineHeightValue = () => {
    if (!readingLineHeight || !readingLineHeightValue) {
      return;
    }

    readingLineHeightValue.textContent = `${normalizeReadingLineHeight(
      readingLineHeight.value,
    )} 倍`;
  };

  const refreshPagesPerSpreadValue = () => {
    if (pagesPerSpread && pagesPerSpreadValue) {
      pagesPerSpreadValue.textContent = `${normalizePagesPerSpread(pagesPerSpread.value)} 頁`;
    }
  };

  const refreshTransposeStatus = () => {
    if (!transposeStatus) {
      return;
    }

    transposeStatus.textContent =
      transposeSemitones === 0
        ? "原調"
        : `${transposeSemitones > 0 ? "+" : ""}${transposeSemitones} 半音`;
  };

  const refreshPreview = () => {
    const documentModel = parseDocument(input.value);
    if (reconcileChordSelection(documentModel)) {
      saveCurrentState();
    }

    refreshChordSelection();

    const initialSpread = layout?.currentSpread ?? 0;
    const fitted = autoFitDocument(
      preview,
      transposeDocument(documentModel, transposeSemitones),
      minimumFontSize?.value,
      readingLineHeight?.value,
      pagesPerSpread?.value,
      initialSpread,
    );
    layout = fitted.layout;
    preview.dataset.readingFontSize = String(fitted.fontSize);
    if (fontSizeStatus) {
      fontSizeStatus.textContent = `目前字級 ${formatFontSize(fitted.fontSize)}`;
      fontSizeStatus.dataset.fontSize = String(fitted.fontSize);
    }
    if (errors) {
      renderErrors(errors, documentModel.errors);
    }
    refreshNavigation();
    refreshChordTriggerStates();
    if (pendingChordFocus !== null) {
      const chordName = pendingChordFocus;
      pendingChordFocus = null;
      focusChord(chordName);
    }
  };

  const scheduleRefresh = () => {
    if (refreshFrame !== null) {
      return;
    }

    const requestFrame =
      window.requestAnimationFrame ??
      ((callback) => window.setTimeout(callback, 0));

    refreshFrame = requestFrame(() => {
      refreshFrame = null;
      refreshPreview();
    });
  };

  const refreshReadingToolsSummary = () => {
    readingToolsSummary.textContent = readingTools.open
      ? "收起閱讀操作與設定"
      : "展開閱讀操作與設定";
  };

  readingTools.addEventListener("toggle", () => {
    refreshReadingToolsSummary();
    scheduleRefresh();
  });

  const saveCurrentState = () => {
    const result = writeSavedState(
      storage,
      input.value,
      minimumFontSize?.value,
      readingLineHeight?.value,
      pagesPerSpread?.value,
      selectedChords,
    );

    if (result.ok) {
      setStorageStatus("已自動儲存至此瀏覽器。", "saved");
      return;
    }

    setStorageStatus(
      result.status === "unavailable"
        ? "無法使用本機儲存；尚未儲存目前內容。"
        : "本機儲存失敗；尚未儲存目前內容。",
      "warning",
    );
  };

  const refreshScoreLibrary = () => {
    if (defaultScoreList && customScoreList) {
      renderScoreLibrary(defaultScoreList, customScoreList, customScores);
    }
  };

  const loadScore = (score) => {
    if (!score) {
      return;
    }

    input.value = score.source;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
    setScoreLibraryStatus(`已載入「${score.title}」。`, "success");
  };

  saveCustomScoreButton?.addEventListener("click", () => {
    if (storage === null) {
      setScoreLibraryStatus("無法使用本機儲存；自訂譜尚未儲存。", "warning");
      return;
    }

    const suggestedTitle = getScoreTitle(input.value);
    const enteredTitle = window.prompt("請輸入自訂譜名稱", suggestedTitle);
    if (enteredTitle === null) {
      setScoreLibraryStatus("已取消儲存自訂譜。");
      return;
    }

    const title = enteredTitle.trim() || suggestedTitle;
    const existing = customScores.find((score) => score.title === title);
    const nextScore = {
      id: existing?.id ?? createCustomScoreId(),
      title,
      source: input.value,
    };
    const nextScores = [
      nextScore,
      ...customScores.filter((score) => score.id !== nextScore.id),
    ];
    const result = writeCustomScores(storage, nextScores);

    if (!result.ok) {
      setScoreLibraryStatus("自訂譜儲存失敗；原列表未變更。", "warning");
      return;
    }

    customScores = nextScores;
    refreshScoreLibrary();
    setScoreLibraryStatus(`已儲存自訂譜「${title}」。`, "success");
  });

  scoreLibrary?.addEventListener("click", (event) => {
    const deleteButton = event.target?.closest?.("[data-delete-custom-score]");
    if (deleteButton && scoreLibrary.contains(deleteButton)) {
      const score = customScores.find(
        (item) => item.id === deleteButton.dataset.deleteCustomScore,
      );
      if (!score || !window.confirm(`刪除自訂譜「${score.title}」嗎？`)) {
        return;
      }

      const nextScores = customScores.filter((item) => item.id !== score.id);
      const result = writeCustomScores(storage, nextScores);
      if (!result.ok) {
        setScoreLibraryStatus("自訂譜刪除失敗；原列表未變更。", "warning");
        return;
      }

      customScores = nextScores;
      refreshScoreLibrary();
      setScoreLibraryStatus(`已刪除自訂譜「${score.title}」。`, "success");
      return;
    }

    const defaultButton = event.target?.closest?.("[data-load-default-score]");
    if (defaultButton && scoreLibrary.contains(defaultButton)) {
      loadScore(
        DEFAULT_SCORE_LIST.find(
          (score) => score.id === defaultButton.dataset.loadDefaultScore,
        ),
      );
      return;
    }

    const customButton = event.target?.closest?.("[data-load-custom-score]");
    if (customButton && scoreLibrary.contains(customButton)) {
      loadScore(
        customScores.find(
          (score) => score.id === customButton.dataset.loadCustomScore,
        ),
      );
    }
  });

  preview.addEventListener("click", (event) => {
    const trigger = event.target?.closest?.("[data-chord-trigger]");
    if (!trigger || !preview.contains(trigger)) {
      return;
    }

    const chordName = trigger.dataset.chordTrigger;
    selectedChords = toggleChordSelection(selectedChords, chordName);
    saveCurrentState();
    refreshChordSelection();
    queueChordFocus(chordName);
    scheduleRefresh();
  });

  chordDetails.addEventListener("click", (event) => {
    const voicingButton = event.target?.closest?.("[data-voicing-step]");
    if (voicingButton && chordDetails.contains(voicingButton)) {
      const card = voicingButton.closest("[data-chord-card]");
      const chordName = voicingButton.dataset.voicingChord;
      const currentIndex = Number(card?.dataset.voicingIndex);
      const count = Number(card?.dataset.voicingCount);
      const step = Number(voicingButton.dataset.voicingStep);
      const nextIndex = currentIndex + step;

      if (
        typeof chordName === "string" &&
        Number.isInteger(currentIndex) &&
        Number.isInteger(count) &&
        Number.isInteger(step) &&
        nextIndex >= 0 &&
        nextIndex < count
      ) {
        voicingIndexes.set(chordName, nextIndex);
        refreshChordSelection();

        const voicingButtons = Array.from(
          chordDetails.querySelectorAll("[data-voicing-step]"),
        ).filter((button) => button.dataset.voicingChord === chordName);
        const nextButton = voicingButtons.find(
          (button) =>
            button.dataset.voicingStep === String(step) && !button.disabled,
        ) ?? voicingButtons.find((button) => !button.disabled);
        nextButton?.focus();
      }
      return;
    }

    const clearButton = event.target?.closest?.("[data-clear-chord]");
    if (!clearButton || !chordDetails.contains(clearButton)) {
      return;
    }

    const chordName = clearButton.dataset.clearChord;
    selectedChords = selectedChords.filter(
      (selectedChord) => selectedChord !== chordName,
    );
    saveCurrentState();
    refreshChordSelection();
    queueChordFocus(chordName);
    scheduleRefresh();
  });

  const importSelectedFile = async () => {
    const file = importFile?.files?.[0];
    if (!file) {
      return;
    }

    importFile.value = "";

    if (
      !window.confirm(
        `匯入「${file.name || "文字檔"}」並替換目前原始文字嗎？`,
      )
    ) {
      setBackupStatus("已取消匯入；原內容未變更。");
      return;
    }

    try {
      const source = await file.text();
      input.value = source;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      setBackupStatus(
        `已匯入「${file.name || "文字檔"}」並更新預覽。`,
        "success",
      );
    } catch (error) {
      const reason =
        error instanceof Error && error.message ? `：${error.message}` : "";
      setBackupStatus(
        `讀取文字檔失敗${reason}；原內容未變更。`,
        "warning",
      );
    }
  };

  const setFullscreenStatus = (message) => {
    fullscreenStatus.textContent = message;
    fullscreenStatus.hidden = message === "";
  };

  const isReadingMode = () =>
    appShell.classList.contains("is-reading-mode");

  const isFullscreen = () => document.fullscreenElement === appShell;

  const refreshReadingControls = () => {
    const reading = isReadingMode();
    const fullscreen = isFullscreen();

    readingModeToggle.textContent = reading
      ? "離開讀譜模式"
      : "進入讀譜模式";
    readingModeToggle.setAttribute("aria-pressed", String(reading));
    fullscreenToggle.hidden = !reading;
    fullscreenToggle.textContent = fullscreen
      ? "離開全螢幕"
      : "進入全螢幕";
    fullscreenToggle.setAttribute("aria-pressed", String(fullscreen));

    if (!reading && !fullscreen) {
      setFullscreenStatus("");
    }
  };

  const enterReadingMode = () => {
    appShell.classList.add("is-reading-mode");
    refreshReadingControls();
    scheduleRefresh();
  };

  const leaveReadingMode = async () => {
    if (isFullscreen()) {
      if (typeof document.exitFullscreen !== "function") {
        setFullscreenStatus("無法離開瀏覽器全螢幕，仍保留讀譜模式。");
        return;
      }

      try {
        await document.exitFullscreen();
      } catch {
        setFullscreenStatus("無法離開瀏覽器全螢幕，仍保留讀譜模式。");
        return;
      }
    }

    appShell.classList.remove("is-reading-mode");
    refreshReadingControls();
    scheduleRefresh();
  };

  const toggleFullscreen = async () => {
    if (isFullscreen()) {
      if (typeof document.exitFullscreen !== "function") {
        setFullscreenStatus("此瀏覽器無法離開全螢幕；仍可在讀譜模式閱讀。");
        return;
      }

      try {
        await document.exitFullscreen();
      } catch {
        setFullscreenStatus("離開全螢幕被瀏覽器拒絕；仍可在讀譜模式閱讀。");
      }
      return;
    }

    if (typeof appShell.requestFullscreen !== "function") {
      setFullscreenStatus("此瀏覽器不支援全螢幕；仍可在讀譜模式閱讀。");
      refreshReadingControls();
      return;
    }

    if (document.fullscreenEnabled === false) {
      setFullscreenStatus("目前頁面無法使用全螢幕；仍可在讀譜模式閱讀。");
      refreshReadingControls();
      return;
    }

    setFullscreenStatus("");
    try {
      await appShell.requestFullscreen();
    } catch {
      setFullscreenStatus("全螢幕請求被瀏覽器拒絕；仍可在讀譜模式閱讀。");
      refreshReadingControls();
    }
  };

  input.addEventListener("input", () => {
    reconcileChordSelection(parseDocument(input.value));
    saveCurrentState();
    scheduleRefresh();
  });
  minimumFontSize?.addEventListener("input", () => {
    refreshMinimumFontSizeValue();
    saveCurrentState();
    scheduleRefresh();
  });
  readingLineHeight?.addEventListener("input", () => {
    refreshReadingLineHeightValue();
    saveCurrentState();
    scheduleRefresh();
  });
  pagesPerSpread?.addEventListener("input", () => {
    refreshPagesPerSpreadValue();
    saveCurrentState();
    scheduleRefresh();
  });
  for (const button of [transposeDown, transposeUp]) {
    button?.addEventListener("click", () => {
      transposeSemitones += Number(button.dataset.transpose);
      refreshTransposeStatus();
      scheduleRefresh();
    });
  }
  importButton?.addEventListener("click", () => {
    importFile?.click();
  });
  importFile?.addEventListener("change", () => {
    void importSelectedFile();
  });
  exportButton?.addEventListener("click", () => {
    try {
      downloadTextFile(input.value);
      setBackupStatus(`已匯出 UTF-8 純文字檔「${TEXT_FILE_NAME}」。`, "success");
    } catch (error) {
      const reason =
        error instanceof Error && error.message ? `：${error.message}` : "";
      setBackupStatus(`匯出文字檔失敗${reason}。`, "warning");
    }
  });
  previousSpread.addEventListener("click", () => {
    layout?.showSpread((layout.currentSpread ?? 0) - 1);
    refreshNavigation();
  });
  nextSpread.addEventListener("click", () => {
    layout?.showSpread((layout.currentSpread ?? 0) + 1);
    refreshNavigation();
  });
  readingModeToggle.addEventListener("click", () => {
    if (isReadingMode()) {
      void leaveReadingMode();
      return;
    }

    enterReadingMode();
  });
  fullscreenToggle.addEventListener("click", () => {
    void toggleFullscreen();
  });

  document.addEventListener("fullscreenchange", () => {
    const fullscreen = isFullscreen();

    if (!fullscreen && fullscreenWasActive && isReadingMode()) {
      setFullscreenStatus(
        "已離開瀏覽器全螢幕，仍可在讀譜模式閱讀。",
      );
    }

    fullscreenWasActive = fullscreen;
    refreshReadingControls();
    scheduleRefresh();
  });
  document.addEventListener("fullscreenerror", () => {
    setFullscreenStatus("全螢幕請求被瀏覽器拒絕；仍可在讀譜模式閱讀。");
    refreshReadingControls();
  });

  for (const button of document.querySelectorAll("[data-insert]")) {
    button.addEventListener("click", () => {
      insertAtSelection(input, button.dataset.insert ?? "");
    });
  }

  refreshMinimumFontSizeValue();
  refreshReadingLineHeightValue();
  refreshPagesPerSpreadValue();
  refreshTransposeStatus();
  refreshReadingToolsSummary();
  refreshReadingControls();
  refreshPreview();

  window.addEventListener("resize", scheduleRefresh);
  if (document.fonts?.ready !== undefined) {
    document.fonts.ready.then(scheduleRefresh);
  }
}

if (typeof document !== "undefined") {
  start();
}
