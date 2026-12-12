// Processes one meeting: decode -> transcribe -> diarize (tab only) -> notes.
// Heavy model work runs in child processes (see run-child.js). Returns a
// plain result object; queue.js writes it to the database.
const fs = require('fs');
const path = require('path');
const { decodeToPcm, writePcm, SAMPLE_RATE } = require('./decode');
const { runChild } = require('./run-child');
const { assemble } = require('./assemble');
const { writeNotes } = require('./notes');
const { WORK_DIR, audioPath } = require('../lib/paths');

const log = (id, msg) => console.log(`[meeting ${id.slice(0, 8)}] ${msg}`);
const failed = (code, message, extra = {}) => ({ status: 'failed', error_code: code, error: message, ...extra });

async function decodeTracks(meetingId, workDir) {
  const tracks = { mic: null, tab: null };
  let samples = 0;
  for (const name of ['mic', 'tab']) {
    const file = audioPath(meetingId, name);
    if (!fs.existsSync(file)) continue;
    const pcm = await decodeToPcm(file);
    samples = Math.max(samples, pcm.length);
    tracks[name] = path.join(workDir, `${name}.f32`);
    writePcm(tracks[name], pcm);
  }
  // Duration comes from the decoded audio, not the webm header.
  return { tracks, duration: Math.round(samples / SAMPLE_RATE) };
}

async function diarize(meetingId, pcmPath, duration) {
  try {
    const reply = await runChild('diarize-worker.js', { pcmPath }, { timeoutMs: 120_000 + duration * 3000 });
    if (!reply.ok) throw new Error(reply.message);
    if (!reply.turns.length) throw new Error('no speakers found');
    log(meetingId, `Diarization found ${new Set(reply.turns.map((t) => t.speaker)).size} speaker(s) on the tab track`);
    return reply.turns;
  } catch (err) {
    log(meetingId, `Diarization failed (${err.message}); tab lines will be labelled "Others"`);
    return null;
  }
}

async function processMeeting(meeting) {
  const id = meeting.id;
  const workDir = path.join(WORK_DIR, id);
  fs.mkdirSync(workDir, { recursive: true });
  try {
    log(id, 'Decoding audio...');
    let decoded;
    try {
      decoded = await decodeTracks(id, workDir);
    } catch (err) {
      log(id, `Decode failed: ${err.message}`);
      return failed('decode_failed', 'Could not read the recording. The audio file may be damaged.');
    }
    const { tracks, duration } = decoded;
    if (!tracks.mic) return failed('decode_failed', 'Could not read the recording. The microphone file is missing.');

    let transcript;
    try {
      transcript = await runChild('transcribe-worker.js', { tracks, languageSetting: meeting.language_setting });
    } catch (err) {
      log(id, `Transcription worker crashed: ${err.message}`);
      return failed('transcription_failed', 'Transcription failed. Please retry.', { duration });
    }
    if (!transcript.ok) return failed(transcript.code, transcript.message, { duration });

    if (transcript.noSpeech) {
      log(id, 'No speech detected');
      return {
        status: 'ready', duration, language: null, diarization: tracks.tab ? 'others' : 'none',
        speakers: [], segments: [], notes: { source: 'fallback', model: null, summary: 'No speech detected.', actionItems: [] },
      };
    }

    const { mic, tab } = transcript.segments;
    const turns = tracks.tab && tab.length ? await diarize(id, tracks.tab, duration) : null;
    const { diarization, speakers, segments } = assemble({ mic, tab, hasTab: Boolean(tracks.tab), turns });

    log(id, 'Writing notes...');
    const notes = await writeNotes(segments, speakers, transcript.language);
    return { status: 'ready', duration, language: transcript.language, diarization, speakers, segments, notes };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

module.exports = { processMeeting };
