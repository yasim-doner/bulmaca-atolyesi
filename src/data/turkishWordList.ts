import rawKelimeler from '../../kelimeler.txt?raw';
import rawTdkFallback from './tdk_common.txt?raw';
import type { WordScoreEntry } from '../types/crossword';
import { sanitizeTurkishWord, toTurkishUpper, turkishCompare } from '../utils/turkish';

function parsePrimaryList(raw: string): WordScoreEntry[] {
  const seen = new Set<string>();
  const entries: WordScoreEntry[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const sepIdx = trimmed.indexOf(';');
    const rawWord = sepIdx === -1 ? trimmed : trimmed.slice(0, sepIdx);
    const rawClue = sepIdx === -1 ? '' : trimmed.slice(sepIdx + 1).trim();
    const clean = sanitizeTurkishWord(rawWord);
    if (clean.length < 2 || clean.length > 25 || seen.has(clean)) continue;
    seen.add(clean);
    entries.push({
      word: clean,
      score: 100,
      source: 'primary',
      clue: rawClue || undefined,
    });
  }

  return entries.sort((a, b) => turkishCompare(a.word, b.word));
}

function parseTdkFallbackList(
  raw: string,
  primaryWords: Set<string>
): WordScoreEntry[] {
  const seen = new Set<string>();
  const entries: WordScoreEntry[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [rawWord, rawScore] = trimmed.split(';');
    const clean = sanitizeTurkishWord(rawWord ?? '');
    if (clean.length < 2 || clean.length > 25) continue;
    if (primaryWords.has(clean) || seen.has(clean)) continue;
    seen.add(clean);
    const parsedScore = rawScore ? Number(rawScore) : 60;
    const score = Number.isFinite(parsedScore)
      ? Math.max(0, Math.min(99, Math.round(parsedScore)))
      : 60;
    entries.push({ word: clean, score, source: 'tdk' });
  }

  return entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return turkishCompare(a.word, b.word);
  });
}

export const PRIMARY_WORDS: WordScoreEntry[] = parsePrimaryList(rawKelimeler);

export const PRIMARY_WORD_CLUES: Record<string, string> = {};
for (const entry of PRIMARY_WORDS) {
  if (entry.clue) {
    PRIMARY_WORD_CLUES[entry.word] = entry.clue;
  }
}

const primarySet = new Set(PRIMARY_WORDS.map((e) => e.word));

export const TDK_FALLBACK_WORDS: WordScoreEntry[] = parseTdkFallbackList(
  rawTdkFallback,
  primarySet
);

export const DEFAULT_TURKISH_WORDS: WordScoreEntry[] = [
  ...PRIMARY_WORDS,
  ...TDK_FALLBACK_WORDS,
];

export function mergeWordLists(
  base: WordScoreEntry[],
  scoreOverrides: Record<string, number>,
  excludedWords: Set<string>
): WordScoreEntry[] {
  return base
    .filter((item) => !excludedWords.has(item.word))
    .map((item) => ({
      word: item.word,
      score: scoreOverrides[item.word] ?? item.score,
      source: item.source,
      clue: item.clue,
    }))
    .sort((a, b) => {
      // Strictly prioritize kelimeler.txt ahead of TDK fallback
      if (a.source !== b.source) return a.source === 'primary' ? -1 : 1;
      if (b.score !== a.score) return b.score - a.score;
      return turkishCompare(a.word, b.word);
    });
}

export function searchDictionary(
  words: WordScoreEntry[],
  rawQuery: string,
  minScore = 0,
  limit = 200
): WordScoreEntry[] {
  const trimmed = rawQuery.trim();
  const upperQuery = toTurkishUpper(trimmed);
  const results: WordScoreEntry[] = [];

  let matcher: ((w: string) => boolean) | null = null;

  if (!trimmed) {
    matcher = () => true;
  } else if (trimmed.startsWith('/') && trimmed.endsWith('/') && trimmed.length > 2) {
    try {
      const re = new RegExp(toTurkishUpper(trimmed.slice(1, -1)));
      matcher = (w) => re.test(w);
    } catch {
      return [];
    }
  } else if (/[\^$[\]+(){}|]/.test(trimmed)) {
    try {
      const re = new RegExp(upperQuery);
      matcher = (w) => re.test(w);
    } catch {
      return [];
    }
  } else if (/[_?.*]/.test(upperQuery)) {
    const normalized = upperQuery.replace(/\s+/g, '');
    const pattern = normalized
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/[_?]/g, '.');
    const re = new RegExp(`^${pattern}$`);
    matcher = (w) => re.test(w);
  } else {
    const needle = sanitizeTurkishWord(upperQuery);
    matcher = (w) => w.includes(needle);
  }

  for (const item of words) {
    if (item.score < minScore) continue;
    if (matcher(item.word)) {
      results.push(item);
      if (results.length >= limit) break;
    }
  }

  return results;
}
