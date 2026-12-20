import { Pause, Play } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import type { Release } from '../types/music';
import { formatReleaseDate } from '../types/music';
import { MediaImage } from './MediaImage';

interface ReleaseCardProps {
  release: Release;
}

export function ReleaseCard({ release }: ReleaseCardProps) {
  const { navigate, playRelease, currentTrack, isPlaying, togglePlayPause } = useMusic();
  const isCurrentRelease = currentTrack?.releaseId === release.id;
  const isPlayingThis = isCurrentRelease && isPlaying;

  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCurrentRelease) {
      void togglePlayPause();
    } else {
      void playRelease(release.id);
    }
  };

  return (
    <article
      onClick={() => navigate({ view: 'release', releaseId: release.id })}
      className="group cursor-pointer flex flex-col gap-3 rounded-xl p-2 -m-2 hover:bg-white/[0.03] transition-colors"
    >
      <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#141418]">
        <MediaImage
          src={release.coverUrl}
          alt={`${release.title} by ${release.artistName}`}
          accentColor={release.accentColor}
          fallbackLabel={release.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <button
          type="button"
          onClick={handlePlay}
          aria-label={isPlayingThis ? `Pause ${release.title}` : `Play ${release.title}`}
          className={`absolute bottom-3 right-3 w-11 h-11 rounded-full flex items-center justify-center shadow-xl transition-all duration-150 ${
            isPlayingThis
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
          } hover:scale-105`}
          style={{ backgroundColor: release.accentColor || 'var(--accent)', color: '#09090B' }}
        >
          {isPlayingThis ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
      </div>

      <div className="min-w-0 px-0.5">
        <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[#F4F3EF] truncate group-hover:text-white">
          {release.title}
        </h3>
        <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
          {release.artistName}
          <span aria-hidden="true"> · </span>
          <span className="capitalize">{release.type}</span>
          {release.releaseDate && (
            <>
              <span aria-hidden="true"> · </span>
              <span>{formatReleaseDate(release.releaseDate).split(', ')[1] || release.releaseDate.slice(0, 4)}</span>
            </>
          )}
          {release.status === 'draft' && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="text-amber-400">Draft</span>
            </>
          )}
        </p>
      </div>
    </article>
  );
}
