import { useState } from 'react';
import { FileText, Heart, ListPlus, MoreHorizontal, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import type { Track } from '../types/music';
import { formatDuration, formatPlays } from '../types/music';
import { MediaImage } from './MediaImage';

interface TrackRowProps {
  track: Track;
  index?: number;
  queueContext?: Track[];
  showCover?: boolean;
  showPlays?: boolean;
  showAlbum?: boolean;
  playlistId?: string;
  onOpenLyrics?: (track: Track) => void;
}

export function TrackRow({
  track,
  index,
  queueContext,
  showCover = true,
  showPlays = false,
  showAlbum = false,
  playlistId,
  onOpenLyrics,
}: TrackRowProps) {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayPause,
    profile,
    toggleFavoriteTrack,
    playlists,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    addToQueueNext,
    lyricsMap,
    navigate,
  } = useMusic();

  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentTrack?.id === track.id;
  const isPlayingThis = isCurrent && isPlaying;
  const isFav = Boolean(profile?.favoriteTrackIds.includes(track.id));
  const hasLyrics = Boolean(lyricsMap[track.id]?.text?.trim());

  const handlePlayClick = () => {
    if (isCurrent) {
      void togglePlayPause();
    } else {
      void playTrack(track, queueContext);
    }
  };

  return (
    <div
      className={`group relative grid items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
        showAlbum
          ? 'grid-cols-[28px_1fr_minmax(120px,0.7fr)_auto_auto] sm:grid-cols-[32px_1fr_minmax(120px,0.7fr)_auto_auto]'
          : 'grid-cols-[28px_1fr_auto_auto]'
      } ${isCurrent ? 'bg-white/[0.06]' : 'hover:bg-white/[0.035]'}`}
    >
      {/* Index / Play toggle */}
      <button
        type="button"
        onClick={handlePlayClick}
        className="w-7 h-7 flex items-center justify-center rounded-md text-[#A1A1AA] hover:text-white shrink-0"
        aria-label={isPlayingThis ? `Pause ${track.title}` : `Play ${track.title}`}
      >
        <span className={`font-mono-tabular text-xs group-hover:hidden ${isCurrent ? 'text-[var(--accent)] font-medium' : ''}`}>
          {isPlayingThis ? '♪' : index ?? track.trackNumber}
        </span>
        <span className="hidden group-hover:flex items-center justify-center">
          {isPlayingThis ? (
            <Pause className="w-3.5 h-3.5 fill-current text-[var(--accent)]" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5 text-[#F4F3EF]" />
          )}
        </span>
      </button>

      {/* Title & artist */}
      <button
        type="button"
        onClick={handlePlayClick}
        className="flex items-center gap-3 min-w-0 text-left"
      >
        {showCover && (
          <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 bg-[#17171C]">
            <MediaImage src={track.coverUrl} alt={track.title} accentColor={track.accentColor} />
          </div>
        )}
        <div className="min-w-0">
          <p
            className={`text-sm font-medium truncate ${
              isCurrent ? 'text-[var(--accent)]' : 'text-[#F4F3EF]'
            }`}
          >
            {track.title}
          </p>
          <p className="text-xs text-[#A1A1AA] truncate">
            {track.artistName}
            {track.featuredArtists.length > 0 ? ` · feat. ${track.featuredArtists.join(', ')}` : ''}
            {track.status === 'draft' ? ' · Draft' : ''}
          </p>
        </div>
      </button>

      {/* Optional album column */}
      {showAlbum && (
        <button
          type="button"
          onClick={() => navigate({ view: 'release', releaseId: track.releaseId })}
          className="hidden sm:block text-xs text-[#A1A1AA] hover:text-[#F4F3EF] truncate text-left"
        >
          {track.releaseTitle}
        </button>
      )}

      {/* Plays & Duration */}
      <div className="flex items-center gap-3 shrink-0">
        {showPlays && (
          <span className="hidden md:inline font-mono-tabular text-xs text-[#71717A]">
            {formatPlays(track.playCount)} plays
          </span>
        )}
        <button
          type="button"
          onClick={() => void toggleFavoriteTrack(track.id)}
          className={`p-1.5 rounded-full transition-opacity ${
            isFav
              ? 'text-[var(--accent)] opacity-100'
              : 'text-[#71717A] opacity-0 group-hover:opacity-100 hover:text-white'
          }`}
          aria-label={isFav ? 'Remove favourite' : 'Favourite track'}
        >
          <Heart className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
        </button>
        <span className="font-mono-tabular text-xs text-[#A1A1AA] w-10 text-right">
          {formatDuration(track.duration)}
        </span>
      </div>

      {/* Actions menu */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="p-1.5 rounded-md text-[#71717A] hover:text-white hover:bg-white/[0.06] transition-colors"
          aria-label="Track options"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {menuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} aria-hidden="true" />
            <div className="absolute right-0 top-8 z-40 w-52 bg-[#17171C] border border-white/[0.1] rounded-xl shadow-2xl p-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  addToQueueNext(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[#F4F3EF] hover:bg-white/[0.07] text-left"
              >
                <ListPlus className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>Play next</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void toggleFavoriteTrack(track.id);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[#F4F3EF] hover:bg-white/[0.07] text-left"
              >
                <Heart className="w-3.5 h-3.5 text-[#A1A1AA]" fill={isFav ? 'currentColor' : 'none'} />
                <span>{isFav ? 'Remove favourite' : 'Add to favourites'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onOpenLyrics) {
                    onOpenLyrics(track);
                  } else {
                    navigate({ view: 'release', releaseId: track.releaseId, lyricsTrackId: track.id });
                  }
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[#F4F3EF] hover:bg-white/[0.07] text-left"
              >
                <FileText
                  className={`w-3.5 h-3.5 ${hasLyrics ? 'text-[var(--accent)]' : 'text-[#A1A1AA]'}`}
                />
                <span>{hasLyrics ? 'View lyrics' : 'Add lyrics'}</span>
              </button>

              {playlistId && (
                <button
                  type="button"
                  onClick={() => {
                    void removeTrackFromPlaylist(playlistId, track.id);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-red-400 hover:bg-white/[0.07] text-left"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove from playlist</span>
                </button>
              )}

              {playlists.length > 0 && (
                <div className="mt-1 pt-1 border-t border-white/[0.07]">
                  <p className="px-2.5 py-1 text-[10px] text-[#71717A]">Add to playlist</p>
                  {playlists.slice(0, 6).map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        void addTrackToPlaylist(pl.id, track.id);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.07] text-left truncate"
                    >
                      <Plus className="w-3 h-3 shrink-0" />
                      <span className="truncate">{pl.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
