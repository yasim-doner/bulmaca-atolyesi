import { useEffect, useRef, useState } from 'react';
import { IconClose } from './Icons';

interface NewPuzzleModalProps {
  open: boolean;
  defaultRows?: number;
  defaultCols?: number;
  onClose: () => void;
  onCreate: (opts: {
    title: string;
    rows: number;
    cols: number;
    useTemplate: boolean;
  }) => void;
}

const PRESETS: Array<[number, number]> = [
  [9, 9],
  [11, 11],
  [13, 13],
  [15, 15],
];

export function NewPuzzleModal({
  open,
  defaultRows = 9,
  defaultCols = 9,
  onClose,
  onCreate,
}: NewPuzzleModalProps) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const [title, setTitle] = useState('Çengel Bulmaca');
  const [rows, setRows] = useState(defaultRows);
  const [cols, setCols] = useState(defaultCols);
  const [useTemplate, setUseTemplate] = useState(true);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setTitle('Çengel Bulmaca');
      setRows(defaultRows);
      setCols(defaultCols);
      setUseTemplate(true);
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, defaultRows, defaultCols]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clampedRows = Math.max(5, Math.min(21, Math.round(rows) || 9));
    const clampedCols = Math.max(5, Math.min(21, Math.round(cols) || 9));
    onCreate({
      title: title.trim() || 'Çengel Bulmaca',
      rows: clampedRows,
      cols: clampedCols,
      useTemplate,
    });
    onClose();
  };

  return (
    <dialog
      ref={ref}
      className="setup-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <form onSubmit={handleSubmit}>
        <div className="dialog-head">
          <h2>Yeni Bulmaca</h2>
          <button
            type="button"
            className="row-remove-btn"
            aria-label="Kapat"
            onClick={onClose}
          >
            <IconClose size={15} />
          </button>
        </div>

        <div className="setup-fields">
          <div className="meta-field">
            <label htmlFor="np-title">Başlık</label>
            <input
              id="np-title"
              type="text"
              className="line-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="setup-group">
            <span className="section-label">Boyut</span>
            <div className="setup-dim-row">
              <div className="meta-field">
                <label htmlFor="np-cols">Genişlik</label>
                <input
                  id="np-cols"
                  type="number"
                  min={5}
                  max={21}
                  className="line-input setup-dim-num"
                  value={cols}
                  onChange={(e) => setCols(Number(e.target.value))}
                />
              </div>
              <span className="setup-dim-x" aria-hidden="true">×</span>
              <div className="meta-field">
                <label htmlFor="np-rows">Yükseklik</label>
                <input
                  id="np-rows"
                  type="number"
                  min={5}
                  max={21}
                  className="line-input setup-dim-num"
                  value={rows}
                  onChange={(e) => setRows(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="option-row option-row-wrap">
              {PRESETS.map(([pr, pc]) => {
                const active = rows === pr && cols === pc;
                return (
                  <button
                    key={`${pr}x${pc}`}
                    type="button"
                    className={`option-text ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      setRows(pr);
                      setCols(pc);
                    }}
                  >
                    {pc}×{pr}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="setup-group">
            <span className="section-label">Düzen</span>
            <div className="option-row">
              <button
                type="button"
                className={`option-text ${useTemplate ? 'is-active' : ''}`}
                onClick={() => setUseTemplate(true)}
              >
                Çengel Şablonu
              </button>
              <button
                type="button"
                className={`option-text ${!useTemplate ? 'is-active' : ''}`}
                onClick={() => setUseTemplate(false)}
              >
                Boş Izgara
              </button>
            </div>
          </div>
        </div>

        <div className="setup-actions">
          <button type="button" className="text-action" onClick={onClose}>
            Vazgeç
          </button>
          <button type="submit" className="text-action text-action-primary">
            Oluştur
          </button>
        </div>
      </form>
    </dialog>
  );
}
