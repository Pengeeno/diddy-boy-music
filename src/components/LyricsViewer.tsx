import { useEffect, useMemo, useRef } from 'react';
import { Clock, Music2 } from 'lucide-react';
import { formatLrcTimestamp, getActiveLyricIndex, parseLyrics } from '../lib/lyricsParser';
import type { TrackLyrics } from '../types/music';

interface LyricsViewerProps {
  lyrics: TrackLyrics | null | undefined;
  isCurrentTrack: boolean;
  currentTime: number;
  onSeek: (seconds: number) => void;
  variant?: 'page' | 'modal';
  canEdit?: boolean;
  onRequestEdit?: () => void;
}

export function LyricsViewer({
  lyrics,
  isCurrentTrack,
  currentTime,
  onSeek,
  variant = 'page',
  canEdit = false,
  onRequestEdit,
}: LyricsViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | HTMLParagraphElement | null)[]>([]);
  const userScrolledAtRef = useRef<number>(0);

  const parsed = useMemo(() => parseLyrics(lyrics?.text || ''), [lyrics?.text]);

  const activeIndex = useMemo(() => {
    if (!parsed.isSynced || !isCurrentTrack) return -1;
    return getActiveLyricIndex(parsed.lines, currentTime);
  }, [parsed.isSynced, parsed.lines, isCurrentTrack, currentTime]);

  useEffect(() => {
    if (!parsed.isSynced || !isCurrentTrack || activeIndex < 0) return;
    if (Date.now() - userScrolledAtRef.current < 3500) return;
    const el = lineRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeIndex, parsed.isSynced, isCurrentTrack]);

  if (!lyrics || !lyrics.text.trim() || parsed.lines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-14 px-6 space-y-3">
        <div className="w-12 h-12 rounded-full bg-white/[0.05] flex items-center justify-center">
          <Music2 className="w-5 h-5 text-[#71717A]" />
        </div>
        <div className="space-y-1">
          <p className="font-display text-base font-semibold text-[#F4F3EF]">No lyrics added yet</p>
          <p className="text-xs text-[#71717A] max-w-xs">
            {canEdit
              ? 'Paste plain lyrics or add [mm:ss.xx] timestamps for live synced karaoke playback.'
              : 'Lyrics for this track have not been added yet.'}
          </p>
        </div>
        {canEdit && onRequestEdit && (
          <button
            type="button"
            onClick={onRequestEdit}
            className="mt-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 transition-all"
          >
            Add lyrics
          </button>
        )}
      </div>
    );
  }

  const handleUserScroll = () => {
    userScrolledAtRef.current = Date.now();
  };

  const sizeClass =
    variant === 'modal'
      ? 'text-xl sm:text-2xl lg:text-[26px] leading-snug'
      : 'text-lg sm:text-2xl leading-relaxed';

  return (
    <div
      ref={containerRef}
      onWheel={handleUserScroll}
      onTouchMove={handleUserScroll}
      className={`overflow-y-auto scroll-smooth ${
        variant === 'modal'
          ? 'max-h-[54vh] lg:max-h-[60vh] pr-2 py-6'
          : 'max-h-[64vh] pr-2 py-4'
      }`}
    >
      {parsed.isSynced ? (
        <div className="space-y-3 sm:space-y-4">
          {parsed.lines.map((line, idx) => {
            const isActive = idx === activeIndex;
            const isPast = activeIndex >= 0 && idx < activeIndex;
            const timestamp = line.time !== null ? formatLrcTimestamp(line.time).slice(1, -1) : '';
            return (
              <button
                key={`${idx}-${line.time ?? 'n'}`}
                ref={(el) => {
                  lineRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  if (line.time !== null) {
                    userScrolledAtRef.current = 0;
                    onSeek(line.time);
                  }
                }}
                className={`group w-full text-left flex items-baseline gap-3 px-3 py-1.5 rounded-xl transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[#F4F3EF] scale-[1.01] origin-left'
                    : isPast
                      ? 'text-[#71717A] hover:text-[#D4D4D8] hover:bg-white/[0.04]'
                      : 'text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className={`font-mono-tabular text-[11px] shrink-0 transition-opacity ${
                    isActive
                      ? 'text-[var(--accent)] opacity-100'
                      : 'text-[#52525B] opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {timestamp}
                </span>
                <span
                  className={`font-display tracking-tight ${sizeClass} ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {line.text}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {parsed.lines.map((line, idx) =>
            line.text.trim() === '' ? (
              <div key={idx} className="h-4" aria-hidden="true" />
            ) : (
              <p
                key={idx}
                className={`font-display font-medium tracking-tight text-[#E4E4E7] ${sizeClass}`}
              >
                {line.text}
              </p>
            ),
          )}
        </div>
      )}

      {lyrics.source && (
        <div className="mt-8 pt-4 border-t border-white/[0.06] flex items-center gap-2 text-xs text-[#71717A]">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{lyrics.source}</span>
        </div>
      )}
    </div>
  );
}
