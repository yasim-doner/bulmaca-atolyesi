export interface HyphenSplit {
  left: string;
  right: string;
}

export interface FitClueOptions {
  boxWidth: number;
  boxHeight: number;
  isSplit: boolean;
  fontFamily?: string;
}

export interface FitClueResult {
  fontSize: number;
  lineHeight: number;
  lines: string[];
}

export interface FitSplitClueResult {
  topRatio: number;
  topFit: FitClueResult;
  bottomFit: FitClueResult;
}

const DEFAULT_FONT_FAMILY =
  "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif";

const VOWELS = new Set([
  'a',
  'e',
  'ı',
  'i',
  'o',
  'ö',
  'u',
  'ü',
  'â',
  'î',
  'û',
]);

const ONSET_CLUSTERS = new Set([
  'tr',
  'pr',
  'kr',
  'br',
  'dr',
  'fr',
  'gr',
  'pl',
  'kl',
  'bl',
  'fl',
  'sp',
  'st',
  'sk',
]);

const APOSTROPHES = new Set(["'", '’', 'ʼ']);
const WORD_LETTER_RE = /[a-zçğıİöşüâîû]/i;

function isVowel(ch: string): boolean {
  return VOWELS.has(ch.toLocaleLowerCase('tr-TR'));
}

function isLetter(ch: string): boolean {
  return WORD_LETTER_RE.test(ch);
}

function splitAffixPunctuation(raw: string): {
  leading: string;
  core: string;
  trailing: string;
} {
  let start = 0;
  let end = raw.length;
  while (start < end && !isLetter(raw[start])) start++;
  while (end > start && !isLetter(raw[end - 1])) end--;
  return {
    leading: raw.slice(0, start),
    core: raw.slice(start, end),
    trailing: raw.slice(end),
  };
}

/**
 * Syllabifies a single Turkish word according to TDK rules while keeping
 * leading/trailing punctuation and internal apostrophes attached cleanly.
 */
export function syllabifyTurkishWord(word: string): string[] {
  if (!word) return [];
  const { leading, core, trailing } = splitAffixPunctuation(word);
  if (!core) return [word];

  // Collect letter positions and vowel indices within core
  const chars = [...core];
  const vowelIndices: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (isVowel(chars[i])) vowelIndices.push(i);
  }

  if (vowelIndices.length <= 1) {
    return [word];
  }

  const breakIndices: number[] = [];
  for (let v = 0; v < vowelIndices.length - 1; v++) {
    const v1 = vowelIndices[v];
    const v2 = vowelIndices[v + 1];

    // Collect consonants between v1 and v2 (ignore apostrophes when counting)
    const consonantPositions: number[] = [];
    for (let p = v1 + 1; p < v2; p++) {
      if (isLetter(chars[p])) consonantPositions.push(p);
    }

    let apostropheIdx = -1;
    for (let p = v1 + 1; p < v2; p++) {
      if (APOSTROPHES.has(chars[p])) {
        apostropheIdx = p;
        break;
      }
    }

    const cCount = consonantPositions.length;
    let splitAt: number;
    if (apostropheIdx !== -1) {
      splitAt = apostropheIdx + 1;
    } else if (cCount === 0) {
      splitAt = v2;
    } else if (cCount === 1) {
      splitAt = consonantPositions[0];
    } else if (cCount === 2) {
      splitAt = consonantPositions[1];
    } else {
      const cPrev = chars[consonantPositions[cCount - 2]].toLocaleLowerCase('tr-TR');
      const cLast = chars[consonantPositions[cCount - 1]].toLocaleLowerCase('tr-TR');
      if (ONSET_CLUSTERS.has(cPrev + cLast)) {
        splitAt = consonantPositions[cCount - 2];
      } else {
        splitAt = consonantPositions[cCount - 1];
      }
    }

    // Do not break directly before an apostrophe/hyphen; keep it attached to the preceding syllable.
    while (
      splitAt < v2 &&
      (APOSTROPHES.has(chars[splitAt]) || chars[splitAt] === '-')
    ) {
      splitAt++;
    }

    breakIndices.push(splitAt);
  }

  const syllables: string[] = [];
  let prev = 0;
  for (const idx of breakIndices) {
    if (idx > prev) {
      syllables.push(chars.slice(prev, idx).join(''));
      prev = idx;
    }
  }
  if (prev < chars.length) {
    syllables.push(chars.slice(prev).join(''));
  }

  if (syllables.length === 0) return [word];
  syllables[0] = leading + syllables[0];
  syllables[syllables.length - 1] = syllables[syllables.length - 1] + trailing;
  return syllables;
}

/**
 * Counts Turkish syllables inside a word fragment by vowel count.
 */
export function countTurkishSyllables(word: string): number {
  let count = 0;
  for (const ch of word) {
    if (isVowel(ch)) count++;
  }
  return count;
}

function countLetters(text: string): number {
  let count = 0;
  for (const ch of text) {
    if (isLetter(ch)) count++;
  }
  return count;
}

/**
 * Returns valid Turkish hyphenation splits where BOTH parts have at least
 * 2 syllables and at least 2 letters, and never split adjacent to an
 * apostrophe or existing hyphen.
 */
export function getValidHyphenSplits(word: string): HyphenSplit[] {
  const syllables = syllabifyTurkishWord(word);
  if (syllables.length < 4) return [];

  const splits: HyphenSplit[] = [];
  for (let i = 2; i <= syllables.length - 2; i++) {
    const leftRaw = syllables.slice(0, i).join('');
    const rightRaw = syllables.slice(i).join('');
    if (!leftRaw || !rightRaw) continue;

    const lastLeft = leftRaw[leftRaw.length - 1];
    const firstRight = rightRaw[0];
    if (
      APOSTROPHES.has(lastLeft) ||
      APOSTROPHES.has(firstRight) ||
      lastLeft === '-' ||
      firstRight === '-'
    ) {
      continue;
    }

    if (countLetters(leftRaw) < 2 || countLetters(rightRaw) < 2) continue;
    if (countTurkishSyllables(leftRaw) < 2 || countTurkishSyllables(rightRaw) < 2) {
      continue;
    }

    splits.push({ left: `${leftRaw}-`, right: rightRaw });
  }

  return splits;
}

const NARROW_CHARS = new Set([
  'i',
  'ı',
  'l',
  't',
  'f',
  'r',
  'j',
  '.',
  ',',
  ';',
  ':',
  '!',
  "'",
  '’',
  'ʼ',
  '(',
  ')',
  '-',
  ' ',
]);

const WIDE_CHARS = new Set(['m', 'w', 'M', 'W', 'G', 'O', 'Ö', 'Ğ', 'Q']);

let cachedCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedCtx !== undefined) return cachedCtx;
  if (typeof document === 'undefined') {
    cachedCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    cachedCtx = canvas.getContext('2d');
  } catch {
    cachedCtx = null;
  }
  return cachedCtx;
}

function estimateTextWidth(text: string, fontSize: number): number {
  let factor = 0;
  for (const ch of text) {
    let cf: number;
    if (WIDE_CHARS.has(ch)) cf = 0.78;
    else if (NARROW_CHARS.has(ch)) cf = 0.34;
    else cf = 0.54;

    if (ch !== ch.toLocaleLowerCase('tr-TR') && isLetter(ch)) {
      cf *= 1.15;
    }
    factor += cf;
  }
  return factor * fontSize;
}

function measureTextWidth(
  text: string,
  fontSize: number,
  fontFamily: string
): number {
  const ctx = getMeasureContext();
  if (ctx) {
    ctx.font = `500 ${fontSize}px ${fontFamily}`;
    return ctx.measureText(text).width;
  }
  return estimateTextWidth(text, fontSize);
}

const fitCache = new Map<string, FitClueResult>();
const MAX_CACHE_ENTRIES = 500;

export function clearClueFitCache(): void {
  fitCache.clear();
}

function tokenizePreservingNewlines(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((paragraph) =>
      paragraph
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0)
    )
    .filter((tokens) => tokens.length > 0);
}

function tryWrapParagraph(
  tokens: string[],
  usableWidth: number,
  fontSize: number,
  fontFamily: string,
  allowHyphenation: boolean
): string[] | null {
  const lines: string[] = [];
  let currentLine = '';

  const widthOf = (s: string) => measureTextWidth(s, fontSize, fontFamily);

  const pushWord = (word: string): boolean => {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (widthOf(candidate) <= usableWidth) {
      currentLine = candidate;
      return true;
    }

    if (allowHyphenation) {
      const splits = getValidHyphenSplits(word);
      // Try the longest valid split whose left part fits on the current line
      for (let i = splits.length - 1; i >= 0; i--) {
        const sp = splits[i];
        const leftCand = currentLine ? `${currentLine} ${sp.left}` : sp.left;
        if (widthOf(leftCand) <= usableWidth) {
          lines.push(leftCand);
          currentLine = '';
          return pushWord(sp.right);
        }
      }
    }

    if (currentLine) {
      lines.push(currentLine);
      currentLine = '';
      return pushWord(word);
    }

    // Word is on an empty line and still does not fit
    return false;
  };

  for (const token of tokens) {
    if (!pushWord(token)) return null;
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}

function tryWrapAll(
  paragraphs: string[][],
  usableWidth: number,
  fontSize: number,
  fontFamily: string,
  allowHyphenation: boolean
): string[] | null {
  const allLines: string[] = [];
  for (const para of paragraphs) {
    const wrapped = tryWrapParagraph(
      para,
      usableWidth,
      fontSize,
      fontFamily,
      allowHyphenation
    );
    if (!wrapped) return null;
    allLines.push(...wrapped);
  }
  return allLines;
}

/**
 * Dynamically shrinks font size (and applies TDK hyphenation with min 2+2
 * syllables when needed) so the entire clue fits inside the box without
 * clipping any character.
 */
export function fitClueText(
  text: string,
  opts: FitClueOptions
): FitClueResult {
  const {
    boxWidth,
    boxHeight,
    isSplit,
    fontFamily = DEFAULT_FONT_FAMILY,
  } = opts;

  const lineHeight = isSplit ? 1.04 : 1.08;
  const maxFont = isSplit
    ? Math.min(10, Math.max(7, boxWidth * 0.145))
    : Math.min(11.5, Math.max(7.5, boxWidth * 0.175));
  const minFont = 4.5;

  const normalized = text.trim();
  if (!normalized) {
    return {
      fontSize: Math.floor(maxFont * 10) / 10,
      lineHeight,
      lines: [],
    };
  }

  const cacheKey = `${normalized}|${boxWidth.toFixed(1)}|${boxHeight.toFixed(1)}|${isSplit ? 1 : 0}|${fontFamily}`;
  const cached = fitCache.get(cacheKey);
  if (cached) return cached;

  const usableWidth = Math.max(16, boxWidth - 4);
  const usableHeight = Math.max(10, boxHeight - 2);
  const paragraphs = tokenizePreservingNewlines(normalized);

  const startFont = Math.max(minFont, Math.floor(maxFont * 2) / 2);

  let chosen: FitClueResult | null = null;

  for (let fs = startFont; fs >= minFont - 0.001; fs = Math.round((fs - 0.5) * 10) / 10) {
    const fontSize = Math.max(minFont, fs);
    const fitsHeight = (lineCount: number) =>
      lineCount * fontSize * lineHeight <= usableHeight + 0.5;

    // 1. Prefer wrapping without hyphenation when it fits cleanly
    const plainLines = tryWrapAll(paragraphs, usableWidth, fontSize, fontFamily, false);
    if (plainLines && fitsHeight(plainLines.length)) {
      chosen = { fontSize, lineHeight, lines: plainLines };
      break;
    }

    // 2. Try valid TDK hyphenation (min 2+2 syllables)
    const hyphLines = tryWrapAll(paragraphs, usableWidth, fontSize, fontFamily, true);
    if (hyphLines && fitsHeight(hyphLines.length)) {
      chosen = { fontSize, lineHeight, lines: hyphLines };
      break;
    }
  }

  if (!chosen) {
    // Fallback at minFont: try hyphenated wrap first, otherwise plain words
    const fallbackLines =
      tryWrapAll(paragraphs, usableWidth, minFont, fontFamily, true) ??
      tryWrapAll(paragraphs, usableWidth, minFont, fontFamily, false) ??
      paragraphs.map((p) => p.join(' '));
    chosen = { fontSize: minFont, lineHeight, lines: fallbackLines };
  }

  if (fitCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = fitCache.keys().next().value;
    if (firstKey !== undefined) fitCache.delete(firstKey);
  }
  fitCache.set(cacheKey, chosen);
  return chosen;
}

const SPLIT_RATIO_CANDIDATES = [
  0.3, 0.34, 0.38, 0.42, 0.46, 0.5, 0.54, 0.58, 0.62, 0.66, 0.7,
];

/**
 * Picks a horizontal divider ratio (30%–70%) for a two-clue box so both clues
 * achieve the largest, most balanced readable font size.
 */
export function fitSplitCluePair(
  topText: string,
  bottomText: string,
  cellSize: number,
  fontFamily: string = DEFAULT_FONT_FAMILY
): FitSplitClueResult {
  const usableHeight = Math.max(20, cellSize - 1);
  const topEmpty = !topText.trim();
  const bottomEmpty = !bottomText.trim();

  if (topEmpty && bottomEmpty) {
    return {
      topRatio: 0.5,
      topFit: fitClueText(topText, {
        boxWidth: cellSize,
        boxHeight: usableHeight * 0.5,
        isSplit: true,
        fontFamily,
      }),
      bottomFit: fitClueText(bottomText, {
        boxWidth: cellSize,
        boxHeight: usableHeight * 0.5,
        isSplit: true,
        fontFamily,
      }),
    };
  }

  let best: FitSplitClueResult | null = null;
  let bestScore: number[] = [];

  for (const r of SPLIT_RATIO_CANDIDATES) {
    const topFit = fitClueText(topText, {
      boxWidth: cellSize,
      boxHeight: usableHeight * r,
      isSplit: true,
      fontFamily,
    });
    const bottomFit = fitClueText(bottomText, {
      boxWidth: cellSize,
      boxHeight: usableHeight * (1 - r),
      isSplit: true,
      fontFamily,
    });

    let score: number[];
    if (topEmpty || bottomEmpty) {
      const activeFont = topEmpty ? bottomFit.fontSize : topFit.fontSize;
      score = [activeFont, -Math.abs(r - 0.5)];
    } else {
      score = [
        Math.min(topFit.fontSize, bottomFit.fontSize),
        topFit.fontSize + bottomFit.fontSize,
        -Math.abs(topFit.fontSize - bottomFit.fontSize),
        -Math.abs(r - 0.5),
      ];
    }

    const isBetter =
      !best ||
      score.some((v, idx) => {
        if (v !== bestScore[idx]) {
          return v > bestScore[idx];
        }
        return false;
      }) &&
        (() => {
          for (let idx = 0; idx < score.length; idx++) {
            if (score[idx] !== bestScore[idx]) return score[idx] > bestScore[idx];
          }
          return false;
        })();

    if (isBetter) {
      best = { topRatio: r, topFit, bottomFit };
      bestScore = score;
    }
  }

  return best!;
}
