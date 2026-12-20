import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { AUDIO_PRESETS, audioEngine, DEFAULT_EFFECTS } from '../lib/audioEngine';
import { applyAccentCss, extractAccentColor } from '../lib/colorExtractor';
import { ADMIN_EMAIL, auth, googleProvider, testConnection } from '../lib/firebase';
import {
  deleteArtistDoc,
  deleteArtworkDoc,
  deletePlaylistDoc,
  deleteReleaseWithTracks,
  deleteTrackDoc,
  ensureUserProfile,
  fetchCatalogData,
  fetchUserHistory,
  fetchUserPlaylists,
  recordPlayEvent,
  reorderTracksBatch,
  saveArtistDoc,
  saveArtworkDoc,
  savePlaylistDoc,
  saveReleaseDoc,
  saveTrackDoc,
  updateReleaseCoverWithTracks,
  updateUserLibraryLists,
} from '../lib/firestoreService';
import type {
  AppRoute,
  Artist,
  Artwork,
  AudioEffectsState,
  AudioPresetId,
  PlayHistoryEvent,
  Playlist,
  Release,
  RepeatMode,
  Track,
  UserProfile,
} from '../types/music';
import { safeId } from '../types/music';

interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

interface MusicContextValue {
  // Navigation
  route: AppRoute;
  navigate: (next: AppRoute) => void;

  // Auth
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  canManageItem: (ownerId?: string) => boolean;
  authModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  setAuthModalMode: (mode: 'signin' | 'signup') => void;
  openAuthModal: (mode?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  signIn: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  signOutUser: () => Promise<void>;

  // Catalog (clean empty start — populated strictly from Firestore uploads)
  artists: Artist[];
  releases: Release[];
  tracks: Track[];
  artworks: Artwork[];
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;

  // Creator / Admin Mutations
  upsertArtist: (artist: Artist, isNew: boolean) => Promise<void>;
  removeArtist: (artistId: string) => Promise<void>;
  upsertRelease: (release: Release, isNew: boolean) => Promise<void>;
  updateReleaseCover: (releaseId: string, coverUrl: string) => Promise<void>;
  removeRelease: (releaseId: string) => Promise<void>;
  upsertTrack: (track: Track, isNew: boolean) => Promise<void>;
  removeTrack: (trackId: string) => Promise<void>;
  reorderReleaseTracks: (releaseId: string, orderedTracks: Track[]) => Promise<void>;
  upsertArtwork: (artwork: Artwork, isNew: boolean) => Promise<void>;
  removeArtwork: (artworkId: string) => Promise<void>;

  // Personal Library
  profile: UserProfile | null;
  playlists: Playlist[];
  history: PlayHistoryEvent[];
  toggleFavoriteTrack: (trackId: string) => Promise<void>;
  toggleFavoriteRelease: (releaseId: string) => Promise<void>;
  toggleSavedRelease: (releaseId: string) => Promise<void>;
  createPlaylist: (name: string, description: string, coverUrl?: string) => Promise<Playlist | null>;
  updatePlaylistMeta: (playlist: Playlist) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;

  // Persistent Player
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  nowPlayingOpen: boolean;
  queueOpen: boolean;
  effectsOpen: boolean;
  setNowPlayingOpen: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  setEffectsOpen: (open: boolean) => void;

  playTrack: (track: Track, queueList?: Track[]) => Promise<void>;
  playRelease: (releaseId: string, startShuffled?: boolean) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  playNext: () => Promise<void>;
  playPrevious: () => Promise<void>;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  removeFromQueue: (index: number) => void;
  addToQueueNext: (track: Track) => void;

  // Audio Effects
  effects: AudioEffectsState;
  setEffectsPreset: (preset: Exclude<AudioPresetId, 'custom'>) => void;
  updateEffects: (patch: Partial<AudioEffectsState>) => void;
  resetEffects: () => void;

  // Dynamic Accent
  accentColor: string;
  setContextAccent: (coverUrl: string, fallbackHex?: string) => void;

  // Fullscreen artwork lightbox
  lightboxArtwork: Artwork | null;
  setLightboxArtwork: (art: Artwork | null) => void;

  // Toasts
  toasts: ToastItem[];
  notify: (message: string, tone?: 'info' | 'success' | 'error') => void;
  dismissToast: (id: string) => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

const LOCAL_FAVS_KEY = 'vesper_local_library_v1';
const LOCAL_HISTORY_KEY = 'vesper_local_history_v1';
const LOCAL_PLAYLISTS_KEY = 'vesper_local_playlists_v1';

interface LocalLibraryFallback {
  favoriteTrackIds: string[];
  favoriteReleaseIds: string[];
  savedReleaseIds: string[];
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function MusicProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<AppRoute>({ view: 'home' });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');

  const [cloudArtists, setCloudArtists] = useState<Artist[]>([]);
  const [cloudReleases, setCloudReleases] = useState<Release[]>([]);
  const [cloudTracks, setCloudTracks] = useState<Track[]>([]);
  const [cloudArtworks, setCloudArtworks] = useState<Artwork[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>(() =>
    readJson<Playlist[]>(LOCAL_PLAYLISTS_KEY, []),
  );
  const [history, setHistory] = useState<PlayHistoryEvent[]>(() =>
    readJson<PlayHistoryEvent[]>(LOCAL_HISTORY_KEY, []),
  );

  // Clean empty initial player state
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);

  const [effects, setEffects] = useState<AudioEffectsState>({ ...DEFAULT_EFFECTS });
  const [accentColor, setAccentColor] = useState('#D49B4B');
  const [lightboxArtwork, setLightboxArtwork] = useState<Artwork | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  const canManageItem = useCallback(
    (ownerId?: string) => {
      if (!user || !user.emailVerified) return false;
      if (isAdmin) return true;
      return Boolean(ownerId && ownerId === user.uid);
    },
    [user, isAdmin],
  );

  const queueRef = useRef(queue);
  const queueIndexRef = useRef(queueIndex);
  const repeatRef = useRef(repeat);
  const shuffleRef = useRef(shuffle);
  queueRef.current = queue;
  queueIndexRef.current = queueIndex;
  repeatRef.current = repeat;
  shuffleRef.current = shuffle;

  const notify = useCallback((message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = safeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setContextAccent = useCallback((coverUrl: string, fallbackHex = '#D49B4B') => {
    void extractAccentColor(coverUrl, fallbackHex).then(({ hex, rgb }) => {
      setAccentColor(hex);
      applyAccentCss(hex, rgb);
    });
  }, []);

  // Pure Firestore catalog — no sample/demo data
  const artists = cloudArtists;
  const releases = useMemo(
    () => [...cloudReleases].sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || '')),
    [cloudReleases],
  );
  const tracks = useMemo(
    () => [...cloudTracks].sort((a, b) => a.trackNumber - b.trackNumber),
    [cloudTracks],
  );
  const artworks = cloudArtworks;

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await fetchCatalogData(user?.uid || null, isAdmin);
      setCloudArtists(data.artists);
      setCloudReleases(data.releases);
      setCloudTracks(data.tracks);
      setCloudArtworks(data.artworks);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Firestore.';
      console.warn('Catalog load issue:', msg);
      setCatalogError('Could not load the cloud catalogue right now.');
    } finally {
      setCatalogLoading(false);
    }
  }, [user?.uid, isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    void refreshCatalog();
  }, [authReady, refreshCatalog]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      const local = readJson<LocalLibraryFallback>(LOCAL_FAVS_KEY, {
        favoriteTrackIds: [],
        favoriteReleaseIds: [],
        savedReleaseIds: [],
      });
      setProfile({
        uid: 'local',
        displayName: 'Guest Listener',
        email: '',
        photoURL: '',
        favoriteTrackIds: local.favoriteTrackIds,
        favoriteReleaseIds: local.favoriteReleaseIds,
        savedReleaseIds: local.savedReleaseIds,
      });
      setPlaylists(readJson<Playlist[]>(LOCAL_PLAYLISTS_KEY, []));
      setHistory(readJson<PlayHistoryEvent[]>(LOCAL_HISTORY_KEY, []));
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const [prof, pls, hist] = await Promise.all([
          ensureUserProfile({
            uid: user.uid,
            displayName: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
          }),
          fetchUserPlaylists(user.uid),
          fetchUserHistory(user.uid),
        ]);
        if (!cancelled) {
          setProfile(prof);
          setPlaylists(pls);
          setHistory(hist);
        }
      } catch (err) {
        console.warn('Failed to load listener profile:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  useEffect(() => {
    if (currentTrack?.coverUrl) {
      setContextAccent(currentTrack.coverUrl, currentTrack.accentColor || '#D49B4B');
    }
  }, [currentTrack, setContextAccent]);

  useEffect(() => {
    if (!user && profile?.uid === 'local') {
      localStorage.setItem(
        LOCAL_FAVS_KEY,
        JSON.stringify({
          favoriteTrackIds: profile.favoriteTrackIds,
          favoriteReleaseIds: profile.favoriteReleaseIds,
          savedReleaseIds: profile.savedReleaseIds,
        }),
      );
    }
  }, [user, profile]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_PLAYLISTS_KEY, JSON.stringify(playlists));
    }
  }, [user, playlists]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(history.slice(0, 60)));
    }
  }, [user, history]);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openAuthModal = useCallback((mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const signIn = useCallback(async () => {
    openAuthModal('signin');
  }, [openAuthModal]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
    notify('Signed in successfully', 'success');
  }, [notify]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email, password);
      notify('Signed in successfully', 'success');
    },
    [notify],
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name) {
        await updateProfile(cred.user, { displayName: name });
      }
      try {
        await sendEmailVerification(cred.user);
      } catch (err) {
        console.warn('Could not send verification email:', err);
      }
      setUser(auth.currentUser);
      notify('Account created — check your email to verify', 'success');
    },
    [notify],
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    notify('Verification email sent', 'success');
  }, [notify]);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    await refreshCatalog();
    notify(
      auth.currentUser.emailVerified
        ? 'Email verified — uploads unlocked'
        : 'Still waiting for email verification',
      auth.currentUser.emailVerified ? 'success' : 'info',
    );
  }, [refreshCatalog, notify]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    notify('Signed out', 'info');
  }, [notify]);

  const playTrack = useCallback(
    async (track: Track, queueList?: Track[]) => {
      if (!track.audioUrl) {
        notify('This track does not have an audio file attached yet.', 'info');
        return;
      }

      const nextQueue =
        queueList && queueList.length > 0
          ? queueList
          : queueRef.current.length > 0
            ? queueRef.current
            : [track];
      let idx = nextQueue.findIndex((t) => t.id === track.id);
      const finalQueue = idx >= 0 ? nextQueue : [track, ...nextQueue];
      if (idx < 0) idx = 0;

      setQueue(finalQueue);
      setQueueIndex(idx);
      setCurrentTrack(track);
      setDuration(track.duration || 0);
      setCurrentTime(0);

      try {
        await audioEngine.loadAndPlay({
          audioUrl: track.audioUrl,
          sampleSynthPreset: '',
          duration: track.duration || 0,
        });
        setIsPlaying(true);

        const event: PlayHistoryEvent = {
          id: safeId('play'),
          ownerId: user?.uid || 'local',
          trackId: track.id,
          trackTitle: track.title,
          artistId: track.artistId,
          artistName: track.artistName,
          releaseId: track.releaseId,
          coverUrl: track.coverUrl,
          playedAt: new Date().toISOString(),
        };
        setHistory((prev) => [event, ...prev].slice(0, 80));

        if (user && user.emailVerified) {
          void recordPlayEvent(user.uid, track);
        }
      } catch (err) {
        setIsPlaying(false);
        notify(err instanceof Error ? err.message : 'Playback error.', 'error');
      }
    },
    [user, notify],
  );

  const playNext = useCallback(async () => {
    const q = queueRef.current;
    if (q.length === 0) return;
    if (repeatRef.current === 'one') {
      audioEngine.seek(0);
      await audioEngine.play();
      setIsPlaying(true);
      return;
    }
    let nextIdx: number;
    if (shuffleRef.current && q.length > 1) {
      nextIdx = Math.floor(Math.random() * q.length);
      if (nextIdx === queueIndexRef.current) nextIdx = (nextIdx + 1) % q.length;
    } else {
      nextIdx = queueIndexRef.current + 1;
      if (nextIdx >= q.length) {
        if (repeatRef.current === 'all') nextIdx = 0;
        else {
          setIsPlaying(false);
          return;
        }
      }
    }
    await playTrack(q[nextIdx], q);
  }, [playTrack]);

  const playPrevious = useCallback(async () => {
    if (currentTime > 3) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const q = queueRef.current;
    if (q.length === 0) return;
    const prevIdx = queueIndexRef.current > 0 ? queueIndexRef.current - 1 : q.length - 1;
    await playTrack(q[prevIdx], q);
  }, [currentTime, playTrack]);

  useEffect(() => {
    audioEngine.subscribe({
      onProgress: ({ currentTime: t, duration: d }) => {
        setCurrentTime(t);
        if (d > 0) setDuration(d);
      },
      onEnded: () => {
        void playNext();
      },
      onError: (msg) => {
        notify(msg, 'error');
        setIsPlaying(false);
      },
    });
  }, [playNext, notify]);

  const playRelease = useCallback(
    async (releaseId: string, startShuffled = false) => {
      const releaseTracks = tracks
        .filter((t) => t.releaseId === releaseId && t.audioUrl)
        .sort((a, b) => a.trackNumber - b.trackNumber);
      if (releaseTracks.length === 0) {
        notify('No playable audio tracks uploaded for this release yet.', 'info');
        return;
      }
      if (startShuffled) {
        setShuffle(true);
        const list = [...releaseTracks].sort(() => Math.random() - 0.5);
        await playTrack(list[0], list);
      } else {
        setShuffle(false);
        await playTrack(releaseTracks[0], releaseTracks);
      }
    },
    [tracks, playTrack, notify],
  );

  const togglePlayPause = useCallback(async () => {
    if (!currentTrack) {
      const first = tracks.find((t) => t.audioUrl);
      if (first) await playTrack(first, tracks.filter((t) => t.audioUrl));
      return;
    }
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      await audioEngine.play();
      setIsPlaying(true);
    }
  }, [currentTrack, isPlaying, tracks, playTrack]);

  const seekTo = useCallback((seconds: number) => {
    audioEngine.seek(seconds);
    setCurrentTime(seconds);
  }, []);

  // Lock-screen & hardware media controls (iOS, Android, Bluetooth, desktop media keys)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
      return;
    }

    const artwork = currentTrack.coverUrl
      ? [{ src: currentTrack.coverUrl, sizes: '512x512', type: 'image/png' }]
      : [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }];

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artistName,
        album: currentTrack.releaseTitle || 'diddyboy music',
        artwork,
      });
    } catch {
      // Ignore if MediaMetadata is unavailable
    }

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

    const setAction = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported action on current platform
      }
    };

    setAction('play', () => {
      void togglePlayPause();
    });
    setAction('pause', () => {
      void togglePlayPause();
    });
    setAction('previoustrack', () => {
      void playPrevious();
    });
    setAction('nexttrack', () => {
      void playNext();
    });
    setAction('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seekTo(details.seekTime);
      }
    });
  }, [currentTrack, isPlaying, togglePlayPause, playPrevious, playNext, seekTo]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setMuted(clamped === 0);
    audioEngine.setVolume(clamped);
    audioEngine.setMuted(clamped === 0);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      return next;
    });
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((prev) => !prev), []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
    setQueueIndex((prev) => (index < prev ? Math.max(0, prev - 1) : prev));
  }, []);

  const addToQueueNext = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        const copy = [...prev];
        copy.splice(queueIndexRef.current + 1, 0, track);
        return copy;
      });
      notify(`Added "${track.title}" to queue`, 'info');
    },
    [notify],
  );

  const setEffectsPreset = useCallback((presetId: Exclude<AudioPresetId, 'custom'>) => {
    const preset = AUDIO_PRESETS[presetId];
    const next: AudioEffectsState = {
      preset: presetId,
      enabled: true,
      speed: preset.values.speed,
      pitch: preset.values.pitch,
      reverb: preset.values.reverb,
      bassBoost: preset.values.bassBoost,
      eq: [...preset.values.eq] as [number, number, number, number, number],
    };
    setEffects(next);
    audioEngine.applyEffects(next);
  }, []);

  const updateEffects = useCallback((patch: Partial<AudioEffectsState>) => {
    setEffects((prev) => {
      const next: AudioEffectsState = {
        ...prev,
        ...patch,
        preset: patch.preset ?? 'custom',
      };
      audioEngine.applyEffects(next);
      return next;
    });
  }, []);

  const resetEffects = useCallback(() => {
    setEffectsPreset('original');
  }, [setEffectsPreset]);

  const toggleFavoriteTrack = useCallback(
    async (trackId: string) => {
      if (!profile) return;
      const exists = profile.favoriteTrackIds.includes(trackId);
      const nextIds = exists
        ? profile.favoriteTrackIds.filter((id) => id !== trackId)
        : [trackId, ...profile.favoriteTrackIds].slice(0, 200);
      setProfile({ ...profile, favoriteTrackIds: nextIds });
      if (user && user.emailVerified) {
        await updateUserLibraryLists(user.uid, { favoriteTrackIds: nextIds });
      }
      notify(exists ? 'Removed from Favourites' : 'Saved to Favourites', 'info');
    },
    [profile, user, notify],
  );

  const toggleFavoriteRelease = useCallback(
    async (releaseId: string) => {
      if (!profile) return;
      const exists = profile.favoriteReleaseIds.includes(releaseId);
      const nextIds = exists
        ? profile.favoriteReleaseIds.filter((id) => id !== releaseId)
        : [releaseId, ...profile.favoriteReleaseIds].slice(0, 100);
      setProfile({ ...profile, favoriteReleaseIds: nextIds });
      if (user && user.emailVerified) {
        await updateUserLibraryLists(user.uid, { favoriteReleaseIds: nextIds });
      }
      notify(exists ? 'Removed release favourite' : 'Favourited release', 'info');
    },
    [profile, user, notify],
  );

  const toggleSavedRelease = useCallback(
    async (releaseId: string) => {
      if (!profile) return;
      const exists = profile.savedReleaseIds.includes(releaseId);
      const nextIds = exists
        ? profile.savedReleaseIds.filter((id) => id !== releaseId)
        : [releaseId, ...profile.savedReleaseIds].slice(0, 100);
      setProfile({ ...profile, savedReleaseIds: nextIds });
      if (user && user.emailVerified) {
        await updateUserLibraryLists(user.uid, { savedReleaseIds: nextIds });
      }
      notify(exists ? 'Removed from Library' : 'Saved to Library', 'info');
    },
    [profile, user, notify],
  );

  const createPlaylist = useCallback(
    async (name: string, description: string, coverUrl = ''): Promise<Playlist | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const pl: Playlist = {
        id: safeId('pl'),
        ownerId: user?.uid || 'local',
        name: trimmed.slice(0, 120),
        description: description.trim().slice(0, 500),
        coverUrl,
        trackIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setPlaylists((prev) => [pl, ...prev]);
      if (user && user.emailVerified) {
        await savePlaylistDoc(user.uid, pl, true);
      }
      notify(`Created playlist "${pl.name}"`, 'success');
      return pl;
    },
    [user, notify],
  );

  const updatePlaylistMeta = useCallback(
    async (playlist: Playlist) => {
      setPlaylists((prev) => prev.map((p) => (p.id === playlist.id ? playlist : p)));
      if (user && user.emailVerified) {
        await savePlaylistDoc(user.uid, playlist, false);
      }
      notify('Playlist updated', 'success');
    },
    [user, notify],
  );

  const deletePlaylist = useCallback(
    async (playlistId: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      if (user && user.emailVerified) {
        await deletePlaylistDoc(user.uid, playlistId);
      }
      notify('Playlist deleted', 'info');
    },
    [user, notify],
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      if (target.trackIds.includes(trackId)) {
        notify(`Already in "${target.name}"`, 'info');
        return;
      }
      const track = tracks.find((t) => t.id === trackId);
      const updated: Playlist = {
        ...target,
        trackIds: [...target.trackIds, trackId].slice(0, 200),
        coverUrl: target.coverUrl || track?.coverUrl || '',
        updatedAt: new Date().toISOString(),
      };
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      if (user && user.emailVerified) {
        await savePlaylistDoc(user.uid, updated, false);
      }
      notify(`Added to "${target.name}"`, 'success');
    },
    [playlists, tracks, user, notify],
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      const updated: Playlist = {
        ...target,
        trackIds: target.trackIds.filter((id) => id !== trackId),
        updatedAt: new Date().toISOString(),
      };
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      if (user && user.emailVerified) {
        await savePlaylistDoc(user.uid, updated, false);
      }
      notify('Removed track from playlist', 'info');
    },
    [playlists, user, notify],
  );

  // User-owned & Admin Mutations
  const upsertArtist = useCallback(
    async (artist: Artist, isNew: boolean) => {
      if (!user || !user.emailVerified) throw new Error('Sign in with Google to add artists.');
      await saveArtistDoc(artist, artist.ownerId || user.uid, isNew);
      await refreshCatalog();
      notify(isNew ? `Created artist ${artist.name}` : `Updated ${artist.name}`, 'success');
    },
    [user, refreshCatalog, notify],
  );

  const removeArtist = useCallback(
    async (artistId: string) => {
      if (!user || !user.emailVerified) throw new Error('Sign in required.');
      await deleteArtistDoc(artistId);
      await refreshCatalog();
      notify('Artist deleted', 'info');
    },
    [user, refreshCatalog, notify],
  );

  const syncCoverArtwork = useCallback(
    async (params: {
      artworkId: string;
      ownerId: string;
      title: string;
      category: Artwork['category'];
      imageUrl: string;
      artistId: string;
      artistName: string;
      releaseId: string;
      releaseTitle: string;
      description: string;
      status: Artwork['status'];
    }) => {
      if (!user || !user.emailVerified) return;
      const cleanArtId = params.artworkId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      const url = params.imageUrl.trim();
      const exists = artworks.some((a) => a.id === cleanArtId);

      if (!url) {
        if (exists) {
          try {
            await deleteArtworkDoc(cleanArtId);
          } catch (err) {
            console.warn('Could not remove old auto-synced artwork:', err);
          }
        }
        return;
      }

      if (url.length > 1500) return;

      const artDoc: Artwork = {
        id: cleanArtId,
        ownerId: params.ownerId,
        title: params.title.slice(0, 160) || 'Cover Artwork',
        category: params.category,
        imageUrl: url,
        artistId: params.artistId,
        artistName: params.artistName,
        releaseId: params.releaseId,
        releaseTitle: params.releaseTitle,
        description: params.description.slice(0, 1000),
        status: params.status,
        isSample: false,
      };

      try {
        await saveArtworkDoc(artDoc, params.ownerId, !exists);
      } catch (err) {
        console.warn('Could not auto-sync artwork to gallery:', err);
      }
    },
    [user, artworks],
  );

  const upsertRelease = useCallback(
    async (release: Release, isNew: boolean) => {
      if (!user || !user.emailVerified) throw new Error('Sign in with Google to upload music.');
      const ownerId = release.ownerId || user.uid;
      await saveReleaseDoc(release, ownerId, isNew);
      await syncCoverArtwork({
        artworkId: `rel-cover-${release.id}`,
        ownerId,
        title: release.title,
        category: release.type === 'single' ? 'single-cover' : 'album-cover',
        imageUrl: release.coverUrl,
        artistId: release.artistId,
        artistName: release.artistName,
        releaseId: release.id,
        releaseTitle: release.title,
        description: `Cover artwork for "${release.title}"`,
        status: release.status,
      });
      await refreshCatalog();
      notify(isNew ? `Created "${release.title}"` : `Updated "${release.title}"`, 'success');
    },
    [user, syncCoverArtwork, refreshCatalog, notify],
  );

  const updateReleaseCover = useCallback(
    async (releaseId: string, coverUrl: string) => {
      if (!user || !user.emailVerified) {
        throw new Error('Sign in and verify your email to update cover artwork.');
      }
      const nextUrl = coverUrl.trim();
      if (nextUrl.length > 1000) {
        throw new Error('Image URL must be 1000 characters or fewer.');
      }
      const childIds = tracks.filter((t) => t.releaseId === releaseId).map((t) => t.id);
      await updateReleaseCoverWithTracks(releaseId, nextUrl, childIds);
      const targetRelease = releases.find((r) => r.id === releaseId);
      if (targetRelease) {
        await syncCoverArtwork({
          artworkId: `rel-cover-${targetRelease.id}`,
          ownerId: targetRelease.ownerId || user.uid,
          title: targetRelease.title,
          category: targetRelease.type === 'single' ? 'single-cover' : 'album-cover',
          imageUrl: nextUrl,
          artistId: targetRelease.artistId,
          artistName: targetRelease.artistName,
          releaseId: targetRelease.id,
          releaseTitle: targetRelease.title,
          description: `Cover artwork for "${targetRelease.title}"`,
          status: targetRelease.status,
        });
      }
      setCloudReleases((prev) =>
        prev.map((r) => (r.id === releaseId ? { ...r, coverUrl: nextUrl } : r)),
      );
      setCloudTracks((prev) =>
        prev.map((t) => (t.releaseId === releaseId ? { ...t, coverUrl: nextUrl } : t)),
      );
      setCurrentTrack((prev) =>
        prev && prev.releaseId === releaseId ? { ...prev, coverUrl: nextUrl } : prev,
      );
      setQueue((prev) =>
        prev.map((t) => (t.releaseId === releaseId ? { ...t, coverUrl: nextUrl } : t)),
      );
      await refreshCatalog();
      notify('Album cover updated', 'success');
    },
    [user, tracks, releases, syncCoverArtwork, refreshCatalog, notify],
  );

  const removeRelease = useCallback(
    async (releaseId: string) => {
      if (!user || !user.emailVerified) throw new Error('Sign in required.');
      const childIds = tracks.filter((t) => t.releaseId === releaseId).map((t) => t.id);
      await deleteReleaseWithTracks(releaseId, childIds);
      const autoArtId = `rel-cover-${releaseId}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      if (artworks.some((a) => a.id === autoArtId)) {
        try {
          await deleteArtworkDoc(autoArtId);
        } catch (err) {
          console.warn('Could not delete auto-synced release artwork:', err);
        }
      }
      if (currentTrack?.releaseId === releaseId) {
        audioEngine.pause();
        setIsPlaying(false);
        setCurrentTrack(null);
      }
      await refreshCatalog();
      notify('Release deleted', 'info');
    },
    [user, tracks, artworks, currentTrack, refreshCatalog, notify],
  );

  const upsertTrack = useCallback(
    async (track: Track, isNew: boolean) => {
      if (!user || !user.emailVerified) throw new Error('Sign in with Google to upload tracks.');
      const ownerId = track.ownerId || user.uid;
      await saveTrackDoc(track, ownerId, isNew);
      const rel = releases.find((r) => r.id === track.releaseId);
      if (rel) {
        const siblingTracks = tracks.filter((t) => t.releaseId === rel.id && t.id !== track.id);
        const allForRel = [...siblingTracks, track];
        await saveReleaseDoc(
          {
            ...rel,
            trackCount: allForRel.length,
            totalDuration: allForRel.reduce((acc, t) => acc + (t.duration || 0), 0),
          },
          rel.ownerId || user.uid,
          false,
        );
      }
      if (track.coverUrl.trim()) {
        const matchesReleaseCover = Boolean(rel && rel.coverUrl.trim() === track.coverUrl.trim());
        if (!matchesReleaseCover) {
          await syncCoverArtwork({
            artworkId: `trk-cover-${track.id}`,
            ownerId,
            title: track.title,
            category: rel?.type === 'single' ? 'single-cover' : 'album-cover',
            imageUrl: track.coverUrl,
            artistId: track.artistId,
            artistName: track.artistName,
            releaseId: track.releaseId,
            releaseTitle: track.releaseTitle,
            description: `Artwork for "${track.title}"`,
            status: track.status,
          });
        } else if (rel) {
          await syncCoverArtwork({
            artworkId: `rel-cover-${rel.id}`,
            ownerId: rel.ownerId || ownerId,
            title: rel.title,
            category: rel.type === 'single' ? 'single-cover' : 'album-cover',
            imageUrl: rel.coverUrl,
            artistId: rel.artistId,
            artistName: rel.artistName,
            releaseId: rel.id,
            releaseTitle: rel.title,
            description: `Cover artwork for "${rel.title}"`,
            status: rel.status,
          });
        }
      }
      await refreshCatalog();
      notify(isNew ? `Added "${track.title}"` : `Updated "${track.title}"`, 'success');
    },
    [user, releases, tracks, syncCoverArtwork, refreshCatalog, notify],
  );

  const removeTrack = useCallback(
    async (trackId: string) => {
      if (!user || !user.emailVerified) throw new Error('Sign in required.');
      const target = tracks.find((t) => t.id === trackId);
      await deleteTrackDoc(trackId);
      if (currentTrack?.id === trackId) {
        audioEngine.pause();
        setIsPlaying(false);
        setCurrentTrack(null);
      }
      if (target) {
        const rel = releases.find((r) => r.id === target.releaseId);
        if (rel) {
          const remaining = tracks.filter((t) => t.releaseId === rel.id && t.id !== trackId);
          await saveReleaseDoc(
            {
              ...rel,
              trackCount: remaining.length,
              totalDuration: remaining.reduce((acc, t) => acc + (t.duration || 0), 0),
            },
            rel.ownerId || user.uid,
            false,
          );
        }
      }
      await refreshCatalog();
      notify('Track deleted', 'info');
    },
    [user, tracks, currentTrack, releases, refreshCatalog, notify],
  );

  const reorderReleaseTracks = useCallback(
    async (releaseId: string, orderedTracks: Track[]) => {
      if (!user || !user.emailVerified) throw new Error('Sign in required.');
      setCloudTracks((prev) =>
        prev.map((t) => {
          if (t.releaseId !== releaseId) return t;
          const idx = orderedTracks.findIndex((o) => o.id === t.id);
          return idx >= 0 ? { ...t, trackNumber: idx + 1 } : t;
        }),
      );
      await reorderTracksBatch(orderedTracks);
      notify('Track order saved', 'success');
    },
    [user, notify],
  );

  const upsertArtwork = useCallback(
    async (artwork: Artwork, isNew: boolean) => {
      if (!user || !user.emailVerified) throw new Error('Sign in with Google to upload artwork.');
      await saveArtworkDoc(artwork, artwork.ownerId || user.uid, isNew);
      await refreshCatalog();
      notify(isNew ? `Uploaded "${artwork.title}"` : `Updated "${artwork.title}"`, 'success');
    },
    [user, refreshCatalog, notify],
  );

  const removeArtwork = useCallback(
    async (artworkId: string) => {
      if (!user || !user.emailVerified) throw new Error('Sign in required.');
      await deleteArtworkDoc(artworkId);
      await refreshCatalog();
      notify('Artwork deleted', 'info');
    },
    [user, refreshCatalog, notify],
  );

  const value: MusicContextValue = {
    route,
    navigate,
    user,
    authReady,
    isAdmin,
    canManageItem,
    authModalOpen,
    authModalMode,
    setAuthModalMode,
    openAuthModal,
    closeAuthModal,
    signIn,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
    signOutUser,
    artists,
    releases,
    tracks,
    artworks,
    catalogLoading,
    catalogError,
    refreshCatalog,
    upsertArtist,
    removeArtist,
    upsertRelease,
    updateReleaseCover,
    removeRelease,
    upsertTrack,
    removeTrack,
    reorderReleaseTracks,
    upsertArtwork,
    removeArtwork,
    profile,
    playlists,
    history,
    toggleFavoriteTrack,
    toggleFavoriteRelease,
    toggleSavedRelease,
    createPlaylist,
    updatePlaylistMeta,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    currentTrack,
    queue,
    queueIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    nowPlayingOpen,
    queueOpen,
    effectsOpen,
    setNowPlayingOpen,
    setQueueOpen,
    setEffectsOpen,
    playTrack,
    playRelease,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    removeFromQueue,
    addToQueueNext,
    effects,
    setEffectsPreset,
    updateEffects,
    resetEffects,
    accentColor,
    setContextAccent,
    lightboxArtwork,
    setLightboxArtwork,
    toasts,
    notify,
    dismissToast,
  };

  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}

export function useMusic(): MusicContextValue {
  const ctx = useContext(MusicContext);
  if (!ctx) throw new Error('useMusic must be used inside MusicProvider');
  return ctx;
}
