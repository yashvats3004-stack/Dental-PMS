import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open || busy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#DDD5C7] bg-[#FFFEFB] p-5 sm:p-6 shadow-[0_24px_64px_rgba(20,43,60,0.20)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                tone === 'danger'
                  ? 'bg-[#B94D4D]/12 border-[#B94D4D]/30 text-[#B94D4D]'
                  : 'bg-[#E8D6B3]/40 border-[#C6A46A]/30 text-[#9B7B42]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 id="confirm-dialog-title" className="font-display text-base font-bold text-[#172B3A]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#68747C]">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#68747C] hover:bg-[#EFECE4] hover:text-[#172B3A] transition-colors shrink-0"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {details && details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] px-4 py-3 text-xs text-[#3C4D58] break-words">
            {details.map((line, i) => (
              <li key={i} className="leading-relaxed">
                {line}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[42px] sm:min-h-[40px] rounded-xl border border-[#DFD7C8] bg-[#F4F0E7] px-4 py-2 text-sm font-medium text-[#172B3A] hover:bg-[#EAE4D6] transition-colors whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`min-h-[42px] sm:min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-[#B94D4D] text-[#FFFEFB] hover:bg-[#A54040]'
                : 'bg-[#142B3C] text-[#FFFEFB] hover:bg-[#203D50]'
            }`}
          >
            {busy ? 'Saving to Google Sheets...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
