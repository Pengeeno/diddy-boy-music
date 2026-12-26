export interface LyricLine {
  time: number | null; // seconds if LRC-timestamped, null for plain lines
  text: string;
}

const TIMESTAMP_REGEX = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function formatLrcTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe % 1) * 100);
  return `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}]`;
}

export function parseLyrics(raw: string): { isSynced: boolean; lines: LyricLine[] } {
  const normalized = (raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized.trim()) {
    return { isSynced: false, lines: [] };
  }

  const rawLines = normalized.split('\n');
  const synced: LyricLine[] = [];
  let foundTimestamp = false;

  for (const line of rawLines) {
    TIMESTAMP_REGEX.lastIndex = 0;
    const matches = Array.from(line.matchAll(TIMESTAMP_REGEX));
    if (matches.length > 0) {
      foundTimestamp = true;
      const content = line.replace(TIMESTAMP_REGEX, '').trim();
      for (const m of matches) {
        const mins = Number(m[1]);
        const secs = Number(m[2]);
        const fracRaw = m[3] || '0';
        const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
        synced.push({ time: mins * 60 + secs + frac, text: content });
      }
    }
  }

  if (foundTimestamp) {
    const ordered = synced
      .filter((l) => l.text.length > 0)
      .sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
    return { isSynced: ordered.length > 0, lines: ordered };
  }

  const plain: LyricLine[] = rawLines.map((line) => ({ time: null, text: line.trimEnd() }));
  return { isSynced: false, lines: plain };
}

export function getActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  let active = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const t = lines[i].time;
    if (t === null) continue;
    if (t <= currentTime + 0.12) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}
