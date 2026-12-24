import React, { useEffect, useRef, useState } from 'react';
import type {
  CellArrowMarker,
  CellData,
  ClueCellEntry,
  Direction,
  GridDiagnostics,
  GridImageItem,
  GridTool,
  SlotInfo,
  WordScoreEntry,
} from '../types/crossword';
import { sanitizeTurkishWord, toTurkishUpper } from '../utils/turkish';
import {
  clearClueFitCache,
  fitClueText,
  fitSplitCluePair,
  type FitSplitClueResult,
} from '../utils/turkishHyphenation';

interface InteractiveCrosswordGridProps {
  rows: number;
  cols: number;
  cells: CellData[][];
  clueCellEntries: Map<string, ClueCellEntry[]>;
  startArrows: Map<string, CellArrowMarker[]>;
  clues: Record<string, string>;
  images: GridImageItem[];
  imageCoverage: (string | null)[][];
  slots: SlotInfo[];
  cellToSlots: Map<string, { across?: SlotInfo; down?: SlotInfo }>;
  diagnostics: GridDiagnostics;
  activeCell: { r: number; c: number } | null;
  activeSlotId: string | null;
  activeDirection: Direction;
  activeTool: GridTool;
  selectedImageId: string | null;
  showAnswers?: boolean;
  interactive?: boolean;
  maxGridPx?: number;
  zoomScale?: number;
  onCellClick: (r: number, c: number) => void;
  onToggleClueCell: (r: number, c: number) => void;
  onSelectSlot: (slot: SlotInfo) => void;
  onUpdateClue: (slotId: string, text: string) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onCharInput?: (chars: string) => void;
  onBackspace?: () => void;
  onSelectImage: (id: string | null) => void;
  onUpdateImageRect: (
    id: string,
    rect: { row: number; col: number; width: number; height: number }
  ) => void;
  onGetContextCandidates: (
    r: number,
    c: number
  ) => {
    acrossSlot?: SlotInfo;
    acrossCandidates: WordScoreEntry[];
    downSlot?: SlotInfo;
    downCandidates: WordScoreEntry[];
  };
  onFillSlot: (slotId: string, word: string) => void;
}

interface DragState {
  kind: 'move' | 'resize';
  imageId: string;
  startClientX: number;
  startClientY: number;
  originRow: number;
  originCol: number;
  originW: number;
  originH: number;
  liveRow: number;
  liveCol: number;
  liveW: number;
  liveH: number;
}

function ArrowOverlay({
  markers,
  slotSplitRatio,
}: {
  markers?: CellArrowMarker[];
  slotSplitRatio: Map<string, number>;
}) {
  if (!markers || markers.length === 0) return null;

  return (
    <svg
      className="sg-arrow-svg"
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      {markers.map((m) => {
        const r = slotSplitRatio.get(m.slotId) ?? 0.5;
        if (m.arrow === 'right') {
          const y =
            m.fromSplit === 'top'
              ? Math.max(12, Math.min(44, (r * 100) / 2))
              : m.fromSplit === 'bottom'
              ? Math.max(56, Math.min(88, (r * 100 + 100) / 2))
              : 50;
          return (
            <g key={m.slotId}>
              <line x1="0" y1={y} x2="10" y2={y} stroke="#111111" strokeWidth="4.2" />
              <polygon
                points={`9,${y - 5.5} 18,${y} 9,${y + 5.5}`}
                fill="#111111"
              />
            </g>
          );
        }
        if (m.arrow === 'down') {
          return (
            <g key={m.slotId}>
              <line x1="50" y1="0" x2="50" y2="10" stroke="#111111" strokeWidth="4.2" />
              <polygon points="44.5,9 50,18 55.5,9" fill="#111111" />
            </g>
          );
        }
        if (m.arrow === 'right-down') {
          const y =
            m.fromSplit === 'bottom'
              ? Math.max(36, Math.min(76, r * 100 + 10))
              : 10;
          return (
            <g key={m.slotId}>
              <path
                d={`M 0 ${y} L 13 ${y} L 13 ${y + 8}`}
                fill="none"
                stroke="#111111"
                strokeWidth="4"
              />
              <polygon
                points={`8,${y + 6} 13,${y + 15} 18,${y + 6}`}
                fill="#111111"
              />
            </g>
          );
        }
        if (m.arrow === 'down-right') {
          return (
            <g key={m.slotId}>
              <path
                d="M 10 0 L 10 13 L 18 13"
                fill="none"
                stroke="#111111"
                strokeWidth="4"
              />
              <polygon points="16,8 25,13 16,18" fill="#111111" />
            </g>
          );
        }
        if (m.arrow === 'up-right') {
          return (
            <g key={m.slotId}>
              <path
                d="M 10 100 L 10 87 L 18 87"
                fill="none"
                stroke="#111111"
                strokeWidth="4"
              />
              <polygon points="16,82 25,87 16,92" fill="#111111" />
            </g>
          );
        }
        if (m.arrow === 'left-down') {
          const y =
            m.fromSplit === 'bottom'
              ? Math.max(36, Math.min(76, r * 100 + 10))
              : 10;
          return (
            <g key={m.slotId}>
              <path
                d={`M 100 ${y} L 87 ${y} L 87 ${y + 8}`}
                fill="none"
                stroke="#111111"
                strokeWidth="4"
              />
              <polygon
                points={`82,${y + 6} 87,${y + 15} 92,${y + 6}`}
                fill="#111111"
              />
            </g>
          );
        }
        return null;
      })}
    </svg>
  );
}

export function InteractiveCrosswordGrid({
  rows,
  cols,
  cells,
  clueCellEntries,
  startArrows,
  clues,
  images,
  imageCoverage,
  cellToSlots,
  diagnostics,
  activeCell,
  activeSlotId,
  activeDirection,
  activeTool,
  selectedImageId,
  showAnswers = true,
  interactive = true,
  maxGridPx = 680,
  zoomScale = 1,
  onCellClick,
  onToggleClueCell,
  onSelectSlot,
  onUpdateClue,
  onKeyDown,
  onCharInput,
  onBackspace,
  onSelectImage,
  onUpdateImageRect,
  onGetContextCandidates,
  onFillSlot,
}: InteractiveCrosswordGridProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [editingClueSlotId, setEditingClueSlotId] = useState<string | null>(null);
  const [, setFontsVersion] = useState(0);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    r: number;
    c: number;
  } | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (cancelled) return;
      clearClueFitCache();
      setFontsVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const minCell =
    maxGridPx < 440
      ? interactive
        ? Math.max(rows, cols) <= 10
          ? 32
          : 36
        : Math.max(rows, cols) <= 10
        ? 30
        : 34
      : interactive
      ? 46
      : 36;
  const maxCell = interactive ? 68 : 62;
  const baseCellSize = Math.max(
    minCell,
    Math.min(maxCell, Math.floor(maxGridPx / Math.max(rows, cols)))
  );
  const cellSize = Math.max(
    24,
    Math.min(interactive ? 110 : 72, Math.round(baseCellSize * zoomScale))
  );

  const focusInputForTyping = () => {
    const isTouchOrNarrow =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.innerWidth <= 900);
    if (isTouchOrNarrow && mobileInputRef.current) {
      mobileInputRef.current.focus({ preventScroll: true });
    } else {
      gridRef.current?.focus({ preventScroll: true });
    }
  };

  useEffect(() => {
    if (activeTool === 'clue') {
      setEditingClueSlotId(null);
    }
  }, [activeTool]);

  useEffect(() => {
    if (!contextMenu) return;
    const onDown = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      if (drag.kind === 'move') {
        const dCol = Math.round((e.clientX - drag.startClientX) / cellSize);
        const dRow = Math.round((e.clientY - drag.startClientY) / cellSize);
        const nextRow = Math.max(0, Math.min(rows - drag.originH, drag.originRow + dRow));
        const nextCol = Math.max(0, Math.min(cols - drag.originW, drag.originCol + dCol));
        setDrag((prev) =>
          prev ? { ...prev, liveRow: nextRow, liveCol: nextCol } : null
        );
      } else {
        const dCol = Math.round((e.clientX - drag.startClientX) / cellSize);
        const dRow = Math.round((e.clientY - drag.startClientY) / cellSize);
        const nextW = Math.max(1, Math.min(cols - drag.originCol, drag.originW + dCol));
        const nextH = Math.max(1, Math.min(rows - drag.originRow, drag.originH + dRow));
        setDrag((prev) =>
          prev ? { ...prev, liveW: nextW, liveH: nextH } : null
        );
      }
    };

    const handleUp = () => {
      onUpdateImageRect(drag.imageId, {
        row: drag.liveRow,
        col: drag.liveCol,
        width: drag.liveW,
        height: drag.liveH,
      });
      setDrag(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [drag, cellSize, rows, cols, onUpdateImageRect]);

  const activeSlotPair = activeCell
    ? cellToSlots.get(`${activeCell.r},${activeCell.c}`)
    : undefined;
  const activeSlot =
    activeDirection === 'across'
      ? activeSlotPair?.across ?? activeSlotPair?.down
      : activeSlotPair?.down ?? activeSlotPair?.across;

  const activeSlotCells = new Set<string>(
    activeSlot ? activeSlot.cells.map((pt) => `${pt.r},${pt.c}`) : []
  );

  const contextData = contextMenu
    ? onGetContextCandidates(contextMenu.r, contextMenu.c)
    : null;

  const splitLayouts = new Map<string, FitSplitClueResult>();
  const slotSplitRatio = new Map<string, number>();
  clueCellEntries.forEach((entries, key) => {
    if (entries.length === 2) {
      const topText = clues[entries[0].slot.id] ?? '';
      const bottomText = clues[entries[1].slot.id] ?? '';
      const layout = fitSplitCluePair(topText, bottomText, cellSize);
      splitLayouts.set(key, layout);
      slotSplitRatio.set(entries[0].slot.id, layout.topRatio);
      slotSplitRatio.set(entries[1].slot.id, layout.topRatio);
    }
  });

  return (
    <div className="grid-stage-wrap">
      {interactive && (
        <input
          ref={mobileInputRef}
          className="sg-mobile-input"
          type="text"
          value=""
          inputMode="text"
          enterKeyHint="next"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-label="Harf girişi"
          onChange={(e) => {
            const raw = e.target.value;
            e.target.value = '';
            const cleaned = sanitizeTurkishWord(toTurkishUpper(raw));
            if (cleaned && onCharInput) {
              onCharInput(cleaned);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              if (onBackspace) onBackspace();
              else onKeyDown(e);
              return;
            }
            const isPrintableChar =
              e.key.length === 1 &&
              !e.ctrlKey &&
              !e.metaKey &&
              !e.altKey &&
              e.key !== ' ' &&
              e.key !== '.';
            if (isPrintableChar) return;
            onKeyDown(e);
          }}
        />
      )}
      <div
        ref={gridRef}
        className={`studio-grid ${activeTool === 'clue' ? 'is-clue-tool' : ''}`}
        style={
          {
            '--cols': cols,
            '--rows': rows,
            '--cell-size': `${cellSize}px`,
          } as React.CSSProperties
        }
        tabIndex={interactive ? 0 : -1}
        role="grid"
        aria-label={`${cols}×${rows}`}
        onKeyDown={interactive ? onKeyDown : undefined}
      >
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((__, c) => {
            if (imageCoverage[r]?.[c] !== null) return null;

            const cell = cells[r][c];
            const k = `${r},${c}`;

            if (cell.kind === 'clue') {
              const entries = clueCellEntries.get(k) ?? [];
              const isSplit = entries.length > 1;

              return (
                <div
                  key={k}
                  style={{ gridRow: r + 1, gridColumn: c + 1 }}
                  className={`sg-cell sg-clue-cell ${
                    entries.length === 0 ? 'is-empty' : ''
                  }`}
                  role="gridcell"
                  aria-label="İpucu kutusu"
                  onClick={() => {
                    if (!interactive) return;
                    if (activeTool === 'clue') {
                      onSelectImage(null);
                      onToggleClueCell(r, c);
                      gridRef.current?.focus();
                    }
                  }}
                >
                  {entries.map((entry, entryIdx) => {
                    const text = clues[entry.slot.id] ?? '';
                    const isEditing =
                      interactive && editingClueSlotId === entry.slot.id;
                    const isActive =
                      interactive && activeSlotId === entry.slot.id;
                    const splitLayout = isSplit ? splitLayouts.get(k) : undefined;
                    const flexGrow = splitLayout
                      ? entryIdx === 0
                        ? splitLayout.topRatio
                        : 1 - splitLayout.topRatio
                      : 1;
                    const fitted = splitLayout
                      ? entryIdx === 0
                        ? splitLayout.topFit
                        : splitLayout.bottomFit
                      : fitClueText(text, {
                          boxWidth: cellSize,
                          boxHeight: cellSize,
                          isSplit: false,
                        });

                    return (
                      <div
                        key={entry.slot.id}
                        className={`sg-clue-half ${isActive ? 'is-active' : ''}`}
                        style={{
                          flex: `${flexGrow} 1 0px`,
                          fontSize: `${fitted.fontSize}px`,
                          lineHeight: fitted.lineHeight,
                        }}
                        onClick={(e) => {
                          if (!interactive || activeTool === 'clue') return;
                          e.stopPropagation();
                          onSelectImage(null);
                          onSelectSlot(entry.slot);
                          setEditingClueSlotId(entry.slot.id);
                        }}
                      >
                        {isEditing ? (
                          <textarea
                            className="sg-clue-textarea"
                            value={text}
                            autoFocus
                            spellCheck={false}
                            aria-label="İpucu metni"
                            style={{
                              fontSize: `${fitted.fontSize}px`,
                              lineHeight: fitted.lineHeight,
                            }}
                            onChange={(e) =>
                              onUpdateClue(entry.slot.id, e.target.value)
                            }
                            onClick={(e) => e.stopPropagation()}
                            onBlur={() => setEditingClueSlotId(null)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Escape') {
                                setEditingClueSlotId(null);
                                gridRef.current?.focus();
                              } else if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                setEditingClueSlotId(null);
                                gridRef.current?.focus();
                              }
                            }}
                          />
                        ) : text ? (
                          <span
                            className="sg-clue-text"
                            style={{
                              fontSize: `${fitted.fontSize}px`,
                              lineHeight: fitted.lineHeight,
                            }}
                          >
                            {fitted.lines.map((line, idx) => (
                              <span key={idx} className="sg-clue-line">
                                {line}
                              </span>
                            ))}
                          </span>
                        ) : interactive ? (
                          <span className="sg-clue-text">…</span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              );
            }

            const pair = cellToSlots.get(k);
            const isActiveCell =
              interactive && activeCell?.r === r && activeCell?.c === c;
            const isActiveWord = interactive && activeSlotCells.has(k);
            const isDead =
              interactive &&
              Boolean(
                (pair?.across && diagnostics.deadSlotIds.has(pair.across.id)) ||
                  (pair?.down && diagnostics.deadSlotIds.has(pair.down.id))
              );
            const isConstrained =
              interactive &&
              !isDead &&
              Boolean(
                (pair?.across &&
                  diagnostics.constrainedSlotIds.has(pair.across.id)) ||
                  (pair?.down && diagnostics.constrainedSlotIds.has(pair.down.id))
              );
            const isUnhosted =
              interactive &&
              Boolean(
                (pair?.across && diagnostics.unhostedSlotIds.has(pair.across.id)) ||
                  (pair?.down && diagnostics.unhostedSlotIds.has(pair.down.id))
              );

            const forced = !cell.letter ? diagnostics.forcedLetters[k] : '';
            const arrows = startArrows.get(k);

            const classNames = [
              'sg-cell',
              'is-white',
              isActiveWord ? 'is-in-slot' : '',
              isActiveCell ? 'is-active' : '',
              isDead ? 'is-dead' : '',
              isConstrained ? 'is-constrained' : '',
              isUnhosted ? 'is-unhosted' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={k}
                style={{ gridRow: r + 1, gridColumn: c + 1 }}
                className={classNames}
                role="gridcell"
                aria-selected={isActiveCell}
                onClick={() => {
                  if (!interactive) return;
                  onSelectImage(null);
                  setEditingClueSlotId(null);
                  if (activeTool === 'clue') {
                    onToggleClueCell(r, c);
                    gridRef.current?.focus({ preventScroll: true });
                  } else {
                    onCellClick(r, c);
                    focusInputForTyping();
                  }
                }}
                onContextMenu={(e) => {
                  if (!interactive) return;
                  e.preventDefault();
                  setEditingClueSlotId(null);
                  onCellClick(r, c);
                  setContextMenu({ x: e.clientX, y: e.clientY, r, c });
                }}
              >
                <ArrowOverlay markers={arrows} slotSplitRatio={slotSplitRatio} />
                <span
                  className={`sg-char ${
                    !cell.letter && forced && showAnswers ? 'is-forced' : ''
                  }`}
                >
                  {showAnswers
                    ? cell.letter
                      ? toTurkishUpper(cell.letter)
                      : forced && interactive
                      ? forced
                      : ''
                    : ''}
                </span>
              </div>
            );
          })
        )}

        {images.map((img) => {
          const isBeingDragged = drag?.imageId === img.id;
          const r = isBeingDragged ? drag.liveRow : img.row;
          const c = isBeingDragged ? drag.liveCol : img.col;
          const w = isBeingDragged ? drag.liveW : img.width;
          const h = isBeingDragged ? drag.liveH : img.height;
          const isSelected = interactive && selectedImageId === img.id;

          return (
            <figure
              key={img.id}
              className={`sg-image-block ${isSelected ? 'is-selected' : ''} ${
                interactive ? 'is-interactive' : ''
              }`}
              style={{
                gridRow: `${r + 1} / span ${h}`,
                gridColumn: `${c + 1} / span ${w}`,
              }}
              onPointerDown={(e) => {
                if (!interactive || e.button !== 0) return;
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                onSelectImage(img.id);
                setDrag({
                  kind: 'move',
                  imageId: img.id,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  originRow: img.row,
                  originCol: img.col,
                  originW: img.width,
                  originH: img.height,
                  liveRow: img.row,
                  liveCol: img.col,
                  liveW: img.width,
                  liveH: img.height,
                });
              }}
            >
              <img
                src={img.dataUrl}
                alt=""
                draggable={false}
                className="sg-img-el is-photo"
              />
              {isBeingDragged && (
                <span className="sg-img-dim-badge" aria-live="polite">
                  {w} × {h}
                </span>
              )}
              {interactive && (
                <button
                  type="button"
                  className="sg-resize-handle"
                  aria-label="Boyutlandır"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onSelectImage(img.id);
                    setDrag({
                      kind: 'resize',
                      imageId: img.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      originRow: img.row,
                      originCol: img.col,
                      originW: img.width,
                      originH: img.height,
                      liveRow: img.row,
                      liveCol: img.col,
                      liveW: img.width,
                      liveH: img.height,
                    });
                  }}
                />
              )}
            </figure>
          );
        })}
      </div>

      {contextMenu && contextData && (
        <div
          className="context-popover"
          style={{
            left: Math.max(12, Math.min(contextMenu.x, window.innerWidth - 260)),
            top: Math.max(12, Math.min(contextMenu.y, window.innerHeight - 260)),
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {contextData.acrossSlot && (
            <div className="ctx-group">
              <div className="ctx-head">
                Yatay · Satır {contextData.acrossSlot.row + 1}
              </div>
              {contextData.acrossCandidates.length === 0 ? (
                <div className="ctx-empty">—</div>
              ) : (
                contextData.acrossCandidates.slice(0, 6).map((item) => (
                  <button
                    key={item.word}
                    type="button"
                    className="ctx-item"
                    onClick={() => {
                      onFillSlot(contextData.acrossSlot!.id, item.word);
                      setContextMenu(null);
                    }}
                  >
                    <span>{item.word}</span>
                    <span>{item.score}</span>
                  </button>
                ))
              )}
            </div>
          )}
          {contextData.downSlot && (
            <div className="ctx-group">
              <div className="ctx-head">
                Dikey · Sütun {contextData.downSlot.col + 1}
              </div>
              {contextData.downCandidates.length === 0 ? (
                <div className="ctx-empty">—</div>
              ) : (
                contextData.downCandidates.slice(0, 6).map((item) => (
                  <button
                    key={item.word}
                    type="button"
                    className="ctx-item"
                    onClick={() => {
                      onFillSlot(contextData.downSlot!.id, item.word);
                      setContextMenu(null);
                    }}
                  >
                    <span>{item.word}</span>
                    <span>{item.score}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
