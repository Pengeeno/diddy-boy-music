import { ArrowRight, LogIn, Play, Shuffle, Upload } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { formatPlays, formatReleaseDate, formatTotalDuration } from '../types/music';
import { MediaImage } from '../components/MediaImage';
import { ReleaseCard } from '../components/ReleaseCard';
import { TrackRow } from '../components/TrackRow';

export function HomePage() {
  const {
    user,
    openAuthModal,
    artists,
    releases,
    tracks,
    history,
    profile,
    navigate,
    playRelease,
    playTrack,
  } = useMusic();

  const publishedReleases = releases.filter((r) => r.status === 'published');
  const heroRelease = publishedReleases[0];
  const recentReleases = publishedReleases.slice(0, 6);

  const recentPlayedTracks = (() => {
    const seen = new Set<string>();
    const list: typeof tracks = [];
    for (const h of history) {
      if (seen.has(h.trackId)) continue;
      const found = tracks.find((t) => t.id === h.trackId);
      if (found) {
        seen.add(found.id);
        list.push(found);
      }
      if (list.length >= 4) break;
    }
    return list;
  })();

  const savedReleases = publishedReleases.filter(
    (r) =>
      profile?.savedReleaseIds.includes(r.id) || profile?.favoriteReleaseIds.includes(r.id),
  );

  // Clean empty initial screen — invites user to sign in and upload their own music
  if (publishedReleases.length === 0) {
    return (
      <div className="min-h-[72vh] flex items-center justify-center animate-fade-up">
        <div className="max-w-xl w-full text-center space-y-6 py-12 px-4">
          <p className="text-xs font-medium text-[#A1A1AA]">Private Music Archive</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F4F3EF] leading-[1.08]">
            Your music, ready to stream
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
            No tracks have been uploaded yet. Sign in with your account to create artist profiles, upload MP3, WAV, M4A, or FLAC audio, add cover artwork, and publish releases.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {user ? (
              <button
                type="button"
                onClick={() => navigate({ view: 'admin' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-transform hover:scale-[1.02]"
                style={{ backgroundColor: 'var(--accent)', color: '#09090B' }}
              >
                <Upload className="w-4 h-4" />
                <span>Upload music</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-transform hover:scale-[1.02]"
                  style={{ backgroundColor: 'var(--accent)', color: '#09090B' }}
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign in</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white transition-colors"
                >
                  <span>Sign up</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'admin' })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1] transition-colors"
                >
                  <span>Open studio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12 pb-8 animate-fade-up">
      {/* Split Editorial Hero */}
      {heroRelease && (
        <section className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-12 items-stretch">
          <div className="flex flex-col justify-between gap-6 py-2">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#A1A1AA]">
                Latest Release
                <span aria-hidden="true"> · </span>
                <span className="capitalize">{heroRelease.type}</span>
                <span aria-hidden="true"> · </span>
                <span>{formatReleaseDate(heroRelease.releaseDate)}</span>
              </p>

              <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold tracking-tight text-[#F4F3EF] leading-[1.05]">
                {heroRelease.title}
              </h1>

              {heroRelease.description && (
                <p className="text-sm sm:text-base text-[#A1A1AA] max-w-xl leading-relaxed">
                  {heroRelease.description}
                </p>
              )}

              <p className="text-xs text-[#71717A] font-mono-tabular">
                {heroRelease.artistName}
                <span aria-hidden="true"> · </span>
                {heroRelease.trackCount} {heroRelease.trackCount === 1 ? 'track' : 'tracks'}
                <span aria-hidden="true"> · </span>
                {formatTotalDuration(heroRelease.totalDuration)}
                <span aria-hidden="true"> · </span>
                {formatPlays(heroRelease.playCount)} plays
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void playRelease(heroRelease.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
                style={{ backgroundColor: heroRelease.accentColor || 'var(--accent)', color: '#09090B' }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play release</span>
              </button>
              <button
                type="button"
                onClick={() => void playRelease(heroRelease.id, true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1] transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ view: 'release', releaseId: heroRelease.id })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-[#A1A1AA] hover:text-[#F4F3EF] transition-colors whitespace-nowrap"
              >
                <span>View release</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate({ view: 'release', releaseId: heroRelease.id })}
            className="group relative aspect-square lg:aspect-auto lg:min-h-[340px] max-w-[440px] lg:max-w-none w-full mx-auto rounded-2xl overflow-hidden bg-[#141418] shadow-[0_24px_70px_rgba(0,0,0,0.6)]"
            aria-label={`Open ${heroRelease.title}`}
          >
            <MediaImage
              src={heroRelease.coverUrl}
              alt={heroRelease.title}
              accentColor={heroRelease.accentColor}
              fallbackLabel={heroRelease.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>
        </section>
      )}

      {/* Recent Releases */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              Recent Releases
            </h2>
            <p className="text-xs text-[#71717A] mt-0.5">Ordered by release date</p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ view: 'music' })}
            className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F3EF] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Browse all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {recentReleases.map((rel) => (
            <ReleaseCard key={rel.id} release={rel} />
          ))}
        </div>
      </section>

      {/* Recently Played + Personal Library */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-4">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#F4F3EF]">
              {recentPlayedTracks.length > 0 ? 'Recently Played' : 'Popular Tracks'}
            </h2>
            <button
              type="button"
              onClick={() => navigate({ view: 'library' })}
              className="text-xs text-[#A1A1AA] hover:text-[#F4F3EF] whitespace-nowrap"
            >
              View history
            </button>
          </div>

          <div className="divide-y divide-white/[0.04]">
            {(recentPlayedTracks.length > 0
              ? recentPlayedTracks
              : [...tracks]
                  .filter((t) => t.status === 'published')
                  .sort((a, b) => b.playCount - a.playCount)
                  .slice(0, 4)
            ).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx + 1}
                showPlays
                queueContext={tracks.filter((t) => t.status === 'published')}
              />
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#F4F3EF]">
              Your Library
            </h2>
            <button
              type="button"
              onClick={() => navigate({ view: 'library' })}
              className="text-xs text-[#A1A1AA] hover:text-[#F4F3EF] whitespace-nowrap"
            >
              Open library
            </button>
          </div>

          {savedReleases.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {savedReleases.slice(0, 4).map((rel) => (
                <ReleaseCard key={rel.id} release={rel} />
              ))}
            </div>
          ) : (
            <div className="bg-[#111115] border border-white/[0.07] rounded-xl p-6 space-y-3">
              <p className="text-sm font-medium text-[#F4F3EF]">Start building your collection</p>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Save releases, favourite tracks, and curate playlists synced to your account.
              </p>
              <button
                type="button"
                onClick={() => {
                  const firstTrack = tracks.find((t) => t.status === 'published' && t.audioUrl);
                  if (firstTrack) {
                    void playTrack(firstTrack, tracks.filter((t) => t.status === 'published'));
                  } else {
                    navigate({ view: 'admin' });
                  }
                }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload more music</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Featured Artists */}
      {artists.length > 0 && (
        <section className="space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              Artists
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {artists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => navigate({ view: 'artist', artistId: artist.id })}
                className="group flex items-center gap-5 p-4 rounded-2xl bg-[#111115] border border-white/[0.06] hover:border-white/[0.14] transition-colors text-left"
              >
                <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-[#17171C]">
                  <MediaImage
                    src={artist.avatarUrl}
                    alt={artist.name}
                    accentColor={artist.accentColor}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h3 className="font-display text-xl font-bold text-[#F4F3EF] group-hover:text-white truncate">
                    {artist.name}
                  </h3>
                  <p className="text-xs text-[#A1A1AA]">
                    {artist.origin ? `${artist.origin} · ` : ''}
                    <span className="font-mono-tabular">{formatPlays(artist.totalPlays)} plays</span>
                  </p>
                  {artist.bio && (
                    <p className="text-xs text-[#71717A] line-clamp-2 leading-relaxed">
                      {artist.bio}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
