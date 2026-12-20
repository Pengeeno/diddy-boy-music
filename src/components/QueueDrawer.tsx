import { Play, Trash2, X } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { formatDuration } from '../types/music';
import { MediaImage } from './MediaImage';

export function QueueDrawer() {
  const { queue, queueIndex, queueOpen, setQueueOpen, playTrack, removeFromQueue, isPlaying } =
    useMusic();

  if (!queueOpen) return null;

  return (
    <div
      className="fixed bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-[84px] right-4 z-50 w-[340px] max-w-[calc(100vw-2rem)] bg-[#111115] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden animate-fade-up"
      role="dialog"
      aria-label="Upcoming Queue"
    >
      <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#F4F3EF]">Queue</h2>
          <p className="text-[11px] text-[#71717A] font-mono-tabular">
            {queue.length} {queue.length === 1 ? 'track' : 'tracks'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQueueOpen(false)}
          className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]"
          aria-label="Close queue"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="max-h-[60vh] overflow-y-auto p-2 space-y-0.5">
        {queue.length === 0 ? (
          <p className="p-6 text-center text-xs text-[#71717A]">Your queue is empty.</p>
        ) : (
          queue.map((track, idx) => {
            const isCurrent = idx === queueIndex;
            return (
              <div
                key={`${track.id}-${idx}`}
                className={`group flex items-center gap-3 p-2 rounded-lg transition-colors ${
                  isCurrent ? 'bg-[var(--accent-soft)]' : 'hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void playTrack(track, queue)}
                  className="relative w-10 h-10 rounded overflow-hidden shrink-0 bg-[#17171C]"
                  aria-label={`Play ${track.title}`}
                >
                  <MediaImage src={track.coverUrl} alt={track.title} accentColor={track.accentColor} />
                  {!isCurrent && (
                    <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 text-white fill-white" />
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void playTrack(track, queue)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p
                    className={`text-xs font-medium truncate ${
                      isCurrent ? 'text-[var(--accent)]' : 'text-[#F4F3EF]'
                    }`}
                  >
                    {track.title}
                    {isCurrent && isPlaying ? ' · Playing' : ''}
                  </p>
                  <p className="text-[11px] text-[#71717A] truncate">{track.artistName}</p>
                </button>
                <span className="font-mono-tabular text-[11px] text-[#71717A]">
                  {formatDuration(track.duration)}
                </span>
                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => removeFromQueue(idx)}
                    className="p-1.5 rounded text-[#71717A] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label={`Remove ${track.title} from queue`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
