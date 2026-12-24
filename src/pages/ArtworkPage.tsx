import { useMemo, useState } from 'react';
import { ArrowUpRight, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import type { Artwork, ArtworkCategory } from '../types/music';
import { MediaImage } from '../components/MediaImage';

const CATEGORY_TABS: { id: 'all' | ArtworkCategory; label: string }[] = [
  { id: 'all', label: 'All Artwork' },
  { id: 'album-cover', label: 'Album Covers' },
  { id: 'single-cover', label: 'Single Covers' },
  { id: 'alternative-cover', label: 'Alternative Covers' },
  { id: 'cd-artwork', label: 'CD Artwork' },
  { id: 'poster', label: 'Posters' },
  { id: 'unreleased', label: 'Unreleased' },
];

export function ArtworkPage() {
  const {
    user,
    canManageItem,
    artworks,
    releases,
    tracks,
    upsertArtwork,
    removeArtwork,
    setLightboxArtwork,
    notify,
    navigate,
  } = useMusic();
  const [category, setCategory] = useState<'all' | ArtworkCategory>('all');
  const [syncing, setSyncing] = useState(false);
  const [cleaning, setCleaning] = useState(false);

  const { combinedArtworks, unsyncedArtworks, duplicateTrackArtworks } = useMemo(() => {
    const releaseMap = new Map(releases.map((r) => [r.id, r]));

    // Prefer release/manual artworks over auto-created per-track copies (trk-cover-*)
    const sortedArtworks = [...artworks].sort((a, b) => {
      const aIsTrk = a.id.startsWith('trk-cover-') ? 1 : 0;
      const bIsTrk = b.id.startsWith('trk-cover-') ? 1 : 0;
      return aIsTrk - bIsTrk;
    });

    const dedupedStored: Artwork[] = [];
    const duplicates: Artwork[] = [];
    const seenIds = new Set<string>();
    const seenUrlsByRelease = new Set<string>();

    for (const a of sortedArtworks) {
      const url = a.imageUrl?.trim() || '';
      const key = a.releaseId && url ? `${a.releaseId}::${url}` : '';
      const rel = a.releaseId ? releaseMap.get(a.releaseId) : undefined;
      const matchesReleaseCover = Boolean(
        a.id.startsWith('trk-cover-') && rel && rel.coverUrl?.trim() === url,
      );

      if ((key && seenUrlsByRelease.has(key)) || matchesReleaseCover) {
        if (a.id.startsWith('trk-cover-')) {
          duplicates.push(a);
        }
        continue;
      }

      seenIds.add(a.id);
      if (key) seenUrlsByRelease.add(key);
      dedupedStored.push(a);
    }

    const derived: Artwork[] = [];

    for (const r of releases) {
      const url = r.coverUrl?.trim();
      const artId = `rel-cover-${r.id}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      if (!url || seenIds.has(artId) || seenUrlsByRelease.has(`${r.id}::${url}`)) continue;
      seenIds.add(artId);
      seenUrlsByRelease.add(`${r.id}::${url}`);
      derived.push({
        id: artId,
        ownerId: r.ownerId,
        title: r.title,
        category: r.type === 'single' ? 'single-cover' : 'album-cover',
        imageUrl: url,
        artistId: r.artistId,
        artistName: r.artistName,
        releaseId: r.id,
        releaseTitle: r.title,
        description: `Cover artwork for "${r.title}"`,
        status: r.status,
        isSample: r.isSample,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      });
    }

    for (const t of tracks) {
      const url = t.coverUrl?.trim();
      const artId = `trk-cover-${t.id}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      if (!url || seenIds.has(artId) || seenUrlsByRelease.has(`${t.releaseId}::${url}`)) continue;
      seenIds.add(artId);
      seenUrlsByRelease.add(`${t.releaseId}::${url}`);
      const rel = releaseMap.get(t.releaseId);
      derived.push({
        id: artId,
        ownerId: t.ownerId,
        title: t.title,
        category: rel?.type === 'single' ? 'single-cover' : 'album-cover',
        imageUrl: url,
        artistId: t.artistId,
        artistName: t.artistName,
        releaseId: t.releaseId,
        releaseTitle: t.releaseTitle,
        description: `Artwork for "${t.title}"`,
        status: t.status,
        isSample: t.isSample,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      });
    }

    return {
      combinedArtworks: [...dedupedStored, ...derived],
      unsyncedArtworks: derived,
      duplicateTrackArtworks: duplicates,
    };
  }, [artworks, releases, tracks]);

  const syncableArtworks =
    user && user.emailVerified
      ? unsyncedArtworks.filter((a) => canManageItem(a.ownerId))
      : [];

  const removableDuplicates =
    user && user.emailVerified
      ? duplicateTrackArtworks.filter((a) => canManageItem(a.ownerId))
      : [];

  const handleSyncExisting = async () => {
    if (syncableArtworks.length === 0 || syncing) return;
    setSyncing(true);
    let saved = 0;
    try {
      for (const art of syncableArtworks) {
        try {
          await upsertArtwork(art, true);
          saved += 1;
        } catch (err) {
          console.warn('Could not sync existing cover:', art.id, err);
        }
      }
      if (saved > 0) {
        notify(`Saved ${saved} existing ${saved === 1 ? 'cover' : 'covers'} to Artwork`, 'success');
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleRemoveDuplicates = async () => {
    if (removableDuplicates.length === 0 || cleaning) return;
    setCleaning(true);
    let removed = 0;
    try {
      for (const dup of removableDuplicates) {
        try {
          await removeArtwork(dup.id, { skipTrash: true });
          removed += 1;
        } catch (err) {
          console.warn('Could not remove duplicate artwork:', dup.id, err);
        }
      }
      if (removed > 0) {
        notify(
          `Removed ${removed} duplicate track ${removed === 1 ? 'cover' : 'covers'}`,
          'success',
        );
      }
    } finally {
      setCleaning(false);
    }
  };

  const filtered = useMemo(
    () =>
      category === 'all'
        ? combinedArtworks
        : combinedArtworks.filter((a) => a.category === category),
    [combinedArtworks, category],
  );

  return (
    <div className="space-y-8 pb-8 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]">
            Artwork Archive
          </h1>
          <p className="text-xs text-[#71717A] mt-1 font-mono-tabular">
            {filtered.length} {filtered.length === 1 ? 'plate' : 'plates'} · Click any piece for full-screen preview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {removableDuplicates.length > 0 && (
            <button
              type="button"
              disabled={cleaning}
              onClick={() => void handleRemoveDuplicates()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50 whitespace-nowrap w-fit"
            >
              {cleaning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                Clean up {removableDuplicates.length} duplicate{' '}
                {removableDuplicates.length === 1 ? 'cover' : 'covers'}
              </span>
            </button>
          )}

          {syncableArtworks.length > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncExisting()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25 hover:bg-[var(--accent)] hover:text-[#09090B] transition-colors disabled:opacity-50 whitespace-nowrap w-fit"
            >
              {syncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>
                Save {syncableArtworks.length} existing{' '}
                {syncableArtworks.length === 1 ? 'cover' : 'covers'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 pb-4 border-b border-white/[0.06]">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              category === tab.id
                ? 'bg-[#F4F3EF] text-[#09090B]'
                : 'text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      {filtered.length === 0 ? (
        <div className="py-20 text-center space-y-2">
          <p className="font-display text-lg text-[#F4F3EF]">No artwork in this category</p>
          <p className="text-xs text-[#71717A]">Upload new covers or posters from Upload & Manage.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((art) => (
            <article key={art.id} className="group space-y-3">
              <button
                type="button"
                onClick={() => setLightboxArtwork(art)}
                className={`relative block w-full overflow-hidden rounded-2xl bg-[#141418] ${
                  art.category === 'poster' ? 'aspect-[16/10]' : 'aspect-square'
                }`}
              >
                <MediaImage
                  src={art.imageUrl}
                  alt={art.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </button>

              <div className="flex items-start justify-between gap-3 px-0.5">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setLightboxArtwork(art)}
                    className="font-display text-sm font-semibold text-[#F4F3EF] hover:text-white text-left truncate block"
                  >
                    {art.title}
                  </button>
                  <p className="text-xs text-[#71717A] mt-0.5 truncate">
                    {art.artistName || 'Archive'}
                    <span aria-hidden="true"> · </span>
                    <span className="capitalize">{art.category.replace('-', ' ')}</span>
                    {art.status === 'draft' && ' · Draft'}
                  </p>
                </div>

                {art.releaseId && (
                  <button
                    type="button"
                    onClick={() => navigate({ view: 'release', releaseId: art.releaseId })}
                    className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-[var(--accent)] transition-colors shrink-0 whitespace-nowrap"
                  >
                    <span>Release</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
