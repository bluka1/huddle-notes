// Meetings: list, upload a recording, detail, rename, delete, retry,
// rename a speaker, and stream audio. Every query is scoped to req.user.
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const db = require('../db');
const { requireAuth } = require('../auth');
const { AUDIO_DIR, UPLOAD_DIR, audioPath } = require('../lib/paths');
const { isValidSetting } = require('../lib/languages');
const { nowIso, defaultMeetingTitle } = require('../lib/time');
const { listItem, meetingDetail, findOwnedMeeting } = require('../lib/meeting-view');
const queue = require('../processing/queue');

const router = express.Router();
const MAX_BYTES = 500 * 1024 * 1024;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({ dest: UPLOAD_DIR, limits: { fileSize: MAX_BYTES } }).any();

const invalid = (res, message) => res.status(400).json({ error: 'validation_error', message });
const notFound = (res, message = 'Meeting not found') => res.status(404).json({ error: 'not_found', message });
const tooLarge = (res) => res.status(413).json({ error: 'file_too_large', message: 'Recording is larger than 500 MB' });

// Load the meeting for :id, or answer 404 (also for other users' meetings).
function loadMeeting(req, res, next) {
  const meeting = findOwnedMeeting(req.params.id, req.user.id);
  if (!meeting) return notFound(res);
  req.meeting = meeting;
  next();
}

function reload(id) {
  return meetingDetail(db.prepare('SELECT * FROM meetings WHERE id = ?').get(id));
}

// --- GET /meetings ---------------------------------------------------------
router.get('/', requireAuth(), (req, res) => {
  const rows = db.prepare('SELECT * FROM meetings WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({ meetings: rows.map(listItem) });
});

// --- POST /meetings (multipart: mic, tab, title, duration_seconds, language) --
function receiveUpload(req, res, next) {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return tooLarge(res);
    return invalid(res, 'Could not read the uploaded recording');
  });
}

router.post('/', requireAuth(), receiveUpload, (req, res) => {
  const files = req.files || [];
  const mic = files.find((f) => f.fieldname === 'mic');
  const tab = files.find((f) => f.fieldname === 'tab');
  const discard = () => files.forEach((f) => fs.rmSync(f.path, { force: true }));

  const body = req.body || {};
  const language = typeof body.language === 'string' && body.language.trim() ? body.language.trim() : 'auto';

  if (!mic || mic.size === 0) { discard(); return invalid(res, 'A microphone recording is required'); }
  if (!isValidSetting(language)) { discard(); return invalid(res, 'Unsupported language'); }
  if (mic.size + (tab ? tab.size : 0) > MAX_BYTES) { discard(); return tooLarge(res); }

  const id = crypto.randomUUID();
  fs.mkdirSync(path.join(AUDIO_DIR, id), { recursive: true });
  fs.renameSync(mic.path, audioPath(id, 'mic'));
  if (tab && tab.size > 0) fs.renameSync(tab.path, audioPath(id, 'tab'));
  discard(); // removes any leftover or unexpected files

  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : defaultMeetingTitle();
  const duration = Number(body.duration_seconds);

  db.prepare(`INSERT INTO meetings (id, user_id, title, status, language_setting, duration_seconds, created_at)
              VALUES (?, ?, ?, 'processing', ?, ?, ?)`)
    .run(id, req.user.id, title, language, Number.isFinite(duration) && duration >= 0 ? Math.round(duration) : null, nowIso());

  queue.enqueue(id);
  res.status(201).json(reload(id));
});

// --- GET /meetings/:id ------------------------------------------------------
router.get('/:id', requireAuth(), loadMeeting, (req, res) => {
  res.json(meetingDetail(req.meeting));
});

// --- PUT /meetings/:id (rename) --------------------------------------------
router.put('/:id', requireAuth(), loadMeeting, (req, res) => {
  const { title } = req.body || {};
  const clean = typeof title === 'string' ? title.trim() : '';
  if (!clean) return invalid(res, 'Title cannot be empty');
  db.prepare('UPDATE meetings SET title = ? WHERE id = ?').run(clean, req.meeting.id);
  res.json(reload(req.meeting.id));
});

// --- DELETE /meetings/:id ---------------------------------------------------
// A job still running for this meeting notices the row is gone and discards its result.
router.delete('/:id', requireAuth(), loadMeeting, (req, res) => {
  db.prepare('DELETE FROM meetings WHERE id = ?').run(req.meeting.id);
  fs.rmSync(path.join(AUDIO_DIR, req.meeting.id), { recursive: true, force: true });
  res.status(204).end();
});

// --- POST /meetings/:id/retry ----------------------------------------------
router.post('/:id/retry', requireAuth(), loadMeeting, (req, res) => {
  const m = req.meeting;
  const { language } = req.body || {};
  if (language !== undefined && (typeof language !== 'string' || !isValidSetting(language))) {
    return invalid(res, 'Unsupported language');
  }
  if (m.status === 'processing') {
    return res.status(409).json({ error: 'already_processing', message: 'This meeting is already being processed' });
  }
  if (!fs.existsSync(audioPath(m.id, 'mic'))) {
    return res.status(409).json({ error: 'no_audio', message: 'This meeting has no recording to process' });
  }

  db.transaction(() => {
    db.prepare('DELETE FROM speakers WHERE meeting_id = ?').run(m.id);
    db.prepare('DELETE FROM segments WHERE meeting_id = ?').run(m.id);
    db.prepare('DELETE FROM action_items WHERE meeting_id = ?').run(m.id);
    db.prepare(`UPDATE meetings SET status = 'processing', error = NULL, error_code = NULL, language = NULL,
                summary = NULL, diarization = NULL, notes_source = NULL, notes_model = NULL, processed_at = NULL,
                language_setting = ? WHERE id = ?`).run(language || m.language_setting, m.id);
  })();

  queue.enqueue(m.id);
  res.json(reload(m.id));
});

// --- PUT /meetings/:id/speakers/:key ---------------------------------------
router.put('/:id/speakers/:key', requireAuth(), loadMeeting, (req, res) => {
  const { name } = req.body || {};
  const clean = typeof name === 'string' ? name.trim().slice(0, 60).trim() : '';
  if (!clean) return invalid(res, 'Name cannot be empty');
  const result = db.prepare('UPDATE speakers SET name = ? WHERE meeting_id = ? AND key = ?')
    .run(clean, req.meeting.id, req.params.key);
  if (result.changes === 0) return notFound(res, 'Speaker not found');
  res.json(reload(req.meeting.id));
});

// --- GET /meetings/:id/audio/:track (also accepts ?token=) ------------------
router.get('/:id/audio/:track', requireAuth({ allowQueryToken: true }), (req, res) => {
  const { track } = req.params;
  if (track !== 'mic' && track !== 'tab') return invalid(res, 'Track must be "mic" or "tab"');
  const meeting = findOwnedMeeting(req.params.id, req.user.id);
  const file = meeting && audioPath(meeting.id, track);
  if (!file || !fs.existsSync(file)) return notFound(res);
  res.type('audio/webm');
  res.sendFile(file);
});

module.exports = router;
