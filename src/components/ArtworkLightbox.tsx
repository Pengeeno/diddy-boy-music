import { useEffect } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { MediaImage } from './MediaImage';

const CATEGORY_LABELS: Record<string, string> = {
  'album-cover': 'Album Cover',
  'single-cover': 'Single Cover',
  'alternative-cover': 'Alternative Cover',
  'cd-artwork': 'CD Artwork',
  poster: 'Promotional Poster',
  unreleased: 'Unreleased Artwork',
};

export function ArtworkLightbox() {
  const { lightboxArtwork, setLightboxArtwork, navigate } = useMusic();

  useEffect(() => {
    if (!lightboxArtwork) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxArtwork(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxArtwork, setLightboxArtwork]);

  if (!lightboxArtwork) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/92 backdrop-blur-md flex flex-col p-4 sm:p-8 animate-fade-up"
      role="dialog"
      aria-modal="true"
      aria-label={lightboxArtwork.title}
      onClick={() => setLightboxArtwork(null)}
    >
      <div className="flex items-center justify-end mb-4">
        <button
          type="button"
          onClick={() => setLightboxArtwork(null)}
          className="p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          aria-label="Close artwork preview"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="flex-1 min-h-0 flex flex-col lg:flex-row items-center justify-center gap-8 max-w-6xl w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 min-h-0 max-h-[72vh] w-full flex items-center justify-center">
          <MediaImage
            src={lightboxArtwork.imageUrl}
            alt={lightboxArtwork.title}
            className="max-h-[72vh] max-w-full w-auto h-auto rounded-xl object-contain shadow-2xl"
          />
        </div>

        <div className="w-full lg:w-80 shrink-0 space-y-4">
          <p className="text-xs text-[#A1A1AA]">
            {CATEGORY_LABELS[lightboxArtwork.category] || lightboxArtwork.category}
            {lightboxArtwork.artistName ? ` · ${lightboxArtwork.artistName}` : ''}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#F4F3EF] leading-tight">
            {lightboxArtwork.title}
          </h2>
          {lightboxArtwork.description && (
            <p className="text-sm text-[#A1A1AA] leading-relaxed">{lightboxArtwork.description}</p>
          )}
          {lightboxArtwork.releaseId && (
            <button
              type="button"
              onClick={() => {
                const rid = lightboxArtwork.releaseId;
                setLightboxArtwork(null);
                navigate({ view: 'release', releaseId: rid });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#F4F3EF] text-[#09090B] hover:bg-white transition-colors"
            >
              <span>Open {lightboxArtwork.releaseTitle || 'Release'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
