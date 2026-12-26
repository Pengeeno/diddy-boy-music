import { useMemo, useRef, useState } from 'react';
import { Clock, Loader2, Save, Trash2, X } from 'lucide-react';
import { useMusic } from '../context/MusicContext';
import { formatLrcTimestamp, parseLyrics } from '../lib/lyricsParser';
import type { Track, TrackLyrics } from '../types/music';

interface LyricsEditorProps {
  track: Track;
  initialLyrics: TrackLyrics | null | undefined;
  onSaved?: () => void;
  onCancel?: () => void;
  onDeleted?: () => void;
}

export function LyricsEditor({
  track,
  initialLyrics,
  onSaved,
  onCancel,
  onDeleted,
}: LyricsEditorProps) {
  const { saveLyrics, removeLyrics, currentTrack, currentTime, isPlaying, notify } = useMusic();
  const [text, setText] = useState(initialLyrics?.text || '');
  const [source, setSource] = useState(initialLyrics?.source || '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isThisTrackActive = currentTrack?.id === track.id;
  const parsed = useMemo(() => parseLyrics(text), [text]);
  const nonEmptyCount = useMemo(
    () => parsed.lines.filter((l) => l.text.trim().length > 0).length,
    [parsed.lines],
  );

  const handleStampLine = () => {
    const el = textareaRef.current;
    if (!el) return;
    const stamp = formatLrcTimestamp(currentTime);
    const value = text;
    const pos = el.selectionStart ?? 0;

    // Find start and end of the current line
    const lineStart = value.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
    const rawLineEnd = value.indexOf('\n', pos);
    const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd;
    const currentLine = value.slice(lineStart, lineEnd);

    // Replace existing leading timestamp(s) or prepend a new one
    const stripped = currentLine.replace(/^(\s*\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]\s*)+/, '');
    const nextLine = `${stamp} ${stripped}`;
    const nextValue = value.slice(0, lineStart) + nextLine + value.slice(lineEnd);
    setText(nextValue);

    // Advance cursor to the next non-empty line for effortless tap-along syncing
    let nextCursor = lineStart + nextLine.length;
    const afterLine = nextValue.indexOf('\n', nextCursor);
    if (afterLine !== -1) {
      let scan = afterLine + 1;
      while (scan < nextValue.length) {
        const end = nextValue.indexOf('\n', scan);
        const seg = nextValue.slice(scan, end === -1 ? nextValue.length : end);
        if (seg.trim().length > 0) {
          nextCursor = scan;
          break;
        }
        if (end === -1) break;
        scan = end + 1;
      }
    }

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleStripTimestamps = () => {
    const cleaned = text
      .split('\n')
      .map((line) => line.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]\s*/g, ''))
      .join('\n');
    setText(cleaned);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveLyrics(track.id, text, source);
      onSaved?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save lyrics.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await removeLyrics(track.id);
      setConfirmDelete(false);
      onDeleted?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete lyrics.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`px-2 py-0.5 rounded-md font-medium ${
              parsed.isSynced
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-white/[0.06] text-[#A1A1AA]'
            }`}
          >
            {parsed.isSynced ? `Synced · ${nonEmptyCount} lines` : `Plain · ${nonEmptyCount} lines`}
          </span>
          <span className="font-mono-tabular text-[11px] text-[#71717A]">
            {text.length.toLocaleString()} / 20,000
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {parsed.isSynced && (
            <button
              type="button"
              onClick={handleStripTimestamps}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.06] transition-colors"
            >
              Strip timestamps
            </button>
          )}
          <button
            type="button"
            onClick={handleStampLine}
            disabled={!isThisTrackActive}
            title={
              isThisTrackActive
                ? 'Insert the current playback time at the start of the active line and move to the next line'
                : 'Start playing this track to stamp live timestamps'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.08] text-[#F4F3EF] hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>
              Stamp {isThisTrackActive ? formatLrcTimestamp(currentTime) : '[00:00.00]'}
            </span>
          </button>
        </div>
      </div>

      {!isThisTrackActive && (
        <p className="text-[11px] text-[#71717A]">
          Tip: Press play on <span className="text-[#A1A1AA]">{track.title}</span> to unlock live
          timestamp stamping, or paste standard LRC lines like{' '}
          <span className="font-mono-tabular text-[#A1A1AA]">[00:12.40] First line</span>.
        </p>
      )}
      {isThisTrackActive && !isPlaying && (
        <p className="text-[11px] text-[#71717A]">
          Paused at <span className="font-mono-tabular text-[#A1A1AA]">{formatLrcTimestamp(currentTime)}</span> — click Stamp to tag the cursor line.
        </p>
      )}

      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={20000}
        rows={14}
        placeholder={'Paste plain lyrics here, or LRC format:\n[00:12.40] First line of the verse\n[00:16.80] Second line follows right along'}
        className="w-full rounded-xl bg-[#09090B] border border-white/[0.1] focus:border-[var(--accent)]/60 focus:outline-none p-4 text-sm text-[#F4F3EF] placeholder:text-[#52525B] font-mono-tabular leading-relaxed resize-y min-h-[240px]"
      />

      <div className="space-y-1.5">
        <label className="block text-[11px] font-medium text-[#A1A1AA]">
          Writer / Source credit (optional)
        </label>
        <input
          type="text"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          maxLength={200}
          placeholder="e.g. Written by ... · Synced by ..."
          className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/[0.1] focus:border-[var(--accent)]/60 focus:outline-none text-xs text-[#F4F3EF] placeholder:text-[#52525B]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div>
          {initialLyrics && (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDelete()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/20 text-red-300 hover:bg-red-500/30 disabled:opacity-50"
                >
                  {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>Confirm delete</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-[#A1A1AA] hover:text-white"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete lyrics</span>
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F4F3EF] hover:bg-white/[0.06] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[#09090B] hover:brightness-110 disabled:opacity-50 transition-all"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save lyrics'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
