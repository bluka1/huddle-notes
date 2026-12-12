// A single in-memory queue: one meeting at a time, in creation order.
// On boot, meetings left in "processing" are re-queued.
const crypto = require('crypto');
const db = require('../db');
const { nowIso } = require('../lib/time');
const { processMeeting } = require('./pipeline');

const waiting = [];
let current = null;

function enqueue(meetingId) {
  if (meetingId === current || waiting.includes(meetingId)) return;
  waiting.push(meetingId);
  setImmediate(drain);
}

async function drain() {
  if (current) return;
  while (waiting.length) {
    current = waiting.shift();
    try {
      await runOne(current);
    } catch (err) {
      console.error(`[queue] Unexpected error for ${current}:`, err);
      saveFailure(current, { error_code: 'transcription_failed', error: 'Transcription failed. Please retry.' });
    }
    current = null;
  }
}

const stillProcessing = (id) => db.prepare("SELECT * FROM meetings WHERE id = ? AND status = 'processing'").get(id);

async function runOne(id) {
  const meeting = stillProcessing(id);
  if (!meeting) return; // deleted while waiting
  const started = Date.now();
  const result = await processMeeting(meeting);
  if (!stillProcessing(id)) {
    console.log(`[queue] Meeting ${id} was deleted during processing; result discarded`);
    return;
  }
  if (result.status === 'failed') saveFailure(id, result);
  else saveResult(id, result);
  console.log(`[queue] Meeting ${id} -> ${result.status} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

function saveFailure(id, { error, error_code, duration }) {
  db.prepare(`UPDATE meetings SET status = 'failed', error = ?, error_code = ?,
              duration_seconds = COALESCE(?, duration_seconds), processed_at = ? WHERE id = ?`)
    .run(error, error_code, duration ?? null, nowIso(), id);
}

const saveResult = db.transaction((id, r) => {
  db.prepare('DELETE FROM speakers WHERE meeting_id = ?').run(id);
  db.prepare('DELETE FROM segments WHERE meeting_id = ?').run(id);
  db.prepare('DELETE FROM action_items WHERE meeting_id = ?').run(id);

  const addSpeaker = db.prepare('INSERT INTO speakers (meeting_id, key, name, position) VALUES (?, ?, ?, ?)');
  r.speakers.forEach((s) => addSpeaker.run(id, s.key, s.name, s.position));

  const addSegment = db.prepare('INSERT INTO segments (id, meeting_id, start, "end", speaker_key, track, text) VALUES (?, ?, ?, ?, ?, ?, ?)');
  r.segments.forEach((s) => addSegment.run(crypto.randomUUID(), id, s.start, s.end, s.speaker_key, s.track, s.text));

  const addItem = db.prepare('INSERT INTO action_items (id, meeting_id, text, owner_key, position) VALUES (?, ?, ?, ?, ?)');
  r.notes.actionItems.forEach((a, i) => addItem.run(crypto.randomUUID(), id, a.text, a.owner_key, i));

  db.prepare(`UPDATE meetings SET status = 'ready', error = NULL, error_code = NULL, language = ?, duration_seconds = ?,
              diarization = ?, notes_source = ?, notes_model = ?, summary = ?, processed_at = ? WHERE id = ?`)
    .run(r.language, r.duration, r.diarization, r.notes.source, r.notes.model, r.notes.summary, nowIso(), id);
});

function requeueStuck() {
  const rows = db.prepare("SELECT id FROM meetings WHERE status = 'processing' ORDER BY created_at").all();
  rows.forEach((r) => enqueue(r.id));
  if (rows.length) console.log(`[queue] Re-queued ${rows.length} meeting(s) left in processing`);
}

module.exports = { enqueue, requeueStuck };
