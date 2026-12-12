// Seeds the demo account and three ready meetings. Safe to run again: the demo
// user is kept (or created) and their meetings are recreated each time.
// Run: node seed.js
require('./lib/env');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db'); // creates the schema if missing
const { AUDIO_DIR } = require('./lib/paths');
const { fallbackNotes } = require('./processing/fallback-notes');
const { DEMO_USER, MEETINGS } = require('./seed-data');

function upsertDemoUser() {
  const passwordHash = bcrypt.hashSync(DEMO_USER.password, 10);
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(DEMO_USER.email);
  if (existing) {
    db.prepare('UPDATE users SET name = ?, password_hash = ? WHERE id = ?').run(DEMO_USER.name, passwordHash, existing.id);
    return existing.id;
  }
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO users (id, name, email, password_hash, token_version, created_at) VALUES (?, ?, ?, ?, 0, ?)')
    .run(id, DEMO_USER.name, DEMO_USER.email, passwordHash, DEMO_USER.created_at);
  return id;
}

function insertMeeting(userId, m) {
  const id = crypto.randomUUID();
  const segments = m.segments.map(([start, end, key, text]) => ({ start, end, speaker_key: key, text, track: key === 'ME' ? 'mic' : 'tab' }));

  // The fallback meeting gets real extractive notes, exactly as processing would.
  const notes = m.notes_source === 'fallback'
    ? fallbackNotes(segments)
    : { summary: m.summary, actionItems: m.action_items.map(([text, owner_key]) => ({ text, owner_key })) };

  db.prepare(`INSERT INTO meetings (id, user_id, title, status, language_setting, language, duration_seconds, diarization,
              notes_source, notes_model, summary, created_at, processed_at)
              VALUES (?, ?, ?, 'ready', 'auto', ?, ?, 'speakers', ?, ?, ?, ?, ?)`)
    .run(id, userId, m.title, m.language, m.duration_seconds, m.notes_source, m.notes_model, notes.summary, m.created_at, m.processed_at);

  const addSpeaker = db.prepare('INSERT INTO speakers (meeting_id, key, name, position) VALUES (?, ?, ?, ?)');
  m.speakers.forEach(([key, name], i) => addSpeaker.run(id, key, name, i));

  const addSegment = db.prepare('INSERT INTO segments (id, meeting_id, start, "end", speaker_key, track, text) VALUES (?, ?, ?, ?, ?, ?, ?)');
  segments.forEach((s) => addSegment.run(crypto.randomUUID(), id, s.start, s.end, s.speaker_key, s.track, s.text));

  const addItem = db.prepare('INSERT INTO action_items (id, meeting_id, text, owner_key, position) VALUES (?, ?, ?, ?, ?)');
  notes.actionItems.forEach((a, i) => addItem.run(crypto.randomUUID(), id, a.text, a.owner_key, i));
}

const seed = db.transaction(() => {
  const userId = upsertDemoUser();
  const old = db.prepare('SELECT id FROM meetings WHERE user_id = ?').all(userId);
  db.prepare('DELETE FROM meetings WHERE user_id = ?').run(userId); // children cascade
  old.forEach((m) => fs.rmSync(path.join(AUDIO_DIR, m.id), { recursive: true, force: true }));
  MEETINGS.forEach((m) => insertMeeting(userId, m));
});

seed();
console.log(`Seeded ${MEETINGS.length} meetings for the demo account.`);
console.log('');
console.log('  Demo login');
console.log(`  Email:    ${DEMO_USER.email}`);
console.log(`  Password: ${DEMO_USER.password}`);
console.log('');
