import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[#09090B] transition-colors whitespace-nowrap'
            : 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25 hover:bg-[var(--accent)] hover:text-[#09090B] transition-colors whitespace-nowrap'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.12] transition-colors whitespace-nowrap'
              : 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.05] text-[#F4F3EF] border border-white/[0.08] hover:bg-white/[0.1] transition-colors whitespace-nowrap'
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
          <span>Add to Home</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install diddyboy music on iPhone or iPad"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#111115] border border-white/[0.1] p-6 space-y-4 shadow-2xl animate-fade-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/apple-touch-icon.png"
                    alt="diddyboy music"
                    className="w-11 h-11 rounded-xl border border-white/[0.1]"
                  />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F4F3EF]">
                      Install diddyboy music
                    </h3>
                    <p className="text-xs text-[#71717A]">Run full-screen from your Home Screen</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg text-[#71717A] hover:text-[#F4F3EF] hover:bg-white/[0.06]"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-[#A1A1AA]">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <Share className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <p>
                    1. Tap the <strong className="text-[#F4F3EF]">Share</strong> icon in Safari’s
                    toolbar.
                  </p>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <PlusSquare className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <p>
                    2. Scroll down and tap{' '}
                    <strong className="text-[#F4F3EF]">Add to Home Screen</strong>, then tap{' '}
                    <strong className="text-[#F4F3EF]">Add</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg text-xs font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
