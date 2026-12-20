import { useMemo, useState } from 'react';
import { Clock, Heart, LogIn } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { formatPlays } from '../types/music';
import { MediaImage } from '../components/MediaImage';
import { ReleaseCard } from '../components/ReleaseCard';
import { TrackRow } from '../components/TrackRow';

type LibraryTab = 'favourites' | 'saved' | 'history' | 'stats';

export function LibraryPage() {
  const { user, signIn, profile, tracks, releases, artists, history, playTrack, navigate } =
    useMusic();
  const [tab, setTab] = useState<LibraryTab>('favourites');

  const favTracks = useMemo(
    () =>
      (profile?.favoriteTrackIds || [])
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [profile, tracks],
  );

  const favReleases = useMemo(
    () =>
      (profile?.favoriteReleaseIds || [])
        .map((id) => releases.find((r) => r.id === id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [profile, releases],
  );

  const savedReleases = useMemo(
    () =>
      (profile?.savedReleaseIds || [])
        .map((id) => releases.find((r) => r.id === id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [profile, releases],
  );

  // Listening stats computed from user's history + catalogue totals
  const topPlayedTracks = useMemo(() => {
    const counts = new Map<string, number>();
    history.forEach((h) => counts.set(h.trackId, (counts.get(h.trackId) || 0) + 1));
    if (counts.size === 0) {
      return [...tracks]
        .filter((t) => t.status === 'published')
        .sort((a, b) => b.playCount - a.playCount)
        .slice(0, 6)
        .map((track) => ({ track, count: track.playCount, isGlobal: true }));
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({ track: tracks.find((t) => t.id === id), count, isGlobal: false }))
      .filter((item): item is { track: NonNullable<typeof item.track>; count: number; isGlobal: boolean } => Boolean(item.track))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [history, tracks]);

  const topArtists = useMemo(() => {
    const counts = new Map<string, number>();
    history.forEach((h) => counts.set(h.artistId, (counts.get(h.artistId) || 0) + 1));
    if (counts.size === 0) {
      return [...artists]
        .sort((a, b) => b.totalPlays - a.totalPlays)
        .map((artist) => ({ artist, count: artist.totalPlays, isGlobal: true }));
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({ artist: artists.find((a) => a.id === id), count, isGlobal: false }))
      .filter((item): item is { artist: NonNullable<typeof item.artist>; count: number; isGlobal: boolean } => Boolean(item.artist))
      .sort((a, b) => b.count - a.count);
  }, [history, artists]);

  return (
    <div className="space-y-8 pb-8 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]">
            Personal Library
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            {user ? 'Synced to your account across devices' : 'Stored locally — sign in to sync across devices'}
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => void signIn()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white transition-colors w-fit whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in to sync</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#111115] border border-white/[0.06] rounded-lg">
        {(
          [
            { id: 'favourites', label: 'Favourites' },
            { id: 'saved', label: 'Saved Releases' },
            { id: 'history', label: 'History' },
            { id: 'stats', label: 'Most Played' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#F4F3EF] text-[#09090B]'
                : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'favourites' && (
        <div className="space-y-10">
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#F4F3EF]">
              Favourite Songs
            </h2>
            {favTracks.length === 0 ? (
              <div className="py-12 px-6 rounded-xl bg-[#111115] border border-white/[0.06] text-center space-y-2">
                <Heart className="w-6 h-6 text-[#71717A] mx-auto" />
                <p className="text-sm text-[#F4F3EF] font-medium">No favourite songs yet</p>
                <p className="text-xs text-[#71717A]">Tap the heart icon on any track to keep it here.</p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.04]">
                {favTracks.map((t, idx) => (
                  <TrackRow key={t.id} track={t} index={idx + 1} showAlbum queueContext={favTracks} />
                ))}
              </div>
            )}
          </section>

          {favReleases.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#F4F3EF]">
                Favourite Releases
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                {favReleases.map((rel) => (
                  <ReleaseCard key={rel.id} release={rel} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'saved' && (
        <section className="space-y-4">
          {savedReleases.length === 0 ? (
            <div className="py-14 px-6 rounded-xl bg-[#111115] border border-white/[0.06] text-center space-y-2">
              <p className="text-sm font-medium text-[#F4F3EF]">No saved releases yet</p>
              <p className="text-xs text-[#71717A]">
                Open any album, EP, or single and click Save to library.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {savedReleases.map((rel) => (
                <ReleaseCard key={rel.id} release={rel} />
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'history' && (
        <section className="space-y-3">
          {history.length === 0 ? (
            <div className="py-14 px-6 rounded-xl bg-[#111115] border border-white/[0.06] text-center space-y-2">
              <Clock className="w-6 h-6 text-[#71717A] mx-auto" />
              <p className="text-sm font-medium text-[#F4F3EF]">No listening history yet</p>
              <p className="text-xs text-[#71717A]">Tracks you play will appear here automatically.</p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04] bg-[#111115] border border-white/[0.06] rounded-xl overflow-hidden">
              {history.map((item) => {
                const track = tracks.find((t) => t.id === item.trackId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (track) void playTrack(track);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 hover:bg-white/[0.04] transition-colors text-left"
                  >
                    <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 bg-[#17171C]">
                      <MediaImage src={item.coverUrl} alt={item.trackTitle} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#F4F3EF] truncate">{item.trackTitle}</p>
                      <p className="text-xs text-[#A1A1AA] truncate">{item.artistName}</p>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-[#71717A] whitespace-nowrap">
                      {typeof item.playedAt === 'string' && item.playedAt
                        ? new Date(item.playedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Recent'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'stats' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8">
          <section className="space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Most Played Songs</h2>
              <p className="text-xs text-[#71717A] mt-0.5">
                {history.length > 0 ? 'Based on your listening sessions' : 'Based on catalogue plays'}
              </p>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {topPlayedTracks.map(({ track, count, isGlobal }, idx) => (
                <div key={track.id} className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <TrackRow
                      track={track}
                      index={idx + 1}
                      queueContext={topPlayedTracks.map((x) => x.track)}
                    />
                  </div>
                  <span className="font-mono-tabular text-xs text-[#A1A1AA] whitespace-nowrap pr-2">
                    {isGlobal ? formatPlays(count) : count} {count === 1 ? 'play' : 'plays'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Most Played Artists</h2>
              <p className="text-xs text-[#71717A] mt-0.5">
                {history.length > 0 ? 'From your recent spins' : 'Catalogue leaders'}
              </p>
            </div>
            <div className="space-y-3">
              {topArtists.map(({ artist, count, isGlobal }) => (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => navigate({ view: 'artist', artistId: artist.id })}
                  className="w-full flex items-center gap-4 p-3 rounded-xl bg-[#111115] border border-white/[0.06] hover:border-white/[0.14] transition-colors text-left"
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden shrink-0">
                    <MediaImage src={artist.avatarUrl} alt={artist.name} accentColor={artist.accentColor} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-base font-semibold text-[#F4F3EF] truncate">
                      {artist.name}
                    </p>
                    <p className="text-xs text-[#A1A1AA] font-mono-tabular">
                      {isGlobal ? formatPlays(count) : count} plays
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
