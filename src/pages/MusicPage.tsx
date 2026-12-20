import { useMemo, useState } from 'react';
import { LayoutGrid, List, Search } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import type { ReleaseType } from '../types/music';
import { formatPlays, formatReleaseDate, formatTotalDuration } from '../types/music';
import { MediaImage } from '../components/MediaImage';
import { ReleaseCard } from '../components/ReleaseCard';

type CategoryTab = 'all' | ReleaseType;
type SortOption = 'release-date' | 'alphabetical' | 'artist' | 'type' | 'recently-added';

export function MusicPage() {
  const { releases, artists, navigate, playRelease } = useMusic();
  const [category, setCategory] = useState<CategoryTab>('all');
  const [artistFilter, setArtistFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('release-date');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = releases.filter((r) => {
      if (category !== 'all' && r.type !== category) return false;
      if (artistFilter !== 'all' && r.artistId !== artistFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.artistName} ${r.featuredArtists.join(' ')} ${r.credits}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'alphabetical':
          return a.title.localeCompare(b.title);
        case 'artist':
          return a.artistName.localeCompare(b.artistName) || a.title.localeCompare(b.title);
        case 'type':
          return a.type.localeCompare(b.type) || b.releaseDate.localeCompare(a.releaseDate);
        case 'recently-added':
          return String(b.createdAt || b.releaseDate).localeCompare(String(a.createdAt || a.releaseDate));
        case 'release-date':
        default:
          return (b.releaseDate || '').localeCompare(a.releaseDate || '');
      }
    });
  }, [releases, category, artistFilter, sortBy, searchQuery]);

  const tabs: { id: CategoryTab; label: string }[] = [
    { id: 'all', label: 'All Music' },
    { id: 'album', label: 'Albums' },
    { id: 'single', label: 'Singles' },
    { id: 'ep', label: 'EPs' },
  ];

  return (
    <div className="space-y-8 pb-8 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]">
            Music Catalogue
          </h1>
          <p className="text-xs text-[#71717A] mt-1 font-mono-tabular">
            {filtered.length} {filtered.length === 1 ? 'release' : 'releases'}
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search releases, artists, credits..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#111115] border border-white/[0.08] text-sm text-[#F4F3EF] placeholder:text-[#71717A] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      {/* Category tabs, Filters, Sort, View switch */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div className="inline-flex items-center gap-1 p-1 bg-[#111115] border border-white/[0.06] rounded-lg w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                category === tab.id
                  ? 'bg-[#F4F3EF] text-[#09090B]'
                  : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={artistFilter}
            onChange={(e) => setArtistFilter(e.target.value)}
            aria-label="Filter by artist"
            className="px-3 py-2 rounded-lg bg-[#111115] border border-white/[0.08] text-xs text-[#F4F3EF] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="all">All artists</option>
            {artists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort releases"
            className="px-3 py-2 rounded-lg bg-[#111115] border border-white/[0.08] text-xs text-[#F4F3EF] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="release-date">Release date</option>
            <option value="alphabetical">Alphabetical</option>
            <option value="artist">Artist</option>
            <option value="type">Release type</option>
            <option value="recently-added">Recently added</option>
          </select>

          <div className="inline-flex items-center p-1 bg-[#111115] border border-white/[0.06] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid' ? 'bg-white/10 text-[#F4F3EF]' : 'text-[#71717A] hover:text-white'
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'list' ? 'bg-white/10 text-[#F4F3EF]' : 'text-[#71717A] hover:text-white'
              }`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center space-y-2">
          <p className="font-display text-lg text-[#F4F3EF]">No releases match your filter</p>
          <p className="text-xs text-[#71717A]">Try adjusting your search query or category filter.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {filtered.map((rel) => (
            <ReleaseCard key={rel.id} release={rel} />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto border border-white/[0.07] rounded-xl bg-[#111115]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-xs text-[#71717A]">
                <th className="py-3 px-4 font-medium">Release</th>
                <th className="py-3 px-4 font-medium">Artist</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Released</th>
                <th className="py-3 px-4 font-medium text-right">Duration</th>
                <th className="py-3 px-4 font-medium text-right">Plays</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04] text-sm">
              {filtered.map((rel) => (
                <tr
                  key={rel.id}
                  onClick={() => navigate({ view: 'release', releaseId: rel.id })}
                  className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 bg-[#17171C]">
                        <MediaImage src={rel.coverUrl} alt={rel.title} accentColor={rel.accentColor} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#F4F3EF] truncate">{rel.title}</p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void playRelease(rel.id);
                          }}
                          className="text-[11px] text-[var(--accent)] hover:underline"
                        >
                          Play release
                        </button>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#A1A1AA] whitespace-nowrap">{rel.artistName}</td>
                  <td className="py-3 px-4 text-[#A1A1AA] capitalize whitespace-nowrap">{rel.type}</td>
                  <td className="py-3 px-4 text-[#A1A1AA] whitespace-nowrap">
                    {formatReleaseDate(rel.releaseDate)}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#A1A1AA] text-right whitespace-nowrap">
                    {formatTotalDuration(rel.totalDuration)}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#A1A1AA] text-right whitespace-nowrap">
                    {formatPlays(rel.playCount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
