import { useState } from 'react';
import type { GridTool } from '../types/crossword';
import { IconClueBox } from './Icons';

interface LeftToolsPanelProps {
  activeTool: GridTool;
  forcedCount: number;
  onToolChange: (tool: GridTool) => void;
  onAcceptAllForced: () => void;
  onClearLetters: () => void;
  onClearClueBoxes: () => void;
  onClearClues: () => void;
}

export function LeftToolsPanel({
  activeTool,
  forcedCount,
  onToolChange,
  onAcceptAllForced,
  onClearLetters,
  onClearClueBoxes,
  onClearClues,
}: LeftToolsPanelProps) {
  const [confirmClear, setConfirmClear] = useState<
    'letters' | 'boxes' | 'clues' | null
  >(null);

  return (
    <aside className="left-rail" aria-label="Araçlar">
      <section className="rail-section tool-section">
        <div className="section-label">Araç</div>
        <div className="tool-list" role="radiogroup" aria-label="Araç">
          <button
            type="button"
            role="radio"
            aria-checked={activeTool === 'letter'}
            className={`tool-row ${activeTool === 'letter' ? 'is-active' : ''}`}
            onClick={() => onToolChange('letter')}
          >
            <span className="tool-glyph">A</span>
            <span>Harf</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={activeTool === 'clue'}
            className={`tool-row ${activeTool === 'clue' ? 'is-active' : ''}`}
            onClick={() => onToolChange('clue')}
          >
            <IconClueBox size={13} />
            <span>İpucu Kutusu</span>
          </button>
        </div>
      </section>

      <section className="rail-section rail-section-end">
        <div className="section-label">İşlemler</div>
        <div className="action-stack">
          <button
            type="button"
            className="plain-action-row"
            disabled={forcedCount === 0}
            onClick={onAcceptAllForced}
          >
            <span>Zorunlu Harfler</span>
            <span>{forcedCount}</span>
          </button>

          {confirmClear === 'letters' ? (
            <div className="confirm-line">
              <span>Temizle?</span>
              <button
                type="button"
                className="text-link-danger"
                onClick={() => {
                  onClearLetters();
                  setConfirmClear(null);
                }}
              >
                Evet
              </button>
              <button
                type="button"
                className="text-link-subtle"
                onClick={() => setConfirmClear(null)}
              >
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="plain-action-row"
              onClick={() => setConfirmClear('letters')}
            >
              <span>Harfleri Temizle</span>
            </button>
          )}

          {confirmClear === 'boxes' ? (
            <div className="confirm-line">
              <span>Temizle?</span>
              <button
                type="button"
                className="text-link-danger"
                onClick={() => {
                  onClearClueBoxes();
                  setConfirmClear(null);
                }}
              >
                Evet
              </button>
              <button
                type="button"
                className="text-link-subtle"
                onClick={() => setConfirmClear(null)}
              >
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="plain-action-row"
              onClick={() => setConfirmClear('boxes')}
            >
              <span>Kutuları Temizle</span>
            </button>
          )}

          {confirmClear === 'clues' ? (
            <div className="confirm-line">
              <span>Temizle?</span>
              <button
                type="button"
                className="text-link-danger"
                onClick={() => {
                  onClearClues();
                  setConfirmClear(null);
                }}
              >
                Evet
              </button>
              <button
                type="button"
                className="text-link-subtle"
                onClick={() => setConfirmClear(null)}
              >
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="plain-action-row"
              onClick={() => setConfirmClear('clues')}
            >
              <span>İpuçlarını Temizle</span>
            </button>
          )}
        </div>
      </section>
    </aside>
  );
}
