import { X } from 'lucide-react';
import { useMusic } from '../context/MusicContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useMusic();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium shadow-2xl backdrop-blur-md animate-fade-up ${
            toast.tone === 'error'
              ? 'bg-[#211214]/95 border-red-500/30 text-red-200'
              : toast.tone === 'success'
                ? 'bg-[#121D17]/95 border-emerald-500/30 text-emerald-200'
                : 'bg-[#15151A]/95 border-white/10 text-[#F4F3EF]'
          }`}
        >
          <span className="flex-1 min-w-0">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.onAction;
                dismissToast(toast.id);
                fn?.();
              }}
              className="shrink-0 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 transition-all"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-white/50 hover:text-white shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
