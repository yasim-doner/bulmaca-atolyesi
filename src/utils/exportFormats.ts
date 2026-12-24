import { getImageCoverage } from '../engine/gridAnalysis';
import type { CellData, PuzzleIssue, SlotInfo } from '../types/crossword';
import { slugifyTr } from './turkish';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportPuzzleJson(issue: PuzzleIssue): void {
  const payload = JSON.stringify(issue, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const filename = `${slugifyTr(issue.title)}-sayi-${issue.issueNumber}.json`;
  downloadBlob(blob, filename);
}

function normalizeCells(raw: unknown[][]): CellData[][] {
  return raw.map((row) =>
    (Array.isArray(row) ? row : []).map((cell) => {
      const c = cell as Partial<CellData> | null;
      const kind = c?.kind === 'clue' ? 'clue' : 'letter';
      return {
        kind,
        letter: kind === 'letter' && typeof c?.letter === 'string' ? c.letter : '',
      };
    })
  );
}

export async function importPuzzleJson(file: File): Promise<PuzzleIssue> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<PuzzleIssue>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Array.isArray(parsed.cells) ||
    parsed.cells.length === 0
  ) {
    throw new Error('Geçersiz bulmaca dosyası.');
  }

  const cells = normalizeCells(parsed.cells as unknown[][]);
  const rows = cells.length;
  const cols = cells[0]?.length ?? 9;

  return {
    id: typeof parsed.id === 'string' ? parsed.id : `issue-${Date.now()}`,
    issueNumber: typeof parsed.issueNumber === 'number' ? parsed.issueNumber : 1,
    title:
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title
        : 'Çengel Bulmaca',
    author: typeof parsed.author === 'string' ? parsed.author : 'Editör Masası',
    rows,
    cols,
    cells,
    images: Array.isArray(parsed.images) ? parsed.images : [],
    clues: parsed.clues && typeof parsed.clues === 'object' ? parsed.clues : {},
    excludedWords: Array.isArray(parsed.excludedWords) ? parsed.excludedWords : [],
    updatedAt: Date.now(),
  };
}

export function exportPuzzleIpuz(issue: PuzzleIssue, slots: SlotInfo[]): void {
  const coverage = getImageCoverage(issue.rows, issue.cols, issue.images);
  const puzzleGrid: (number | string | null)[][] = [];
  const solutionGrid: (string | null)[][] = [];

  for (let r = 0; r < issue.rows; r++) {
    const pRow: (number | string | null)[] = [];
    const sRow: (string | null)[] = [];
    for (let c = 0; c < issue.cols; c++) {
      const cell = issue.cells[r][c];
      const isWall = cell.kind === 'clue' || coverage[r][c] !== null;
      if (isWall) {
        pRow.push('#');
        sRow.push('#');
      } else {
        pRow.push(0);
        sRow.push(cell.letter || null);
      }
    }
    puzzleGrid.push(pRow);
    solutionGrid.push(sRow);
  }

  const cluesList = slots.map((s) => ({
    row: s.row,
    col: s.col,
    direction: s.direction,
    clue: issue.clues[s.id] ?? '',
    clueCell: s.clueCell,
    arrow: s.arrow,
  }));

  const ipuz = {
    version: 'http://ipuz.org/v2',
    kind: ['http://ipuz.org/crossword#1'],
    title: issue.title,
    author: issue.author,
    dimensions: { width: issue.cols, height: issue.rows },
    puzzle: puzzleGrid,
    solution: solutionGrid,
    clues: {
      Across: cluesList
        .filter((c) => c.direction === 'across')
        .map((c) => [`${c.row + 1},${c.col + 1}`, c.clue]),
      Down: cluesList
        .filter((c) => c.direction === 'down')
        .map((c) => [`${c.row + 1},${c.col + 1}`, c.clue]),
    },
  };

  const blob = new Blob([JSON.stringify(ipuz, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  downloadBlob(blob, `${slugifyTr(issue.title)}-sayi-${issue.issueNumber}.ipuz`);
}
