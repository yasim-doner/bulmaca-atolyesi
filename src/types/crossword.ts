export type Direction = 'across' | 'down';

export type CellKind = 'letter' | 'clue';

export type GridTool = 'letter' | 'clue';

export type InspectorTab = 'fill' | 'clues' | 'image' | 'dictionary';

export type WorkspaceView = 'desk' | 'print';

export type PrintSheetMode = 'blank' | 'answer' | 'both';

export type ArrowType =
  | 'right'
  | 'down'
  | 'right-down'
  | 'down-right'
  | 'up-right'
  | 'left-down';

export type SplitPosition = 'single' | 'top' | 'bottom';

export interface CellData {
  kind: CellKind;
  letter: string;
}

export interface GridImageItem {
  id: string;
  sourceId: string;
  dataUrl: string;
  row: number;
  col: number;
  width: number;
  height: number;
}

export interface SlotInfo {
  id: string;
  direction: Direction;
  row: number;
  col: number;
  length: number;
  pattern: string;
  isComplete: boolean;
  cells: Array<{ r: number; c: number }>;
  clueCell: { r: number; c: number } | null;
  arrow: ArrowType | null;
}

export interface ClueCellEntry {
  slot: SlotInfo;
  arrow: ArrowType;
  position: SplitPosition;
}

export interface CellArrowMarker {
  slotId: string;
  arrow: ArrowType;
  fromSplit: SplitPosition;
}

export interface WordScoreEntry {
  word: string;
  score: number;
  source: 'primary' | 'tdk';
  clue?: string;
}

export interface PuzzleIssue {
  id: string;
  issueNumber: number;
  title: string;
  author: string;
  rows: number;
  cols: number;
  cells: CellData[][];
  images: GridImageItem[];
  clues: Record<string, string>;
  excludedWords: string[];
  updatedAt: number;
}

export interface GridSummary {
  totalWords: number;
  fillPct: number;
  uncluedCount: number;
  clueCellCount: number;
  emptyClueCount: number;
  unhostedCount: number;
}

export interface GridDiagnostics {
  slotCandidateCounts: Record<string, number>;
  constrainedSlotIds: Set<string>;
  deadSlotIds: Set<string>;
  duplicateWords: Set<string>;
  forcedLetters: Record<string, string>;
  unhostedSlotIds: Set<string>;
  emptyClueCellKeys: Set<string>;
  summary: GridSummary;
}
