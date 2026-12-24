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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#171C22] p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                tone === 'danger'
                  ? 'bg-[#E36B6B]/12 border-[#E36B6B]/30 text-[#E36B6B]'
                  : 'bg-[#D6B46A]/12 border-[#D6B46A]/30 text-[#D6B46A]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 id="confirm-dialog-title" className="font-display text-base font-bold text-[#F5F5F2]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#A6ADB7]">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#A6ADB7] hover:bg-white/[0.06] hover:text-[#F5F5F2] transition-colors shrink-0"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {details && details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-xl border border-white/[0.08] bg-[#12161B] px-4 py-3 text-xs text-[#C7CDD6] break-words">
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
            className="min-h-[42px] sm:min-h-[40px] rounded-xl border border-white/12 bg-[#1D242C] px-4 py-2 text-sm font-medium text-[#F5F5F2] hover:bg-[#252E38] transition-colors whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`min-h-[42px] sm:min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-[#E36B6B] text-[#0B0D10] hover:bg-[#EE8585]'
                : 'bg-[#D6B46A] text-[#0B0D10] hover:bg-[#E8CC8D]'
            }`}
          >
            {busy ? 'Saving to Google Sheets...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
