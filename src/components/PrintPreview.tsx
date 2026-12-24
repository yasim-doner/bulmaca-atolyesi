import { useEffect, useRef, useState } from 'react';
import { computeCengelLayout, computeGridDiagnostics } from '../engine/gridAnalysis';
import type { PrintSheetMode, PuzzleIssue, WordScoreEntry } from '../types/crossword';
import { InteractiveCrosswordGrid } from './InteractiveCrosswordGrid';
import { IconPrinter } from './Icons';

interface PrintPreviewProps {
  issue: PuzzleIssue;
  wordList: WordScoreEntry[];
  sheetMode: PrintSheetMode;
  onSheetModeChange: (mode: PrintSheetMode) => void;
  onPrint: () => void;
}

export function PrintPreview({
  issue,
  wordList,
  sheetMode,
  onSheetModeChange,
  onPrint,
}: PrintPreviewProps) {
  const sheetsRef = useRef<HTMLDivElement | null>(null);
  const [previewMaxGridPx, setPreviewMaxGridPx] = useState(680);

  useEffect(() => {
    const updateWidth = () => {
      if (window.matchMedia('print').matches) {
        setPreviewMaxGridPx(680);
        return;
      }
      const container = sheetsRef.current;
      if (!container) return;
      const sheetPad = window.innerWidth <= 900 ? 36 : 92;
      const available = Math.max(260, container.clientWidth - sheetPad);
      setPreviewMaxGridPx(Math.min(680, available));
    };

    const printMql = window.matchMedia('print');
    const onBeforePrint = () => setPreviewMaxGridPx(680);
    const onAfterPrint = () => updateWidth();

    updateWidth();
    const obs = new ResizeObserver(updateWidth);
    if (sheetsRef.current) obs.observe(sheetsRef.current);
    window.addEventListener('resize', updateWidth);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    printMql.addEventListener?.('change', updateWidth);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', updateWidth);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
      printMql.removeEventListener?.('change', updateWidth);
    };
  }, []);

  const {
    slots,
    cellToSlots,
    clueCellEntries,
    startArrows,
    imageCoverage,
    unhostedSlotIds,
    emptyClueCellKeys,
  } = computeCengelLayout(issue.rows, issue.cols, issue.cells, issue.images);
  const diagnostics = computeGridDiagnostics(
    issue.rows,
    issue.cols,
    issue.cells,
    imageCoverage,
    slots,
    issue.clues,
    wordList,
    unhostedSlotIds,
    emptyClueCellKeys,
    0
  );

  const showBlank = sheetMode === 'blank' || sheetMode === 'both';
  const showAnswer = sheetMode === 'answer' || sheetMode === 'both';

  const noop = () => undefined;

  return (
    <main className="print-workspace">
      <div className="print-toolbar no-print">
        <div className="print-modes">
          <button
            type="button"
            className={`option-text ${sheetMode === 'blank' ? 'is-active' : ''}`}
            onClick={() => onSheetModeChange('blank')}
          >
            Boş Bulmaca
          </button>
          <button
            type="button"
            className={`option-text ${sheetMode === 'answer' ? 'is-active' : ''}`}
            onClick={() => onSheetModeChange('answer')}
          >
            Cevap Anahtarı
          </button>
          <button
            type="button"
            className={`option-text ${sheetMode === 'both' ? 'is-active' : ''}`}
            onClick={() => onSheetModeChange('both')}
          >
            İkisi Birlikte
          </button>
        </div>

        <button
          type="button"
          className="text-action text-action-primary"
          onClick={onPrint}
        >
          <IconPrinter />
          <span>Yazdır / PDF Kaydet</span>
        </button>
      </div>

      <div ref={sheetsRef} className="print-sheets">
        {showBlank && (
          <article className={`print-sheet ${showAnswer ? 'page-break' : ''}`}>
            <header className="sheet-header">
              <div className="sheet-title-row">
                <h2>{issue.title || 'Çengel Bulmaca'}</h2>
              </div>
              <div className="sheet-meta-row">
                <span>
                  {issue.cols} × {issue.rows} · {slots.length} madde
                </span>
              </div>
            </header>

            <div className="sheet-grid-area">
              <InteractiveCrosswordGrid
                rows={issue.rows}
                cols={issue.cols}
                cells={issue.cells}
                clueCellEntries={clueCellEntries}
                startArrows={startArrows}
                clues={issue.clues}
                images={issue.images}
                imageCoverage={imageCoverage}
                slots={slots}
                cellToSlots={cellToSlots}
                diagnostics={diagnostics}
                activeCell={null}
                activeSlotId={null}
                activeDirection="across"
                activeTool="letter"
                selectedImageId={null}
                showAnswers={false}
                interactive={false}
                maxGridPx={previewMaxGridPx}
                onCellClick={noop}
                onToggleClueCell={noop}
                onSelectSlot={noop}
                onUpdateClue={noop}
                onKeyDown={noop}
                onSelectImage={noop}
                onUpdateImageRect={noop}
                onGetContextCandidates={() => ({
                  acrossCandidates: [],
                  downCandidates: [],
                })}
                onFillSlot={noop}
              />
            </div>

            <footer className="sheet-footer">
              <span>Bulmaca Atölyesi</span>
              <span>Boş Baskı Sayfası</span>
            </footer>
          </article>
        )}

        {showAnswer && (
          <article className="print-sheet">
            <header className="sheet-header">
              <div className="sheet-title-row">
                <h2>{issue.title || 'Çengel Bulmaca'} — Cevap Anahtarı</h2>
              </div>
              <div className="sheet-meta-row">
                <span>
                  {issue.cols} × {issue.rows} · {slots.length} madde
                </span>
              </div>
            </header>

            <div className="sheet-grid-area">
              <InteractiveCrosswordGrid
                rows={issue.rows}
                cols={issue.cols}
                cells={issue.cells}
                clueCellEntries={clueCellEntries}
                startArrows={startArrows}
                clues={issue.clues}
                images={issue.images}
                imageCoverage={imageCoverage}
                slots={slots}
                cellToSlots={cellToSlots}
                diagnostics={diagnostics}
                activeCell={null}
                activeSlotId={null}
                activeDirection="across"
                activeTool="letter"
                selectedImageId={null}
                showAnswers={true}
                interactive={false}
                maxGridPx={previewMaxGridPx}
                onCellClick={noop}
                onToggleClueCell={noop}
                onSelectSlot={noop}
                onUpdateClue={noop}
                onKeyDown={noop}
                onSelectImage={noop}
                onUpdateImageRect={noop}
                onGetContextCandidates={() => ({
                  acrossCandidates: [],
                  downCandidates: [],
                })}
                onFillSlot={noop}
              />
            </div>

            <footer className="sheet-footer">
              <span>Bulmaca Atölyesi</span>
              <span>Cevap Anahtarı</span>
            </footer>
          </article>
        )}
      </div>
    </main>
  );
}
