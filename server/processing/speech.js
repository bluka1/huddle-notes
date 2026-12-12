// Energy-based speech gate. Silent stretches make Whisper invent lines like
// "Thank you" or "Hvala", so we only send the parts of a track that contain
// sound, and silence everything else.
const { SAMPLE_RATE } = require('./decode');

const FRAME = 480; // 30 ms at 16 kHz
const FRAME_SEC = FRAME / SAMPLE_RATE;

function frameEnergies(samples) {
  const n = Math.floor(samples.length / FRAME);
  const rms = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let sum = 0;
    for (let i = f * FRAME; i < (f + 1) * FRAME; i++) sum += samples[i] * samples[i];
    rms[f] = Math.sqrt(sum / FRAME);
  }
  return rms;
}

// Threshold sits well above the track's noise floor, within sane bounds.
function speechThreshold(rms) {
  if (rms.length === 0) return 1;
  const sorted = Array.from(rms).sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.2)];
  return Math.max(0.006, Math.min(floor * 4, 0.03));
}

// Returns [{ start, end }] in seconds.
function findSpeechRegions(samples) {
  const rms = frameEnergies(samples);
  const threshold = speechThreshold(rms);
  const raw = [];
  let startFrame = -1;
  for (let f = 0; f <= rms.length; f++) {
    const loud = f < rms.length && rms[f] > threshold;
    if (loud && startFrame < 0) startFrame = f;
    if (!loud && startFrame >= 0) { raw.push([startFrame, f]); startFrame = -1; }
  }
  // Close short gaps, drop blips, pad the edges.
  const merged = [];
  for (const [s, e] of raw) {
    const last = merged[merged.length - 1];
    if (last && (s - last[1]) * FRAME_SEC < 0.8) last[1] = e;
    else merged.push([s, e]);
  }
  const duration = samples.length / SAMPLE_RATE;
  return merged
    .filter(([s, e]) => (e - s) * FRAME_SEC >= 0.4)
    .map(([s, e]) => ({
      start: Math.max(0, s * FRAME_SEC - 0.25),
      end: Math.min(duration, e * FRAME_SEC + 0.25),
    }));
}

function totalSeconds(regions) {
  return regions.reduce((sum, r) => sum + (r.end - r.start), 0);
}

// Group regions into windows of at most ~28 s so Whisper sees fewer, fuller
// chunks. Non-speech inside a window is zeroed. A single long region becomes
// its own window and Whisper's own 30 s chunking handles it.
function buildWindows(samples, regions, maxSpan = 28) {
  const windows = [];
  for (const r of regions) {
    const w = windows[windows.length - 1];
    if (w && r.end - w.start <= maxSpan) { w.end = r.end; w.regions.push(r); }
    else windows.push({ start: r.start, end: r.end, regions: [r] });
  }
  return windows.map((w) => {
    // Size the buffer in samples, rounded the same way the regions are copied
    // (floor start, ceil end), so the last region can never overrun it.
    const from = Math.floor(w.start * SAMPLE_RATE);
    const to = Math.min(samples.length, Math.ceil(w.end * SAMPLE_RATE));
    const audio = new Float32Array(Math.max(0, to - from));
    for (const r of w.regions) {
      const a = Math.floor(r.start * SAMPLE_RATE);
      const b = Math.min(samples.length, Math.ceil(r.end * SAMPLE_RATE));
      audio.set(samples.subarray(a, b), a - from);
    }
    return { start: w.start, end: w.end, regions: w.regions, audio };
  });
}

// First `seconds` of speech audio from a track, concatenated, for detection.
function speechSample(samples, regions, seconds = 30) {
  const out = new Float32Array(seconds * SAMPLE_RATE);
  let pos = 0;
  for (const r of regions) {
    if (pos >= out.length) break;
    const a = Math.floor(r.start * SAMPLE_RATE);
    const b = Math.min(samples.length, Math.ceil(r.end * SAMPLE_RATE), a + out.length - pos);
    out.set(samples.subarray(a, b), pos);
    pos += b - a;
  }
  return out.subarray(0, pos);
}

function overlapSeconds(start, end, regions) {
  let total = 0;
  for (const r of regions) total += Math.max(0, Math.min(end, r.end) - Math.max(start, r.start));
  return total;
}

module.exports = { findSpeechRegions, totalSeconds, buildWindows, speechSample, overlapSeconds };
