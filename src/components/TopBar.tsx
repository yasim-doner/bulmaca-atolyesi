import { useEffect, useRef, useState } from 'react';
import type { PuzzleIssue, WorkspaceView } from '../types/crossword';
import {
  IconChevronDown,
  IconClose,
  IconDownload,
  IconKeyboard,
  IconPlus,
  IconPrinter,
  IconRedo,
  IconUndo,
  IconUpload,
} from './Icons';

interface TopBarProps {
  activeIssue: PuzzleIssue;
  issues: PuzzleIssue[];
  view: WorkspaceView;
  canUndo: boolean;
  canRedo: boolean;
  onViewChange: (view: WorkspaceView) => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenNewPuzzle: () => void;
  onSwitchIssue: (id: string) => void;
  onDeleteIssue: (id: string) => void;
  onOpenShortcuts: () => void;
  onExportJson: () => void;
  onExportIpuz: () => void;
  onImportJson: (file: File) => void;
  onPrint: () => void;
}

export function TopBar({
  activeIssue,
  issues,
  view,
  canUndo,
  canRedo,
  onViewChange,
  onUndo,
  onRedo,
  onOpenNewPuzzle,
  onSwitchIssue,
  onDeleteIssue,
  onOpenShortcuts,
  onExportJson,
  onExportIpuz,
  onImportJson,
  onPrint,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [issuesOpen, setIssuesOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const issuesTriggerRef = useRef<HTMLButtonElement | null>(null);
  const issuesMenuRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!menuOpen && !issuesOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuOpen &&
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
      if (
        issuesOpen &&
        issuesMenuRef.current &&
        !issuesMenuRef.current.contains(target) &&
        issuesTriggerRef.current &&
        !issuesTriggerRef.current.contains(target)
      ) {
        setIssuesOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setIssuesOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, issuesOpen]);

  return (
    <header className="topbar" role="banner">
      <div className="topbar-left">
        <span className="brand-name">Bulmaca Atölyesi</span>
        <span className="topbar-sep" aria-hidden="true">/</span>
        <div className="menu-anchor">
          <button
            ref={issuesTriggerRef}
            type="button"
            className="issue-switch-btn"
            aria-expanded={issuesOpen}
            aria-haspopup="menu"
            onClick={() => setIssuesOpen((prev) => !prev)}
          >
            <span className="issue-switch-label">{activeIssue.title || 'Çengel Bulmaca'}</span>
            <IconChevronDown size={11} />
          </button>

          {issuesOpen && (
            <div ref={issuesMenuRef} className="issue-menu-popover" role="menu">
              {issues.map((it) => (
                <div
                  key={it.id}
                  className={`issue-menu-row ${
                    it.id === activeIssue.id ? 'is-current' : ''
                  }`}
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="issue-menu-main"
                    onClick={() => {
                      onSwitchIssue(it.id);
                      setIssuesOpen(false);
                    }}
                  >
                    <strong>{it.title || 'Çengel Bulmaca'}</strong>
                    <span>
                      {it.cols}×{it.rows}
                    </span>
                  </button>
                  {issues.length > 1 && (
                    <button
                      type="button"
                      className="row-remove-btn"
                      aria-label={`${it.title} sil`}
                      onClick={() => onDeleteIssue(it.id)}
                    >
                      <IconClose size={11} />
                    </button>
                  )}
                </div>
              ))}
              <div className="popover-divider" />
              <button
                type="button"
                role="menuitem"
                className="popover-item"
                onClick={() => {
                  setIssuesOpen(false);
                  onOpenNewPuzzle();
                }}
              >
                <IconPlus size={12} />
                <span>Yeni Bulmaca</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <nav className="topbar-nav" aria-label="Görünüm seçimi">
        <button
          type="button"
          className={`nav-tab ${view === 'desk' ? 'is-active' : ''}`}
          aria-pressed={view === 'desk'}
          onClick={() => onViewChange('desk')}
        >
          Çalışma Masası
        </button>
        <button
          type="button"
          className={`nav-tab ${view === 'print' ? 'is-active' : ''}`}
          aria-pressed={view === 'print'}
          onClick={() => onViewChange('print')}
        >
          Baskı Önizleme
        </button>
      </nav>

      <div className="topbar-actions">
        <button
          type="button"
          className="text-action"
          onClick={onOpenNewPuzzle}
          aria-label="Yeni Bulmaca"
        >
          <IconPlus size={13} />
          <span>Yeni Bulmaca</span>
        </button>
        <button
          type="button"
          className="text-action"
          onClick={onUndo}
          disabled={!canUndo}
          title="Geri Al (Ctrl+Z)"
          aria-label="Geri Al"
        >
          <IconUndo />
          <span className="hide-narrow">Geri Al</span>
        </button>
        <button
          type="button"
          className="text-action"
          onClick={onRedo}
          disabled={!canRedo}
          title="Yinele (Ctrl+Shift+Z)"
          aria-label="Yinele"
        >
          <IconRedo />
          <span className="hide-narrow">Yinele</span>
        </button>
        <button
          type="button"
          className="text-action hide-mobile"
          onClick={onOpenShortcuts}
          title="Klavye kısayolları"
          aria-label="Kısayollar"
        >
          <IconKeyboard />
          <span className="hide-narrow">Kısayollar</span>
        </button>

        <div className="menu-anchor">
          <button
            ref={triggerRef}
            type="button"
            className="text-action"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span>Dışa Aktar</span>
            <IconChevronDown />
          </button>

          {menuOpen && (
            <div ref={menuRef} className="export-popover" role="menu">
              <button
                type="button"
                role="menuitem"
                className="popover-item"
                onClick={() => {
                  onExportJson();
                  setMenuOpen(false);
                }}
              >
                <IconDownload />
                <span>JSON Kaydet</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="popover-item"
                onClick={() => {
                  onExportIpuz();
                  setMenuOpen(false);
                }}
              >
                <IconDownload />
                <span>.ipuz İndir</span>
              </button>
              <div className="popover-divider" />
              <button
                type="button"
                role="menuitem"
                className="popover-item"
                onClick={() => {
                  fileRef.current?.click();
                  setMenuOpen(false);
                }}
              >
                <IconUpload />
                <span>JSON İçe Aktar</span>
              </button>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="JSON dosyası yükle"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportJson(file);
                e.target.value = '';
              }
            }}
          />
        </div>

        <button
          type="button"
          className="text-action text-action-primary"
          data-primary-action="true"
          onClick={onPrint}
        >
          <IconPrinter />
          <span>Yazdır</span>
        </button>
      </div>
    </header>
  );
}
