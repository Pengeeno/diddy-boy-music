import { useEffect } from 'react';
import { ArrowLeft, Bookmark, Heart, Play, Shuffle } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { formatPlays, formatReleaseDate, formatTotalDuration } from '../types/music';
import { MediaImage } from '../components/MediaImage';
import { TrackRow } from '../components/TrackRow';

export function ReleasePage({ releaseId }: { releaseId: string }) {
  const {
    releases,
    tracks,
    artworks,
    profile,
    playRelease,
    toggleFavoriteRelease,
    toggleSavedRelease,
    setLightboxArtwork,
    setContextAccent,
    navigate,
  } = useMusic();

  const release = releases.find((r) => r.id === releaseId);

  useEffect(() => {
    if (release?.coverUrl) {
      setContextAccent(release.coverUrl, release.accentColor);
    }
  }, [release, setContextAccent]);

  if (!release) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="font-display text-xl text-[#F4F3EF]">Release not found</p>
        <button
          type="button"
          onClick={() => navigate({ view: 'music' })}
          className="text-sm text-[var(--accent)] hover:underline"
        >
          Return to Music
        </button>
      </div>
    );
  }

  const releaseTracks = tracks
    .filter((t) => t.releaseId === release.id)
    .sort((a, b) => a.trackNumber - b.trackNumber);
  const relatedArtwork = artworks.filter((a) => a.releaseId === release.id);
  const totalDur =
    releaseTracks.reduce((acc, t) => acc + (t.duration || 0), 0) || release.totalDuration;
  const isFav = Boolean(profile?.favoriteReleaseIds.includes(release.id));
  const isSaved = Boolean(profile?.savedReleaseIds.includes(release.id));

  return (
    <div className="space-y-10 pb-8 animate-fade-up">
      <button
        type="button"
        onClick={() => navigate({ view: 'music' })}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F3EF] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Music</span>
      </button>

      {/* Release Hero */}
      <section className="grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[320px_1fr] gap-8 items-end">
        <div className="w-full max-w-[320px] aspect-square rounded-2xl overflow-hidden bg-[#141418] shadow-[0_28px_75px_rgba(0,0,0,0.65)]">
          <MediaImage
            src={release.coverUrl}
            alt={release.title}
            accentColor={release.accentColor}
          />
        </div>

        <div className="space-y-4">
          <p className="text-xs text-[#A1A1AA]">
            <span className="capitalize">{release.type}</span>
            <span aria-hidden="true"> · </span>
            <span>{formatReleaseDate(release.releaseDate)}</span>
            {release.isSample && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-[#71717A]">Sample Demonstration</span>
              </>
            )}
            {release.status === 'draft' && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-amber-400">Draft</span>
              </>
            )}
          </p>

          <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold tracking-tight text-[#F4F3EF] leading-[1.05]">
            {release.title}
          </h1>

          <div className="flex flex-wrap items-center gap-2 text-sm text-[#A1A1AA]">
            <button
              type="button"
              onClick={() => navigate({ view: 'artist', artistId: release.artistId })}
              className="font-semibold text-[#F4F3EF] hover:underline"
            >
              {release.artistName}
            </button>
            {release.featuredArtists.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>feat. {release.featuredArtists.join(', ')}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {releaseTracks.length} {releaseTracks.length === 1 ? 'track' : 'tracks'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{formatTotalDuration(totalDur)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{formatPlays(release.playCount)} plays</span>
          </div>

          {release.description && (
            <p className="text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
              {release.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void playRelease(release.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-transform hover:scale-[1.02]"
              style={{ backgroundColor: release.accentColor || 'var(--accent)', color: '#09090B' }}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play</span>
            </button>

            <button
              type="button"
              onClick={() => void playRelease(release.id, true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1]"
            >
              <Shuffle className="w-4 h-4" />
              <span>Shuffle</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleFavoriteRelease(release.id)}
              className={`p-2.5 rounded-lg border transition-colors ${
                isFav
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-white/[0.08] text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
              aria-label={isFav ? 'Remove favourite release' : 'Favourite release'}
            >
              <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={() => void toggleSavedRelease(release.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors ${
                isSaved
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-white/[0.08] text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
              <span>{isSaved ? 'Saved' : 'Save to library'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Tracklist */}
      <section className="space-y-3">
        <div className="px-3 pb-2 border-b border-white/[0.06] flex items-center justify-between text-xs text-[#71717A]">
          <span>Tracklist</span>
          <span>Duration</span>
        </div>

        <div className="divide-y divide-white/[0.03]">
          {releaseTracks.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#71717A]">
              No tracks uploaded to this release yet.
            </p>
          ) : (
            releaseTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx + 1}
                showCover={false}
                showPlays
                queueContext={releaseTracks}
              />
            ))
          )}
        </div>
      </section>

      {/* Credits */}
      {release.credits && (
        <section className="pt-6 border-t border-white/[0.06] space-y-2">
          <h2 className="font-display text-lg font-semibold text-[#F4F3EF]">
            Featured Artists & Credits
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed max-w-3xl">
            {release.credits}
          </p>
        </section>
      )}

      {/* Additional Release Artwork */}
      {relatedArtwork.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Release Artwork</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {relatedArtwork.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => setLightboxArtwork(art)}
                className="group relative aspect-square rounded-xl overflow-hidden bg-[#141418] text-left"
              >
                <MediaImage
                  src={art.imageUrl}
                  alt={art.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-xs font-medium text-white truncate">{art.title}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
