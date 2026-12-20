import { useEffect, useRef } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { audioEngine, AUDIO_PRESETS } from '../lib/audioEngine';
import { formatDuration } from '../types/music';
import { MediaImage } from './MediaImage';

export function NowPlayingModal() {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeat,
    nowPlayingOpen,
    setNowPlayingOpen,
    setQueueOpen,
    setEffectsOpen,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    profile,
    toggleFavoriteTrack,
    effects,
    navigate,
  } = useMusic();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!nowPlayingOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNowPlayingOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nowPlayingOpen, setNowPlayingOpen]);

  // Subtle real-time Web Audio frequency spectrum visualizer
  useEffect(() => {
    if (!nowPlayingOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const buffer = new Uint8Array(new ArrayBuffer(64));
    let raf = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const hasLive = audioEngine.getFrequencyData(buffer);
      const bars = 36;
      const gap = 4;
      const barWidth = (w - gap * (bars - 1)) / bars;
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#D49B4B';

      for (let i = 0; i < bars; i += 1) {
        const value = hasLive ? buffer[Math.floor((i / bars) * 44)] / 255 : 0.08 + Math.sin(Date.now() * 0.002 + i * 0.5) * 0.03;
        const barH = Math.max(3, value * h);
        const x = i * (barWidth + gap);
        const y = h - barH;
        ctx.fillStyle = hasLive ? accent : 'rgba(255,255,255,0.16)';
        ctx.globalAlpha = hasLive ? 0.38 + value * 0.58 : 0.4;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [nowPlayingOpen, isPlaying]);

  if (!nowPlayingOpen || !currentTrack) return null;

  const isFav = Boolean(profile?.favoriteTrackIds.includes(currentTrack.id));
  const presetLabel =
    effects.preset !== 'custom' ? AUDIO_PRESETS[effects.preset].label : 'Custom FX';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#09090B] flex flex-col justify-between p-5 sm:p-8 overflow-y-auto animate-fade-up"
      style={{
        backgroundImage: `radial-gradient(circle at 30% 25%, rgba(var(--accent-rgb), 0.22), transparent 55%), radial-gradient(circle at 80% 80%, rgba(var(--accent-rgb), 0.09), transparent 50%)`,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen Now Playing"
    >
      {/* Header */}
      <div className="flex items-center justify-between max-w-6xl w-full mx-auto">
        <button
          type="button"
          onClick={() => setNowPlayingOpen(false)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <ChevronDown className="w-5 h-5" />
          <span>Back</span>
        </button>

        <div className="text-center">
          <p className="text-xs text-[#A1A1AA]">Now Playing</p>
          <button
            type="button"
            onClick={() => {
              setNowPlayingOpen(false);
              navigate({ view: 'release', releaseId: currentTrack.releaseId });
            }}
            className="text-sm font-medium text-[#F4F3EF] hover:underline"
          >
            {currentTrack.releaseTitle}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setNowPlayingOpen(false);
            setEffectsOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1] transition-colors whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span className="hidden sm:inline">{presetLabel}</span>
        </button>
      </div>

      {/* Main Split Stage */}
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center my-8">
        <div className="w-full max-w-[440px] mx-auto aspect-square rounded-2xl overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.65)] bg-[#141418]">
          <MediaImage
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            accentColor={currentTrack.accentColor}
          />
        </div>

        <div className="flex flex-col justify-center space-y-7 max-w-md mx-auto w-full">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF] leading-tight">
                {currentTrack.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-[#A1A1AA]">
                <button
                  type="button"
                  onClick={() => {
                    setNowPlayingOpen(false);
                    navigate({ view: 'artist', artistId: currentTrack.artistId });
                  }}
                  className="hover:text-[#F4F3EF] font-medium"
                >
                  {currentTrack.artistName}
                </button>
                {currentTrack.featuredArtists.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>feat. {currentTrack.featuredArtists.join(', ')}</span>
                  </>
                )}
                {currentTrack.isSample && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#71717A]">Sample Audio</span>
                  </>
                )}
              </div>
              <p className="text-xs text-[#71717A] mt-2">{currentTrack.credits}</p>
            </div>

            <button
              type="button"
              onClick={() => void toggleFavoriteTrack(currentTrack.id)}
              className={`p-2.5 rounded-full transition-colors shrink-0 ${
                isFav
                  ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
              }`}
              aria-label="Favourite track"
            >
              <Heart className="w-5 h-5" fill={isFav ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Spectrum Visualizer */}
          <canvas
            ref={canvasRef}
            width={460}
            height={58}
            className="w-full h-14 opacity-90"
            aria-hidden="true"
          />

          {/* Progress */}
          <div className="space-y-2">
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.1}
              value={Math.min(currentTime, Math.max(1, duration))}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Seek track"
              className="vesper-slider w-full"
            />
            <div className="flex justify-between font-mono-tabular text-xs text-[#A1A1AA]">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`p-2.5 rounded-full transition-colors ${
                shuffle ? 'text-[var(--accent)]' : 'text-[#A1A1AA] hover:text-white'
              }`}
              aria-label="Shuffle"
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => void playPrevious()}
              className="p-3 rounded-full text-[#F4F3EF] hover:bg-white/[0.07] transition-colors"
              aria-label="Previous track"
            >
              <SkipBack className="w-6 h-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => void togglePlayPause()}
              className="w-16 h-16 rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 shadow-lg"
              style={{ backgroundColor: 'var(--accent)', color: '#09090B' }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void playNext()}
              className="p-3 rounded-full text-[#F4F3EF] hover:bg-white/[0.07] transition-colors"
              aria-label="Next track"
            >
              <SkipForward className="w-6 h-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              className={`p-2.5 rounded-full transition-colors ${
                repeat !== 'off' ? 'text-[var(--accent)]' : 'text-[#A1A1AA] hover:text-white'
              }`}
              aria-label="Repeat"
            >
              {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
            </button>
          </div>

          <div className="flex items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                setNowPlayingOpen(false);
                setEffectsOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05] transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Audio Effects</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNowPlayingOpen(false);
                setQueueOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05] transition-colors"
            >
              <ListMusic className="w-4 h-4" />
              <span>Upcoming Queue</span>
            </button>
          </div>
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
}
