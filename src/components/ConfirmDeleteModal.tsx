import { useEffect } from 'react';
import { AlertTriangle, Archive, Trash2, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  detail?: string;
  confirmLabel?: string;
  dangerPermanent?: boolean;
  alternateLabel?: string;
  onAlternate?: () => void;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  detail,
  confirmLabel = 'Move to Trash',
  dangerPermanent = false,
  alternateLabel,
  onAlternate,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => {
        if (!busy) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#111115] border border-white/[0.12] shadow-2xl overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4 flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              dangerPermanent
                ? 'bg-red-500/15 border-red-500/30 text-red-400'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
            }`}
          >
            {dangerPermanent ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <Trash2 className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-delete-title"
              className="font-display text-base font-bold text-[#F4F3EF]"
            >
              {title}
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed">{description}</p>
            {detail && (
              <p className="text-[11px] text-[#71717A] mt-2 leading-relaxed rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                {detail}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="p-1 rounded-md text-[#71717A] hover:text-white disabled:opacity-40"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 bg-[#0B0B0F] border-t border-white/[0.07] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] disabled:opacity-40"
          >
            Cancel
          </button>
          {alternateLabel && onAlternate && (
            <button
              type="button"
              disabled={busy}
              onClick={onAlternate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/[0.08] text-[#F4F3EF] hover:bg-white/[0.14] disabled:opacity-40"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{alternateLabel}</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
              dangerPermanent
                ? 'bg-red-500 text-white hover:bg-red-400'
                : 'bg-red-500/90 text-white hover:bg-red-500'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{busy ? 'Working…' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
