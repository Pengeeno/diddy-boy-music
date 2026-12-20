import { useEffect, useState } from 'react';
import { Play, Shuffle } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import type { ReleaseType } from '../types/music';
import { formatPlays } from '../types/music';
import { MediaImage } from '../components/MediaImage';
import { ReleaseCard } from '../components/ReleaseCard';
import { TrackRow } from '../components/TrackRow';

export function ArtistPage({ artistId }: { artistId: string }) {
  const {
    artists,
    releases,
    tracks,
    artworks,
    playTrack,
    setLightboxArtwork,
    setContextAccent,
    navigate,
  } = useMusic();

  const [discogFilter, setDiscogFilter] = useState<'all' | ReleaseType>('all');
  const artist = artists.find((a) => a.id === artistId || a.slug === artistId) || artists[0];

  useEffect(() => {
    if (artist?.avatarUrl) {
      setContextAccent(artist.avatarUrl, artist.accentColor);
    }
  }, [artist, setContextAccent]);

  if (!artist) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="font-display text-xl text-[#F4F3EF]">Artist not found</p>
        <button
          type="button"
          onClick={() => navigate({ view: 'music' })}
          className="text-sm text-[var(--accent)] hover:underline"
        >
          Back to catalogue
        </button>
      </div>
    );
  }

  const artistReleases = releases.filter((r) => r.artistId === artist.id);
  const filteredReleases =
    discogFilter === 'all'
      ? artistReleases
      : artistReleases.filter((r) => r.type === discogFilter);

  const popularTracks = tracks
    .filter((t) => t.artistId === artist.id || t.featuredArtists.includes(artist.name))
    .sort((a, b) => b.playCount - a.playCount)
    .slice(0, 6);

  const artistArtwork = artworks.filter((a) => a.artistId === artist.id);
  const latestRelease = artistReleases[0];

  return (
    <div className="space-y-10 pb-8 animate-fade-up">
      {/* Artist Banner Hero */}
      <section className="relative rounded-2xl overflow-hidden bg-[#111115] min-h-[280px] sm:min-h-[320px] flex items-end">
        <div className="absolute inset-0">
          <MediaImage
            src={artist.bannerUrl || artist.avatarUrl}
            alt={`${artist.name} banner`}
            accentColor={artist.accentColor}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/65 to-transparent" />
        </div>

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end gap-6">
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl overflow-hidden shrink-0 shadow-2xl border border-white/10 bg-[#17171C]">
            <MediaImage src={artist.avatarUrl} alt={artist.name} accentColor={artist.accentColor} />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs text-[#D4D4D8]">
              Artist
              {artist.origin ? ` · ${artist.origin}` : ''}
              <span aria-hidden="true"> · </span>
              <span className="font-mono-tabular">
                {formatPlays(artist.monthlyListeners)} monthly listeners
              </span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono-tabular">{formatPlays(artist.totalPlays)} total plays</span>
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F4F3EF]">
              {artist.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (popularTracks[0]) void playTrack(popularTracks[0], popularTracks);
                }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-transform hover:scale-[1.02]"
                style={{ backgroundColor: artist.accentColor || 'var(--accent)', color: '#09090B' }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play top tracks</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const shuffled = [...popularTracks].sort(() => Math.random() - 0.5);
                  if (shuffled[0]) void playTrack(shuffled[0], shuffled);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-white/10 text-[#F4F3EF] hover:bg-white/15 backdrop-blur-sm"
              >
                <Shuffle className="w-4 h-4" />
                <span>Shuffle</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Bio + Latest Release */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8">
        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Biography</h2>
          <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">{artist.bio}</p>
        </div>

        {latestRelease && (
          <div className="space-y-3">
            <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Latest Release</h2>
            <button
              type="button"
              onClick={() => navigate({ view: 'release', releaseId: latestRelease.id })}
              className="w-full flex items-center gap-4 p-3 rounded-xl bg-[#111115] border border-white/[0.06] hover:border-white/[0.14] transition-colors text-left"
            >
              <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0">
                <MediaImage src={latestRelease.coverUrl} alt={latestRelease.title} accentColor={latestRelease.accentColor} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#71717A] capitalize">
                  {latestRelease.type} · {latestRelease.releaseDate}
                </p>
                <p className="font-display text-lg font-bold text-[#F4F3EF] truncate mt-0.5">
                  {latestRelease.title}
                </p>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  {latestRelease.trackCount} {latestRelease.trackCount === 1 ? 'track' : 'tracks'}
                </p>
              </div>
            </button>
          </div>
        )}
      </section>

      {/* Popular Tracks */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
          Popular Tracks
        </h2>
        <div className="divide-y divide-white/[0.04]">
          {popularTracks.length === 0 ? (
            <p className="text-xs text-[#71717A] py-6">No tracks published for this artist yet.</p>
          ) : (
            popularTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx + 1}
                showPlays
                showAlbum
                queueContext={popularTracks}
              />
            ))
          )}
        </div>
      </section>

      {/* Complete Discography */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            Discography
          </h2>
          <div className="inline-flex items-center gap-1 p-1 bg-[#111115] border border-white/[0.06] rounded-lg">
            {(['all', 'album', 'ep', 'single'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDiscogFilter(t)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  discogFilter === t
                    ? 'bg-[#F4F3EF] text-[#09090B]'
                    : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
                }`}
              >
                {t === 'all' ? 'All' : t === 'ep' ? 'EPs' : `${t}s`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {filteredReleases.map((rel) => (
            <ReleaseCard key={rel.id} release={rel} />
          ))}
        </div>
      </section>

      {/* Artist Artwork Gallery */}
      {artistArtwork.length > 0 && (
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            Artwork Gallery
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {artistArtwork.map((art) => (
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
