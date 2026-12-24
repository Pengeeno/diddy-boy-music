import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  HardDriveDownload,
  Image as ImageIcon,
  Music2,
  RefreshCw,
} from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import {
  detectAudioDurationFromUrl,
  listRecoverableStorageFiles,
  type OrphanedStorageFile,
} from '../lib/firestoreService';
import type { PublishStatus, Release, ReleaseType, Track } from '../types/music';
import { safeId } from '../types/music';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function formatUploadedDate(iso: string): string {
  if (!iso) return 'Unknown date';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown date';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function StorageRecoveryPanel() {
  const {
    user,
    isAdmin,
    artists,
    releases,
    tracks,
    artworks,
    trashItems,
    upsertRelease,
    upsertTrack,
    notify,
  } = useMusic();

  const [scanning, setScanning] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);
  const [files, setFiles] = useState<OrphanedStorageFile[]>([]);
  const [showLinked, setShowLinked] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Selected audio tracks & order + editable titles
  const [selectedAudioPaths, setSelectedAudioPaths] = useState<string[]>([]);
  const [trackTitles, setTrackTitles] = useState<Record<string, string>>({});
  const [selectedCoverUrl, setSelectedCoverUrl] = useState('');

  // Rebuild release metadata
  const [relTitle, setRelTitle] = useState('');
  const [relArtistId, setRelArtistId] = useState(artists[0]?.id || '');
  const [relType, setRelType] = useState<ReleaseType>('album');
  const [relStatus, setRelStatus] = useState<PublishStatus>('published');
  const [rebuilding, setRebuilding] = useState(false);

  const visibleFiles = useMemo(
    () => (showLinked ? files : files.filter((f) => !f.linked)),
    [files, showLinked],
  );
  const audioFiles = useMemo(
    () => visibleFiles.filter((f) => f.folder === 'audio'),
    [visibleFiles],
  );
  const artFiles = useMemo(
    () => visibleFiles.filter((f) => f.folder === 'artwork'),
    [visibleFiles],
  );

  const unlinkedCount = useMemo(
    () => files.filter((f) => !f.linked).length,
    [files],
  );

  const runScan = async () => {
    if (!user) return;
    setScanning(true);
    setScanError(null);
    try {
      const uids = new Set<string>([user.uid]);
      if (isAdmin) {
        releases.forEach((r) => r.ownerId && uids.add(r.ownerId));
        tracks.forEach((t) => t.ownerId && uids.add(t.ownerId));
        artists.forEach((a) => a.ownerId && uids.add(a.ownerId));
        artworks.forEach((a) => a.ownerId && uids.add(a.ownerId));
        trashItems.forEach((t) => t.ownerId && uids.add(t.ownerId));
      }

      const linkedUrls: string[] = [
        ...tracks.map((t) => t.audioUrl),
        ...releases.map((r) => r.coverUrl),
        ...tracks.map((t) => t.coverUrl),
        ...artists.map((a) => a.avatarUrl),
        ...artists.map((a) => a.bannerUrl),
        ...artworks.map((a) => a.imageUrl),
      ];

      const discovered = await listRecoverableStorageFiles({
        ownerUids: Array.from(uids),
        linkedUrls,
      });

      setFiles(discovered);
      setHasScanned(true);

      const unlinkedAudio = discovered.filter((f) => f.folder === 'audio' && !f.linked);
      const initialTitles: Record<string, string> = {};
      unlinkedAudio.forEach((f, idx) => {
        initialTitles[f.fullPath] = `Recovered Track ${idx + 1}`;
      });
      setTrackTitles((prev) => ({ ...initialTitles, ...prev }));
      setSelectedAudioPaths([]);

      const firstUnlinkedArt = discovered.find((f) => f.folder === 'artwork' && !f.linked);
      if (firstUnlinkedArt && !selectedCoverUrl) {
        setSelectedCoverUrl(firstUnlinkedArt.url);
      }

      const foundUnlinked = discovered.filter((f) => !f.linked).length;
      notify(
        foundUnlinked > 0
          ? `Found ${foundUnlinked} unlinked ${foundUnlinked === 1 ? 'file' : 'files'} in Storage`
          : 'Scan complete — no unlinked files found',
        foundUnlinked > 0 ? 'success' : 'info',
      );
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Could not scan Firebase Storage right now.',
      );
    } finally {
      setScanning(false);
    }
  };

  const toggleAudio = (path: string) => {
    setSelectedAudioPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path],
    );
  };

  const moveSelected = (path: string, dir: -1 | 1) => {
    setSelectedAudioPaths((prev) => {
      const idx = prev.indexOf(path);
      if (idx < 0) return prev;
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleRebuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || rebuilding) return;
    if (!relTitle.trim()) {
      notify('Enter a title for the recovered release.', 'error');
      return;
    }
    const chosenArtist = artists.find((a) => a.id === relArtistId) || artists[0];
    if (!chosenArtist) {
      notify('Create an artist profile first under the Artists tab.', 'error');
      return;
    }
    if (selectedAudioPaths.length === 0) {
      notify('Select at least one audio file to recover.', 'error');
      return;
    }

    setRebuilding(true);
    try {
      const chosenFiles = selectedAudioPaths
        .map((p) => files.find((f) => f.fullPath === p))
        .filter((f): f is OrphanedStorageFile => Boolean(f));

      const durations = await Promise.all(
        chosenFiles.map((f) => detectAudioDurationFromUrl(f.url)),
      );
      const totalDuration = durations.reduce((sum, d) => sum + d, 0);

      const newRelId = safeId('rel');
      const newRelease: Release = {
        id: newRelId,
        ownerId: user.uid,
        title: relTitle.trim(),
        artistId: chosenArtist.id,
        artistName: chosenArtist.name,
        featuredArtists: [],
        type: relType,
        releaseDate: new Date().toISOString().slice(0, 10),
        coverUrl: selectedCoverUrl.trim(),
        accentColor: chosenArtist.accentColor || '#D49B4B',
        description: '',
        credits: '',
        status: relStatus,
        isSample: false,
        featured: false,
        totalDuration,
        trackCount: chosenFiles.length,
        playCount: 0,
      };

      await upsertRelease(newRelease, true);

      for (let i = 0; i < chosenFiles.length; i += 1) {
        const f = chosenFiles[i];
        const newTrack: Track = {
          id: safeId('trk'),
          ownerId: user.uid,
          title: (trackTitles[f.fullPath] || `Track ${i + 1}`).trim(),
          releaseId: newRelId,
          releaseTitle: newRelease.title,
          artistId: chosenArtist.id,
          artistName: chosenArtist.name,
          featuredArtists: [],
          trackNumber: i + 1,
          duration: durations[i] || 0,
          audioUrl: f.url,
          sampleSynthPreset: '',
          coverUrl: newRelease.coverUrl,
          accentColor: newRelease.accentColor,
          credits: '',
          bpm: 0,
          status: relStatus,
          isSample: false,
          playCount: 0,
        };
        await upsertTrack(newTrack, true, true);
      }

      // Mark recovered files as linked locally
      const usedSet = new Set(selectedAudioPaths);
      setFiles((prev) =>
        prev.map((f) =>
          usedSet.has(f.fullPath) || (selectedCoverUrl && f.url === selectedCoverUrl)
            ? { ...f, linked: true }
            : f,
        ),
      );
      setSelectedAudioPaths([]);
      setRelTitle('');
      notify(`Recovered "${newRelease.title}" with ${chosenFiles.length} ${chosenFiles.length === 1 ? 'track' : 'tracks'}`, 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not rebuild release from Storage files.',
        'error',
      );
    } finally {
      setRebuilding(false);
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-[#111115] border border-white/[0.08] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="font-display text-base font-bold text-[#F4F3EF] flex items-center gap-2">
            <HardDriveDownload className="w-4 h-4 text-[var(--accent)]" />
            <span>Recover older deleted files from Firebase Storage</span>
          </h3>
          <p className="text-xs text-[#71717A] max-w-2xl">
            If you deleted an album before Recently Deleted was added, its audio files and cover artwork are still stored in Firebase Storage. Scan your bucket to preview them and rebuild the release without re-uploading.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {hasScanned && (
            <button
              type="button"
              onClick={() => setShowLinked((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                showLinked
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-white/[0.1] bg-white/[0.03] text-[#A1A1AA] hover:text-white'
              }`}
            >
              {showLinked ? 'Showing all files' : `Unlinked only (${unlinkedCount})`}
            </button>
          )}
          <button
            type="button"
            onClick={() => void runScan()}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning…' : hasScanned ? 'Rescan Storage' : 'Scan Storage'}</span>
          </button>
        </div>
      </div>

      {scanError && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-200">
          {scanError}
        </div>
      )}

      {hasScanned && (
        <div className="space-y-6">
          {/* Discovered Audio Files */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#F4F3EF] flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Audio files ({audioFiles.length})</span>
              </p>
              {selectedAudioPaths.length > 0 && (
                <span className="text-[11px] text-[var(--accent)] font-medium">
                  {selectedAudioPaths.length} selected for recovery
                </span>
              )}
            </div>

            {audioFiles.length === 0 ? (
              <p className="text-xs text-[#71717A] py-4 px-4 rounded-xl bg-[#09090B] border border-white/[0.06]">
                {showLinked
                  ? 'No audio files found in Firebase Storage.'
                  : 'No unlinked audio files found. Toggle "Unlinked only" above to inspect all stored audio files.'}
              </p>
            ) : (
              <div className="space-y-2">
                {audioFiles.map((f) => {
                  const selectedIdx = selectedAudioPaths.indexOf(f.fullPath);
                  const isSelected = selectedIdx >= 0;
                  return (
                    <div
                      key={f.fullPath}
                      className={`p-3 rounded-xl border space-y-2.5 transition-colors ${
                        isSelected
                          ? 'bg-[#17171E] border-[var(--accent)]/60'
                          : 'bg-[#09090B] border-white/[0.06]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleAudio(f.fullPath)}
                          className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[var(--accent)] border-[var(--accent)] text-[#09090B]'
                              : 'border-white/25 text-transparent hover:border-white/50'
                          }`}
                          aria-label={`Select ${f.name}`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {isSelected && (
                              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--accent)] shrink-0">
                                #{selectedIdx + 1}
                              </span>
                            )}
                            <p className="text-xs font-medium text-[#F4F3EF] truncate">{f.name}</p>
                            {f.linked && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.06] text-[#71717A] shrink-0">
                                Linked
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#71717A]">
                            Uploaded {formatUploadedDate(f.timeCreated)} · {formatBytes(f.size)}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveSelected(f.fullPath, -1)}
                              disabled={selectedIdx === 0}
                              className="p-1 rounded text-[#A1A1AA] hover:text-white disabled:opacity-30"
                              aria-label="Move track up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSelected(f.fullPath, 1)}
                              disabled={selectedIdx === selectedAudioPaths.length - 1}
                              className="p-1 rounded text-[#A1A1AA] hover:text-white disabled:opacity-30"
                              aria-label="Move track down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <audio controls preload="none" src={f.url} className="w-full h-8" />

                      {isSelected && (
                        <input
                          type="text"
                          value={trackTitles[f.fullPath] || ''}
                          onChange={(e) =>
                            setTrackTitles((prev) => ({
                              ...prev,
                              [f.fullPath]: e.target.value,
                            }))
                          }
                          placeholder="Track title (e.g. Intro)"
                          className="w-full px-3 py-1.5 rounded-lg bg-[#09090B] border border-white/[0.12] text-xs text-[#F4F3EF]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Discovered Artwork Files */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#F4F3EF] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Cover images ({artFiles.length}) — tap one to use as the album cover</span>
            </p>
            {artFiles.length === 0 ? (
              <p className="text-xs text-[#71717A] py-4 px-4 rounded-xl bg-[#09090B] border border-white/[0.06]">
                {showLinked
                  ? 'No artwork images found in Firebase Storage.'
                  : 'No unlinked artwork images found. Toggle "Unlinked only" above to pick from all uploaded images.'}
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                {artFiles.map((img) => {
                  const chosen = selectedCoverUrl === img.url;
                  return (
                    <button
                      key={img.fullPath}
                      type="button"
                      onClick={() => setSelectedCoverUrl(chosen ? '' : img.url)}
                      className={`group relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                        chosen
                          ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30'
                          : 'border-white/[0.08] hover:border-white/30'
                      }`}
                      title={`Uploaded ${formatUploadedDate(img.timeCreated)}`}
                    >
                      <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                      {chosen && (
                        <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--accent)] text-[#09090B] flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                      {img.linked && !chosen && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] bg-black/75 text-[#A1A1AA]">
                          Linked
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rebuild Album Form */}
          {selectedAudioPaths.length > 0 && (
            <form
              onSubmit={(e) => void handleRebuild(e)}
              className="p-4 sm:p-5 rounded-xl bg-[#09090B] border border-[var(--accent)]/35 space-y-3"
            >
              <p className="text-xs font-semibold text-[#F4F3EF]">
                Rebuild release from {selectedAudioPaths.length} selected{' '}
                {selectedAudioPaths.length === 1 ? 'track' : 'tracks'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input
                  required
                  value={relTitle}
                  onChange={(e) => setRelTitle(e.target.value)}
                  placeholder="Album / release title"
                  className="px-3 py-2 rounded-lg bg-[#111115] border border-white/[0.1] text-[#F4F3EF]"
                />
                <select
                  value={relArtistId || artists[0]?.id || ''}
                  onChange={(e) => setRelArtistId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#111115] border border-white/[0.1] text-[#F4F3EF]"
                >
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <select
                  value={relType}
                  onChange={(e) => setRelType(e.target.value as ReleaseType)}
                  className="px-3 py-2 rounded-lg bg-[#111115] border border-white/[0.1] text-[#F4F3EF]"
                >
                  <option value="album">Album</option>
                  <option value="ep">EP</option>
                  <option value="single">Single</option>
                </select>
                <select
                  value={relStatus}
                  onChange={(e) => setRelStatus(e.target.value as PublishStatus)}
                  className="px-3 py-2 rounded-lg bg-[#111115] border border-white/[0.1] text-[#F4F3EF]"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[#71717A]">
                  {selectedCoverUrl ? 'Cover image selected' : 'No cover selected (you can add one later)'}
                </span>
                <button
                  type="submit"
                  disabled={rebuilding}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{rebuilding ? 'Recovering…' : 'Restore as Release'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
