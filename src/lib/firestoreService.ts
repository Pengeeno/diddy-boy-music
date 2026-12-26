import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getMetadata,
  listAll,
  ref,
  uploadBytesResumable,
  type StorageReference,
} from 'firebase/storage';
import type {
  Artist,
  Artwork,
  PlayHistoryEvent,
  Playlist,
  Release,
  Track,
  TrackLyrics,
  TrashItem,
  UserProfile,
} from '../types/music';
import { safeId, slugify } from '../types/music';
import { db, handleFirestoreError, OperationType, storage } from './firebase';

function clip(val: string | undefined | null, max: number): string {
  return (val || '').trim().slice(0, max);
}

function cleanId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || safeId('doc');
}

function normalizeStringList(arr: string[] | undefined, max: number): string[] {
  return Array.from(new Set((arr || []).map((s) => s.trim()).filter(Boolean))).slice(0, max);
}

function timestampToIso(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return '';
}

function mapDoc<T>(id: string, data: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...data, id };
  if ('createdAt' in out) out.createdAt = timestampToIso(out.createdAt);
  if ('updatedAt' in out) out.updatedAt = timestampToIso(out.updatedAt);
  if ('playedAt' in out) out.playedAt = timestampToIso(out.playedAt);
  if ('deletedAt' in out) out.deletedAt = timestampToIso(out.deletedAt);
  return out as T;
}

function mergeById<T extends { id: string }>(...lists: T[][]): T[] {
  const seen = new Map<string, T>();
  for (const list of lists) {
    for (const item of list) {
      seen.set(item.id, item);
    }
  }
  return Array.from(seen.values());
}

// --- Upload Helper (Firebase Storage scoped per user UID) ---
export function uploadMediaFile(
  file: File,
  folder: 'audio' | 'artwork',
  ownerId: string,
  onProgress?: (pct: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const storagePath = `${folder}/${cleanId(ownerId)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || (folder === 'audio' ? 'audio/mpeg' : 'image/jpeg'),
    });

    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0) {
          onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          onProgress?.(100);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      },
    );
  });
}

export function describeStorageError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');

  switch (code) {
    case 'storage/unauthorized':
      return 'Permission denied (storage/unauthorized). Publish storage.rules in Firebase Console → Storage → Rules and confirm your email is verified.';
    case 'storage/bucket-not-found':
    case 'storage/no-default-bucket':
      return 'Bucket not found. Enable Firebase Storage for project core-airfoil-rskhn in Firebase Console → Storage.';
    case 'storage/unauthenticated':
      return 'Not signed in (storage/unauthenticated). Sign in again and retry.';
    case 'storage/quota-exceeded':
      return 'Storage quota exceeded (storage/quota-exceeded).';
    case 'storage/retry-limit-exceeded':
      return 'Upload timed out (storage/retry-limit-exceeded). Check your connection and try a smaller file.';
    case 'storage/canceled':
      return 'Upload was canceled.';
    case 'storage/invalid-format':
    case 'storage/invalid-checksum':
      return `Invalid file upload (${code}). Try re-selecting the file.`;
    case 'storage/unknown':
      return 'Storage error (storage/unknown). Confirm Firebase Storage is enabled (core-airfoil-rskhn.firebasestorage.app) and CORS/rules allow uploads.';
    default:
      return code ? `${code}: ${msg || 'Upload failed.'}` : msg || 'Upload failed.';
  }
}

// --- Audio Metadata Detection ---
export function extractStorageObjectPath(url: string): string | null {
  if (!url) return null;
  try {
    const match = url.match(/\/o\/([^?#]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export interface OrphanedStorageFile {
  fullPath: string;
  name: string;
  folder: 'audio' | 'artwork';
  url: string;
  size: number;
  contentType: string;
  timeCreated: string;
  linked: boolean;
}

export async function listRecoverableStorageFiles(params: {
  ownerUids: string[];
  linkedUrls: string[];
}): Promise<OrphanedStorageFile[]> {
  const uniqueUids = Array.from(new Set(params.ownerUids.map((u) => cleanId(u)).filter(Boolean)));
  const linkedPaths = new Set<string>();
  const linkedExact = new Set<string>();
  params.linkedUrls.forEach((url) => {
    if (!url) return;
    linkedExact.add(url.trim());
    const p = extractStorageObjectPath(url);
    if (p) linkedPaths.add(p);
  });

  const collectFolderRefs = async (
    folder: 'audio' | 'artwork',
  ): Promise<StorageReference[]> => {
    const refs: StorageReference[] = [];
    const seen = new Set<string>();

    const scanPrefix = async (path: string) => {
      try {
        const res = await listAll(ref(storage, path));
        res.items.forEach((item) => {
          if (!seen.has(item.fullPath)) {
            seen.add(item.fullPath);
            refs.push(item);
          }
        });
      } catch {
        // Folder may not exist yet or not be readable; continue scanning other folders
      }
    };

    for (const uid of uniqueUids) {
      await scanPrefix(`${folder}/${uid}`);
    }

    return refs.slice(0, 160);
  };

  const [audioRefs, artRefs] = await Promise.all([
    collectFolderRefs('audio'),
    collectFolderRefs('artwork'),
  ]);

  const toFetch: { ref: StorageReference; folder: 'audio' | 'artwork' }[] = [
    ...audioRefs.map((r) => ({ ref: r, folder: 'audio' as const })),
    ...artRefs.map((r) => ({ ref: r, folder: 'artwork' as const })),
  ];

  const results: OrphanedStorageFile[] = [];
  const batchSize = 8;

  for (let i = 0; i < toFetch.length; i += batchSize) {
    const batch = toFetch.slice(i, i + batchSize);
    const settled = await Promise.all(
      batch.map(async ({ ref: itemRef, folder }) => {
        try {
          const [url, meta] = await Promise.all([getDownloadURL(itemRef), getMetadata(itemRef)]);
          const linked = linkedPaths.has(itemRef.fullPath) || linkedExact.has(url.trim());
          return {
            fullPath: itemRef.fullPath,
            name: itemRef.name,
            folder,
            url,
            size: meta.size || 0,
            contentType: meta.contentType || '',
            timeCreated: meta.timeCreated || '',
            linked,
          } satisfies OrphanedStorageFile;
        } catch {
          return null;
        }
      }),
    );
    settled.forEach((item) => {
      if (item) results.push(item);
    });
  }

  return results.sort((a, b) => (b.timeCreated || '').localeCompare(a.timeCreated || ''));
}

export function detectAudioDurationFromUrl(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const done = (val: number) => {
      audio.src = '';
      resolve(Number.isFinite(val) && val > 0 ? Math.round(val) : 0);
    };
    const timer = window.setTimeout(() => done(0), 6000);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      done(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      done(0);
    };
    audio.src = url;
  });
}

export function detectAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    const cleanup = () => {
      URL.revokeObjectURL(url);
    };
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      cleanup();
      resolve(0);
    };
    audio.src = url;
  });
}

export function cleanTrackTitleFromFile(filename: string): string {
  return filename
    .replace(/\.(mp3|wav|m4a|flac|ogg|aac)$/i, '')
    .replace(/^\d+[\s._-]+/, '')
    .replace(/[_]+/g, ' ')
    .trim()
    .slice(0, 140);
}

// --- Catalog Reads (Quota-efficient, security-rule-scoped) ---
export async function fetchCatalogData(uid: string | null, isAdminUser: boolean): Promise<{
  artists: Artist[];
  releases: Release[];
  tracks: Track[];
  artworks: Artwork[];
}> {
  const artistsPromise = getDocs(query(collection(db, 'artists'), limit(100))).catch((err) => {
    handleFirestoreError(err, OperationType.LIST, 'artists');
  });

  if (isAdminUser) {
    const [artistsSnap, releasesSnap, tracksSnap, artworksSnap] = await Promise.all([
      artistsPromise,
      getDocs(query(collection(db, 'releases'), limit(200))).catch((err) => {
        handleFirestoreError(err, OperationType.LIST, 'releases');
      }),
      getDocs(query(collection(db, 'tracks'), limit(500))).catch((err) => {
        handleFirestoreError(err, OperationType.LIST, 'tracks');
      }),
      getDocs(query(collection(db, 'artworks'), limit(200))).catch((err) => {
        handleFirestoreError(err, OperationType.LIST, 'artworks');
      }),
    ]);

    return {
      artists: artistsSnap.docs.map((d) => mapDoc<Artist>(d.id, d.data())),
      releases: releasesSnap.docs.map((d) => mapDoc<Release>(d.id, d.data())),
      tracks: tracksSnap.docs.map((d) => mapDoc<Track>(d.id, d.data())),
      artworks: artworksSnap.docs.map((d) => mapDoc<Artwork>(d.id, d.data())),
    };
  }

  // Published items for everyone + own drafts for signed-in users
  const [
    artistsSnap,
    pubReleasesSnap,
    pubTracksSnap,
    pubArtworksSnap,
    ownReleasesSnap,
    ownTracksSnap,
    ownArtworksSnap,
  ] = await Promise.all([
    artistsPromise,
    getDocs(query(collection(db, 'releases'), where('status', '==', 'published'), limit(200))).catch(
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'releases');
      },
    ),
    getDocs(query(collection(db, 'tracks'), where('status', '==', 'published'), limit(500))).catch(
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'tracks');
      },
    ),
    getDocs(query(collection(db, 'artworks'), where('status', '==', 'published'), limit(200))).catch(
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'artworks');
      },
    ),
    uid
      ? getDocs(query(collection(db, 'releases'), where('ownerId', '==', uid), limit(100))).catch(
          () => null,
        )
      : Promise.resolve(null),
    uid
      ? getDocs(query(collection(db, 'tracks'), where('ownerId', '==', uid), limit(300))).catch(
          () => null,
        )
      : Promise.resolve(null),
    uid
      ? getDocs(query(collection(db, 'artworks'), where('ownerId', '==', uid), limit(100))).catch(
          () => null,
        )
      : Promise.resolve(null),
  ]);

  return {
    artists: artistsSnap.docs.map((d) => mapDoc<Artist>(d.id, d.data())),
    releases: mergeById(
      pubReleasesSnap.docs.map((d) => mapDoc<Release>(d.id, d.data())),
      ownReleasesSnap ? ownReleasesSnap.docs.map((d) => mapDoc<Release>(d.id, d.data())) : [],
    ),
    tracks: mergeById(
      pubTracksSnap.docs.map((d) => mapDoc<Track>(d.id, d.data())),
      ownTracksSnap ? ownTracksSnap.docs.map((d) => mapDoc<Track>(d.id, d.data())) : [],
    ),
    artworks: mergeById(
      pubArtworksSnap.docs.map((d) => mapDoc<Artwork>(d.id, d.data())),
      ownArtworksSnap ? ownArtworksSnap.docs.map((d) => mapDoc<Artwork>(d.id, d.data())) : [],
    ),
  };
}

// --- CRUD: Artists ---
export async function saveArtistDoc(artist: Artist, ownerId: string, isNew: boolean): Promise<void> {
  const id = cleanId(artist.id);
  const path = `artists/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'artists', id), {
        id,
        ownerId: clip(ownerId, 128),
        name: clip(artist.name, 120) || 'Untitled Artist',
        slug: slugify(artist.slug || artist.name),
        bio: clip(artist.bio, 2000),
        origin: clip(artist.origin, 120),
        avatarUrl: clip(artist.avatarUrl, 1000),
        bannerUrl: clip(artist.bannerUrl, 1000),
        accentColor: clip(artist.accentColor, 32) || '#D49B4B',
        featured: Boolean(artist.featured),
        totalPlays: Math.max(0, artist.totalPlays || 0),
        monthlyListeners: Math.max(0, artist.monthlyListeners || 0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'artists', id), {
        name: clip(artist.name, 120) || 'Untitled Artist',
        slug: slugify(artist.slug || artist.name),
        bio: clip(artist.bio, 2000),
        origin: clip(artist.origin, 120),
        avatarUrl: clip(artist.avatarUrl, 1000),
        bannerUrl: clip(artist.bannerUrl, 1000),
        accentColor: clip(artist.accentColor, 32) || '#D49B4B',
        featured: Boolean(artist.featured),
        totalPlays: Math.max(0, artist.totalPlays || 0),
        monthlyListeners: Math.max(0, artist.monthlyListeners || 0),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteArtistDoc(artistId: string): Promise<void> {
  const id = cleanId(artistId);
  try {
    await deleteDoc(doc(db, 'artists', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `artists/${id}`);
  }
}

// --- CRUD: Releases & Tracks ---
export async function saveReleaseDoc(release: Release, ownerId: string, isNew: boolean): Promise<void> {
  const id = cleanId(release.id);
  const path = `releases/${id}`;
  const common = {
    title: clip(release.title, 160) || 'Untitled Release',
    artistId: cleanId(release.artistId),
    artistName: clip(release.artistName, 120) || 'Unknown Artist',
    featuredArtists: normalizeStringList(release.featuredArtists, 10),
    type: release.type,
    releaseDate: clip(release.releaseDate, 32) || new Date().toISOString().slice(0, 10),
    coverUrl: clip(release.coverUrl, 1000),
    accentColor: clip(release.accentColor, 32) || '#D49B4B',
    description: clip(release.description, 2000),
    credits: clip(release.credits, 2000),
    status: release.status,
    isSample: false,
    featured: Boolean(release.featured),
    totalDuration: Math.max(0, Math.round(release.totalDuration || 0)),
    trackCount: Math.max(0, Math.round(release.trackCount || 0)),
    playCount: Math.max(0, Math.round(release.playCount || 0)),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'releases', id), {
        id,
        ownerId: clip(ownerId, 128),
        ...common,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'releases', id), common);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteReleaseWithTracks(releaseId: string, trackIds: string[]): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'releases', cleanId(releaseId)));
  trackIds.forEach((tid) => batch.delete(doc(db, 'tracks', cleanId(tid))));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `releases/${releaseId}`);
  }
}

export async function saveTrackDoc(track: Track, ownerId: string, isNew: boolean): Promise<void> {
  const id = cleanId(track.id);
  const path = `tracks/${id}`;
  const common = {
    title: clip(track.title, 160) || 'Untitled Track',
    releaseId: cleanId(track.releaseId),
    releaseTitle: clip(track.releaseTitle, 160) || 'Untitled Release',
    artistId: cleanId(track.artistId),
    artistName: clip(track.artistName, 120) || 'Unknown Artist',
    featuredArtists: normalizeStringList(track.featuredArtists, 10),
    trackNumber: Math.max(1, Math.min(200, Math.round(track.trackNumber || 1))),
    duration: Math.max(0, Math.round(track.duration || 0)),
    audioUrl: clip(track.audioUrl, 1500),
    sampleSynthPreset: '',
    coverUrl: clip(track.coverUrl, 1000),
    accentColor: clip(track.accentColor, 32) || '#D49B4B',
    credits: clip(track.credits, 1000),
    bpm: Math.max(0, Math.min(300, Math.round(track.bpm || 0))),
    status: track.status,
    isSample: false,
    playCount: Math.max(0, Math.round(track.playCount || 0)),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'tracks', id), {
        id,
        ownerId: clip(ownerId, 128),
        ...common,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'tracks', id), common);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTrackDoc(trackId: string): Promise<void> {
  const id = cleanId(trackId);
  try {
    await deleteDoc(doc(db, 'tracks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tracks/${id}`);
  }
}

// --- CRUD: Track Lyrics ---
export async function fetchAllLyrics(): Promise<TrackLyrics[]> {
  try {
    const snap = await getDocs(query(collection(db, 'lyrics'), limit(300)));
    return snap.docs.map((d) => mapDoc<TrackLyrics>(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'lyrics');
  }
}

export async function saveTrackLyricsDoc(
  lyrics: TrackLyrics,
  ownerId: string,
  isNew: boolean,
): Promise<void> {
  const id = cleanId(lyrics.trackId);
  const path = `lyrics/${id}`;
  const common = {
    text: clip(lyrics.text, 20000),
    isSynced: Boolean(lyrics.isSynced),
    source: clip(lyrics.source, 200),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'lyrics', id), {
        id,
        trackId: id,
        ownerId: clip(ownerId, 128),
        ...common,
      });
    } else {
      await updateDoc(doc(db, 'lyrics', id), common);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTrackLyricsDoc(trackId: string): Promise<void> {
  const id = cleanId(trackId);
  try {
    await deleteDoc(doc(db, 'lyrics', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `lyrics/${id}`);
  }
}

export async function reorderTracksBatch(orderedTracks: Track[]): Promise<void> {
  const batch = writeBatch(db);
  orderedTracks.forEach((t, idx) => {
    batch.update(doc(db, 'tracks', cleanId(t.id)), {
      trackNumber: idx + 1,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'tracks/reorder');
  }
}

export async function updateReleaseCoverWithTracks(
  releaseId: string,
  coverUrl: string,
  trackIds: string[],
): Promise<void> {
  const cleanRelId = cleanId(releaseId);
  const nextCover = clip(coverUrl, 1000);
  const batch = writeBatch(db);
  batch.update(doc(db, 'releases', cleanRelId), {
    coverUrl: nextCover,
    updatedAt: serverTimestamp(),
  });
  trackIds.slice(0, 450).forEach((tid) => {
    batch.update(doc(db, 'tracks', cleanId(tid)), {
      coverUrl: nextCover,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `releases/${cleanRelId}`);
  }
}

// --- CRUD: Artworks ---
export async function saveArtworkDoc(artwork: Artwork, ownerId: string, isNew: boolean): Promise<void> {
  const id = cleanId(artwork.id);
  const path = `artworks/${id}`;
  const common = {
    title: clip(artwork.title, 160) || 'Untitled Artwork',
    category: artwork.category,
    imageUrl: clip(artwork.imageUrl, 1500),
    artistId: clip(artwork.artistId, 128),
    artistName: clip(artwork.artistName, 120),
    releaseId: clip(artwork.releaseId, 128),
    releaseTitle: clip(artwork.releaseTitle, 160),
    description: clip(artwork.description, 1000),
    status: artwork.status,
    isSample: false,
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'artworks', id), {
        id,
        ownerId: clip(ownerId, 128),
        ...common,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'artworks', id), common);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteArtworkDoc(artworkId: string): Promise<void> {
  const id = cleanId(artworkId);
  try {
    await deleteDoc(doc(db, 'artworks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `artworks/${id}`);
  }
}

// --- CRUD: Trash / Recently Deleted Recovery ---
export async function fetchTrashItems(userId: string, isAdmin: boolean): Promise<TrashItem[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'trash'), limit(150))
      : query(collection(db, 'trash'), where('ownerId', '==', userId), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDoc<TrashItem>(d.id, d.data()));
    return items.sort((a, b) => String(b.deletedAt || '').localeCompare(String(a.deletedAt || '')));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'trash');
  }
}

export async function saveTrashItemDoc(item: TrashItem, ownerId: string): Promise<TrashItem> {
  const id = cleanId(item.id);
  const path = `trash/${id}`;
  const cleanPayload = (item.payloadJson || '{}').slice(0, 250000);
  const docData = {
    id,
    ownerId: clip(ownerId, 128),
    entityType: item.entityType,
    originalId: cleanId(item.originalId),
    title: clip(item.title, 160) || 'Deleted Item',
    subtitle: clip(item.subtitle, 240),
    coverUrl: clip(item.coverUrl, 1500),
    itemCount: Math.max(0, Math.min(1000, Math.round(item.itemCount || 0))),
    payloadJson: cleanPayload,
    deletedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'trash', id), docData);
    return {
      ...docData,
      deletedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteTrashItemDoc(trashId: string): Promise<void> {
  const id = cleanId(trashId);
  try {
    await deleteDoc(doc(db, 'trash', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `trash/${id}`);
  }
}

// --- Listener Profile, Library, Playlists, and History ---
export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const refDoc = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(refDoc);
    if (snap.exists()) {
      return mapDoc<UserProfile>(snap.id, snap.data());
    }
    const profile: UserProfile = {
      uid: user.uid,
      displayName: clip(user.displayName || 'Listener', 120),
      email: clip(user.email || '', 254),
      photoURL: clip(user.photoURL || '', 1000),
      favoriteTrackIds: [],
      favoriteReleaseIds: [],
      savedReleaseIds: [],
    };
    await setDoc(refDoc, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserLibraryLists(
  uid: string,
  patch: Partial<Pick<UserProfile, 'favoriteTrackIds' | 'favoriteReleaseIds' | 'savedReleaseIds'>>,
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.favoriteTrackIds) payload.favoriteTrackIds = normalizeStringList(patch.favoriteTrackIds, 200);
  if (patch.favoriteReleaseIds) payload.favoriteReleaseIds = normalizeStringList(patch.favoriteReleaseIds, 100);
  if (patch.savedReleaseIds) payload.savedReleaseIds = normalizeStringList(patch.savedReleaseIds, 100);

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchUserPlaylists(uid: string): Promise<Playlist[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'playlists'), limit(50)));
    return snap.docs.map((d) => mapDoc<Playlist>(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/playlists`);
  }
}

export async function savePlaylistDoc(uid: string, playlist: Playlist, isNew: boolean): Promise<void> {
  const id = cleanId(playlist.id);
  const path = `users/${uid}/playlists/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'playlists', id), {
        id,
        ownerId: uid,
        name: clip(playlist.name, 120) || 'Untitled Playlist',
        description: clip(playlist.description, 500),
        coverUrl: clip(playlist.coverUrl, 1000),
        trackIds: normalizeStringList(playlist.trackIds, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'playlists', id), {
        name: clip(playlist.name, 120) || 'Untitled Playlist',
        description: clip(playlist.description, 500),
        coverUrl: clip(playlist.coverUrl, 1000),
        trackIds: normalizeStringList(playlist.trackIds, 200),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePlaylistDoc(uid: string, playlistId: string): Promise<void> {
  const id = cleanId(playlistId);
  try {
    await deleteDoc(doc(db, 'users', uid, 'playlists', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/playlists/${id}`);
  }
}

export async function fetchUserHistory(uid: string): Promise<PlayHistoryEvent[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'history'), orderBy('playedAt', 'desc'), limit(80)),
    );
    return snap.docs.map((d) => mapDoc<PlayHistoryEvent>(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/history`);
  }
}

export async function recordPlayEvent(uid: string, track: Track): Promise<PlayHistoryEvent> {
  const eventId = safeId('play');
  const event: PlayHistoryEvent = {
    id: eventId,
    ownerId: uid,
    trackId: track.id,
    trackTitle: clip(track.title, 160),
    artistId: track.artistId,
    artistName: clip(track.artistName, 120),
    releaseId: track.releaseId,
    coverUrl: clip(track.coverUrl, 1000),
    playedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'history', eventId), {
      ...event,
      playedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not persist play history event:', err);
  }

  updateDoc(doc(db, 'tracks', cleanId(track.id)), {
    playCount: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
  updateDoc(doc(db, 'releases', cleanId(track.releaseId)), {
    playCount: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
  updateDoc(doc(db, 'artists', cleanId(track.artistId)), {
    totalPlays: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => {});

  return event;
}
