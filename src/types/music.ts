export type ReleaseType = 'album' | 'single' | 'ep';
export type PublishStatus = 'published' | 'draft';
export type ArtworkCategory =
  | 'album-cover'
  | 'single-cover'
  | 'alternative-cover'
  | 'cd-artwork'
  | 'poster'
  | 'unreleased';

export interface Artist {
  id: string;
  ownerId?: string;
  name: string;
  slug: string;
  bio: string;
  origin: string;
  avatarUrl: string;
  bannerUrl: string;
  accentColor: string;
  featured: boolean;
  totalPlays: number;
  monthlyListeners: number;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface Release {
  id: string;
  ownerId?: string;
  title: string;
  artistId: string;
  artistName: string;
  featuredArtists: string[];
  type: ReleaseType;
  releaseDate: string; // YYYY-MM-DD
  coverUrl: string;
  accentColor: string;
  description: string;
  credits: string;
  status: PublishStatus;
  isSample: boolean;
  featured: boolean;
  totalDuration: number; // seconds
  trackCount: number;
  playCount: number;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface Track {
  id: string;
  ownerId?: string;
  title: string;
  releaseId: string;
  releaseTitle: string;
  artistId: string;
  artistName: string;
  featuredArtists: string[];
  trackNumber: number;
  duration: number; // seconds
  audioUrl: string;
  sampleSynthPreset: string;
  coverUrl: string;
  accentColor: string;
  credits: string;
  bpm: number;
  status: PublishStatus;
  isSample: boolean;
  playCount: number;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface Artwork {
  id: string;
  ownerId?: string;
  title: string;
  category: ArtworkCategory;
  imageUrl: string;
  artistId: string;
  artistName: string;
  releaseId: string;
  releaseTitle: string;
  description: string;
  status: PublishStatus;
  isSample: boolean;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  favoriteTrackIds: string[];
  favoriteReleaseIds: string[];
  savedReleaseIds: string[];
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  coverUrl: string;
  trackIds: string[];
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface PlayHistoryEvent {
  id: string;
  ownerId: string;
  trackId: string;
  trackTitle: string;
  artistId: string;
  artistName: string;
  releaseId: string;
  coverUrl: string;
  playedAt: string | unknown;
}

export type TrashEntityType = 'release' | 'track' | 'artist' | 'artwork' | 'playlist';

export interface TrashItem {
  id: string;
  ownerId: string;
  entityType: TrashEntityType;
  originalId: string;
  title: string;
  subtitle: string;
  coverUrl: string;
  itemCount: number;
  payloadJson: string;
  deletedAt: string | unknown;
}

export interface TrackLyrics {
  id: string;
  trackId: string;
  ownerId: string;
  text: string;
  isSynced: boolean;
  source: string;
  updatedAt?: string | unknown;
}

export type AudioPresetId =
  | 'original'
  | 'sped-up'
  | 'nightcore'
  | 'slowed'
  | 'slowed-reverb'
  | 'bass-boosted'
  | 'custom';

export interface AudioEffectsState {
  preset: AudioPresetId;
  speed: number; // 0.5 - 2.0
  pitch: number; // -12 to +12 semitones (independent mode)
  reverb: number; // 0 - 1
  bassBoost: number; // 0 - 16 dB
  eq: [number, number, number, number, number]; // 60, 230, 910, 3600, 14000 Hz (-12 to +12 dB)
  enabled: boolean;
  linkPitchToSpeed?: boolean; // true = clean tape varispeed (preservesPitch = false)
}

export type RepeatMode = 'off' | 'all' | 'one';

export type AppRoute =
  | { view: 'home' }
  | { view: 'music' }
  | { view: 'library' }
  | { view: 'artist'; artistId: string }
  | { view: 'release'; releaseId: string; lyricsTrackId?: string }
  | { view: 'artwork' }
  | { view: 'playlists'; playlistId?: string }
  | { view: 'admin' };

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTotalDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 min';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${hrs} hr ${mins} min`;
  if (mins > 0) return `${mins} min ${secs} sec`;
  return `${secs} sec`;
}

export function formatReleaseDate(dateStr: string): string {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatPlays(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(Math.round(count));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'item';
}

export function safeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}
