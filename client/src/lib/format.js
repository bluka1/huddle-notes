// Small display helpers.

// 75 -> "01:15", 3725 -> "1:02:05"
export function formatDuration(totalSeconds) {
  if (totalSeconds == null || Number.isNaN(Number(totalSeconds))) return '—';
  const s = Math.max(0, Math.floor(Number(totalSeconds)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

// Safety net: the server resolves [[S1]] placeholders, but never show one raw.
export function resolvePlaceholders(text, speakers = []) {
  if (!text) return text;
  return text.replace(/\[\[([^\]]+)\]\]/g, (_, key) => {
    const speaker = speakers.find((s) => s.key === key);
    if (speaker) return speaker.name;
    if (key === 'ME') return 'Me';
    if (key === 'OTHERS') return 'Others';
    const m = /^S(\d+)$/.exec(key);
    return m ? `Speaker ${m[1]}` : key;
  });
}
