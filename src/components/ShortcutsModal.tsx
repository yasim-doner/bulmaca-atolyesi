import { useEffect, useRef } from 'react';
import { IconClose } from './Icons';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS_LEFT = [
  ['Ok tuşları', 'Hücre geçişi'],
  ['Ctrl + Ok', 'İpucu kutusu atla'],
  ['Boşluk', 'Yön değiştir'],
  ['Tab / Shift+Tab', 'Sonraki / önceki alan'],
  ['Backspace / Delete', 'Sil'],
];

const SHORTCUTS_RIGHT = [
  ['.', 'İpucu kutusu'],
  ['Shift + Enter', 'Zorunlu harf kabul'],
  ['Ctrl + Shift + F', 'Otomatik doldur'],
  ['Ctrl + Z / Ctrl+Shift+Z', 'Geri al / Yinele'],
  ['Sağ Tık', 'Aday menüsü'],
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="shortcuts-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-head">
        <h2>Kısayollar</h2>
        <button
          type="button"
          className="row-remove-btn"
          aria-label="Kapat"
          onClick={onClose}
        >
          <IconClose size={15} />
        </button>
      </div>
      <div className="dialog-cols">
        <dl className="shortcut-list">
          {SHORTCUTS_LEFT.map(([key, desc]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{desc}</dd>
            </div>
          ))}
        </dl>
        <dl className="shortcut-list">
          {SHORTCUTS_RIGHT.map(([key, desc]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{desc}</dd>
            </div>
          ))}
        </dl>
      </div>
    </dialog>
  );
}
