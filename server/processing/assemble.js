// Combines transcript lines and diarization into speakers + segments.
// Mic lines are always ME. Only tab lines get S1..Sn (or OTHERS on failure).
const { defaultSpeakerName } = require('../lib/meeting-view');

// Diarization speaker with the largest overlap, else the nearest in time.
function clusterFor(seg, turns) {
  let best = null;
  let bestOverlap = 0;
  let nearest = null;
  let nearestGap = Infinity;
  for (const t of turns) {
    const overlap = Math.min(seg.end, t.end) - Math.max(seg.start, t.start);
    if (overlap > bestOverlap) { bestOverlap = overlap; best = t.speaker; }
    const gap = Math.max(t.start - seg.end, seg.start - t.end, 0);
    if (gap < nearestGap) { nearestGap = gap; nearest = t.speaker; }
  }
  return best ?? nearest;
}

// hasTab: a tab track was uploaded. turns: diarization result or null on failure.
function assemble({ mic, tab, hasTab, turns }) {
  const segments = mic.map((s) => ({ ...s, track: 'mic', speaker_key: 'ME' }));
  let diarization;

  if (!hasTab) {
    diarization = 'none';
  } else if (tab.length === 0) {
    diarization = 'others'; // tab present but silent: no OTHERS row, no tab lines
  } else if (turns && turns.length > 0) {
    diarization = 'speakers';
    const keyOf = new Map(); // cluster id -> S1, S2... in order of first line
    for (const s of [...tab].sort((a, b) => a.start - b.start)) {
      const cluster = clusterFor(s, turns);
      if (!keyOf.has(cluster)) keyOf.set(cluster, `S${keyOf.size + 1}`);
      segments.push({ ...s, track: 'tab', speaker_key: keyOf.get(cluster) });
    }
  } else {
    diarization = 'others';
    tab.forEach((s) => segments.push({ ...s, track: 'tab', speaker_key: 'OTHERS' }));
  }

  segments.sort((a, b) => a.start - b.start);

  // One row per key that owns a line: ME first, then tab speakers by first line.
  const keys = [];
  if (mic.length > 0) keys.push('ME');
  for (const s of segments) if (s.track === 'tab' && !keys.includes(s.speaker_key)) keys.push(s.speaker_key);
  const speakers = keys.map((key, i) => ({ key, name: defaultSpeakerName(key), position: i }));

  return { diarization, speakers, segments };
}

module.exports = { assemble };
