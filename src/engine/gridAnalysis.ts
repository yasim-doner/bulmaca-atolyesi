import type {
  ArrowType,
  CellArrowMarker,
  CellData,
  ClueCellEntry,
  Direction,
  GridDiagnostics,
  GridImageItem,
  SlotInfo,
  SplitPosition,
  WordScoreEntry,
} from '../types/crossword';

export function makeLetterCell(letter = ''): CellData {
  return { kind: 'letter', letter };
}

export function makeClueCell(): CellData {
  return { kind: 'clue', letter: '' };
}

export function createEmptyGrid(rows: number, cols: number): CellData[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => makeLetterCell(''))
  );
}

export function cloneGrid(cells: CellData[][]): CellData[][] {
  return cells.map((row) => row.map((cell) => ({ ...cell })));
}

export function clampImagesToGrid(
  images: GridImageItem[],
  rows: number,
  cols: number
): GridImageItem[] {
  return images.map((img) => {
    const width = Math.max(1, Math.min(cols, Math.round(img.width)));
    const height = Math.max(1, Math.min(rows, Math.round(img.height)));
    const row = Math.max(0, Math.min(rows - height, Math.round(img.row)));
    const col = Math.max(0, Math.min(cols - width, Math.round(img.col)));
    return { ...img, row, col, width, height };
  });
}

export function getImageCoverage(
  rows: number,
  cols: number,
  images: GridImageItem[]
): (string | null)[][] {
  const map: (string | null)[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );
  for (const img of images) {
    for (let r = img.row; r < Math.min(rows, img.row + img.height); r++) {
      for (let c = img.col; c < Math.min(cols, img.col + img.width); c++) {
        if (r >= 0 && c >= 0) {
          map[r][c] = img.id;
        }
      }
    }
  }
  return map;
}

function arrowSortOrder(arrow: ArrowType): number {
  switch (arrow) {
    case 'up-right':
      return 0;
    case 'right-down':
      return 1;
    case 'right':
      return 2;
    case 'left-down':
      return 3;
    case 'down':
      return 4;
    case 'down-right':
      return 5;
  }
}

export interface CengelLayout {
  slots: SlotInfo[];
  cellToSlots: Map<string, { across?: SlotInfo; down?: SlotInfo }>;
  clueCellEntries: Map<string, ClueCellEntry[]>;
  startArrows: Map<string, CellArrowMarker[]>;
  imageCoverage: (string | null)[][];
  unhostedSlotIds: Set<string>;
  emptyClueCellKeys: Set<string>;
}

export function computeCengelLayout(
  rows: number,
  cols: number,
  cells: CellData[][],
  images: GridImageItem[]
): CengelLayout {
  const imageCoverage = getImageCoverage(rows, cols, images);
  const slots: SlotInfo[] = [];
  const cellToSlots = new Map<string, { across?: SlotInfo; down?: SlotInfo }>();
  const clueBuckets = new Map<string, Array<{ slot: SlotInfo; arrow: ArrowType }>>();
  const startArrows = new Map<string, CellArrowMarker[]>();
  const unhostedSlotIds = new Set<string>();

  const inBounds = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols;

  const isWall = (r: number, c: number): boolean => {
    if (!inBounds(r, c)) return true;
    if (imageCoverage[r][c] !== null) return true;
    return cells[r]?.[c]?.kind === 'clue';
  };

  const isClueCell = (r: number, c: number): boolean => {
    if (!inBounds(r, c)) return false;
    if (imageCoverage[r][c] !== null) return false;
    return cells[r]?.[c]?.kind === 'clue';
  };

  const registerHost = (slot: SlotInfo) => {
    if (!slot.clueCell || !slot.arrow) {
      unhostedSlotIds.add(slot.id);
      return;
    }
    const key = `${slot.clueCell.r},${slot.clueCell.c}`;
    const list = clueBuckets.get(key) ?? [];
    list.push({ slot, arrow: slot.arrow });
    clueBuckets.set(key, list);
  };

  const pickHost = (
    candidates: Array<{ r: number; c: number; arrow: ArrowType }>
  ): { clueCell: { r: number; c: number }; arrow: ArrowType } | null => {
    const valid = candidates.filter((cand) => isClueCell(cand.r, cand.c));
    if (valid.length === 0) return null;
    const available = valid.find(
      (cand) => (clueBuckets.get(`${cand.r},${cand.c}`)?.length ?? 0) < 2
    );
    const chosen = available ?? valid[0];
    return { clueCell: { r: chosen.r, c: chosen.c }, arrow: chosen.arrow };
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isWall(r, c)) continue;

      const startsAcross = isWall(r, c - 1) && !isWall(r, c + 1);
      const startsDown = isWall(r - 1, c) && !isWall(r + 1, c);

      if (startsAcross) {
        const slotCells: Array<{ r: number; c: number }> = [];
        let cc = c;
        let pattern = '';
        while (!isWall(r, cc)) {
          slotCells.push({ r, c: cc });
          pattern += cells[r][cc].letter ? cells[r][cc].letter : '_';
          cc++;
        }

        const picked = pickHost([
          { r, c: c - 1, arrow: 'right' },
          { r: r - 1, c, arrow: 'down-right' },
          { r: r + 1, c, arrow: 'up-right' },
        ]);
        const clueCell = picked?.clueCell ?? null;
        const arrow = picked?.arrow ?? null;

        const slot: SlotInfo = {
          id: `${r},${c}-across`,
          direction: 'across',
          row: r,
          col: c,
          length: slotCells.length,
          pattern,
          isComplete: !pattern.includes('_'),
          cells: slotCells,
          clueCell,
          arrow,
        };
        slots.push(slot);
        registerHost(slot);
        for (const pt of slotCells) {
          const k = `${pt.r},${pt.c}`;
          const cur = cellToSlots.get(k) ?? {};
          cur.across = slot;
          cellToSlots.set(k, cur);
        }
      }

      if (startsDown) {
        const slotCells: Array<{ r: number; c: number }> = [];
        let rr = r;
        let pattern = '';
        while (!isWall(rr, c)) {
          slotCells.push({ r: rr, c });
          pattern += cells[rr][c].letter ? cells[rr][c].letter : '_';
          rr++;
        }

        const picked = pickHost([
          { r: r - 1, c, arrow: 'down' },
          { r, c: c - 1, arrow: 'right-down' },
          { r, c: c + 1, arrow: 'left-down' },
        ]);
        const clueCell = picked?.clueCell ?? null;
        const arrow = picked?.arrow ?? null;

        const slot: SlotInfo = {
          id: `${r},${c}-down`,
          direction: 'down',
          row: r,
          col: c,
          length: slotCells.length,
          pattern,
          isComplete: !pattern.includes('_'),
          cells: slotCells,
          clueCell,
          arrow,
        };
        slots.push(slot);
        registerHost(slot);
        for (const pt of slotCells) {
          const k = `${pt.r},${pt.c}`;
          const cur = cellToSlots.get(k) ?? {};
          cur.down = slot;
          cellToSlots.set(k, cur);
        }
      }
    }
  }

  const clueCellEntries = new Map<string, ClueCellEntry[]>();
  clueBuckets.forEach((list, key) => {
    const sorted = [...list].sort(
      (a, b) => arrowSortOrder(a.arrow) - arrowSortOrder(b.arrow)
    );
    const entries: ClueCellEntry[] = sorted.map((item, idx) => {
      const position: SplitPosition =
        sorted.length === 1 ? 'single' : idx === 0 ? 'top' : 'bottom';
      const startKey = `${item.slot.row},${item.slot.col}`;
      const markers = startArrows.get(startKey) ?? [];
      markers.push({
        slotId: item.slot.id,
        arrow: item.arrow,
        fromSplit: position,
      });
      startArrows.set(startKey, markers);
      return {
        slot: item.slot,
        arrow: item.arrow,
        position,
      };
    });
    clueCellEntries.set(key, entries);
  });

  const emptyClueCellKeys = new Set<string>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isClueCell(r, c)) continue;
      const key = `${r},${c}`;
      if ((clueCellEntries.get(key)?.length ?? 0) === 0) {
        emptyClueCellKeys.add(key);
      }
    }
  }

  return {
    slots,
    cellToSlots,
    clueCellEntries,
    startArrows,
    imageCoverage,
    unhostedSlotIds,
    emptyClueCellKeys,
  };
}

export function pruneEmptyClueCells(
  rows: number,
  cols: number,
  cells: CellData[][],
  images: GridImageItem[]
): CellData[][] {
  const next = cloneGrid(cells);
  for (let guard = 0; guard < rows * cols; guard++) {
    const layout = computeCengelLayout(rows, cols, next, images);
    if (layout.emptyClueCellKeys.size === 0) break;
    layout.emptyClueCellKeys.forEach((key) => {
      const [rs, cs] = key.split(',');
      const r = Number(rs);
      const c = Number(cs);
      if (next[r]?.[c]) {
        next[r][c] = makeLetterCell('');
      }
    });
  }
  return next;
}

function countHostedOnClueCell(
  r: number,
  c: number,
  rows: number,
  cols: number,
  cells: CellData[][]
): number {
  const layout = computeCengelLayout(rows, cols, cells, []);
  return layout.clueCellEntries.get(`${r},${c}`)?.length ?? 0;
}

function createsSingletonOrLongRun(
  rows: number,
  cols: number,
  cells: CellData[][]
): boolean {
  const isWall = (r: number, c: number) =>
    r < 0 || r >= rows || c < 0 || c >= cols || cells[r][c].kind === 'clue';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells[r][c].kind === 'clue') continue;
      if (
        isWall(r - 1, c) &&
        isWall(r + 1, c) &&
        isWall(r, c - 1) &&
        isWall(r, c + 1)
      ) {
        return true;
      }
    }
  }
  return false;
}

export function createCengelTemplateGrid(
  rows: number,
  cols: number
): CellData[][] {
  const R = Math.max(5, Math.min(21, Math.round(rows)));
  const C = Math.max(5, Math.min(21, Math.round(cols)));
  const cells = createEmptyGrid(R, C);

  const tryPlace = (r: number, c: number) => {
    if (r < 0 || r >= R || c < 0 || c >= C) return;
    if (cells[r][c].kind === 'clue') return;
    cells[r][c].kind = 'clue';

    if (createsSingletonOrLongRun(R, C, cells)) {
      cells[r][c].kind = 'letter';
      return;
    }

    if (countHostedOnClueCell(r, c, R, C, cells) > 2) {
      cells[r][c].kind = 'letter';
    }
  };

  // Classic Turkish çengel border: clue cells along top row & left column
  for (let c = 0; c < C; c += 2) {
    if (c === C - 1 && C % 2 === 0) continue;
    cells[0][c].kind = 'clue';
  }
  for (let r = 2; r < R; r += 2) {
    if (r === R - 1 && R % 2 === 0) continue;
    cells[r][0].kind = 'clue';
  }

  // Staggered interior clue cells to break long words into playable lengths
  for (let r = 1; r < R - 1; r++) {
    for (let c = 2; c < C - 1; c++) {
      const nearClue =
        cells[r - 1]?.[c]?.kind === 'clue' ||
        cells[r + 1]?.[c]?.kind === 'clue' ||
        cells[r]?.[c - 1]?.kind === 'clue' ||
        cells[r]?.[c + 1]?.kind === 'clue';
      if (nearClue) continue;

      if ((r % 3 === 2 && c % 4 === 2) || (r % 3 === 0 && c % 4 === 0)) {
        tryPlace(r, c);
      } else if (r >= 2 && c >= 2 && (r + c) % 5 === 0 && r % 2 === 1 && c % 2 === 1) {
        tryPlace(r, c);
      }
    }
  }

  // Break any leftover long runs (> 7 letters) gently
  for (let pass = 0; pass < 2; pass++) {
    const layout = computeCengelLayout(R, C, cells, []);
    for (const slot of layout.slots) {
      if (slot.length > 7) {
        const mid = Math.floor(slot.length / 2);
        const pt = slot.cells[mid];
        if (pt.r > 0 && pt.c > 0) {
          const nearClue =
            cells[pt.r - 1]?.[pt.c]?.kind === 'clue' ||
            cells[pt.r + 1]?.[pt.c]?.kind === 'clue' ||
            cells[pt.r]?.[pt.c - 1]?.kind === 'clue' ||
            cells[pt.r]?.[pt.c + 1]?.kind === 'clue';
          if (!nearClue) {
            tryPlace(pt.r, pt.c);
          }
        }
      }
    }
  }

  // Final guard against isolated single-letter cells
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      if (cells[r][c].kind === 'clue') continue;
      const walled =
        (r === 0 || cells[r - 1][c].kind === 'clue') &&
        (r === R - 1 || cells[r + 1][c].kind === 'clue') &&
        (c === 0 || cells[r][c - 1].kind === 'clue') &&
        (c === C - 1 || cells[r][c + 1].kind === 'clue');
      if (walled) {
        cells[r][c].kind = 'clue';
      }
    }
  }

  return pruneEmptyClueCells(R, C, cells, []);
}

export function matchesSlotPattern(word: string, pattern: string): boolean {
  if (word.length !== pattern.length) return false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch !== '_' && word[i] !== ch) return false;
  }
  return true;
}

export function findSlotCandidates(
  pattern: string,
  wordList: WordScoreEntry[],
  usedCompleteWords: Set<string>,
  minScore = 0,
  limit = 120
): WordScoreEntry[] {
  const len = pattern.length;
  const out: WordScoreEntry[] = [];
  for (const entry of wordList) {
    if (entry.score < minScore) continue;
    if (entry.word.length !== len) continue;
    if (usedCompleteWords.has(entry.word) && entry.word !== pattern) continue;
    if (matchesSlotPattern(entry.word, pattern)) {
      out.push(entry);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export function findTieredSlotCandidates(
  pattern: string,
  wordList: WordScoreEntry[],
  usedCompleteWords: Set<string>,
  minScore = 0,
  limit = 120
): { primary: WordScoreEntry[]; fallback: WordScoreEntry[] } {
  const len = pattern.length;
  const primary: WordScoreEntry[] = [];
  const fallback: WordScoreEntry[] = [];

  for (const entry of wordList) {
    if (entry.score < minScore) continue;
    if (entry.word.length !== len) continue;
    if (usedCompleteWords.has(entry.word) && entry.word !== pattern) continue;
    if (!matchesSlotPattern(entry.word, pattern)) continue;

    if (entry.source === 'primary') {
      if (primary.length < limit) primary.push(entry);
    } else {
      if (fallback.length < limit) fallback.push(entry);
    }
    if (primary.length >= limit && fallback.length >= limit) break;
  }

  return { primary, fallback };
}

export function computeGridDiagnostics(
  rows: number,
  cols: number,
  cells: CellData[][],
  imageCoverage: (string | null)[][],
  slots: SlotInfo[],
  clues: Record<string, string>,
  wordList: WordScoreEntry[],
  unhostedSlotIds: Set<string>,
  emptyClueCellKeys: Set<string>,
  minScore = 0
): GridDiagnostics {
  const byLength = new Map<number, WordScoreEntry[]>();
  for (const item of wordList) {
    if (item.score < minScore) continue;
    const arr = byLength.get(item.word.length);
    if (arr) arr.push(item);
    else byLength.set(item.word.length, [item]);
  }

  const wordCounts = new Map<string, number>();
  for (const s of slots) {
    if (s.isComplete) {
      wordCounts.set(s.pattern, (wordCounts.get(s.pattern) ?? 0) + 1);
    }
  }
  const duplicateWords = new Set<string>();
  wordCounts.forEach((cnt, word) => {
    if (cnt >= 2) duplicateWords.add(word);
  });

  const usedComplete = new Set<string>(wordCounts.keys());

  const slotCandidateCounts: Record<string, number> = {};
  const constrainedSlotIds = new Set<string>();
  const deadSlotIds = new Set<string>();
  const forcedLetters: Record<string, string> = {};

  for (const slot of slots) {
    if (slot.isComplete) {
      slotCandidateCounts[slot.id] = duplicateWords.has(slot.pattern) ? 0 : 1;
      if (duplicateWords.has(slot.pattern)) {
        deadSlotIds.add(slot.id);
      }
      continue;
    }

    const pool = byLength.get(slot.length) ?? [];
    let count = 0;
    const positionSets: Set<string>[] = Array.from(
      { length: slot.length },
      () => new Set<string>()
    );

    for (const entry of pool) {
      if (usedComplete.has(entry.word)) continue;
      if (!matchesSlotPattern(entry.word, slot.pattern)) continue;
      count++;
      if (count <= 200) {
        for (let i = 0; i < slot.length; i++) {
          if (slot.pattern[i] === '_') {
            positionSets[i].add(entry.word[i]);
          }
        }
      }
    }

    slotCandidateCounts[slot.id] = count;
    if (count === 0) deadSlotIds.add(slot.id);
    else if (count <= 10) constrainedSlotIds.add(slot.id);

    if (count > 0 && count <= 200) {
      for (let i = 0; i < slot.length; i++) {
        if (slot.pattern[i] === '_' && positionSets[i].size === 1) {
          const onlyLetter = Array.from(positionSets[i])[0];
          const pt = slot.cells[i];
          forcedLetters[`${pt.r},${pt.c}`] = onlyLetter;
        }
      }
    }
  }

  let clueCellCount = 0;
  let letterCellCount = 0;
  let filledCount = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (imageCoverage[r][c] !== null) continue;
      const cell = cells[r][c];
      if (cell.kind === 'clue') {
        clueCellCount++;
        continue;
      }
      letterCellCount++;
      if (cell.letter) {
        filledCount++;
      }
    }
  }

  const uncluedCount = slots.filter((s) => !(clues[s.id] ?? '').trim()).length;

  return {
    slotCandidateCounts,
    constrainedSlotIds,
    deadSlotIds,
    duplicateWords,
    forcedLetters,
    unhostedSlotIds,
    emptyClueCellKeys,
    summary: {
      totalWords: slots.length,
      fillPct:
        letterCellCount > 0
          ? Math.round((filledCount / letterCellCount) * 100)
          : 0,
      uncluedCount,
      clueCellCount,
      emptyClueCount: emptyClueCellKeys.size,
      unhostedCount: unhostedSlotIds.size,
    },
  };
}

export interface AutofillResult {
  success: boolean;
  cells: CellData[][];
  filledSlots: number;
  exploredNodes: number;
  message: string;
}

export function autofillRegion(
  rows: number,
  cols: number,
  cells: CellData[][],
  images: GridImageItem[],
  startSlotId: string | null,
  wordList: WordScoreEntry[],
  minScore: number,
  scope: 'region' | 'all',
  maxNodes = 4500
): AutofillResult {
  const { slots, cellToSlots, imageCoverage } = computeCengelLayout(
    rows,
    cols,
    cells,
    images
  );
  const unfilled = slots.filter((s) => !s.isComplete);
  if (unfilled.length === 0) {
    return {
      success: true,
      cells: cloneGrid(cells),
      filledSlots: 0,
      exploredNodes: 0,
      message: 'Dolu.',
    };
  }

  let targetSlots: SlotInfo[] = unfilled;
  if (scope === 'region' && startSlotId) {
    const start = unfilled.find((s) => s.id === startSlotId);
    if (start) {
      const visited = new Set<string>([start.id]);
      const queue: SlotInfo[] = [start];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const pt of cur.cells) {
          const pair = cellToSlots.get(`${pt.r},${pt.c}`);
          for (const neighbor of [pair?.across, pair?.down]) {
            if (neighbor && !neighbor.isComplete && !visited.has(neighbor.id)) {
              visited.add(neighbor.id);
              queue.push(neighbor);
            }
          }
        }
      }
      targetSlots = unfilled.filter((s) => visited.has(s.id));
    }
  }

  const byLength = new Map<number, string[]>();
  for (const item of wordList) {
    if (item.score < minScore) continue;
    const arr = byLength.get(item.word.length);
    if (arr) arr.push(item.word);
    else byLength.set(item.word.length, [item.word]);
  }

  const workingLetters: string[][] = cells.map((row) =>
    row.map((cell) => (cell.kind === 'letter' ? cell.letter : ''))
  );

  const usedWords = new Set<string>();
  for (const s of slots) {
    if (s.isComplete) usedWords.add(s.pattern);
  }

  const getPattern = (slot: SlotInfo): string => {
    let p = '';
    for (const pt of slot.cells) {
      p += workingLetters[pt.r][pt.c] || '_';
    }
    return p;
  };

  const getCandidates = (slot: SlotInfo, cap = 60): string[] => {
    const pat = getPattern(slot);
    const pool = byLength.get(slot.length) ?? [];
    const out: string[] = [];
    for (const w of pool) {
      if (usedWords.has(w)) continue;
      if (matchesSlotPattern(w, pat)) {
        out.push(w);
        if (out.length >= cap) break;
      }
    }
    return out;
  };

  let nodes = 0;

  const solve = (remaining: SlotInfo[]): boolean => {
    if (remaining.length === 0) return true;
    if (++nodes > maxNodes) return false;

    let bestIdx = -1;
    let bestCandidates: string[] = [];

    for (let i = 0; i < remaining.length; i++) {
      const slot = remaining[i];
      const pat = getPattern(slot);
      if (!pat.includes('_')) {
        if (usedWords.has(pat)) return false;
        usedWords.add(pat);
        const ok = solve([...remaining.slice(0, i), ...remaining.slice(i + 1)]);
        if (ok) return true;
        usedWords.delete(pat);
        return false;
      }
      const cands = getCandidates(slot, 40);
      if (cands.length === 0) return false;
      if (bestIdx === -1 || cands.length < bestCandidates.length) {
        bestIdx = i;
        bestCandidates = cands;
        if (cands.length === 1) break;
      }
    }

    const chosen = remaining[bestIdx];
    const nextRemaining = [
      ...remaining.slice(0, bestIdx),
      ...remaining.slice(bestIdx + 1),
    ];

    for (const word of bestCandidates) {
      const written: Array<{ r: number; c: number }> = [];
      for (let i = 0; i < chosen.length; i++) {
        const pt = chosen.cells[i];
        if (!workingLetters[pt.r][pt.c]) {
          workingLetters[pt.r][pt.c] = word[i];
          written.push(pt);
        }
      }
      usedWords.add(word);

      let valid = true;
      for (const pt of written) {
        const pair = cellToSlots.get(`${pt.r},${pt.c}`);
        const cross = chosen.direction === 'across' ? pair?.down : pair?.across;
        if (cross && getPattern(cross).includes('_')) {
          if (getCandidates(cross, 1).length === 0) {
            valid = false;
            break;
          }
        }
      }

      if (valid && solve(nextRemaining)) {
        return true;
      }

      usedWords.delete(word);
      for (const pt of written) {
        workingLetters[pt.r][pt.c] = '';
      }
    }

    return false;
  };

  const ok = solve(targetSlots);
  if (!ok) {
    return {
      success: false,
      cells: cloneGrid(cells),
      filledSlots: 0,
      exploredNodes: nodes,
      message: 'Dolum bulunamadı.',
    };
  }

  const nextCells = cloneGrid(cells);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (nextCells[r][c].kind === 'letter' && imageCoverage[r][c] === null) {
        nextCells[r][c].letter = workingLetters[r][c];
      }
    }
  }

  return {
    success: true,
    cells: nextCells,
    filledSlots: targetSlots.length,
    exploredNodes: nodes,
    message: `${targetSlots.length} alan dolduruldu.`,
  };
}

export function getNextCellInSlot(
  row: number,
  col: number,
  direction: Direction,
  rows: number,
  cols: number,
  cells: CellData[][],
  imageCoverage: (string | null)[][],
  step: 1 | -1,
  crossBlocks = false
): { r: number; c: number } | null {
  const dr = direction === 'down' ? step : 0;
  const dc = direction === 'across' ? step : 0;
  let r = row + dr;
  let c = col + dc;

  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    const blocked =
      cells[r][c].kind === 'clue' || imageCoverage[r][c] !== null;
    if (!blocked) {
      return { r, c };
    }
    if (!crossBlocks) return null;
    r += dr;
    c += dc;
  }
  return null;
}
