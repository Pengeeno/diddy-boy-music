import { useState } from 'react';
import {
  Check,
  FileText,
  GripVertical,
  ImagePlus,
  LogIn,
  Music2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import {
  cleanTrackTitleFromFile,
  describeStorageError,
  detectAudioDuration,
  uploadMediaFile,
} from '../lib/firestoreService';
import type {
  Artist,
  Artwork,
  ArtworkCategory,
  PublishStatus,
  Release,
  ReleaseType,
  Track,
  TrashItem,
} from '../types/music';
import { formatDuration, safeId, slugify } from '../types/music';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { MediaImage } from '../components/MediaImage';
import { StorageRecoveryPanel } from '../components/StorageRecoveryPanel';

type AdminTab = 'releases' | 'artists' | 'artwork' | 'trash';

type PendingDeleteAction =
  | { kind: 'release'; item: Release; trackCount: number }
  | { kind: 'track'; item: Track }
  | { kind: 'artist'; item: Artist; linkedReleases: number }
  | { kind: 'artwork'; item: Artwork }
  | { kind: 'trash-forever'; item: TrashItem }
  | { kind: 'empty-trash'; count: number };

function formatDeletedAgo(val: unknown): string {
  if (!val || typeof val !== 'string') return 'Recently';
  const ms = Date.now() - new Date(val).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 'Just now';
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function AdminPage() {
  const {
    user,
    canManageItem,
    openAuthModal,
    resendVerificationEmail,
    refreshAuthUser,
    artists,
    releases,
    tracks,
    artworks,
    trashItems,
    trashLoading,
    upsertArtist,
    removeArtist,
    upsertRelease,
    removeRelease,
    upsertTrack,
    removeTrack,
    reorderReleaseTracks,
    upsertArtwork,
    removeArtwork,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    emptyTrash,
    lyricsMap,
    navigate,
    notify,
  } = useMusic();

  const myArtists = artists.filter((a) => canManageItem(a.ownerId));
  const myReleases = releases.filter((r) => canManageItem(r.ownerId));
  const myArtworks = artworks.filter((a) => canManageItem(a.ownerId));

  const [tab, setTab] = useState<AdminTab>('releases');
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteAction | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [editingReleaseId, setEditingReleaseId] = useState<string | null>(myReleases[0]?.id || null);
  const [dragTrackId, setDragTrackId] = useState<string | null>(null);

  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadLabel, setUploadLabel] = useState('');

  // Release Form
  const [relFormOpen, setRelFormOpen] = useState(false);
  const [relEditing, setRelEditing] = useState<Release | null>(null);
  const [relTitle, setRelTitle] = useState('');
  const [relArtistId, setRelArtistId] = useState(myArtists[0]?.id || artists[0]?.id || '');
  const [relFeatured, setRelFeatured] = useState('');
  const [relType, setRelType] = useState<ReleaseType>('album');
  const [relDate, setRelDate] = useState(new Date().toISOString().slice(0, 10));
  const [relCoverUrl, setRelCoverUrl] = useState('');
  const [relAccent, setRelAccent] = useState('#D49B4B');
  const [relDesc, setRelDesc] = useState('');
  const [relCredits, setRelCredits] = useState('');
  const [relStatus, setRelStatus] = useState<PublishStatus>('published');
  const [relQueuedAudioFiles, setRelQueuedAudioFiles] = useState<
    { id: string; file: File; title: string; duration: number }[]
  >([]);
  const [submittingRelease, setSubmittingRelease] = useState(false);

  // Track Quick Add
  const [trackTitle, setTrackTitle] = useState('');
  const [trackFeatured, setTrackFeatured] = useState('');
  const [trackCredits, setTrackCredits] = useState('');
  const [trackBpm, setTrackBpm] = useState(0);
  const [trackDuration, setTrackDuration] = useState(0);
  const [trackAudioUrl, setTrackAudioUrl] = useState('');
  const [trackStatus, setTrackStatus] = useState<PublishStatus>('published');
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);

  // Artist Form
  const [artFormOpen, setArtFormOpen] = useState(false);
  const [artistEditing, setArtistEditing] = useState<Artist | null>(null);
  const [artistName, setArtistName] = useState('');
  const [artistOrigin, setArtistOrigin] = useState('');
  const [artistBio, setArtistBio] = useState('');
  const [artistAvatar, setArtistAvatar] = useState('');
  const [artistBanner, setArtistBanner] = useState('');
  const [artistAccent, setArtistAccent] = useState('#D49B4B');

  // Gallery Artwork Form
  const [galleryTitle, setGalleryTitle] = useState('');
  const [galleryCategory, setGalleryCategory] = useState<ArtworkCategory>('album-cover');
  const [galleryImageUrl, setGalleryImageUrl] = useState('');
  const [galleryArtistId, setGalleryArtistId] = useState('');
  const [galleryReleaseId, setGalleryReleaseId] = useState('');
  const [galleryDesc, setGalleryDesc] = useState('');
  const [galleryStatus, setGalleryStatus] = useState<PublishStatus>('published');

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-20 px-4 text-center space-y-5 animate-fade-up">
        <div className="w-12 h-12 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center mx-auto">
          <Upload className="w-5 h-5 text-[var(--accent)]" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EF]">
            Sign in to upload your music
          </h1>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            Create an artist profile, upload MP3, WAV, M4A, or FLAC tracks with cover artwork, reorder songs, and publish releases to your cloud library.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('signin')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in</span>
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[#09090B] hover:opacity-90 transition-opacity"
          >
            <span>Sign up</span>
          </button>
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="max-w-lg mx-auto py-20 px-4 text-center space-y-5 animate-fade-up">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EF]">
          Verify your email
        </h1>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          We sent a verification link to <span className="text-[#F4F3EF] font-medium">{user.email}</span>. Click the link in your inbox, then refresh your status below to unlock music uploads.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => void refreshAuthUser()}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[#09090B]"
          >
            I’ve verified — refresh
          </button>
          <button
            type="button"
            onClick={() => void resendVerificationEmail()}
            className="px-4 py-2.5 rounded-lg text-sm font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1]"
          >
            Resend email
          </button>
        </div>
      </div>
    );
  }

  const activeRelease = myReleases.find((r) => r.id === editingReleaseId) || myReleases[0] || null;
  const activeReleaseTracks = activeRelease
    ? tracks
        .filter((t) => t.releaseId === activeRelease.id)
        .sort((a, b) => a.trackNumber - b.trackNumber)
    : [];

  const handleFileUpload = async (
    file: File,
    folder: 'audio' | 'artwork',
    onDone: (url: string) => void,
  ) => {
    setUploadLabel(`Uploading ${file.name}...`);
    setUploadPct(0);
    try {
      const url = await uploadMediaFile(file, folder, user.uid, setUploadPct);
      onDone(url);
      notify(`Uploaded ${file.name}`, 'success');
    } catch (err) {
      console.error('Upload failed:', err);
      notify(describeStorageError(err), 'error');
    } finally {
      setTimeout(() => {
        setUploadPct(null);
        setUploadLabel('');
      }, 600);
    }
  };

  const handleAudioFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeRelease) return;
    if (files.length === 1) {
      const file = files[0];
      const detectedDur = await detectAudioDuration(file);
      setTrackDuration(detectedDur);
      if (!trackTitle) setTrackTitle(cleanTrackTitleFromFile(file.name));
      await handleFileUpload(file, 'audio', (url) => setTrackAudioUrl(url));
      return;
    }

    let nextNumber = activeReleaseTracks.length + 1;
    for (const file of Array.from(files)) {
      const detectedDur = await detectAudioDuration(file);
      let uploadedUrl = '';
      setUploadLabel(`Uploading ${file.name}...`);
      setUploadPct(0);
      try {
        uploadedUrl = await uploadMediaFile(file, 'audio', user.uid, setUploadPct);
      } catch (err) {
        console.error('Upload failed:', err);
        notify(`${file.name}: ${describeStorageError(err)}`, 'error');
        continue;
      }
      const newTrack: Track = {
        id: safeId('trk'),
        ownerId: user.uid,
        title: cleanTrackTitleFromFile(file.name) || `Track ${nextNumber}`,
        releaseId: activeRelease.id,
        releaseTitle: activeRelease.title,
        artistId: activeRelease.artistId,
        artistName: activeRelease.artistName,
        featuredArtists: [],
        trackNumber: nextNumber,
        duration: detectedDur || 180,
        audioUrl: uploadedUrl,
        sampleSynthPreset: '',
        coverUrl: activeRelease.coverUrl,
        accentColor: activeRelease.accentColor,
        credits: activeRelease.credits,
        bpm: 0,
        status: activeRelease.status,
        isSample: false,
        playCount: 0,
      };
      nextNumber += 1;
      await upsertTrack(newTrack, true, true);
    }
    setUploadPct(null);
    setUploadLabel('');
  };

  const openNewRelease = () => {
    const defaultArtist = myArtists[0] || artists[0];
    setRelEditing(null);
    setRelTitle('');
    setRelArtistId(defaultArtist?.id || '');
    setRelFeatured('');
    setRelType('album');
    setRelDate(new Date().toISOString().slice(0, 10));
    setRelCoverUrl('');
    setRelAccent(defaultArtist?.accentColor || '#D49B4B');
    setRelDesc('');
    setRelCredits('');
    setRelStatus('published');
    setRelQueuedAudioFiles([]);
    setRelFormOpen(true);
  };

  const openEditRelease = (r: Release) => {
    setRelEditing(r);
    setRelTitle(r.title);
    setRelArtistId(r.artistId);
    setRelFeatured(r.featuredArtists.join(', '));
    setRelType(r.type);
    setRelDate(r.releaseDate);
    setRelCoverUrl(r.coverUrl);
    setRelAccent(r.accentColor);
    setRelDesc(r.description);
    setRelCredits(r.credits);
    setRelStatus(r.status);
    setRelQueuedAudioFiles([]);
    setRelFormOpen(true);
  };

  const handleQueueReleaseAudio = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const additions: { id: string; file: File; title: string; duration: number }[] = [];
    for (const file of Array.from(files)) {
      const duration = await detectAudioDuration(file);
      additions.push({
        id: safeId('q'),
        file,
        title: cleanTrackTitleFromFile(file.name) || file.name,
        duration,
      });
    }
    setRelQueuedAudioFiles((prev) => [...prev, ...additions]);
  };

  const submitRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRelease) return;
    const artist = artists.find((a) => a.id === relArtistId) || myArtists[0];
    if (!artist) {
      notify('Create an artist profile first under the Artists tab.', 'error');
      setTab('artists');
      setArtFormOpen(true);
      return;
    }
    setSubmittingRelease(true);
    try {
      const id = relEditing?.id || safeId(slugify(relTitle));
      const payload: Release = {
        id,
        ownerId: relEditing?.ownerId || user.uid,
        title: relTitle.trim(),
        artistId: artist.id,
        artistName: artist.name,
        featuredArtists: relFeatured.split(',').map((s) => s.trim()).filter(Boolean),
        type: relType,
        releaseDate: relDate,
        coverUrl: relCoverUrl.trim(),
        accentColor: relAccent || '#D49B4B',
        description: relDesc.trim(),
        credits: relCredits.trim(),
        status: relStatus,
        isSample: false,
        featured: relEditing?.featured ?? true,
        totalDuration: relEditing?.totalDuration ?? 0,
        trackCount: relEditing?.trackCount ?? 0,
        playCount: relEditing?.playCount ?? 0,
      };
      await upsertRelease(payload, !relEditing);

      if (relQueuedAudioFiles.length > 0) {
        const existingTracksForRel = relEditing
          ? tracks.filter((t) => t.releaseId === relEditing.id)
          : [];
        let nextNumber = existingTracksForRel.length + 1;
        let addedDuration = 0;
        let addedCount = 0;

        for (const item of relQueuedAudioFiles) {
          setUploadLabel(`Uploading ${item.file.name}...`);
          setUploadPct(0);
          try {
            const audioUrl = await uploadMediaFile(item.file, 'audio', user.uid, setUploadPct);
            const dur = item.duration > 0 ? item.duration : 180;
            await upsertTrack(
              {
                id: safeId('trk'),
                ownerId: user.uid,
                title: item.title.trim() || `Track ${nextNumber}`,
                releaseId: payload.id,
                releaseTitle: payload.title,
                artistId: payload.artistId,
                artistName: payload.artistName,
                featuredArtists: payload.featuredArtists,
                trackNumber: nextNumber,
                duration: dur,
                audioUrl,
                sampleSynthPreset: '',
                coverUrl: payload.coverUrl,
                accentColor: payload.accentColor,
                credits: payload.credits,
                bpm: 0,
                status: payload.status,
                isSample: false,
                playCount: 0,
              },
              true,
              true,
            );
            nextNumber += 1;
            addedCount += 1;
            addedDuration += dur;
          } catch (err) {
            console.error('Upload failed:', err);
            notify(`${item.file.name}: ${describeStorageError(err)}`, 'error');
          }
        }

        if (addedCount > 0) {
          await upsertRelease(
            {
              ...payload,
              trackCount: existingTracksForRel.length + addedCount,
              totalDuration:
                existingTracksForRel.reduce((sum, t) => sum + (t.duration || 0), 0) + addedDuration,
            },
            false,
          );
        }
        setUploadPct(null);
        setUploadLabel('');
      }

      setRelQueuedAudioFiles([]);
      setEditingReleaseId(payload.id);
      setRelFormOpen(false);
    } finally {
      setSubmittingRelease(false);
    }
  };

  const submitTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRelease || !trackTitle.trim()) return;
    const existing = editingTrackId ? tracks.find((t) => t.id === editingTrackId) : null;
    const finalAudioUrl = trackAudioUrl.trim() || existing?.audioUrl || '';
    if (!finalAudioUrl) {
      notify('Upload an audio file or provide an audio URL.', 'error');
      return;
    }
    const payload: Track = {
      id: existing?.id || safeId('trk'),
      ownerId: existing?.ownerId || user.uid,
      title: trackTitle.trim(),
      releaseId: activeRelease.id,
      releaseTitle: activeRelease.title,
      artistId: activeRelease.artistId,
      artistName: activeRelease.artistName,
      featuredArtists: trackFeatured.split(',').map((s) => s.trim()).filter(Boolean),
      trackNumber: existing?.trackNumber || activeReleaseTracks.length + 1,
      duration: trackDuration > 0 ? trackDuration : existing?.duration || 180,
      audioUrl: finalAudioUrl,
      sampleSynthPreset: '',
      coverUrl: activeRelease.coverUrl,
      accentColor: activeRelease.accentColor,
      credits: trackCredits.trim() || activeRelease.credits,
      bpm: Number(trackBpm) || 0,
      status: trackStatus,
      isSample: false,
      playCount: existing?.playCount || 0,
    };
    await upsertTrack(payload, !existing);
    setEditingTrackId(null);
    setTrackTitle('');
    setTrackFeatured('');
    setTrackCredits('');
    setTrackBpm(0);
    setTrackDuration(0);
    setTrackAudioUrl('');
  };

  const handleDropTrack = async (targetTrackId: string) => {
    if (!activeRelease || !dragTrackId || dragTrackId === targetTrackId) return;
    const list = [...activeReleaseTracks];
    const fromIdx = list.findIndex((t) => t.id === dragTrackId);
    const toIdx = list.findIndex((t) => t.id === targetTrackId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setDragTrackId(null);
    await reorderReleaseTracks(activeRelease.id, list);
  };

  const submitArtist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artistName.trim()) return;
    const id = artistEditing?.id || safeId(slugify(artistName));
    await upsertArtist(
      {
        id,
        ownerId: artistEditing?.ownerId || user.uid,
        name: artistName.trim(),
        slug: slugify(artistName),
        origin: artistOrigin.trim(),
        bio: artistBio.trim(),
        avatarUrl: artistAvatar.trim(),
        bannerUrl: artistBanner.trim(),
        accentColor: artistAccent || '#D49B4B',
        featured: true,
        totalPlays: artistEditing?.totalPlays || 0,
        monthlyListeners: artistEditing?.monthlyListeners || 0,
      },
      !artistEditing,
    );
    setRelArtistId(id);
    setArtFormOpen(false);
    setArtistEditing(null);
  };

  const submitGalleryArtwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!galleryTitle.trim() || !galleryImageUrl.trim()) {
      notify('Artwork title and image are required.', 'error');
      return;
    }
    const artist = artists.find((a) => a.id === galleryArtistId);
    const rel = releases.find((r) => r.id === galleryReleaseId);
    await upsertArtwork(
      {
        id: safeId('art'),
        ownerId: user.uid,
        title: galleryTitle.trim(),
        category: galleryCategory,
        imageUrl: galleryImageUrl.trim(),
        artistId: artist?.id || '',
        artistName: artist?.name || '',
        releaseId: rel?.id || '',
        releaseTitle: rel?.title || '',
        description: galleryDesc.trim(),
        status: galleryStatus,
        isSample: false,
      },
      true,
    );
    setGalleryTitle('');
    setGalleryImageUrl('');
    setGalleryDesc('');
  };

  return (
    <div className="space-y-8 pb-8 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]">
            Upload & Manage
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            MP3, WAV, M4A, FLAC audio · Cover artwork · Manage your releases and artist profiles
          </p>
        </div>
      </div>

      {uploadPct !== null && (
        <div className="p-4 rounded-xl bg-[#111115] border border-[var(--accent)]/40 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-[#F4F3EF] font-medium">{uploadLabel}</span>
            <span className="font-mono-tabular text-[var(--accent)]">{uploadPct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full transition-all duration-150"
              style={{ width: `${uploadPct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#111115] border border-white/[0.06] rounded-lg">
        {(
          [
            { id: 'releases', label: 'Releases & Tracks' },
            { id: 'artists', label: 'Artists' },
            { id: 'artwork', label: 'Artwork Gallery' },
            {
              id: 'trash',
              label:
                trashItems.length > 0
                  ? `Recently Deleted (${trashItems.length})`
                  : 'Recently Deleted',
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#F4F3EF] text-[#09090B]'
                : item.id === 'trash' && trashItems.length > 0
                  ? 'text-amber-300 hover:text-amber-200'
                  : 'text-[#A1A1AA] hover:text-[#F4F3EF]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Releases & Tracks */}
      {tab === 'releases' && (
        <div className="space-y-8">
          {artists.length === 0 && !relFormOpen && (
            <div className="p-6 rounded-2xl bg-[#111115] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold text-[#F4F3EF]">
                  Start by creating your first artist profile
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Once you add an artist, you can create albums, singles, or EPs and upload audio tracks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('artists');
                  setArtistEditing(null);
                  setArtFormOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] whitespace-nowrap w-fit"
              >
                <Plus className="w-4 h-4" />
                <span>Create artist</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Your Releases</h2>
            <button
              type="button"
              onClick={openNewRelease}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white"
            >
              <Plus className="w-4 h-4" />
              <span>New release</span>
            </button>
          </div>

          {relFormOpen && (
            <form
              onSubmit={(e) => void submitRelease(e)}
              className="p-6 rounded-2xl bg-[#111115] border border-white/[0.1] space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-[#F4F3EF]">
                {relEditing ? `Edit "${relEditing.title}"` : 'Create Release'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA]">Title</span>
                  <input
                    required
                    value={relTitle}
                    onChange={(e) => setRelTitle(e.target.value)}
                    placeholder="Release title"
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA]">Primary Artist</span>
                  <select
                    required
                    value={relArtistId}
                    onChange={(e) => setRelArtistId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  >
                    <option value="">Select artist…</option>
                    {artists.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA]">Type</span>
                  <select
                    value={relType}
                    onChange={(e) => setRelType(e.target.value as ReleaseType)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  >
                    <option value="album">Album</option>
                    <option value="ep">EP</option>
                    <option value="single">Single</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA]">Release Date</span>
                  <input
                    type="date"
                    value={relDate}
                    onChange={(e) => setRelDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA]">Status</span>
                  <select
                    value={relStatus}
                    onChange={(e) => setRelStatus(e.target.value as PublishStatus)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft (unreleased)</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA]">Accent Colour</span>
                  <input
                    type="color"
                    value={relAccent}
                    onChange={(e) => setRelAccent(e.target.value)}
                    className="w-full h-9 rounded-lg bg-[#09090B] border border-white/[0.1] cursor-pointer"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA]">Featured Artists (comma separated)</span>
                  <input
                    value={relFeatured}
                    onChange={(e) => setRelFeatured(e.target.value)}
                    placeholder="Optional featured artists"
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  />
                </label>

                <div className="space-y-1 text-xs">
                  <span className="text-[#A1A1AA] block">Cover Artwork</span>
                  <div className="flex items-center gap-2">
                    <input
                      value={relCoverUrl}
                      onChange={(e) => setRelCoverUrl(e.target.value)}
                      placeholder="Image URL or upload file"
                      className="flex-1 px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-[#F4F3EF] cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleFileUpload(f, 'artwork', setRelCoverUrl);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <label className="space-y-1 text-xs block">
                <span className="text-[#A1A1AA]">Description</span>
                <textarea
                  rows={2}
                  value={relDesc}
                  onChange={(e) => setRelDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                />
              </label>

              <label className="space-y-1 text-xs block">
                <span className="text-[#A1A1AA]">Production Credits</span>
                <input
                  value={relCredits}
                  onChange={(e) => setRelCredits(e.target.value)}
                  placeholder="Producers, mixing, mastering"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                />
              </label>

              {/* Inline Audio Track Picker inside Create / Edit Release */}
              <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#F4F3EF]">Audio Tracks</p>
                    <p className="text-[11px] text-[#71717A]">
                      Select one or more MP3, WAV, M4A, or FLAC files to upload with this release
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F3EF] cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Add audio files</span>
                    <input
                      type="file"
                      multiple
                      accept=".mp3,.wav,.m4a,.flac,audio/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleQueueReleaseAudio(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {relQueuedAudioFiles.length > 0 && (
                  <div className="space-y-1.5">
                    {relQueuedAudioFiles.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.08] text-xs"
                      >
                        <span className="font-mono-tabular text-[#71717A] w-5 shrink-0">
                          {idx + 1}
                        </span>
                        <input
                          value={item.title}
                          onChange={(e) =>
                            setRelQueuedAudioFiles((prev) =>
                              prev.map((q) =>
                                q.id === item.id ? { ...q, title: e.target.value } : q,
                              ),
                            )
                          }
                          aria-label={`Track ${idx + 1} title`}
                          className="flex-1 min-w-0 bg-transparent text-[#F4F3EF] focus:outline-none border-b border-transparent focus:border-[var(--accent)]"
                        />
                        <span className="font-mono-tabular text-[#71717A] shrink-0">
                          {item.duration > 0 ? formatDuration(item.duration) : '—'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRelQueuedAudioFiles((prev) => prev.filter((q) => q.id !== item.id))
                          }
                          className="p-1 text-[#71717A] hover:text-red-400"
                          aria-label={`Remove ${item.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submittingRelease}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {submittingRelease
                      ? 'Saving & uploading...'
                      : relEditing
                        ? relQueuedAudioFiles.length > 0
                          ? `Save & upload ${relQueuedAudioFiles.length}`
                          : 'Save changes'
                        : relQueuedAudioFiles.length > 0
                          ? `Create & upload ${relQueuedAudioFiles.length}`
                          : 'Create release'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={submittingRelease}
                  onClick={() => {
                    setRelQueuedAudioFiles([]);
                    setRelFormOpen(false);
                  }}
                  className="px-4 py-2 rounded-lg text-xs text-[#A1A1AA] hover:text-white disabled:opacity-40"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {myReleases.length === 0 ? (
            <div className="py-16 px-6 rounded-2xl bg-[#111115] border border-white/[0.06] text-center space-y-2">
              <Music2 className="w-7 h-7 text-[#71717A] mx-auto" />
              <p className="font-display text-lg font-semibold text-[#F4F3EF]">No releases yet</p>
              <p className="text-xs text-[#71717A]">
                Click New release above to create your first album, single, or EP.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
              <div className="space-y-2">
                {myReleases.map((rel) => {
                  const active = activeRelease?.id === rel.id;
                  return (
                    <div
                      key={rel.id}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#17171C] border-[var(--accent)]/60'
                          : 'bg-[#111115] border-white/[0.06] hover:border-white/[0.14]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setEditingReleaseId(rel.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <div className="w-11 h-11 rounded-md overflow-hidden shrink-0">
                          <MediaImage src={rel.coverUrl} alt={rel.title} accentColor={rel.accentColor} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F4F3EF] truncate">{rel.title}</p>
                          <p className="text-xs text-[#71717A] truncate">
                            {rel.artistName} · {rel.type} ·{' '}
                            <span className={rel.status === 'draft' ? 'text-amber-400' : 'text-emerald-400'}>
                              {rel.status}
                            </span>
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditRelease(rel)}
                        className="p-1.5 rounded text-[#A1A1AA] hover:text-white"
                        aria-label={`Edit ${rel.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'release',
                            item: rel,
                            trackCount: tracks.filter((t) => t.releaseId === rel.id).length,
                          })
                        }
                        className="p-1.5 rounded text-[#A1A1AA] hover:text-red-400"
                        aria-label={`Delete ${rel.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {activeRelease && (
                <div className="space-y-6 p-5 sm:p-6 rounded-2xl bg-[#111115] border border-white/[0.07]">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#F4F3EF]">
                        {activeRelease.title} — Tracks
                      </h3>
                      <p className="text-xs text-[#71717A]">
                        Drag rows to reorder · Upload MP3, WAV, M4A, or FLAC files
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void upsertRelease(
                            {
                              ...activeRelease,
                              status: activeRelease.status === 'published' ? 'draft' : 'published',
                            },
                            false,
                          )
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.07] text-[#F4F3EF] hover:bg-white/[0.12]"
                      >
                        {activeRelease.status === 'published' ? 'Unpublish to draft' : 'Publish release'}
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload audio files</span>
                        <input
                          type="file"
                          multiple
                          accept=".mp3,.wav,.m4a,.flac,audio/*"
                          className="hidden"
                          onChange={(e) => void handleAudioFilesSelected(e.target.files)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {activeReleaseTracks.length === 0 ? (
                      <p className="py-8 text-center text-xs text-[#71717A]">
                        No tracks uploaded yet. Add one below or select multiple audio files above.
                      </p>
                    ) : (
                      activeReleaseTracks.map((t, idx) => (
                        <div
                          key={t.id}
                          draggable
                          onDragStart={() => setDragTrackId(t.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => void handleDropTrack(t.id)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.06] cursor-move hover:border-white/[0.14]"
                        >
                          <GripVertical className="w-4 h-4 text-[#71717A] shrink-0" />
                          <span className="font-mono-tabular text-xs text-[#71717A] w-5">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#F4F3EF] truncate">{t.title}</p>
                            <p className="text-[11px] text-[#71717A] truncate">
                              {t.status}
                              {t.credits ? ` · ${t.credits}` : ''}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-xs text-[#A1A1AA]">
                            {formatDuration(t.duration)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              navigate({
                                view: 'release',
                                releaseId: t.releaseId,
                                lyricsTrackId: t.id,
                              })
                            }
                            className={`p-1.5 rounded transition-colors ${
                              lyricsMap[t.id]?.text?.trim()
                                ? 'text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                : 'text-[#A1A1AA] hover:text-white'
                            }`}
                            title={lyricsMap[t.id]?.text?.trim() ? 'Edit lyrics' : 'Add lyrics'}
                            aria-label={`Lyrics for ${t.title}`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTrackId(t.id);
                              setTrackTitle(t.title);
                              setTrackFeatured(t.featuredArtists.join(', '));
                              setTrackCredits(t.credits);
                              setTrackBpm(t.bpm);
                              setTrackDuration(t.duration);
                              setTrackAudioUrl(t.audioUrl);
                              setTrackStatus(t.status);
                            }}
                            className="p-1.5 text-[#A1A1AA] hover:text-white"
                            aria-label={`Edit ${t.title}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ kind: 'track', item: t })}
                            className="p-1.5 text-[#A1A1AA] hover:text-red-400"
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    onSubmit={(e) => void submitTrack(e)}
                    className="pt-5 border-t border-white/[0.06] space-y-3"
                  >
                    <p className="text-xs font-semibold text-[#F4F3EF] flex items-center gap-2">
                      <Music2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>{editingTrackId ? 'Edit track metadata' : 'Add track'}</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <input
                        required
                        value={trackTitle}
                        onChange={(e) => setTrackTitle(e.target.value)}
                        placeholder="Track title"
                        className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                      />
                      <input
                        value={trackFeatured}
                        onChange={(e) => setTrackFeatured(e.target.value)}
                        placeholder="Featured artists"
                        className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                      />
                      <input
                        value={trackCredits}
                        onChange={(e) => setTrackCredits(e.target.value)}
                        placeholder="Production credits"
                        className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={trackDuration}
                          onChange={(e) => setTrackDuration(Number(e.target.value))}
                          placeholder="Sec"
                          className="w-20 px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF] font-mono-tabular"
                        />
                        <select
                          value={trackStatus}
                          onChange={(e) => setTrackStatus(e.target.value as PublishStatus)}
                          className="flex-1 px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                        >
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        value={trackAudioUrl}
                        onChange={(e) => setTrackAudioUrl(e.target.value)}
                        placeholder="Audio file URL (or upload below)"
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-[#F4F3EF] cursor-pointer whitespace-nowrap">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload audio</span>
                        <input
                          type="file"
                          accept=".mp3,.wav,.m4a,.flac,audio/*"
                          className="hidden"
                          onChange={(e) => void handleAudioFilesSelected(e.target.files)}
                        />
                      </label>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white"
                      >
                        {editingTrackId ? 'Save track' : 'Add track'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Artists */}
      {tab === 'artists' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Your Artists</h2>
            <button
              type="button"
              onClick={() => {
                setArtistEditing(null);
                setArtistName('');
                setArtistOrigin('');
                setArtistBio('');
                setArtistAvatar('');
                setArtistBanner('');
                setArtistAccent('#D49B4B');
                setArtFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white"
            >
              <Plus className="w-4 h-4" />
              <span>Add artist</span>
            </button>
          </div>

          {artFormOpen && (
            <form
              onSubmit={(e) => void submitArtist(e)}
              className="p-6 rounded-2xl bg-[#111115] border border-white/[0.1] space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <input
                  required
                  value={artistName}
                  onChange={(e) => setArtistName(e.target.value)}
                  placeholder="Artist name"
                  className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                />
                <input
                  value={artistOrigin}
                  onChange={(e) => setArtistOrigin(e.target.value)}
                  placeholder="Origin city (optional)"
                  className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                />
                <input
                  type="color"
                  value={artistAccent}
                  onChange={(e) => setArtistAccent(e.target.value)}
                  className="h-9 w-full rounded-lg bg-[#09090B] border border-white/[0.1] cursor-pointer"
                />
              </div>
              <textarea
                rows={3}
                value={artistBio}
                onChange={(e) => setArtistBio(e.target.value)}
                placeholder="Artist biography (optional)"
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-xs text-[#F4F3EF]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="flex gap-2">
                  <input
                    value={artistAvatar}
                    onChange={(e) => setArtistAvatar(e.target.value)}
                    placeholder="Profile image URL"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  />
                  <label className="px-3 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] cursor-pointer whitespace-nowrap">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, 'artwork', setArtistAvatar);
                      }}
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    value={artistBanner}
                    onChange={(e) => setArtistBanner(e.target.value)}
                    placeholder="Banner image URL"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
                  />
                  <label className="px-3 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] cursor-pointer whitespace-nowrap">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, 'artwork', setArtistBanner);
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B]"
                >
                  {artistEditing ? 'Update artist' : 'Create artist'}
                </button>
                <button
                  type="button"
                  onClick={() => setArtFormOpen(false)}
                  className="px-4 py-2 text-xs text-[#A1A1AA] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {myArtists.length === 0 && !artFormOpen ? (
            <div className="py-16 px-6 rounded-2xl bg-[#111115] border border-white/[0.06] text-center space-y-2">
              <p className="font-display text-lg font-semibold text-[#F4F3EF]">No artist profiles yet</p>
              <p className="text-xs text-[#71717A]">
                Add an artist profile to start publishing releases under that name.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myArtists.map((artist) => (
                <div
                  key={artist.id}
                  className="flex items-center gap-4 p-4 rounded-xl bg-[#111115] border border-white/[0.06]"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
                    <MediaImage src={artist.avatarUrl} alt={artist.name} accentColor={artist.accentColor} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold text-[#F4F3EF] truncate">{artist.name}</p>
                    <p className="text-xs text-[#71717A] truncate">{artist.origin}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setArtistEditing(artist);
                      setArtistName(artist.name);
                      setArtistOrigin(artist.origin);
                      setArtistBio(artist.bio);
                      setArtistAvatar(artist.avatarUrl);
                      setArtistBanner(artist.bannerUrl);
                      setArtistAccent(artist.accentColor);
                      setArtFormOpen(true);
                    }}
                    className="p-2 text-[#A1A1AA] hover:text-white"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingDelete({
                        kind: 'artist',
                        item: artist,
                        linkedReleases: releases.filter((r) => r.artistId === artist.id).length,
                      })
                    }
                    className="p-2 text-[#A1A1AA] hover:text-red-400"
                    aria-label={`Delete ${artist.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Artwork Gallery */}
      {tab === 'artwork' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void submitGalleryArtwork(e)}
            className="p-6 rounded-2xl bg-[#111115] border border-white/[0.08] space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#F4F3EF]">Upload Artwork</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <input
                required
                value={galleryTitle}
                onChange={(e) => setGalleryTitle(e.target.value)}
                placeholder="Artwork title"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
              />
              <select
                value={galleryCategory}
                onChange={(e) => setGalleryCategory(e.target.value as ArtworkCategory)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
              >
                <option value="album-cover">Album Cover</option>
                <option value="single-cover">Single Cover</option>
                <option value="alternative-cover">Alternative Cover</option>
                <option value="cd-artwork">CD Artwork</option>
                <option value="poster">Promotional Poster</option>
                <option value="unreleased">Unreleased Artwork</option>
              </select>
              <select
                value={galleryArtistId}
                onChange={(e) => setGalleryArtistId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
              >
                <option value="">No artist link</option>
                {artists.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <select
                value={galleryReleaseId}
                onChange={(e) => setGalleryReleaseId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
              >
                <option value="">No release link</option>
                {releases.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <input
                required
                value={galleryImageUrl}
                onChange={(e) => setGalleryImageUrl(e.target.value)}
                placeholder="Image URL or upload file"
                className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] cursor-pointer whitespace-nowrap">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Upload image</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileUpload(f, 'artwork', setGalleryImageUrl);
                  }}
                />
              </label>
              <select
                value={galleryStatus}
                onChange={(e) => setGalleryStatus(e.target.value as PublishStatus)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-[#F4F3EF]"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg font-semibold bg-[var(--accent)] text-[#09090B]"
              >
                Save artwork
              </button>
            </div>
            <input
              value={galleryDesc}
              onChange={(e) => setGalleryDesc(e.target.value)}
              placeholder="Caption or credits (optional)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-xs text-[#F4F3EF]"
            />
          </form>

          {myArtworks.length === 0 ? (
            <div className="py-12 px-6 rounded-2xl bg-[#111115] border border-white/[0.06] text-center">
              <p className="text-xs text-[#71717A]">No artwork uploaded by you yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {myArtworks.map((art: Artwork) => (
                <div
                  key={art.id}
                  className="rounded-xl overflow-hidden bg-[#111115] border border-white/[0.06] flex flex-col"
                >
                  <div className="aspect-square bg-[#17171C]">
                    <MediaImage src={art.imageUrl} alt={art.title} />
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F4F3EF] truncate">{art.title}</p>
                      <p className="text-[11px] text-[#71717A] capitalize truncate">
                        {art.category.replace('-', ' ')} · {art.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingDelete({ kind: 'artwork', item: art })}
                      className="p-1.5 text-[#71717A] hover:text-red-400 shrink-0"
                      aria-label={`Delete ${art.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Recently Deleted (Trash & Recovery) */}
      {tab === 'trash' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#F4F3EF]">Recently Deleted</h2>
              <p className="text-xs text-[#71717A] mt-0.5">
                Restore accidentally deleted albums, tracks, artists, artwork, or playlists anytime. Audio files and images remain safely stored in Firebase Storage.
              </p>
            </div>
            {trashItems.length > 0 && (
              <button
                type="button"
                onClick={() => setPendingDelete({ kind: 'empty-trash', count: trashItems.length })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Empty Trash</span>
              </button>
            )}
          </div>

          {trashLoading ? (
            <div className="py-16 px-6 rounded-2xl bg-[#111115] border border-white/[0.06] text-center text-xs text-[#71717A]">
              Loading Recently Deleted…
            </div>
          ) : trashItems.length === 0 ? (
            <div className="py-16 px-6 rounded-2xl bg-[#111115] border border-white/[0.06] text-center space-y-2">
              <RotateCcw className="w-6 h-6 text-[#71717A] mx-auto" />
              <p className="font-display text-base font-semibold text-[#F4F3EF]">Trash is empty</p>
              <p className="text-xs text-[#71717A]">
                Anything you delete will be backed up here so you can recover it with one click.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {trashItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 rounded-xl bg-[#111115] border border-white/[0.07]"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#17171C] shrink-0">
                    {item.coverUrl ? (
                      <MediaImage src={item.coverUrl} alt={item.title} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#71717A]">
                        <Music2 className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="text-sm font-medium text-[#F4F3EF] truncate">{item.title}</p>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide bg-white/[0.06] text-[#A1A1AA] shrink-0">
                        {item.entityType}
                      </span>
                    </div>
                    <p className="text-xs text-[#71717A] truncate mt-0.5">
                      {item.subtitle} · Deleted {formatDeletedAgo(item.deletedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      disabled={restoringId === item.id}
                      onClick={async () => {
                        setRestoringId(item.id);
                        try {
                          await restoreTrashItem(item.id);
                        } catch (err) {
                          notify(
                            err instanceof Error ? err.message : 'Could not restore item.',
                            'error',
                          );
                        } finally {
                          setRestoringId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{restoringId === item.id ? 'Restoring…' : 'Restore'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete({ kind: 'trash-forever', item })}
                      className="p-1.5 rounded-lg text-[#71717A] hover:text-red-400 hover:bg-white/[0.05]"
                      aria-label={`Permanently delete ${item.title}`}
                      title="Delete forever"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <StorageRecoveryPanel />
        </div>
      )}

      {/* Safeguard Confirmation Modal */}
      <ConfirmDeleteModal
        open={pendingDelete !== null}
        busy={deleteBusy}
        dangerPermanent={
          pendingDelete?.kind === 'trash-forever' || pendingDelete?.kind === 'empty-trash'
        }
        title={
          pendingDelete?.kind === 'release'
            ? `Delete ${pendingDelete.item.type} "${pendingDelete.item.title}"?`
            : pendingDelete?.kind === 'track'
              ? `Delete track "${pendingDelete.item.title}"?`
              : pendingDelete?.kind === 'artist'
                ? `Delete artist "${pendingDelete.item.name}"?`
                : pendingDelete?.kind === 'artwork'
                  ? `Delete artwork "${pendingDelete.item.title}"?`
                  : pendingDelete?.kind === 'trash-forever'
                    ? `Delete "${pendingDelete.item.title}" forever?`
                    : pendingDelete?.kind === 'empty-trash'
                      ? `Empty Trash (${pendingDelete.count} ${pendingDelete.count === 1 ? 'item' : 'items'})?`
                      : ''
        }
        description={
          pendingDelete?.kind === 'release'
            ? `This will move "${pendingDelete.item.title}"${pendingDelete.trackCount > 0 ? ` and all ${pendingDelete.trackCount} ${pendingDelete.trackCount === 1 ? 'track' : 'tracks'}` : ''} plus its synced cover artwork to Recently Deleted.`
            : pendingDelete?.kind === 'track'
              ? `This will move "${pendingDelete.item.title}" from "${pendingDelete.item.releaseTitle}" to Recently Deleted.`
              : pendingDelete?.kind === 'artist'
                ? `This will move the artist profile "${pendingDelete.item.name}" to Recently Deleted.`
                : pendingDelete?.kind === 'artwork'
                  ? `This will move "${pendingDelete.item.title}" out of the artwork gallery into Recently Deleted.`
                  : pendingDelete?.kind === 'trash-forever'
                    ? 'This removes the recovery backup permanently. It cannot be restored afterward.'
                    : pendingDelete?.kind === 'empty-trash'
                      ? 'This permanently removes every recovery backup in Recently Deleted.'
                      : ''
        }
        detail={
          pendingDelete?.kind === 'artist' && pendingDelete.linkedReleases > 0
            ? `Note: ${pendingDelete.linkedReleases} linked ${pendingDelete.linkedReleases === 1 ? 'release stays' : 'releases stay'} published. Restore the artist anytime from Recently Deleted.`
            : pendingDelete?.kind === 'trash-forever' || pendingDelete?.kind === 'empty-trash'
              ? 'Your underlying audio and image files remain stored in Firebase Storage unless removed in the Firebase Console.'
              : 'You can recover this item anytime from the Recently Deleted tab or using the Undo button.'
        }
        confirmLabel={
          pendingDelete?.kind === 'trash-forever'
            ? 'Delete forever'
            : pendingDelete?.kind === 'empty-trash'
              ? 'Empty Trash'
              : 'Move to Trash'
        }
        alternateLabel={
          pendingDelete?.kind === 'release' && pendingDelete.item.status === 'published'
            ? 'Save as Draft instead'
            : pendingDelete?.kind === 'track' && pendingDelete.item.status === 'published'
              ? 'Save as Draft instead'
              : pendingDelete?.kind === 'artwork' && pendingDelete.item.status === 'published'
                ? 'Save as Draft instead'
                : undefined
        }
        onAlternate={
          pendingDelete?.kind === 'release' && pendingDelete.item.status === 'published'
            ? async () => {
                setDeleteBusy(true);
                try {
                  await upsertRelease({ ...pendingDelete.item, status: 'draft' }, false);
                  notify(`Moved "${pendingDelete.item.title}" to drafts`, 'info');
                  setPendingDelete(null);
                } finally {
                  setDeleteBusy(false);
                }
              }
            : pendingDelete?.kind === 'track' && pendingDelete.item.status === 'published'
              ? async () => {
                  setDeleteBusy(true);
                  try {
                    await upsertTrack({ ...pendingDelete.item, status: 'draft' }, false, true);
                    notify(`Moved "${pendingDelete.item.title}" to drafts`, 'info');
                    setPendingDelete(null);
                  } finally {
                    setDeleteBusy(false);
                  }
                }
              : pendingDelete?.kind === 'artwork' && pendingDelete.item.status === 'published'
                ? async () => {
                    setDeleteBusy(true);
                    try {
                      await upsertArtwork({ ...pendingDelete.item, status: 'draft' }, false);
                      notify(`Moved "${pendingDelete.item.title}" to drafts`, 'info');
                      setPendingDelete(null);
                    } finally {
                      setDeleteBusy(false);
                    }
                  }
                : undefined
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          setDeleteBusy(true);
          try {
            if (pendingDelete.kind === 'release') {
              await removeRelease(pendingDelete.item.id);
            } else if (pendingDelete.kind === 'track') {
              await removeTrack(pendingDelete.item.id);
            } else if (pendingDelete.kind === 'artist') {
              await removeArtist(pendingDelete.item.id);
            } else if (pendingDelete.kind === 'artwork') {
              await removeArtwork(pendingDelete.item.id);
            } else if (pendingDelete.kind === 'trash-forever') {
              await permanentlyDeleteTrashItem(pendingDelete.item.id);
            } else if (pendingDelete.kind === 'empty-trash') {
              await emptyTrash();
            }
            setPendingDelete(null);
          } catch (err) {
            notify(
              err instanceof Error ? err.message : 'Action failed. Please try again.',
              'error',
            );
          } finally {
            setDeleteBusy(false);
          }
        }}
      />
    </div>
  );
}
