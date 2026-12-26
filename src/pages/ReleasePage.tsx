import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Heart,
  ImagePlus,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Shuffle,
  X,
} from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { describeStorageError, uploadMediaFile } from '../lib/firestoreService';
import { formatDuration, formatPlays, formatReleaseDate, formatTotalDuration } from '../types/music';
import { LyricsEditor } from '../components/LyricsEditor';
import { LyricsViewer } from '../components/LyricsViewer';
import { MediaImage } from '../components/MediaImage';
import { TrackRow } from '../components/TrackRow';

export function ReleasePage({
  releaseId,
  initialLyricsTrackId,
}: {
  releaseId: string;
  initialLyricsTrackId?: string;
}) {
  const {
    user,
    canManageItem,
    releases,
    tracks,
    artworks,
    profile,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    lyricsMap,
    playRelease,
    playTrack,
    togglePlayPause,
    seekTo,
    toggleFavoriteRelease,
    toggleSavedRelease,
    updateReleaseCover,
    setLightboxArtwork,
    setContextAccent,
    notify,
    navigate,
  } = useMusic();

  const release = releases.find((r) => r.id === releaseId);

  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [coverUrlInput, setCoverUrlInput] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [savingCover, setSavingCover] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [selectedLyricsTrackId, setSelectedLyricsTrackId] = useState<string>(
    () => initialLyricsTrackId || '',
  );
  const [lyricsOpen, setLyricsOpen] = useState<boolean>(() => Boolean(initialLyricsTrackId));
  const [editingLyrics, setEditingLyrics] = useState(false);
  const [copiedLyrics, setCopiedLyrics] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lyricsSectionRef = useRef<HTMLElement | null>(null);

  const releaseTracks = useMemo(
    () =>
      release
        ? tracks
            .filter((t) => t.releaseId === release.id)
            .sort((a, b) => a.trackNumber - b.trackNumber)
        : [],
    [tracks, release],
  );

  useEffect(() => {
    if (release?.coverUrl) {
      setContextAccent(release.coverUrl, release.accentColor);
    }
  }, [release, setContextAccent]);

  // If navigated directly to a track's lyrics, select, expand, and scroll to the section
  useEffect(() => {
    if (!initialLyricsTrackId) return;
    setSelectedLyricsTrackId(initialLyricsTrackId);
    setLyricsOpen(true);
    setEditingLyrics(false);
    const timer = window.setTimeout(() => {
      lyricsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [initialLyricsTrackId, releaseId]);

  // Keep lyrics track selection in sync with release tracks & active playback
  useEffect(() => {
    if (releaseTracks.length === 0) {
      setSelectedLyricsTrackId('');
      return;
    }
    if (
      currentTrack &&
      currentTrack.releaseId === releaseId &&
      !editingLyrics &&
      !initialLyricsTrackId
    ) {
      setSelectedLyricsTrackId(currentTrack.id);
      return;
    }
    if (!selectedLyricsTrackId || !releaseTracks.some((t) => t.id === selectedLyricsTrackId)) {
      const firstWithLyrics = releaseTracks.find((t) => Boolean(lyricsMap[t.id]?.text?.trim()));
      setSelectedLyricsTrackId(firstWithLyrics?.id || releaseTracks[0].id);
    }
  }, [
    releaseTracks,
    currentTrack,
    releaseId,
    editingLyrics,
    initialLyricsTrackId,
    selectedLyricsTrackId,
    lyricsMap,
  ]);

  useEffect(() => {
    setCopiedLyrics(false);
  }, [selectedLyricsTrackId]);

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

  const canEditCover = Boolean(user && user.emailVerified && canManageItem(release.ownerId));
  const relatedArtwork = artworks.filter((a) => a.releaseId === release.id);
  const totalDur =
    releaseTracks.reduce((acc, t) => acc + (t.duration || 0), 0) || release.totalDuration;
  const isFav = Boolean(profile?.favoriteReleaseIds.includes(release.id));
  const isSaved = Boolean(profile?.savedReleaseIds.includes(release.id));

  const lyricsTrack = releaseTracks.find((t) => t.id === selectedLyricsTrackId) || releaseTracks[0] || null;
  const activeLyrics = lyricsTrack ? lyricsMap[lyricsTrack.id] : undefined;
  const isLyricsTrackCurrent = Boolean(lyricsTrack && currentTrack?.id === lyricsTrack.id);
  const canEditLyrics = lyricsTrack
    ? activeLyrics
      ? canManageItem(activeLyrics.ownerId) || canManageItem(lyricsTrack.ownerId)
      : canManageItem(lyricsTrack.ownerId)
    : false;
  const tracksWithLyricsCount = releaseTracks.filter((t) => Boolean(lyricsMap[t.id]?.text?.trim())).length;

  const handleOpenTrackLyrics = (trackId: string) => {
    setSelectedLyricsTrackId(trackId);
    setLyricsOpen(true);
    setEditingLyrics(false);
    window.setTimeout(() => {
      lyricsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleCopyLyrics = async () => {
    if (!activeLyrics?.text?.trim()) return;
    const clean = activeLyrics.text
      .replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]\s*/g, '')
      .trim();
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedLyrics(true);
      notify('Lyrics copied', 'success');
      window.setTimeout(() => setCopiedLyrics(false), 1800);
    } catch {
      notify('Could not copy lyrics to clipboard.', 'error');
    }
  };

  const openCoverModal = () => {
    setCoverUrlInput(release.coverUrl || '');
    setCoverError(null);
    setUploadPct(null);
    setCoverModalOpen(true);
  };

  const applyNewCover = async (nextUrl: string) => {
    const trimmed = nextUrl.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      setCoverError('Please enter a valid http:// or https:// image URL.');
      return;
    }
    if (trimmed.length > 1000) {
      setCoverError('Image URL must be 1000 characters or fewer.');
      return;
    }
    setSavingCover(true);
    setCoverError(null);
    try {
      await updateReleaseCover(release.id, trimmed);
      setContextAccent(trimmed, release.accentColor);
      setCoverModalOpen(false);
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : 'Could not update album cover.');
    } finally {
      setSavingCover(false);
    }
  };

  const handleCoverFileSelected = async (file: File | undefined) => {
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) {
      setCoverError('Please choose an image file (JPG, PNG, WebP, etc.).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setCoverError('Image must be smaller than 20 MB.');
      return;
    }
    setCoverError(null);
    setUploadPct(0);
    setSavingCover(true);
    try {
      const uploadedUrl = await uploadMediaFile(file, 'artwork', user.uid, setUploadPct);
      setCoverUrlInput(uploadedUrl);
      await updateReleaseCover(release.id, uploadedUrl);
      setContextAccent(uploadedUrl, release.accentColor);
      setCoverModalOpen(false);
    } catch (err) {
      console.error('Cover upload failed:', err);
      const msg = describeStorageError(err);
      setCoverError(msg);
      notify(msg, 'error');
    } finally {
      setUploadPct(null);
      setSavingCover(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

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
        <div className="group relative w-full max-w-[320px] aspect-square rounded-2xl overflow-hidden bg-[#141418] shadow-[0_28px_75px_rgba(0,0,0,0.65)]">
          <MediaImage
            src={release.coverUrl}
            alt={release.title}
            accentColor={release.accentColor}
          />
          {canEditCover && (
            <button
              type="button"
              onClick={openCoverModal}
              className="absolute inset-0 bg-black/55 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 text-white"
              aria-label="Change album cover"
            >
              <span className="w-11 h-11 rounded-full bg-white/15 border border-white/25 flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </span>
              <span className="text-xs font-semibold tracking-wide">Change cover</span>
            </button>
          )}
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

            {canEditCover && (
              <button
                type="button"
                onClick={openCoverModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-white/[0.08] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.05] transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Change cover</span>
              </button>
            )}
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
                onOpenLyrics={(t) => handleOpenTrackLyrics(t.id)}
              />
            ))
          )}
        </div>
      </section>

      {/* Lyrics Dropdown */}
      {lyricsTrack && (tracksWithLyricsCount > 0 || canEditLyrics) && (
        <section
          ref={lyricsSectionRef}
          id="release-lyrics"
          className={`scroll-mt-24 rounded-xl border transition-colors ${
            lyricsOpen
              ? 'bg-[#111115] border-white/[0.08]'
              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04] hover:border-white/[0.12]'
          }`}
          style={
            lyricsOpen
              ? {
                  backgroundImage:
                    'radial-gradient(circle at 92% 10%, rgba(var(--accent-rgb), 0.1), transparent 48%)',
                }
              : undefined
          }
        >
          <button
            type="button"
            onClick={() => setLyricsOpen((prev) => !prev)}
            aria-expanded={lyricsOpen}
            aria-controls="release-lyrics-panel"
            className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText
                className={`w-4 h-4 shrink-0 ${
                  tracksWithLyricsCount > 0 ? 'text-[var(--accent)]' : 'text-[#71717A]'
                }`}
              />
              <span className="font-display text-base font-semibold text-[#F4F3EF]">Lyrics</span>
              {releaseTracks.length > 1 ? (
                <span className="text-xs text-[#71717A] truncate">
                  · {lyricsOpen ? lyricsTrack.title : `${tracksWithLyricsCount} of ${releaseTracks.length} songs`}
                </span>
              ) : !activeLyrics?.text?.trim() ? (
                <span className="text-xs text-[#71717A]">· Add lyrics</span>
              ) : null}
              {activeLyrics?.isSynced && lyricsOpen && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                  Synced
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-[#71717A] hidden sm:inline">
                {lyricsOpen ? 'Hide' : tracksWithLyricsCount > 0 ? 'Show' : 'Add'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#A1A1AA] transition-transform duration-200 ${
                  lyricsOpen ? 'rotate-180 text-[#F4F3EF]' : ''
                }`}
              />
            </div>
          </button>

          {lyricsOpen && (
            <div
              id="release-lyrics-panel"
              className="px-4 sm:px-6 pb-5 sm:pb-6 pt-4 border-t border-white/[0.06] space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                {releaseTracks.length > 1 ? (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                    {releaseTracks.map((t, idx) => {
                      const selected = t.id === lyricsTrack.id;
                      const lyr = lyricsMap[t.id];
                      const hasLyr = Boolean(lyr?.text?.trim());
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedLyricsTrackId(t.id);
                            setEditingLyrics(false);
                          }}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                            selected
                              ? 'bg-[#F4F3EF] text-[#09090B] border-transparent'
                              : 'bg-[#09090B]/60 text-[#A1A1AA] border-white/[0.06] hover:text-[#F4F3EF] hover:border-white/[0.15]'
                          }`}
                        >
                          <span className="font-mono-tabular text-[11px] opacity-65">{idx + 1}</span>
                          <span className="max-w-[160px] truncate">{t.title}</span>
                          {hasLyr && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                selected
                                  ? 'bg-[#09090B]'
                                  : lyr?.isSynced
                                    ? 'bg-[var(--accent)]'
                                    : 'bg-[#A1A1AA]'
                              }`}
                              title={lyr?.isSynced ? 'Synced lyrics' : 'Plain lyrics'}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs text-[#71717A]">
                    {activeLyrics?.isSynced ? 'Synced · Click any line to jump' : lyricsTrack.title}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  {!isLyricsTrackCurrent && (
                    <button
                      type="button"
                      onClick={() => void playTrack(lyricsTrack, releaseTracks)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play</span>
                    </button>
                  )}
                  {isLyricsTrackCurrent && (
                    <button
                      type="button"
                      onClick={() => void togglePlayPause()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 transition-all"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play</span>
                        </>
                      )}
                    </button>
                  )}

                  {activeLyrics?.text?.trim() && !editingLyrics && (
                    <button
                      type="button"
                      onClick={() => void handleCopyLyrics()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1] transition-colors"
                    >
                      {copiedLyrics ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}

                  {canEditLyrics && !editingLyrics && (
                    <button
                      type="button"
                      onClick={() => setEditingLyrics(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1] transition-colors"
                    >
                      {activeLyrics ? (
                        <>
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add lyrics</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {isLyricsTrackCurrent && (
                <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#09090B]/70 border border-white/[0.06]">
                  <span className="font-mono-tabular text-[11px] text-[#A1A1AA] w-9 text-right">
                    {formatDuration(currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.1}
                    value={Math.min(currentTime, Math.max(1, duration))}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    aria-label="Seek track"
                    className="vesper-slider flex-1"
                  />
                  <span className="font-mono-tabular text-[11px] text-[#71717A] w-9">
                    {formatDuration(duration)}
                  </span>
                </div>
              )}

              {editingLyrics ? (
                <LyricsEditor
                  track={lyricsTrack}
                  initialLyrics={activeLyrics}
                  onSaved={() => setEditingLyrics(false)}
                  onCancel={() => setEditingLyrics(false)}
                  onDeleted={() => setEditingLyrics(false)}
                />
              ) : (
                <LyricsViewer
                  lyrics={activeLyrics}
                  isCurrentTrack={isLyricsTrackCurrent}
                  currentTime={currentTime}
                  onSeek={async (sec) => {
                    if (!isLyricsTrackCurrent) {
                      await playTrack(lyricsTrack, releaseTracks);
                    }
                    seekTo(sec);
                  }}
                  variant="page"
                  canEdit={canEditLyrics}
                  onRequestEdit={() => setEditingLyrics(true)}
                />
              )}
            </div>
          )}
        </section>
      )}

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

      {/* Change Cover Modal */}
      {coverModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Change album cover"
          onClick={() => {
            if (!savingCover) setCoverModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#111115] border border-white/[0.1] p-6 space-y-5 shadow-2xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Change cover</h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Updates the artwork for “{release.title}” and all its tracks.
                </p>
              </div>
              <button
                type="button"
                disabled={savingCover}
                onClick={() => setCoverModalOpen(false)}
                className="p-1.5 rounded-lg text-[#71717A] hover:text-[#F4F3EF] hover:bg-white/[0.06] disabled:opacity-40"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-xl overflow-hidden bg-[#17171C] border border-white/[0.08] shrink-0">
                <MediaImage
                  src={coverUrlInput.trim() || release.coverUrl}
                  alt={release.title}
                  accentColor={release.accentColor}
                  fallbackLabel={release.title}
                />
              </div>
              <div className="space-y-2 flex-1 min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleCoverFileSelected(e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={savingCover}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {uploadPct !== null ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading {uploadPct}%</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Upload new image</span>
                    </>
                  )}
                </button>
                <p className="text-[11px] text-[#71717A]">JPG, PNG, or WebP · Max 20 MB</p>
              </div>
            </div>

            {uploadPct !== null && (
              <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{ width: `${uploadPct}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            )}

            <div className="flex items-center gap-3 text-[11px] text-[#71717A]">
              <span className="h-px flex-1 bg-white/[0.08]" />
              <span>or paste image URL</span>
              <span className="h-px flex-1 bg-white/[0.08]" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void applyNewCover(coverUrlInput);
              }}
              className="space-y-4"
            >
              <input
                type="text"
                value={coverUrlInput}
                onChange={(e) => {
                  setCoverUrlInput(e.target.value);
                  if (coverError) setCoverError(null);
                }}
                placeholder="https://..."
                disabled={savingCover}
                className="w-full px-3 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.1] text-sm text-[#F4F3EF] placeholder:text-[#71717A] focus:outline-none focus:border-[var(--accent)] disabled:opacity-50"
              />

              {coverError && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {coverError}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                {release.coverUrl ? (
                  <button
                    type="button"
                    disabled={savingCover}
                    onClick={() => void applyNewCover('')}
                    className="text-xs text-[#71717A] hover:text-red-400 transition-colors disabled:opacity-40"
                  >
                    Remove cover
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingCover}
                    onClick={() => setCoverModalOpen(false)}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F4F3EF] disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingCover}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white disabled:opacity-50 transition-colors"
                  >
                    {savingCover && uploadPct === null ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Save cover</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
