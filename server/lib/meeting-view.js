// Turns database rows into the response shapes in docs/api-contract.md.
// Speaker names are resolved at read time, so a rename updates everything.
const fs = require('fs');
const db = require('../db');
const { audioPath } = require('./paths');
const { languageName } = require('./languages');

function defaultSpeakerName(key) {
  if (key === 'ME') return 'Me';
  if (key === 'OTHERS') return 'Others';
  const m = /^S(\d+)$/.exec(key);
  return m ? `Speaker ${m[1]}` : key;
}

// "[[S1]] said..." -> "Priya Shah said..."
function resolvePlaceholders(text, names) {
  if (text == null) return text;
  return text.replace(/\[\[([A-Z0-9]+)\]\]/g, (_, key) => names[key] || defaultSpeakerName(key));
}

function listItem(m) {
  return {
    id: m.id,
    title: m.title,
    status: m.status,
    language: m.language,
    language_name: languageName(m.language),
    duration_seconds: m.duration_seconds,
    created_at: m.created_at,
  };
}

function findOwnedMeeting(meetingId, userId) {
  return db.prepare('SELECT * FROM meetings WHERE id = ? AND user_id = ?').get(meetingId, userId);
}

function meetingDetail(m) {
  const speakers = db.prepare('SELECT key, name FROM speakers WHERE meeting_id = ? ORDER BY position').all(m.id);
  const names = Object.fromEntries(speakers.map((s) => [s.key, s.name]));
  const nameOf = (key) => names[key] || defaultSpeakerName(key);

  const segments = db
    .prepare('SELECT id, start, "end", speaker_key, track, text FROM segments WHERE meeting_id = ? ORDER BY start, rowid')
    .all(m.id)
    .map((s) => ({ ...s, speaker_name: nameOf(s.speaker_key) }))
    .map(({ id, start, end, speaker_key, speaker_name, track, text }) => ({ id, start, end, speaker_key, speaker_name, track, text }));

  const actionItems = db
    .prepare('SELECT id, text, owner_key FROM action_items WHERE meeting_id = ? ORDER BY position')
    .all(m.id)
    .map((a) => ({
      id: a.id,
      text: resolvePlaceholders(a.text, names),
      owner_key: a.owner_key,
      owner_name: a.owner_key ? nameOf(a.owner_key) : null,
    }));

  return {
    id: m.id,
    title: m.title,
    status: m.status,
    error: m.error,
    error_code: m.error_code,
    language_setting: m.language_setting,
    language: m.language,
    language_name: languageName(m.language),
    duration_seconds: m.duration_seconds,
    created_at: m.created_at,
    processed_at: m.processed_at,
    audio: { mic: fs.existsSync(audioPath(m.id, 'mic')), tab: fs.existsSync(audioPath(m.id, 'tab')) },
    diarization: m.diarization,
    notes_source: m.notes_source,
    notes_model: m.notes_model,
    summary: resolvePlaceholders(m.summary, names),
    speakers,
    action_items: actionItems,
    segments,
  };
}

module.exports = { listItem, meetingDetail, findOwnedMeeting, defaultSpeakerName };
