import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InspectorPanel } from './components/InspectorPanel';
import { InteractiveCrosswordGrid } from './components/InteractiveCrosswordGrid';
import { LeftToolsPanel } from './components/LeftToolsPanel';
import { NewPuzzleModal } from './components/NewPuzzleModal';
import { PrintPreview } from './components/PrintPreview';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TopBar } from './components/TopBar';
import {
  DEFAULT_TURKISH_WORDS,
  PRIMARY_WORD_CLUES,
  mergeWordLists,
} from './data/turkishWordList';
import { fetchWordsFromDb, updateWordScoreInDb } from './utils/api';
import {
  autofillRegion,
  clampImagesToGrid,
  cloneGrid,
  computeCengelLayout,
  computeGridDiagnostics,
  findSlotCandidates,
  getNextCellInSlot,
  pruneEmptyClueCells,
} from './engine/gridAnalysis';
import type {
  CellData,
  Direction,
  GridImageItem,
  GridTool,
  InspectorTab,
  PrintSheetMode,
  PuzzleIssue,
  SlotInfo,
  WordScoreEntry,
  WorkspaceView,
} from './types/crossword';
import {
  exportPuzzleIpuz,
  exportPuzzleJson,
  importPuzzleJson,
} from './utils/exportFormats';
import {
  createNewCengelIssue,
  createStarterIssue,
} from './utils/storage';
import {
  formatRelativeTimeTr,
  sanitizeTurkishWord,
  toTurkishUpper,
} from './utils/turkish';

interface HistorySnapshot {
  rows: number;
  cols: number;
  cells: CellData[][];
  images: GridImageItem[];
  clues: Record<string, string>;
}

export function App() {
  const starterIssue = useMemo(() => createStarterIssue(1), []);
  const [issues, setIssues] = useState<PuzzleIssue[]>([starterIssue]);
  const [activeIssueId, setActiveIssueId] = useState<string>(starterIssue.id);
  const [scoreOverrides, setScoreOverrides] = useState<Record<string, number>>(
    {}
  );
  const [dbWords, setDbWords] = useState<WordScoreEntry[] | null>(null);
  const [dbConnected, setDbConnected] = useState(false);

  const [view, setView] = useState<WorkspaceView>('desk');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('fill');
  const [activeTool, setActiveTool] = useState<GridTool>('letter');
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showNewPuzzle, setShowNewPuzzle] = useState(false);
  const [printMode, setPrintMode] = useState<PrintSheetMode>('both');
  const [minScore, setMinScore] = useState(0);

  const [activeCell, setActiveCell] = useState<{ r: number; c: number } | null>({
    r: 3,
    c: 0,
  });
  const [activeDirection, setActiveDirection] = useState<Direction>('across');
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [stageMaxPx, setStageMaxPx] = useState(640);
  const MIN_ZOOM = 0.7;
  const MAX_ZOOM = 1.6;
  const ZOOM_STEP = 0.15;
  const [gridZoom, setGridZoom] = useState(1);
  const handleZoomOut = useCallback(
    () => setGridZoom((z) => Math.max(MIN_ZOOM, Math.round((z - ZOOM_STEP) * 100) / 100)),
    []
  );
  const handleZoomReset = useCallback(() => setGridZoom(1), []);
  const handleZoomIn = useCallback(
    () => setGridZoom((z) => Math.min(MAX_ZOOM, Math.round((z + ZOOM_STEP) * 100) / 100)),
    []
  );
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const activeIssue = useMemo(
    () => issues.find((i) => i.id === activeIssueId) ?? issues[0],
    [issues, activeIssueId]
  );

  useEffect(() => {
    let cancelled = false;
    void fetchWordsFromDb().then((words) => {
      if (cancelled || !words || words.length === 0) return;
      setDbWords(words);
      setDbConnected(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  useEffect(() => {
    const updateSize = () => {
      const el = stageRef.current;
      if (!el) return;
      if (window.innerWidth <= 900) {
        setStageMaxPx(Math.max(280, el.clientWidth - 8));
      } else {
        const w = el.clientWidth - 28;
        const h = el.clientHeight > 220 ? el.clientHeight - 20 : 620;
        setStageMaxPx(Math.max(360, Math.min(760, w, h)));
      }
    };
    updateSize();
    const obs = new ResizeObserver(updateSize);
    if (stageRef.current) obs.observe(stageRef.current);
    window.addEventListener('resize', updateSize);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [view]);

  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  const excludedSet = useMemo(
    () => new Set(activeIssue.excludedWords.map((w) => sanitizeTurkishWord(w))),
    [activeIssue.excludedWords]
  );

  const baseWordList = dbWords ?? DEFAULT_TURKISH_WORDS;

  const wordList = useMemo(
    () => mergeWordLists(baseWordList, scoreOverrides, excludedSet),
    [baseWordList, scoreOverrides, excludedSet]
  );

  const primaryWordClues = useMemo(() => {
    const map: Record<string, string> = { ...PRIMARY_WORD_CLUES };
    for (const entry of baseWordList) {
      if (entry.source === 'primary' && entry.clue) {
        map[entry.word] = entry.clue;
      }
    }
    return map;
  }, [baseWordList]);

  const primaryWordList = useMemo(
    () => wordList.filter((w) => w.source === 'primary'),
    [wordList]
  );

  const {
    slots,
    cellToSlots,
    clueCellEntries,
    startArrows,
    imageCoverage,
    unhostedSlotIds,
    emptyClueCellKeys,
  } = useMemo(
    () =>
      computeCengelLayout(
        activeIssue.rows,
        activeIssue.cols,
        activeIssue.cells,
        activeIssue.images
      ),
    [activeIssue.rows, activeIssue.cols, activeIssue.cells, activeIssue.images]
  );

  const diagnostics = useMemo(
    () =>
      computeGridDiagnostics(
        activeIssue.rows,
        activeIssue.cols,
        activeIssue.cells,
        imageCoverage,
        slots,
        activeIssue.clues,
        wordList,
        unhostedSlotIds,
        emptyClueCellKeys,
        minScore
      ),
    [
      activeIssue.rows,
      activeIssue.cols,
      activeIssue.cells,
      imageCoverage,
      slots,
      activeIssue.clues,
      wordList,
      unhostedSlotIds,
      emptyClueCellKeys,
      minScore,
    ]
  );

  useEffect(() => {
    if (!import.meta.env.DEV) return;

    const sendSnapshot = () => {
      let totalLetterCells = 0;
      let filledLetterCells = 0;
      const gridLines: string[] = [];

      for (let r = 0; r < activeIssue.rows; r++) {
        const rowTokens: string[] = [];
        for (let c = 0; c < activeIssue.cols; c++) {
          if (imageCoverage[r]?.[c]) {
            rowTokens.push('*');
            continue;
          }
          const cell = activeIssue.cells[r][c];
          if (cell.kind === 'clue') {
            rowTokens.push('#');
            continue;
          }
          totalLetterCells++;
          if (cell.letter) {
            filledLetterCells++;
            rowTokens.push(cell.letter);
          } else {
            rowTokens.push('.');
          }
        }
        gridLines.push(rowTokens.join(' '));
      }

      const fillPct =
        totalLetterCells > 0
          ? Math.round((filledLetterCells / totalLetterCells) * 100)
          : 0;

      const payload = {
        syncedAt: new Date().toISOString(),
        issue: {
          id: activeIssue.id,
          issueNumber: activeIssue.issueNumber,
          title: activeIssue.title,
          rows: activeIssue.rows,
          cols: activeIssue.cols,
          updatedAt: activeIssue.updatedAt,
          clues: activeIssue.clues,
          images: activeIssue.images.map(({ dataUrl, ...rest }) => ({
            ...rest,
            hasDataUrl: Boolean(dataUrl),
          })),
          cells: activeIssue.cells,
        },
        summary: {
          totalSlots: slots.length,
          filledLetterCells,
          totalLetterCells,
          fillPct,
          unhostedCount: unhostedSlotIds.size,
          emptyClueCount: emptyClueCellKeys.size,
        },
        gridLines,
        slots: slots.map((s) => ({
          id: s.id,
          direction: s.direction,
          row: s.row,
          col: s.col,
          length: s.length,
          pattern: s.pattern,
          isComplete: s.isComplete,
          hosted: !unhostedSlotIds.has(s.id),
          clue: activeIssue.clues[s.id] ?? '',
        })),
      };

      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {
        // dev sync unavailable
      });
    };

    const timer = window.setTimeout(sendSnapshot, 200);
    const onFocus = () => sendSnapshot();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sendSnapshot();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeIssue, slots, imageCoverage, unhostedSlotIds, emptyClueCellKeys]);

  const activeSlot = useMemo(() => {
    if (!activeCell) return null;
    const pair = cellToSlots.get(`${activeCell.r},${activeCell.c}`);
    return activeDirection === 'across'
      ? pair?.across ?? pair?.down ?? null
      : pair?.down ?? pair?.across ?? null;
  }, [activeCell, activeDirection, cellToSlots]);

  const mutateIssue = useCallback(
    (updater: (issue: PuzzleIssue) => PuzzleIssue, recordHistory = false) => {
      if (recordHistory) {
        setUndoStack((prev) => [
          ...prev.slice(-39),
          {
            rows: activeIssue.rows,
            cols: activeIssue.cols,
            cells: cloneGrid(activeIssue.cells),
            images: activeIssue.images.map((i) => ({ ...i })),
            clues: { ...activeIssue.clues },
          },
        ]);
        setRedoStack([]);
      }
      setIssues((prev) =>
        prev.map((item) =>
          item.id === activeIssue.id
            ? { ...updater(item), updatedAt: Date.now() }
            : item
        )
      );
    },
    [activeIssue]
  );

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let cancelled = false;
    let inFlight = false;

    const pollPatch = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const res = await fetch('/api/patch', { cache: 'no-store' });
        if (res.status !== 200) return;
        const patch = (await res.json()) as {
          cells?: CellData[][];
          clues?: Record<string, string>;
          removeClueKeys?: string[];
        };
        if (
          !patch ||
          !Array.isArray(patch.cells) ||
          patch.cells.length !== activeIssue.rows ||
          !patch.cells.every(
            (row) => Array.isArray(row) && row.length === activeIssue.cols
          )
        ) {
          return;
        }
        await fetch('/api/patch', { method: 'DELETE' }).catch(() => {});
        if (cancelled) return;
        mutateIssue((issue) => {
          const nextClues: Record<string, string> = { ...issue.clues };
          if (Array.isArray(patch.removeClueKeys)) {
            for (const key of patch.removeClueKeys) {
              delete nextClues[key];
            }
          }
          if (patch.clues && typeof patch.clues === 'object') {
            Object.assign(nextClues, patch.clues);
          }
          return {
            ...issue,
            cells: patch.cells!,
            clues: nextClues,
            updatedAt: Date.now(),
          };
        }, true);
        setStatusMessage('Bulmaca canlı güncellendi.');
      } catch {
        // dev patch endpoint unavailable
      } finally {
        inFlight = false;
      }
    };

    void pollPatch();
    const timer = window.setInterval(() => {
      void pollPatch();
    }, 1500);
    const onFocus = () => {
      void pollPatch();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [activeIssue.rows, activeIssue.cols, mutateIssue]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const snap = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [
      ...prev.slice(-39),
      {
        rows: activeIssue.rows,
        cols: activeIssue.cols,
        cells: cloneGrid(activeIssue.cells),
        images: activeIssue.images.map((i) => ({ ...i })),
        clues: { ...activeIssue.clues },
      },
    ]);
    mutateIssue((issue) => ({
      ...issue,
      rows: snap.rows,
      cols: snap.cols,
      cells: cloneGrid(snap.cells),
      images: snap.images.map((i) => ({ ...i })),
      clues: { ...snap.clues },
    }));
  }, [undoStack, activeIssue, mutateIssue]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const snap = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [
      ...prev.slice(-39),
      {
        rows: activeIssue.rows,
        cols: activeIssue.cols,
        cells: cloneGrid(activeIssue.cells),
        images: activeIssue.images.map((i) => ({ ...i })),
        clues: { ...activeIssue.clues },
      },
    ]);
    mutateIssue((issue) => ({
      ...issue,
      rows: snap.rows,
      cols: snap.cols,
      cells: cloneGrid(snap.cells),
      images: snap.images.map((i) => ({ ...i })),
      clues: { ...snap.clues },
    }));
  }, [redoStack, activeIssue, mutateIssue]);

  const toggleClueCellAt = useCallback(
    (r: number, c: number) => {
      if (imageCoverage[r]?.[c] !== null) return;
      const nextIsClue = activeIssue.cells[r][c].kind !== 'clue';
      const candidateCells = cloneGrid(activeIssue.cells);
      candidateCells[r][c].kind = nextIsClue ? 'clue' : 'letter';
      if (nextIsClue) candidateCells[r][c].letter = '';

      if (nextIsClue) {
        const nextLayout = computeCengelLayout(
          activeIssue.rows,
          activeIssue.cols,
          candidateCells,
          activeIssue.images
        );
        if (nextLayout.emptyClueCellKeys.size > 0) {
          setStatusMessage('İpucusuz boş kutu eklenemez.');
          return;
        }
        mutateIssue((issue) => ({ ...issue, cells: candidateCells }), true);
      } else {
        const pruned = pruneEmptyClueCells(
          activeIssue.rows,
          activeIssue.cols,
          candidateCells,
          activeIssue.images
        );
        mutateIssue((issue) => ({ ...issue, cells: pruned }), true);
      }
    },
    [activeIssue, imageCoverage, mutateIssue]
  );

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (activeCell && activeCell.r === r && activeCell.c === c) {
        setActiveDirection((prev) => (prev === 'across' ? 'down' : 'across'));
      } else {
        setActiveCell({ r, c });
      }
    },
    [activeCell]
  );

  const handleSelectSlot = useCallback((slot: SlotInfo) => {
    setActiveCell({ r: slot.row, c: slot.col });
    setActiveDirection(slot.direction);
  }, []);

  const handleUpdateClue = useCallback(
    (slotId: string, clue: string) => {
      mutateIssue((issue) => ({
        ...issue,
        clues: { ...issue.clues, [slotId]: clue },
      }));
    },
    [mutateIssue]
  );

  const handleFillSlot = useCallback(
    (slotId: string, word: string) => {
      const slot = slots.find((s) => s.id === slotId);
      if (!slot || word.length !== slot.length) return;
      mutateIssue((issue) => {
        const nextCells = cloneGrid(issue.cells);
        for (let i = 0; i < slot.length; i++) {
          const pt = slot.cells[i];
          nextCells[pt.r][pt.c].letter = word[i];
        }
        const defaultClue = primaryWordClues[word];
        const nextClues =
          !issue.clues[slotId]?.trim() && defaultClue
            ? { ...issue.clues, [slotId]: defaultClue }
            : issue.clues;
        return { ...issue, cells: nextCells, clues: nextClues };
      }, true);
    },
    [slots, primaryWordClues, mutateIssue]
  );

  const handleAutofill = useCallback(
    (scope: 'region' | 'all') => {
      const result = autofillRegion(
        activeIssue.rows,
        activeIssue.cols,
        activeIssue.cells,
        activeIssue.images,
        activeSlot?.id ?? null,
        primaryWordList,
        minScore,
        scope
      );
      if (result.success) {
        mutateIssue((issue) => {
          const nextLayout = computeCengelLayout(
            issue.rows,
            issue.cols,
            result.cells,
            issue.images
          );
          const nextClues = { ...issue.clues };
          for (const slot of nextLayout.slots) {
            if (slot.isComplete && !nextClues[slot.id]?.trim()) {
              const defaultClue = primaryWordClues[slot.pattern];
              if (defaultClue) {
                nextClues[slot.id] = defaultClue;
              }
            }
          }
          return { ...issue, cells: result.cells, clues: nextClues };
        }, true);
      }
      setStatusMessage(result.message);
    },
    [activeIssue, activeSlot, primaryWordList, primaryWordClues, minScore, mutateIssue]
  );

  const handleAcceptForced = useCallback(
    (slotOnly: boolean) => {
      const entries = Object.entries(diagnostics.forcedLetters);
      if (entries.length === 0) return;
      const allowedKeys =
        slotOnly && activeSlot
          ? new Set(activeSlot.cells.map((pt) => `${pt.r},${pt.c}`))
          : null;
      mutateIssue((issue) => {
        const nextCells = cloneGrid(issue.cells);
        for (const [k, ch] of entries) {
          if (allowedKeys && !allowedKeys.has(k)) continue;
          const [rs, cs] = k.split(',');
          const r = Number(rs);
          const c = Number(cs);
          if (!nextCells[r][c].letter && nextCells[r][c].kind === 'letter') {
            nextCells[r][c].letter = ch;
          }
        }
        return { ...issue, cells: nextCells };
      }, true);
    },
    [diagnostics.forcedLetters, activeSlot, mutateIssue]
  );

  const handleMobileCharInput = useCallback(
    (rawChars: string) => {
      if (!activeCell) return;
      const chars = sanitizeTurkishWord(toTurkishUpper(rawChars));
      if (!chars) return;

      const positions: { r: number; c: number; ch: string }[] = [];
      let curR = activeCell.r;
      let curC = activeCell.c;
      let lastPos = activeCell;

      for (let i = 0; i < chars.length; i++) {
        if (
          activeIssue.cells[curR]?.[curC]?.kind !== 'letter' ||
          imageCoverage[curR]?.[curC] !== null
        ) {
          break;
        }
        positions.push({ r: curR, c: curC, ch: chars[i] });
        lastPos = { r: curR, c: curC };
        const next = getNextCellInSlot(
          curR,
          curC,
          activeDirection,
          activeIssue.rows,
          activeIssue.cols,
          activeIssue.cells,
          imageCoverage,
          1,
          false
        );
        if (!next) break;
        curR = next.r;
        curC = next.c;
        lastPos = next;
      }

      if (positions.length === 0) return;
      mutateIssue((issue) => {
        const nextCells = cloneGrid(issue.cells);
        for (const p of positions) {
          nextCells[p.r][p.c].letter = p.ch;
        }
        return { ...issue, cells: nextCells };
      }, true);
      setActiveCell(lastPos);
    },
    [activeCell, activeDirection, activeIssue, imageCoverage, mutateIssue]
  );

  const handleMobileBackspace = useCallback(
    (moveBackIfEmpty = true) => {
      if (!activeCell) return;
      const { r, c } = activeCell;
      const cell = activeIssue.cells[r][c];
      if (cell.kind !== 'letter') return;
      if (cell.letter) {
        mutateIssue((issue) => {
          const nextCells = cloneGrid(issue.cells);
          nextCells[r][c].letter = '';
          return { ...issue, cells: nextCells };
        }, true);
      } else if (moveBackIfEmpty) {
        const prev = getNextCellInSlot(
          r,
          c,
          activeDirection,
          activeIssue.rows,
          activeIssue.cols,
          activeIssue.cells,
          imageCoverage,
          -1,
          false
        );
        if (prev) {
          setActiveCell(prev);
          mutateIssue((issue) => {
            const nextCells = cloneGrid(issue.cells);
            nextCells[prev.r][prev.c].letter = '';
            return { ...issue, cells: nextCells };
          }, true);
        }
      }
    },
    [activeCell, activeDirection, activeIssue, imageCoverage, mutateIssue]
  );

  const handleGridKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleAutofill('region');
        return;
      }

      if (!activeCell) return;
      const { r, c } = activeCell;

      if (e.key === ' ' || ((e.ctrlKey || e.metaKey) && e.code === 'Space')) {
        e.preventDefault();
        setActiveDirection((prev) => (prev === 'across' ? 'down' : 'across'));
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        if (slots.length === 0) return;
        const curIdx = activeSlot ? slots.findIndex((s) => s.id === activeSlot.id) : -1;
        const delta = e.shiftKey ? -1 : 1;
        const nextSlot = slots[(curIdx + delta + slots.length) % slots.length];
        setActiveCell({ r: nextSlot.row, c: nextSlot.col });
        setActiveDirection(nextSlot.direction);
        return;
      }
      if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        handleAcceptForced(true);
        return;
      }
      if (e.key === '.') {
        e.preventDefault();
        toggleClueCellAt(r, c);
        return;
      }

      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp'
      ) {
        e.preventDefault();
        const dir: Direction =
          e.key === 'ArrowRight' || e.key === 'ArrowLeft' ? 'across' : 'down';
        const step: 1 | -1 =
          e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        const next = getNextCellInSlot(
          r,
          c,
          dir,
          activeIssue.rows,
          activeIssue.cols,
          activeIssue.cells,
          imageCoverage,
          step,
          e.ctrlKey || e.metaKey
        );
        if (next) {
          setActiveCell(next);
          setActiveDirection(dir);
        } else {
          setActiveDirection(dir);
        }
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleMobileBackspace(e.key === 'Backspace');
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const ch = sanitizeTurkishWord(toTurkishUpper(e.key));
        if (
          ch.length === 1 &&
          activeIssue.cells[r][c].kind === 'letter' &&
          imageCoverage[r][c] === null
        ) {
          e.preventDefault();
          handleMobileCharInput(ch);
        }
      }
    },
    [
      activeCell,
      activeIssue,
      activeSlot,
      imageCoverage,
      slots,
      handleUndo,
      handleRedo,
      handleAutofill,
      handleAcceptForced,
      handleMobileBackspace,
      handleMobileCharInput,
      toggleClueCellAt,
    ]
  );

  const handleAddImage = (img: Omit<GridImageItem, 'id'>) => {
    const id = `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    mutateIssue((issue) => {
      const clamped = clampImagesToGrid([{ ...img, id }], issue.rows, issue.cols)[0];
      const nextImages = [...issue.images, clamped];
      const nextCells = pruneEmptyClueCells(
        issue.rows,
        issue.cols,
        issue.cells,
        nextImages
      );
      return { ...issue, images: nextImages, cells: nextCells };
    }, true);
    setSelectedImageId(id);
    setInspectorTab('image');
  };

  const handleUpdateImage = (id: string, patch: Partial<GridImageItem>) => {
    mutateIssue((issue) => {
      const updated = issue.images.map((img) =>
        img.id === id ? { ...img, ...patch } : img
      );
      const nextImages = clampImagesToGrid(updated, issue.rows, issue.cols);
      const nextCells = pruneEmptyClueCells(
        issue.rows,
        issue.cols,
        issue.cells,
        nextImages
      );
      return { ...issue, images: nextImages, cells: nextCells };
    }, true);
  };

  const handleGetContextCandidates = (r: number, c: number) => {
    const pair = cellToSlots.get(`${r},${c}`);
    const used = new Set<string>();
    for (const s of slots) {
      if (s.isComplete) used.add(s.pattern);
    }
    return {
      acrossSlot: pair?.across,
      acrossCandidates: pair?.across
        ? findSlotCandidates(pair.across.pattern, wordList, used, minScore, 8)
        : [],
      downSlot: pair?.down,
      downCandidates: pair?.down
        ? findSlotCandidates(pair.down.pattern, wordList, used, minScore, 8)
        : [],
    };
  };

  const handleCreateNewPuzzle = (opts: {
    title: string;
    rows: number;
    cols: number;
    useTemplate: boolean;
  }) => {
    const maxNum = issues.reduce((m, i) => Math.max(m, i.issueNumber), 0);
    const created = createNewCengelIssue({
      issueNumber: maxNum + 1,
      ...opts,
    });
    setIssues((prev) => [created, ...prev]);
    setActiveIssueId(created.id);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedImageId(null);
    setActiveTool('letter');
    setView('desk');
    // Focus first letter cell
    for (let r = 0; r < created.rows; r++) {
      let found = false;
      for (let c = 0; c < created.cols; c++) {
        if (created.cells[r][c].kind === 'letter') {
          setActiveCell({ r, c });
          found = true;
          break;
        }
      }
      if (found) break;
    }
  };

  const handleImportJson = async (file: File) => {
    try {
      const imported = await importPuzzleJson(file);
      const mergedImages = imported.images.map((img, idx) =>
        !img.dataUrl && activeIssue.images[idx]?.dataUrl
          ? { ...img, dataUrl: activeIssue.images[idx].dataUrl }
          : img
      );
      const prunedCells = pruneEmptyClueCells(
        imported.rows,
        imported.cols,
        imported.cells,
        mergedImages
      );
      if (
        imported.title === activeIssue.title &&
        imported.issueNumber === activeIssue.issueNumber
      ) {
        mutateIssue(
          (issue) => ({
            ...issue,
            rows: imported.rows,
            cols: imported.cols,
            cells: prunedCells,
            images: mergedImages,
            clues: imported.clues,
            excludedWords: imported.excludedWords,
          }),
          true
        );
        setSelectedImageId(null);
        setView('desk');
        setStatusMessage('Bulmaca güncellendi.');
      } else {
        const unique: PuzzleIssue = {
          ...imported,
          id: `issue-${Date.now()}`,
          cells: prunedCells,
          images: mergedImages,
        };
        setIssues((prev) => [unique, ...prev]);
        setActiveIssueId(unique.id);
        setUndoStack([]);
        setRedoStack([]);
        setView('desk');
      }
    } catch {
      setStatusMessage('Dosya okunamadı.');
    }
  };

  const handlePrint = () => {
    if (view !== 'print') {
      setView('print');
      window.setTimeout(() => window.print(), 180);
    } else {
      window.print();
    }
  };

  const forcedCount = Object.keys(diagnostics.forcedLetters).length;

  return (
    <div className="app-shell">
      <div className="no-print">
        <TopBar
          activeIssue={activeIssue}
          issues={issues}
          view={view}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onViewChange={setView}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenNewPuzzle={() => setShowNewPuzzle(true)}
          onSwitchIssue={(id) => {
            setActiveIssueId(id);
            setUndoStack([]);
            setRedoStack([]);
            setSelectedImageId(null);
          }}
          onDeleteIssue={(id) => {
            if (issues.length <= 1) return;
            const rest = issues.filter((i) => i.id !== id);
            setIssues(rest);
            if (activeIssueId === id) setActiveIssueId(rest[0].id);
          }}
          onOpenShortcuts={() => setShowShortcuts(true)}
          onExportJson={() => exportPuzzleJson(activeIssue)}
          onExportIpuz={() => exportPuzzleIpuz(activeIssue, slots)}
          onImportJson={handleImportJson}
          onPrint={handlePrint}
        />
      </div>

      {view === 'desk' ? (
        <div className="studio-layout">
          <LeftToolsPanel
            activeTool={activeTool}
            forcedCount={forcedCount}
            onToolChange={setActiveTool}
            onAcceptAllForced={() => handleAcceptForced(false)}
            onClearLetters={() => {
              mutateIssue((issue) => {
                const nextCells = cloneGrid(issue.cells);
                for (let r = 0; r < issue.rows; r++) {
                  for (let c = 0; c < issue.cols; c++) {
                    nextCells[r][c].letter = '';
                  }
                }
                return { ...issue, cells: nextCells };
              }, true);
            }}
            onClearClueBoxes={() => {
              mutateIssue((issue) => {
                const nextCells = cloneGrid(issue.cells);
                for (let r = 0; r < issue.rows; r++) {
                  for (let c = 0; c < issue.cols; c++) {
                    nextCells[r][c].kind = 'letter';
                  }
                }
                return { ...issue, cells: nextCells, clues: {} };
              }, true);
            }}
            onClearClues={() => {
              mutateIssue((issue) => ({ ...issue, clues: {} }), true);
            }}
          />

          <main className="studio-main">
            <div className="canvas-header">
              <div className="title-edit-wrap">
                <input
                  type="text"
                  className="canvas-title-input"
                  aria-label="Başlık"
                  value={activeIssue.title}
                  onChange={(e) =>
                    mutateIssue((issue) => ({ ...issue, title: e.target.value }))
                  }
                />
                <span className="canvas-dimensions">
                  {activeIssue.cols}×{activeIssue.rows} ·{' '}
                  {diagnostics.summary.totalWords} madde · %
                  {diagnostics.summary.fillPct}
                </span>
              </div>
              <div className="canvas-header-right">
                <div
                  className="canvas-zoom-controls hide-mobile"
                  role="group"
                  aria-label="Yakınlaştırma"
                >
                  <button
                    type="button"
                    className="canvas-zoom-btn"
                    aria-label="Uzaklaştır"
                    title="Uzaklaştır"
                    disabled={gridZoom <= MIN_ZOOM}
                    onClick={handleZoomOut}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    className="canvas-zoom-readout"
                    aria-label="Yakınlaştırmayı sıfırla"
                    title="Sıfırla (%100)"
                    onClick={handleZoomReset}
                  >
                    %{Math.round(gridZoom * 100)}
                  </button>
                  <button
                    type="button"
                    className="canvas-zoom-btn"
                    aria-label="Yakınlaştır"
                    title="Yakınlaştır"
                    disabled={gridZoom >= MAX_ZOOM}
                    onClick={handleZoomIn}
                  >
                    +
                  </button>
                </div>
                <div className="legend-inline">
                  <span className="legend-dot is-amber">≤10</span>
                  <span className="legend-dot is-crimson">0</span>
                </div>
              </div>
            </div>

            <div className="mobile-tool-strip" role="toolbar" aria-label="Hızlı araçlar">
              <div className="mobile-tool-group">
                <button
                  type="button"
                  className={`mobile-tool-btn ${activeTool === 'letter' ? 'is-active' : ''}`}
                  aria-pressed={activeTool === 'letter'}
                  onClick={() => setActiveTool('letter')}
                >
                  Harf
                </button>
                <button
                  type="button"
                  className={`mobile-tool-btn ${activeTool === 'clue' ? 'is-active' : ''}`}
                  aria-pressed={activeTool === 'clue'}
                  onClick={() => setActiveTool('clue')}
                >
                  İpucu
                </button>
                <button
                  type="button"
                  className="mobile-tool-btn"
                  onClick={() =>
                    setActiveDirection((prev) =>
                      prev === 'across' ? 'down' : 'across'
                    )
                  }
                  aria-label="Yön değiştir"
                >
                  {activeDirection === 'across' ? 'Yatay' : 'Dikey'}
                </button>
                <button
                  type="button"
                  className="mobile-tool-btn"
                  onClick={() => handleMobileBackspace(true)}
                  disabled={!activeCell}
                  aria-label="Sil"
                >
                  Sil
                </button>
              </div>
              <div className="mobile-zoom-group" aria-label="Yakınlaştırma">
                <button
                  type="button"
                  className="mobile-tool-btn mobile-zoom-btn"
                  aria-label="Uzaklaştır"
                  disabled={gridZoom <= MIN_ZOOM}
                  onClick={handleZoomOut}
                >
                  −
                </button>
                <button
                  type="button"
                  className="mobile-tool-btn mobile-zoom-readout"
                  aria-label="Yakınlaştırmayı sıfırla"
                  onClick={handleZoomReset}
                >
                  %{Math.round(gridZoom * 100)}
                </button>
                <button
                  type="button"
                  className="mobile-tool-btn mobile-zoom-btn"
                  aria-label="Yakınlaştır"
                  disabled={gridZoom >= MAX_ZOOM}
                  onClick={handleZoomIn}
                >
                  +
                </button>
              </div>
            </div>

            <div ref={stageRef} className="workspace-stage">
              <InteractiveCrosswordGrid
                rows={activeIssue.rows}
                cols={activeIssue.cols}
                cells={activeIssue.cells}
                clueCellEntries={clueCellEntries}
                startArrows={startArrows}
                clues={activeIssue.clues}
                images={activeIssue.images}
                imageCoverage={imageCoverage}
                slots={slots}
                cellToSlots={cellToSlots}
                diagnostics={diagnostics}
                activeCell={activeCell}
                activeSlotId={activeSlot?.id ?? null}
                activeDirection={activeDirection}
                activeTool={activeTool}
                selectedImageId={selectedImageId}
                maxGridPx={stageMaxPx}
                zoomScale={gridZoom}
                onCellClick={handleCellClick}
                onToggleClueCell={toggleClueCellAt}
                onSelectSlot={handleSelectSlot}
                onUpdateClue={handleUpdateClue}
                onKeyDown={handleGridKeyDown}
                onCharInput={handleMobileCharInput}
                onBackspace={() => handleMobileBackspace(true)}
                onSelectImage={setSelectedImageId}
                onUpdateImageRect={(id, rect) => handleUpdateImage(id, rect)}
                onGetContextCandidates={handleGetContextCandidates}
                onFillSlot={handleFillSlot}
              />
            </div>

            {activeSlot && (
              <div className="active-clue-bar">
                <div className="active-clue-meta">
                  <strong>
                    {activeSlot.direction === 'across' ? 'Yatay' : 'Dikey'}
                  </strong>
                  <span>
                    {activeSlot.pattern} ·{' '}
                    {diagnostics.slotCandidateCounts[activeSlot.id] ?? 0} aday
                  </span>
                </div>
                <input
                  type="text"
                  className="line-input active-clue-input"
                  value={activeIssue.clues[activeSlot.id] ?? ''}
                  placeholder="İpucu"
                  onChange={(e) => handleUpdateClue(activeSlot.id, e.target.value)}
                />
              </div>
            )}
          </main>

          <InspectorPanel
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            issue={activeIssue}
            slots={slots}
            activeSlot={activeSlot}
            diagnostics={diagnostics}
            wordList={wordList}
            minScore={minScore}
            onMinScoreChange={setMinScore}
            selectedImageId={selectedImageId}
            onSelectImage={setSelectedImageId}
            onFillSlot={handleFillSlot}
            onAutofill={handleAutofill}
            onFocusSlot={(slot: SlotInfo) => {
              handleSelectSlot(slot);
              setSelectedImageId(null);
            }}
            onUpdateClue={handleUpdateClue}
            onUpdateWordScore={(word, score) => {
              setScoreOverrides((prev) => ({ ...prev, [word]: score }));
              if (dbConnected) {
                setDbWords((prev) =>
                  prev
                    ? prev.map((w) => (w.word === word ? { ...w, score } : w))
                    : prev
                );
                void updateWordScoreInDb(word, score);
              }
            }}
            onExcludeWord={(word) => {
              mutateIssue((issue) => ({
                ...issue,
                excludedWords: Array.from(new Set([...issue.excludedWords, word])),
              }));
            }}
            onRestoreExcludedWord={(word) => {
              mutateIssue((issue) => ({
                ...issue,
                excludedWords: issue.excludedWords.filter((w) => w !== word),
              }));
            }}
            onAddImage={handleAddImage}
            onUpdateImage={handleUpdateImage}
            onRemoveImage={(id) => {
              mutateIssue(
                (issue) => ({
                  ...issue,
                  images: issue.images.filter((i) => i.id !== id),
                }),
                true
              );
              if (selectedImageId === id) setSelectedImageId(null);
            }}
          />
        </div>
      ) : (
        <PrintPreview
          issue={activeIssue}
          wordList={wordList}
          sheetMode={printMode}
          onSheetModeChange={setPrintMode}
          onPrint={handlePrint}
        />
      )}

      <footer className="statusbar no-print" role="status" aria-live="polite">
        <span>{statusMessage ?? ''}</span>
        <span>{formatRelativeTimeTr(activeIssue.updatedAt)}</span>
      </footer>

      <NewPuzzleModal
        open={showNewPuzzle}
        defaultRows={activeIssue.rows}
        defaultCols={activeIssue.cols}
        onClose={() => setShowNewPuzzle(false)}
        onCreate={handleCreateNewPuzzle}
      />
      <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </div>
  );
}

export default App;
