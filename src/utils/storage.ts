import {
  createCengelTemplateGrid,
  createEmptyGrid,
  pruneEmptyClueCells,
} from '../engine/gridAnalysis';
import type { PuzzleIssue } from '../types/crossword';

const STORAGE_KEY = 'bulmaca_atolyesi_cengel_v1';

export interface StoredStudioState {
  activeIssueId: string;
  issues: PuzzleIssue[];
  scoreOverrides: Record<string, number>;
}

export function createStarterIssue(issueNumber = 1): PuzzleIssue {
  const rows = 9;
  const cols = 9;
  const cells = createEmptyGrid(rows, cols);

  const clueCoords: Array<[number, number]> = [
    [0, 0],
    [0, 2],
    [0, 4],
    [0, 6],
    [0, 8],
    [1, 6],
    [2, 0],
    [2, 2],
    [3, 5],
    [4, 0],
    [4, 4],
    [4, 8],
    [5, 3],
    [6, 0],
    [6, 6],
    [7, 2],
    [8, 0],
  ];
  for (const [r, c] of clueCoords) {
    cells[r][c].kind = 'clue';
  }

  const writeAcross = (r: number, c: number, word: string) => {
    for (let i = 0; i < word.length; i++) {
      cells[r][c + i].letter = word[i];
    }
  };
  const writeDown = (r: number, c: number, word: string) => {
    for (let i = 0; i < word.length; i++) {
      cells[r + i][c].letter = word[i];
    }
  };

  // All starter words strictly from kelimeler.txt
  writeAcross(3, 0, 'KALEM');
  writeDown(3, 2, 'LALE');
  writeDown(1, 4, 'NEM');
  writeAcross(2, 3, 'NEPTÜN');
  writeAcross(5, 4, 'KATOT');
  writeAcross(6, 7, 'FA');

  const cleanCells = pruneEmptyClueCells(rows, cols, cells, []);

  return {
    id: 'issue-cengel-1',
    issueNumber,
    title: 'Çengel Bulmaca',
    author: 'Editör Masası',
    rows,
    cols,
    cells: cleanCells,
    images: [],
    clues: {
      '3,0-across': 'Yazı aracı',
      '3,2-down': 'Soğanlı süs bitkisi',
      '1,4-down': 'Havadaki su buharı',
      '2,3-across': 'Sekizinci gezegen',
      '5,4-across': 'Eksi kutup elektrodu',
      '6,7-across': 'Bir müzik notası',
    },
    excludedWords: [],
    updatedAt: Date.now(),
  };
}

export function createNewCengelIssue(opts: {
  issueNumber: number;
  title: string;
  rows: number;
  cols: number;
  useTemplate: boolean;
}): PuzzleIssue {
  const rows = Math.max(5, Math.min(21, Math.round(opts.rows)));
  const cols = Math.max(5, Math.min(21, Math.round(opts.cols)));
  const cells = opts.useTemplate
    ? createCengelTemplateGrid(rows, cols)
    : createEmptyGrid(rows, cols);

  return {
    id: `issue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    issueNumber: opts.issueNumber,
    title: opts.title.trim() || 'Çengel Bulmaca',
    author: 'Editör Masası',
    rows,
    cols,
    cells,
    images: [],
    clues: {},
    excludedWords: [],
    updatedAt: Date.now(),
  };
}

function isValidIssue(item: unknown): item is PuzzleIssue {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<PuzzleIssue>;
  if (!Array.isArray(candidate.cells) || candidate.cells.length === 0) return false;
  const firstRow = candidate.cells[0];
  if (!Array.isArray(firstRow) || firstRow.length === 0) return false;
  const firstCell = firstRow[0];
  if (!firstCell || (firstCell.kind !== 'letter' && firstCell.kind !== 'clue')) {
    return false;
  }
  return true;
}

export function loadStudioState(): StoredStudioState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const starter = createStarterIssue(1);
      return { activeIssueId: starter.id, issues: [starter], scoreOverrides: {} };
    }
    const parsed = JSON.parse(raw) as Partial<StoredStudioState>;
    const validIssues = Array.isArray(parsed?.issues)
      ? parsed.issues.filter(isValidIssue)
      : [];
    if (validIssues.length === 0) {
      const starter = createStarterIssue(1);
      return { activeIssueId: starter.id, issues: [starter], scoreOverrides: {} };
    }
    const activeExists = validIssues.some((i) => i.id === parsed.activeIssueId);
    return {
      activeIssueId: activeExists ? parsed.activeIssueId! : validIssues[0].id,
      issues: validIssues,
      scoreOverrides:
        parsed.scoreOverrides && typeof parsed.scoreOverrides === 'object'
          ? parsed.scoreOverrides
          : {},
    };
  } catch {
    const starter = createStarterIssue(1);
    return { activeIssueId: starter.id, issues: [starter], scoreOverrides: {} };
  }
}

export function saveStudioState(state: StoredStudioState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}
