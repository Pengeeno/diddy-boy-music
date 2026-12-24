import { useState } from 'react';
import { ListMusic, Play, Plus, Trash2 } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { MediaImage } from '../components/MediaImage';
import { TrackRow } from '../components/TrackRow';

export function PlaylistsPage() {
  const {
    playlists,
    tracks,
    createPlaylist,
    updatePlaylistMeta,
    deletePlaylist,
    addTrackToPlaylist,
    playTrack,
  } = useMusic();

  const [selectedId, setSelectedId] = useState<string | null>(playlists[0]?.id || null);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [addingTrackId, setAddingTrackId] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const selected = playlists.find((p) => p.id === selectedId) || playlists[0] || null;
  const playlistTracks = selected
    ? selected.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
    : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await createPlaylist(newName, newDesc);
    if (created) {
      setSelectedId(created.id);
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
    }
  };

  return (
    <div className="space-y-8 pb-8 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F3EF]">
            Playlists
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Curate custom sequences across your uploaded releases
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#F4F3EF] text-[#09090B] hover:bg-white transition-colors w-fit whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New playlist</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="p-5 rounded-xl bg-[#111115] border border-white/[0.08] space-y-4 max-w-xl"
        >
          <h2 className="font-display text-base font-semibold text-[#F4F3EF]">Create playlist</h2>
          <div className="space-y-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Playlist title"
              maxLength={120}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.1] text-sm text-[#F4F3EF] placeholder:text-[#71717A] focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description (optional)"
              maxLength={500}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.1] text-sm text-[#F4F3EF] placeholder:text-[#71717A] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:opacity-90"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-white"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {playlists.length === 0 ? (
        <div className="py-20 px-6 rounded-2xl bg-[#111115] border border-white/[0.06] text-center space-y-3">
          <ListMusic className="w-8 h-8 text-[#71717A] mx-auto" />
          <p className="font-display text-lg font-semibold text-[#F4F3EF]">No playlists yet</p>
          <p className="text-xs text-[#71717A] max-w-sm mx-auto">
            Create your first playlist to organise tracks as you upload them.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B]"
          >
            <Plus className="w-4 h-4" />
            <span>Create playlist</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8">
          {/* Playlist sidebar list */}
          <div className="space-y-1.5">
            {playlists.map((pl) => {
              const active = selected?.id === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => setSelectedId(pl.id)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[#F4F3EF]'
                      : 'hover:bg-white/[0.04] text-[#A1A1AA]'
                  }`}
                >
                  <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-[#17171C]">
                    <MediaImage
                      src={pl.coverUrl}
                      alt={pl.name}
                      fallbackIcon={<ListMusic className="w-5 h-5 text-white/35" />}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate text-[#F4F3EF]">{pl.name}</p>
                    <p className="text-xs text-[#71717A] font-mono-tabular">
                      {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active playlist detail */}
          {selected && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.06]">
                <div className="flex items-center gap-5 min-w-0">
                  <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-[#17171C]">
                    <MediaImage
                      src={selected.coverUrl}
                      alt={selected.name}
                      fallbackIcon={<ListMusic className="w-8 h-8 text-white/35" />}
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    {renaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (renameDraft.trim()) {
                            void updatePlaylistMeta({ ...selected, name: renameDraft.trim() });
                          }
                          setRenaming(false);
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          autoFocus
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          maxLength={120}
                          className="px-2.5 py-1 rounded-md bg-[#09090B] border border-white/15 text-base text-[#F4F3EF] focus:outline-none focus:border-[var(--accent)]"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--accent)] text-[#09090B]"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EF] truncate">
                        {selected.name}
                      </h2>
                    )}
                    {selected.description && (
                      <p className="text-xs text-[#A1A1AA] line-clamp-2">{selected.description}</p>
                    )}
                    <p className="text-xs text-[#71717A] font-mono-tabular">
                      {playlistTracks.length} {playlistTracks.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (playlistTracks[0]) void playTrack(playlistTracks[0], playlistTracks);
                    }}
                    disabled={playlistTracks.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] disabled:opacity-40"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameDraft(selected.name);
                      setRenaming((prev) => !prev);
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] text-[#F4F3EF] hover:bg-white/[0.1]"
                  >
                    {renaming ? 'Cancel' : 'Rename'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="p-2 rounded-lg text-[#A1A1AA] hover:text-red-400 hover:bg-white/[0.06]"
                    aria-label="Delete playlist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Add track quick bar */}
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={addingTrackId}
                  onChange={(e) => setAddingTrackId(e.target.value)}
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#111115] border border-white/[0.08] text-xs text-[#F4F3EF] focus:outline-none focus:border-[var(--accent)]"
                  aria-label="Select track to add"
                >
                  <option value="">Choose a track to add…</option>
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} — {t.artistName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!addingTrackId}
                  onClick={() => {
                    if (!addingTrackId) return;
                    void addTrackToPlaylist(selected.id, addingTrackId);
                    setAddingTrackId('');
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-white/[0.08] text-[#F4F3EF] hover:bg-white/[0.12] disabled:opacity-40 whitespace-nowrap"
                >
                  Add track
                </button>
              </div>

              {/* Tracklist */}
              <div className="divide-y divide-white/[0.04]">
                {playlistTracks.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#71717A]">
                    Add tracks from the selector above or from any track menu across the site.
                  </p>
                ) : (
                  playlistTracks.map((t, idx) => (
                    <TrackRow
                      key={t.id}
                      track={t}
                      index={idx + 1}
                      playlistId={selected.id}
                      queueContext={playlistTracks}
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {selected && (
        <ConfirmDeleteModal
          open={confirmDeleteOpen}
          title={`Delete playlist "${selected.name}"?`}
          description={`This removes "${selected.name}" (${playlistTracks.length} ${playlistTracks.length === 1 ? 'track' : 'tracks'}) from your playlists.`}
          detail="Songs themselves are never deleted, and you can restore this playlist from Recently Deleted or via the Undo button."
          confirmLabel="Move to Trash"
          busy={deleting}
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await deletePlaylist(selected.id);
              setConfirmDeleteOpen(false);
            } finally {
              setDeleting(false);
            }
          }}
        />
      )}
    </div>
  );
}
