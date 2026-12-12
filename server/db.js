// SQLite database (better-sqlite3). The schema is created on every start, so
// there is no separate migration step.
require('./lib/env');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { SERVER_DIR } = require('./lib/paths');

const DB_PATH = path.resolve(SERVER_DIR, process.env.DB_PATH || 'data.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS meetings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    status TEXT NOT NULL,              -- processing | ready | failed
    error TEXT,
    error_code TEXT,
    language_setting TEXT NOT NULL DEFAULT 'auto',
    language TEXT,
    duration_seconds INTEGER,
    diarization TEXT,                  -- speakers | others | none | NULL
    notes_source TEXT,                 -- ai | fallback | NULL
    notes_model TEXT,
    summary TEXT,                      -- stored with [[KEY]] speaker placeholders
    created_at TEXT NOT NULL,
    processed_at TEXT
  );
  CREATE INDEX IF NOT EXISTS meetings_user ON meetings(user_id, created_at);

  CREATE TABLE IF NOT EXISTS speakers (
    meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    key TEXT NOT NULL,                 -- ME, S1, S2, ... or OTHERS
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (meeting_id, key)
  );

  CREATE TABLE IF NOT EXISTS segments (
    id TEXT PRIMARY KEY,
    meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    start REAL NOT NULL,
    "end" REAL NOT NULL,
    speaker_key TEXT NOT NULL,
    track TEXT NOT NULL,               -- mic | tab
    text TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS segments_meeting ON segments(meeting_id, start);

  CREATE TABLE IF NOT EXISTS action_items (
    id TEXT PRIMARY KEY,
    meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    owner_key TEXT,
    position INTEGER NOT NULL
  );
`);

module.exports = db;
