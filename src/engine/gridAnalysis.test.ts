import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TURKISH_WORDS,
  PRIMARY_WORDS,
  TDK_FALLBACK_WORDS,
  searchDictionary,
} from '../data/turkishWordList';
import {
  autofillRegion,
  clampImagesToGrid,
  computeCengelLayout,
  createCengelTemplateGrid,
  createEmptyGrid,
  findTieredSlotCandidates,
  pruneEmptyClueCells,
} from './gridAnalysis';
import type { GridImageItem } from '../types/crossword';
import { createStarterIssue } from '../utils/storage';
import { toTurkishUpper } from '../utils/turkish';

describe('two-tier dictionary & çengel bulmaca engine', () => {
  it('normalizes Turkish case deterministically', () => {
    expect(toTurkishUpper('istanbul')).toBe('İSTANBUL');
    expect(toTurkishUpper('ısparta')).toBe('ISPARTA');
    expect(toTurkishUpper('çğöşü')).toBe('ÇĞÖŞÜ');
  });

  it('loads primary words exclusively from kelimeler.txt and TDK fallback with zero duplicates', () => {
    expect(PRIMARY_WORDS.length).toBe(89);
    expect(TDK_FALLBACK_WORDS.length).toBeGreaterThanOrEqual(5000);

    const primarySet = new Set(PRIMARY_WORDS.map((w) => w.word));
    expect(primarySet.has('OKTAYSİNANOĞLU')).toBe(true);
    expect(primarySet.has('KALEM')).toBe(true);
    expect(primarySet.has('ELMAS')).toBe(true);

    const oktay = PRIMARY_WORDS.find((w) => w.word === 'OKTAYSİNANOĞLU');
    expect(oktay?.clue).toBe('Görseldeki Kimyager');

    for (const item of TDK_FALLBACK_WORDS) {
      expect(item.source).toBe('tdk');
      expect(primarySet.has(item.word)).toBe(false);
    }

    const fallbackSet = new Set(TDK_FALLBACK_WORDS.map((w) => w.word));
    expect(fallbackSet.has('KİTAP')).toBe(true);
    expect(fallbackSet.has('DENİZ')).toBe(true);
    expect(fallbackSet.has('GÜNEŞ')).toBe(true);
  });

  it('prioritizes kelimeler.txt over TDK fallback in candidate lookup', () => {
    const tiered = findTieredSlotCandidates(
      'K_L_M',
      DEFAULT_TURKISH_WORDS,
      new Set(),
      0,
      20
    );
    expect(tiered.primary.some((w) => w.word === 'KALEM')).toBe(true);
    expect(tiered.fallback.every((w) => w.source === 'tdk')).toBe(true);

    const tdkOnly = findTieredSlotCandidates(
      'K_T_P',
      DEFAULT_TURKISH_WORDS,
      new Set(),
      0,
      20
    );
    expect(tdkOnly.primary.length).toBe(0);
    expect(tdkOnly.fallback.some((w) => w.word === 'KİTAP')).toBe(true);
  });

  it('computes starter çengel layout with valid arrows, split clue cells, zero unhosted slots, and zero empty clue boxes', () => {
    const starter = createStarterIssue(1);
    const layout = computeCengelLayout(
      starter.rows,
      starter.cols,
      starter.cells,
      starter.images
    );

    expect(layout.unhostedSlotIds.size).toBe(0);
    expect(layout.emptyClueCellKeys.size).toBe(0);

    const kalem = layout.slots.find((s) => s.id === '3,0-across');
    expect(kalem?.pattern).toBe('KALEM');
    expect(kalem?.arrow).toBe('down-right');
    expect(kalem?.clueCell).toEqual({ r: 2, c: 0 });

    const neptun = layout.slots.find((s) => s.id === '2,3-across');
    expect(neptun?.pattern).toBe('NEPTÜN');
    expect(neptun?.arrow).toBe('right');
    expect(neptun?.clueCell).toEqual({ r: 2, c: 2 });

    const lale = layout.slots.find((s) => s.id === '3,2-down');
    expect(lale?.pattern).toBe('LALE');
    expect(lale?.arrow).toBe('down');
    expect(lale?.clueCell).toEqual({ r: 2, c: 2 });

    const split22 = layout.clueCellEntries.get('2,2');
    expect(split22?.length).toBe(2);
    expect(split22?.[0].position).toBe('top');
    expect(split22?.[0].arrow).toBe('right');
    expect(split22?.[1].position).toBe('bottom');
    expect(split22?.[1].arrow).toBe('down');
  });

  it('orders split clue box entries so top-exiting arrows stay on top and bottom-exiting stay on bottom', () => {
    // (1,0)-across has no clue above so it uses (2,0) via up-right; (3,0)-across uses (2,0) via down-right
    const grid = createEmptyGrid(5, 5);
    grid[2][0].kind = 'clue';
    const layout = computeCengelLayout(5, 5, grid, []);
    const entries20 = layout.clueCellEntries.get('2,0');
    expect(entries20?.some((e) => e.arrow === 'up-right')).toBe(true);
    expect(entries20?.[0].arrow).toBe('up-right');
    expect(entries20?.[0].position).toBe('top');

    // (2,0) hosting (1,0)-across (up-right) and (2,1)-across (right)
    const grid2 = createEmptyGrid(5, 5);
    grid2[2][0].kind = 'clue';
    grid2[3][0].kind = 'clue';
    const layout2 = computeCengelLayout(5, 5, grid2, []);
    const entries20b = layout2.clueCellEntries.get('2,0');
    expect(entries20b?.length).toBe(2);
    expect(entries20b?.[0].arrow).toBe('up-right');
    expect(entries20b?.[0].position).toBe('top');
    expect(entries20b?.[1].arrow).toBe('right');
    expect(entries20b?.[1].position).toBe('bottom');
  });

  it('creates çengel templates without isolated single-letter cells, empty clue boxes, or unhosted slots', () => {
    for (const [rows, cols] of [
      [9, 9],
      [11, 11],
      [13, 13],
      [14, 14],
    ] as const) {
      const grid = createCengelTemplateGrid(rows, cols);
      expect(grid.length).toBe(rows);
      expect(grid[0].length).toBe(cols);
      const layout = computeCengelLayout(rows, cols, grid, []);
      expect(layout.emptyClueCellKeys.size).toBe(0);
      expect(layout.unhostedSlotIds.size).toBe(0);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (grid[r][c].kind === 'clue') continue;
          const walled =
            (r === 0 || grid[r - 1][c].kind === 'clue') &&
            (r === rows - 1 || grid[r + 1][c].kind === 'clue') &&
            (c === 0 || grid[r][c - 1].kind === 'clue') &&
            (c === cols - 1 || grid[r][c + 1].kind === 'clue');
          expect(walled).toBe(false);
        }
      }
    }
  });

  it('prunes stranded empty clue cells cleanly', () => {
    const grid = createEmptyGrid(5, 5);
    grid[0][0].kind = 'clue';
    grid[0][1].kind = 'clue';
    grid[1][0].kind = 'clue';
    // (0,0) is completely boxed in by clue cells and hosts 0 slots
    const before = computeCengelLayout(5, 5, grid, []);
    expect(before.emptyClueCellKeys.has('0,0')).toBe(true);

    const pruned = pruneEmptyClueCells(5, 5, grid, []);
    const after = computeCengelLayout(5, 5, pruned, []);
    expect(after.emptyClueCellKeys.size).toBe(0);
  });

  it('supports arbitrary-size embedded images that break slots cleanly', () => {
    const grid = createEmptyGrid(7, 7);
    grid[0][0].kind = 'clue';
    const images: GridImageItem[] = [
      {
        id: 'img-a',
        sourceId: 'custom-1',
        dataUrl: 'data:image/png;base64,AA==',
        row: 2,
        col: 1,
        width: 3,
        height: 2,
      },
    ];

    const clamped = clampImagesToGrid(
      [{ ...images[0], row: 6, col: 6, width: 10, height: 10 }],
      7,
      7
    );
    expect(clamped[0].width).toBe(7);
    expect(clamped[0].height).toBe(7);
    expect(clamped[0].row).toBe(0);
    expect(clamped[0].col).toBe(0);

    const { slots, imageCoverage } = computeCengelLayout(7, 7, grid, images);
    expect(imageCoverage[2][1]).toBe('img-a');
    expect(imageCoverage[3][3]).toBe('img-a');

    for (const s of slots) {
      for (const pt of s.cells) {
        expect(imageCoverage[pt.r][pt.c]).toBeNull();
      }
    }
  });

  it('auto-fills a 4x4 çengel grid when matching dictionary words exist', () => {
    const grid = createEmptyGrid(4, 4);
    grid[0][0].kind = 'clue';
    grid[1][0].letter = 'A';
    grid[1][1].letter = 'O';
    grid[1][2].letter = 'R';
    grid[1][3].letter = 'T';

    const res = autofillRegion(
      4,
      4,
      grid,
      [],
      null,
      DEFAULT_TURKISH_WORDS,
      45,
      'all',
      8000
    );
    expect(res.success).toBe(true);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (res.cells[r][c].kind === 'letter') {
          expect(res.cells[r][c].letter.length).toBe(1);
        }
      }
    }
  });

  it('supports wildcard and regex search on both lists', () => {
    const res = searchDictionary(PRIMARY_WORDS, 'K_L_M', 0, 20);
    expect(res.some((w) => w.word === 'KALEM')).toBe(true);
    const regexRes = searchDictionary(TDK_FALLBACK_WORDS, '/^KİTAP$/', 0, 10);
    expect(regexRes.length).toBe(1);
    expect(regexRes[0].word).toBe('KİTAP');
  });

  it('spills a third slot to an available adjacent clue cell instead of leaving it empty', () => {
    const grid = createEmptyGrid(7, 3);
    grid[0][0].kind = 'clue';
    grid[0][2].kind = 'clue';
    grid[1][0].kind = 'clue';
    grid[4][0].kind = 'clue';
    grid[6][0].kind = 'clue';

    const layout = computeCengelLayout(7, 3, grid, []);
    const s5 = layout.slots.find((s) => s.id === '5,0-across');
    expect(s5?.clueCell).toEqual({ r: 6, c: 0 });
    expect(s5?.arrow).toBe('up-right');
    expect(layout.emptyClueCellKeys.has('6,0')).toBe(false);
    expect(layout.clueCellEntries.get('4,0')?.length).toBe(2);
    expect(layout.unhostedSlotIds.size).toBe(0);
    expect(layout.emptyClueCellKeys.size).toBe(0);
  });
});
