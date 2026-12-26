import {
  FileText,
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { formatDuration } from '../types/music';
import { MediaImage } from './MediaImage';

export function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    queueOpen,
    effectsOpen,
    effects,
    profile,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setNowPlayingOpen,
    openNowPlayingLyrics,
    setQueueOpen,
    setEffectsOpen,
    toggleFavoriteTrack,
    lyricsMap,
    navigate,
  } = useMusic();

  if (!currentTrack) return null;

  const isFav = Boolean(profile?.favoriteTrackIds.includes(currentTrack.id));
  const hasLyrics = Boolean(lyricsMap[currentTrack.id]?.text?.trim());
  const fxActive =
    effects.enabled &&
    (effects.speed !== 1 ||
      effects.pitch !== 0 ||
      effects.reverb > 0 ||
      effects.bassBoost > 0 ||
      effects.eq.some((v) => v !== 0));
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer
      aria-label="Audio Player"
      className="fixed bottom-0 inset-x-0 z-40 h-[calc(72px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] lg:h-[84px] lg:pb-0 bg-[#0D0D11]/95 backdrop-blur-xl border-t border-white/[0.08]"
    >
      {/* Top hairline progress track for mobile precision */}
      <div className="lg:hidden absolute top-0 inset-x-0 h-[2px] bg-white/10">
        <div
          className="h-full transition-all duration-100"
          style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
        />
      </div>

      <div className="h-full px-3 sm:px-5 lg:px-6 grid grid-cols-[1fr_auto] lg:grid-cols-[minmax(220px,1fr)_minmax(340px,1.4fr)_minmax(220px,1fr)] items-center gap-3 lg:gap-6">
        {/* Left: Current track info */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setNowPlayingOpen(true)}
            className="w-11 h-11 lg:w-13 lg:h-13 rounded-md overflow-hidden shrink-0 bg-[#17171C] group relative"
            aria-label="Open full-screen Now Playing"
          >
            <MediaImage
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              accentColor={currentTrack.accentColor}
            />
            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Maximize2 className="w-4 h-4 text-white" />
            </span>
          </button>

          <div className="min-w-0">
            <button
              type="button"
              onClick={() => navigate({ view: 'release', releaseId: currentTrack.releaseId })}
              className="block text-sm font-medium text-[#F4F3EF] hover:underline truncate max-w-[180px] sm:max-w-[260px] text-left"
            >
              {currentTrack.title}
            </button>
            <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA] truncate">
              <button
                type="button"
                onClick={() => navigate({ view: 'artist', artistId: currentTrack.artistId })}
                className="hover:text-[#F4F3EF] transition-colors truncate"
              >
                {currentTrack.artistName}
              </button>
              {currentTrack.isSample && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#71717A] shrink-0">Sample</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleFavoriteTrack(currentTrack.id)}
            className={`hidden sm:inline-flex p-2 rounded-full transition-colors shrink-0 ${
              isFav ? 'text-[var(--accent)]' : 'text-[#71717A] hover:text-[#F4F3EF]'
            }`}
            aria-label={isFav ? 'Remove from favourites' : 'Save to favourites'}
          >
            <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Center: Transport & Seek */}
        <div className="flex flex-col items-end lg:items-center justify-center gap-1.5">
          <div className="flex items-center gap-0.5 sm:gap-2 lg:gap-3">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`hidden lg:inline-flex p-2 rounded-full transition-colors ${
                shuffle ? 'text-[var(--accent)]' : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
              }`}
              aria-label="Toggle shuffle"
              aria-pressed={shuffle}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setQueueOpen(false);
                setEffectsOpen(!effectsOpen);
              }}
              className={`lg:hidden p-2 rounded-full transition-colors ${
                effectsOpen || fxActive
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
              }`}
              aria-label="Toggle audio effects"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void playPrevious()}
              className="p-2 rounded-full text-[#F4F3EF] hover:bg-white/[0.06] transition-colors"
              aria-label="Previous track"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => void togglePlayPause()}
              className="w-9 h-9 lg:w-10 lg:h-10 rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 shrink-0"
              style={{ backgroundColor: 'var(--accent)', color: '#09090B' }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void playNext()}
              className="p-2 rounded-full text-[#F4F3EF] hover:bg-white/[0.06] transition-colors"
              aria-label="Next track"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => {
                setEffectsOpen(false);
                setQueueOpen(!queueOpen);
              }}
              className={`lg:hidden p-2 rounded-full transition-colors ${
                queueOpen
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
              }`}
              aria-label="Toggle upcoming queue"
            >
              <ListMusic className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              className={`hidden lg:inline-flex p-2 rounded-full transition-colors ${
                repeat !== 'off' ? 'text-[var(--accent)]' : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
              }`}
              aria-label={`Repeat mode: ${repeat}`}
            >
              {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2.5 w-full max-w-[520px]">
            <span className="font-mono-tabular text-[11px] text-[#71717A] w-9 text-right">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.1}
              value={Math.min(currentTime, Math.max(1, duration))}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Playback progress"
              className="vesper-slider flex-1"
            />
            <span className="font-mono-tabular text-[11px] text-[#71717A] w-9">
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Right: Lyrics, Effects, Queue, Volume, Expand */}
        <div className="hidden lg:flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={openNowPlayingLyrics}
            className={`p-2 rounded-lg transition-colors ${
              hasLyrics
                ? 'text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                : 'text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05]'
            }`}
            title={hasLyrics ? 'View lyrics' : 'Add or view lyrics'}
            aria-label="Open lyrics"
          >
            <FileText className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setQueueOpen(false);
              setEffectsOpen(!effectsOpen);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              effectsOpen || fxActive
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05]'
            }`}
            aria-label="Toggle audio effects"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{fxActive && effects.preset !== 'original' ? 'FX On' : 'Effects'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEffectsOpen(false);
              setQueueOpen(!queueOpen);
            }}
            className={`p-2 rounded-lg transition-colors ${
              queueOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05]'
            }`}
            aria-label="Toggle upcoming queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 ml-1">
            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F3EF] transition-colors"
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="vesper-slider w-20"
            />
          </div>

          <button
            type="button"
            onClick={() => setNowPlayingOpen(true)}
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05] transition-colors"
            aria-label="Expand Now Playing"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
