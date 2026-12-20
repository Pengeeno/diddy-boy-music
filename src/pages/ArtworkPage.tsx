import { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import type { ArtworkCategory } from '../types/music';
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
  const { artworks, setLightboxArtwork, navigate } = useMusic();
  const [category, setCategory] = useState<'all' | ArtworkCategory>('all');

  const filtered = useMemo(
    () =>
      category === 'all'
        ? artworks
        : artworks.filter((a) => a.category === category),
    [artworks, category],
  );

  return (
    <div className="space-y-8 pb-8 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]">
          Artwork Archive
        </h1>
        <p className="text-xs text-[#71717A] mt-1 font-mono-tabular">
          {filtered.length} {filtered.length === 1 ? 'plate' : 'plates'} · Click any piece for full-screen preview
        </p>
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
