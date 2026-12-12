// Child process: language detection + Whisper transcription of each track.
// Runs outside Express so heavy model work and native code stay isolated.
//
// Input:  { tracks: { mic: pcmPath, tab: pcmPath | null }, languageSetting }
// Output: { ok: true, noSpeech: true }
//       | { ok: true, language, segments: { mic: [...], tab: [...] } }
//       | { ok: false, code, message }
const { readPcm } = require('./decode');
const { findSpeechRegions, totalSeconds, buildWindows, speechSample, overlapSeconds } = require('./speech');
const { isHallucination } = require('./hallucinations');
const { TRANSCRIPTION_CODES } = require('../lib/languages');

const log = (msg) => console.log(`[transcribe] ${msg}`);
const fail = (code, message) => ({ ok: false, code, message });

async function transcribeTrack(whisper, transcriber, samples, regions, language) {
  const segments = [];
  for (const w of buildWindows(samples, regions)) {
    const lines = await whisper.transcribe(transcriber, w.audio, language);
    for (const line of lines) {
      const start = w.start + line.start;
      const end = w.start + line.end;
      if (isHallucination(line.text, overlapSeconds(start, end, w.regions))) continue;
      segments.push({ start: round(start), end: round(end), text: line.text });
    }
  }
  return segments;
}

const round = (n) => Math.round(n * 100) / 100;

async function run({ tracks, languageSetting }) {
  const audio = {};
  for (const [name, pcmPath] of Object.entries(tracks)) {
    if (!pcmPath) continue;
    const samples = readPcm(pcmPath);
    audio[name] = { samples, regions: findSpeechRegions(samples) };
    log(`${name}: ${(samples.length / 16000).toFixed(1)} s, ${totalSeconds(audio[name].regions).toFixed(1)} s of sound`);
  }
  const withSound = Object.entries(audio).filter(([, a]) => a.regions.length > 0);
  if (withSound.length === 0) return { ok: true, noSpeech: true };

  let whisper;
  let transcriber;
  try {
    whisper = require('./whisper');
    log(`Loading ${whisper.MODEL}...`);
    transcriber = await whisper.loadTranscriber();
  } catch (err) {
    log(`Model load failed: ${err.message}`);
    return fail('model_download_failed', 'Could not download the transcription model. Check your internet connection and retry.');
  }

  let language = languageSetting;
  if (languageSetting === 'auto') {
    try {
      // Detect once, from the track with the most sound.
      const [name, best] = withSound.sort((a, b) => totalSeconds(b[1].regions) - totalSeconds(a[1].regions))[0];
      const result = await whisper.detectLanguage(transcriber, speechSample(best.samples, best.regions, 30));
      log(`Detected language on ${name}: ${result.code} (p=${result.probability.toFixed(2)})`);
      language = TRANSCRIPTION_CODES.includes(result.code) ? result.code : null;
    } catch (err) {
      log(`Language detection error: ${err.message}`);
      language = null;
    }
    if (!language) {
      return fail('language_detection_failed', 'Could not detect the meeting language. Choose the language and retry.');
    }
  }

  try {
    const segments = { mic: [], tab: [] };
    for (const [name, a] of withSound) {
      log(`Transcribing ${name} in "${language}"...`);
      segments[name] = await transcribeTrack(whisper, transcriber, a.samples, a.regions, language);
      log(`${name}: ${segments[name].length} lines`);
    }
    if (segments.mic.length === 0 && segments.tab.length === 0) return { ok: true, noSpeech: true };
    return { ok: true, language, segments };
  } catch (err) {
    log(`Transcription error: ${err.stack || err.message}`);
    return fail('transcription_failed', 'Transcription failed. Please retry.');
  }
}

process.on('message', async (input) => {
  let result;
  try {
    result = await run(input);
  } catch (err) {
    log(`Unexpected error: ${err.stack || err.message}`);
    result = fail('transcription_failed', 'Transcription failed. Please retry.');
  }
  if (process.connected) process.send(result);
});

// If the server stops, stop too instead of running on as an orphan.
process.on('disconnect', () => process.exit(0));
