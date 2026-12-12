# API contract

_Sprint Zero build. Stack: node-react. Data layer: local. Level: MVP._

## Auth

The backend exposes `POST /auth/signup`, `POST /auth/login` and `GET /auth/me`. Signup and login return `{ access_token, user }`. The access token is a JWT signed by the backend with `process.env.JWT_SECRET`, which defaults to `"sprint-zero-dev-secret"`, and it expires after 7 days. The client stores the token in `localStorage` and sends it as `Authorization: Bearer <token>` on every protected call. Passwords are hashed with `bcryptjs`.

**Token revocation on logout.** The `users` table has a `token_version INTEGER NOT NULL DEFAULT 0` column. Every issued JWT carries the user's current version as a `tv` claim (payload `{ sub: <user id>, tv: <token_version> }`). `POST /auth/logout` increments the user's `token_version`, so every token issued before the logout, on any device, is rejected from then on. The auth middleware loads the user on every protected request and returns 401 when the user no longer exists or when `tv` does not equal the current `token_version`. The frontend calls `POST /auth/logout`, then deletes the stored token (it deletes the token even if the call fails).

Invalid, missing, expired or revoked tokens return `401 Unauthorized` with `{ "error": "unauthorized", "message": "Please log in." }`. Every entity is scoped to the authenticated user by `user_id`. List endpoints return only the current user's records. Ownership is checked on every read and write; another user's meeting returns `404` (not `403`) so its existence is not leaked.

## Base URL

`http://localhost:3001` (node-react backend, `server/`). The frontend (`client/`, Vite on `http://localhost:5173`) calls this origin directly. The backend enables CORS for `http://localhost:5173`. The frontend reads the base URL from `import.meta.env.VITE_API_URL`, defaulting to `http://localhost:3001`.

## Entities

- `User`: an account with name, email, password hash and a `token_version` used to revoke tokens on logout.
- `Meeting`: one recording owned by a user, with status, detected language, duration, audio file paths, summary and notes metadata.
- `Speaker`: a speaker label within one meeting (`key` is `ME` for the mic track, or `S1`, `S2`, … or `OTHERS` for the tab track) with a user-editable display `name`.
- `Segment`: one timestamped transcript line, with its speaker key and the source track.
- `ActionItem`: one action item from the notes, with an optional owner speaker key.

Speakers, segments and action items are child records of a meeting. They are returned inside the meeting detail response and are not separate top-level resources. They are created by the processing pipeline, not by the client, so the only child write endpoint is renaming a speaker.

## Endpoints

### GET /health

**Purpose:** Liveness check, and shows which optional AI features are active.
**Auth:** public
**Request body:** none
**Response:** `200`
```json
{ "ok": true, "notes_provider": "openrouter", "notes_model": "openai/gpt-4o-mini", "whisper_model": "onnx-community/whisper-small" }
```
**Notes:** `notes_provider` is `"openrouter"` when `OPENROUTER_API_KEY` is set, otherwise `"fallback"` (with `notes_model: null`). `GET /` also returns 200 with the same body, so a curl to the root works.

### GET /languages

**Purpose:** The languages offered by the recorder's "Meeting language" selector and the retry selector, and the names used for `language_name`.
**Auth:** public
**Request body:** none
**Response:** `200`
```json
{ "languages": [ { "code": "auto", "name": "Auto-detect" }, { "code": "hr", "name": "Croatian" }, { "code": "en", "name": "English" }, { "code": "ar", "name": "Arabic" } ] }
```
**Notes:** The list is fixed in the backend, in this order: `auto` Auto-detect, `hr` Croatian, `en` English, then alphabetically by name: `ar` Arabic, `bs` Bosnian, `bg` Bulgarian, `zh` Chinese, `cs` Czech, `da` Danish, `nl` Dutch, `fi` Finnish, `fr` French, `de` German, `el` Greek, `hi` Hindi, `hu` Hungarian, `it` Italian, `ja` Japanese, `ko` Korean, `mk` Macedonian, `no` Norwegian, `pl` Polish, `pt` Portuguese, `ro` Romanian, `ru` Russian, `sr` Serbian, `sk` Slovak, `sl` Slovenian, `es` Spanish, `sv` Swedish, `tr` Turkish, `uk` Ukrainian. The codes are ISO 639-1 codes that Whisper accepts. The frontend renders the list in the given order with "Auto-detect" preselected. The retry selector (shown only after a `language_detection_failed` error) omits `auto`.

### POST /auth/signup

**Purpose:** Create an account and start a session.
**Auth:** public
**Request body:**
```json
{ "name": "Marta Kovač", "email": "marta.kovac@lumenlabs.io", "password": "sunflower42" }
```
**Response:** `201`
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": "7f3c2a1e-5b8d-4c9a-9e21-3d4f6a7b8c90", "name": "Marta Kovač", "email": "marta.kovac@lumenlabs.io", "created_at": "2026-12-12T09:30:00Z" }
}
```
**Error responses:**
- `400` `{ "error": "validation_error", "message": "Password must be at least 8 characters" }`. This is also used for a missing or invalid email ("Please enter a valid email") or a missing name ("Please enter your name").
- `409` `{ "error": "email_taken", "message": "An account with this email already exists" }`
**Notes:** Email is trimmed and lower-cased before it is stored and compared.

### POST /auth/login

**Purpose:** Log in with email and password.
**Auth:** public
**Request body:**
```json
{ "email": "demo@huddlenotes.app", "password": "demo1234" }
```
**Response:** `200`, with the same shape as signup: `{ "access_token": "...", "user": { ... } }`
**Error responses:** `401` `{ "error": "invalid_credentials", "message": "Invalid email or password" }`

### GET /auth/me

**Purpose:** Return the current user. The frontend uses it to validate a stored token on page load.
**Auth:** required
**Request body:** none
**Response:** `200`
```json
{ "user": { "id": "7f3c2a1e-5b8d-4c9a-9e21-3d4f6a7b8c90", "name": "Alex Morgan", "email": "demo@huddlenotes.app", "created_at": "2026-12-01T08:00:00Z" } }
```

### POST /auth/logout

**Purpose:** End the session by revoking every token issued to the user so far.
**Auth:** required
**Request body:** none
**Response:** `204`, no body.
**Error responses:** `401` unauthorized (token already invalid or revoked).
**Notes:** Increments `users.token_version`. A token captured before logout then gets `401` on every protected endpoint, including `GET /auth/me` and the audio endpoint's `?token=`. Logging out signs the user out on all devices, which is accepted for MVP. Logging in again issues a token with the new version.

### GET /meetings

**Purpose:** List the current user's meetings, newest first, for the `/meetings` screen.
**Auth:** required
**Request body:** none
**Response:** `200`
```json
{
  "meetings": [
    {
      "id": "c1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e5f",
      "title": "Sprint 42 planiranje",
      "status": "ready",
      "language": "hr",
      "language_name": "Croatian",
      "duration_seconds": 1834,
      "created_at": "2026-12-10T08:00:00Z"
    },
    {
      "id": "d4e5f6a7-b8c9-4d0e-9f1a-2b3c4d5e6f70",
      "title": "Meeting on Dec 12, 2026, 10:15",
      "status": "processing",
      "language": null,
      "language_name": null,
      "duration_seconds": 642,
      "created_at": "2026-12-12T10:15:00Z"
    }
  ]
}
```
**Notes:** Ordered by `created_at` descending. Returns `{ "meetings": [] }` when there are none.

### POST /meetings

**Purpose:** Upload a finished recording (two separate tracks), create the meeting with status `processing`, and queue it for background processing. This is the endpoint the browser recorder calls on "Stop recording". QA's prepared audio files use this same endpoint. The UI has no file-upload button or picker.
**Auth:** required
**Request body:** `multipart/form-data` (the one non-JSON request in this contract):
- `mic`: file, **required**. The microphone track as recorded by `MediaRecorder` (`audio/webm;codecs=opus`).
- `tab`: file, optional. The meeting-tab audio track, in the same format. It is omitted when the user chose "Continue with mic only".
- `title`: string, optional. When it is empty or missing, the server sets `"Meeting on <Mon D, YYYY, HH:MM>"` using the server's local time.
- `duration_seconds`: number, optional. The client's elapsed timer value. The server may overwrite it with the decoded audio duration.
- `language`: string, optional. `"auto"` (the default when missing or empty) or a code from `GET /languages`. Stored on the meeting as `language_setting`.
**Response:** `201`, a full meeting object (see `GET /meetings/:id`) with `"status": "processing"`, empty `speakers`, `segments` and `action_items`, and `summary: null`.
**Error responses:**
- `400` `{ "error": "validation_error", "message": "A microphone recording is required" }`
- `400` `{ "error": "validation_error", "message": "Unsupported language" }` for a `language` not in `GET /languages`.
- `413` `{ "error": "file_too_large", "message": "Recording is larger than 500 MB" }`
**Notes:** Files are saved under `server/data/audio/<meeting_id>/mic.webm` and `tab.webm`. They never leave the machine. Processing runs in-process, one meeting at a time, in creation order. On server start, any meeting left in `processing` is re-queued.

### GET /meetings/:id

**Purpose:** Full meeting detail for `/meetings/:id`, including notes and transcript. The frontend polls this every 3 seconds while `status` is `processing`.
**Auth:** required
**Request body:** none
**Response:** `200`
```json
{
  "id": "a9b8c7d6-e5f4-4a3b-8c2d-1e0f9a8b7c6d",
  "title": "Northwind discovery call",
  "status": "ready",
  "error": null,
  "error_code": null,
  "language_setting": "auto",
  "language": "en",
  "language_name": "English",
  "duration_seconds": 1712,
  "created_at": "2026-12-08T15:00:00Z",
  "processed_at": "2026-12-08T15:31:10Z",
  "audio": { "mic": true, "tab": true },
  "diarization": "speakers",
  "notes_source": "ai",
  "notes_model": "openai/gpt-4o-mini",
  "summary": "Priya Shah from Northwind Logistics walked through how her dispatch team loses track of driver handoffs between shifts. Alex demoed the shift board and Speaker 2 raised data-residency concerns for their EU depots. Both sides agreed on a two-week pilot with the Rotterdam team.",
  "speakers": [
    { "key": "ME", "name": "Alex" },
    { "key": "S1", "name": "Priya Shah" },
    { "key": "S2", "name": "Speaker 2" }
  ],
  "action_items": [
    { "id": "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e", "text": "Send the pilot proposal and pricing for 40 seats", "owner_key": "ME", "owner_name": "Alex" },
    { "id": "1c2d3e4f-5a6b-4c7d-9e8f-0a1b2c3d4e5f", "text": "Share the EU data-processing addendum with legal", "owner_key": "S2", "owner_name": "Speaker 2" },
    { "id": "2d3e4f5a-6b7c-4d8e-8f9a-1b2c3d4e5f60", "text": "Pick 5 dispatchers from the Rotterdam depot for the pilot", "owner_key": null, "owner_name": null }
  ],
  "segments": [
    { "id": "3e4f5a6b-7c8d-4e9f-9a0b-2c3d4e5f6a71", "start": 0.0, "end": 6.4, "speaker_key": "ME", "speaker_name": "Alex", "track": "mic", "text": "Thanks for making the time, Priya. I'd love to start with how handoffs work today." },
    { "id": "4f5a6b7c-8d9e-4f0a-8b1c-3d4e5f6a7b82", "start": 6.9, "end": 15.2, "speaker_key": "S1", "speaker_name": "Priya Shah", "track": "tab", "text": "Sure. Right now the night dispatcher writes everything in a shared spreadsheet and half of it gets missed." }
  ]
}
```
**Field rules:**
- `status`: `"processing"` | `"ready"` | `"failed"`. When it is `"failed"`, `error` is a human-readable message, for example `"Could not download the transcription model. Check your internet connection and retry."`. `error_code` is a short machine code alongside it: `"language_detection_failed"` (auto-detection could not determine the language, so the user must pick one and retry), `"model_download_failed"`, `"decode_failed"` or `"transcription_failed"`. Both are `null` unless the status is `"failed"`. The frontend shows the language selector next to "Retry processing" when `error_code` is `"language_detection_failed"`.
- `language_setting`: what the user chose on `/record` or at retry, either `"auto"` or a code from `GET /languages`.
- `language`: the language actually used for transcription. It is the user's chosen code, or the code Whisper detected when `language_setting` is `"auto"`. It is `null` before processing, when detection failed, and when there was no speech. `language_name` is its English name from the `GET /languages` table ("English", "Croatian"), or `null`.
- `audio`: which tracks have a stored file. Both are `false` for seeded meetings.
- `diarization` describes the **tab track only**. It is `"speakers"` when diarization of the tab audio produced `S1…Sn`, `"others"` when diarization failed and every tab segment is `OTHERS`, `"none"` when there was no tab track (mic-only recording), or `null` before processing. Mic segments are always `ME`, whatever this value is.
- `notes_source`: `"ai"` (OpenRouter), `"fallback"` (extractive), or `null` before processing. `notes_model` is the OpenRouter model id when `notes_source` is `"ai"`, otherwise `null`.
- `speakers`: `ME` (default name "Me") comes first when the mic track has any speech. Tab speakers follow in order of first appearance: `S1`, `S2`, … (default names "Speaker 1", "Speaker 2", …) when `diarization` is `"speakers"`, or the single `OTHERS` (default name "Others") when it is `"others"`. Every speaker, including `ME` and `OTHERS`, can be renamed.
- `segments`: ordered by `start` (seconds from the recording start, as floats). `track` is `"mic"` or `"tab"`. Every `"mic"` segment has `speaker_key: "ME"`, and every `"tab"` segment has an `S…` key or `OTHERS`. `speaker_name` is resolved from the current speaker name at read time.
- `action_items[].owner_name` is resolved from the current speaker name at read time, or `null` when `owner_key` is `null`.
- `summary`: text in the meeting's language. The server stores speaker references as placeholders (`[[S2]]`) and substitutes current speaker names at read time, so renaming a speaker updates the summary. The response always contains resolved names, never placeholders. `summary` is `null` until processing is ready.
- A ready meeting with no speech has `summary: "No speech detected."`, an empty `segments` array and an empty `action_items` array.
**Error responses:** `404` `{ "error": "not_found", "message": "Meeting not found" }` when the meeting doesn't exist or belongs to another user.

### PUT /meetings/:id

**Purpose:** Rename a meeting.
**Auth:** required
**Request body:**
```json
{ "title": "Northwind discovery call — pilot scoping" }
```
**Response:** `200`, the full meeting object (same shape as `GET /meetings/:id`).
**Error responses:** `400` `{ "error": "validation_error", "message": "Title cannot be empty" }`; `404` not_found.
**Notes:** `title` is the only updatable field. Unknown fields are ignored.

### DELETE /meetings/:id

**Purpose:** Delete a meeting, its child records, and its audio folder on disk.
**Auth:** required
**Request body:** none
**Response:** `204`, no body.
**Error responses:** `404` not_found.
**Notes:** If the meeting is currently being processed, the job result is discarded when it finishes.

### POST /meetings/:id/retry

**Purpose:** Re-run processing for a meeting, typically one with `status: "failed"`.
**Auth:** required
**Request body:** optional.
```json
{ "language": "hr" }
```
When `language` is given (`"auto"` or a code from `GET /languages`), it replaces the meeting's `language_setting` before re-queuing. When it is omitted, the current setting is kept.
**Response:** `200`, the full meeting object with `"status": "processing"`, `error: null` and `error_code: null`.
**Error responses:**
- `404` not_found.
- `409` `{ "error": "no_audio", "message": "This meeting has no recording to process" }`, for seeded meetings without audio.
- `409` `{ "error": "already_processing", "message": "This meeting is already being processed" }`
- `400` `{ "error": "validation_error", "message": "Unsupported language" }`
**Notes:** Clears existing speakers, segments, action items and summary before re-queuing.

### PUT /meetings/:id/speakers/:key

**Purpose:** Rename one speaker in a meeting (for example `S2` to "Ivan").
**Auth:** required
**Request body:**
```json
{ "name": "Ivan Horvat" }
```
**Response:** `200`, the full meeting object with updated `speakers`, `segments[].speaker_name`, `action_items[].owner_name` and `summary`.
**Error responses:** `400` `{ "error": "validation_error", "message": "Name cannot be empty" }`; `404` `{ "error": "not_found", "message": "Speaker not found" }` for an unknown key, or the meeting's not_found.
**Notes:** Name is trimmed and capped at 60 characters. It applies to this meeting only.

### GET /meetings/:id/audio/:track

**Purpose:** Stream a recorded track for playback in an `<audio>` element.
**Auth:** required. Because `<audio src>` cannot send headers, this endpoint **also** accepts the token as a query parameter: `GET /meetings/:id/audio/mic?token=<access_token>`. No other endpoint accepts `?token=`. The `?token=` value goes through the same checks as a header token, including the `token_version` check.
**Request body:** none
**Response:** `200` with `Content-Type: audio/webm`, and `Range` requests supported (Express `res.sendFile` is fine).
**Error responses:** `404` not_found when the meeting doesn't exist, isn't owned by the user, or the track has no file. `400` when `:track` is not `mic` or `tab`.
**Notes:** The frontend shows one player per available track ("Your microphone", "Meeting audio").

## Processing pipeline (backend implementation notes)

This section is binding on behaviour, not on internal code structure.

1. **Decode.** Convert each uploaded track to 16 kHz mono PCM using a bundled ffmpeg binary (`ffmpeg-static`). There is no system ffmpeg requirement.
2. **Transcribe.** Use `@huggingface/transformers` with the ASR pipeline. The model is `process.env.WHISPER_MODEL`, defaulting to `onnx-community/whisper-small` (multilingual), with timestamps on. **Language:** if the meeting's `language_setting` is a language code, pass it to Whisper for both tracks and skip detection. If it is `"auto"`, detect the language once from the track with the most speech (for example by reading Whisper's language token on its first 30 seconds of speech), then transcribe both tracks in that language (no mixed languages). **If detection fails, or returns a code that is not in the `GET /languages` table, do not guess and do not fall back to English.** Set `status: "failed"`, `error_code: "language_detection_failed"` and `error: "Could not detect the meeting language. Choose the language and retry."`. The user then picks a language and calls retry with it. When no track contains speech, skip detection: the meeting becomes `ready` with `language: null` and `summary: "No speech detected."`. Transcribe each track separately so every segment knows its `track`. All mic-track segments get speaker key `ME`. Models download on first use into `server/models/` and are cached. `npm run download-models` in `server/` pre-fetches them.
3. **Diarize (tab track only).** Use `sherpa-onnx-node` offline speaker diarization (pyannote segmentation plus a speaker-embedding ONNX model, downloaded from the public sherpa-onnx releases into `server/models/`) on the **tab track audio only**. Never diarize the mic track or a mic+tab mix. Assign each tab transcript segment to the diarization speaker with the largest time overlap. Number speakers `S1…Sn` in order of first appearance on the tab track, and set `diarization: "speakers"`. A tab segment that overlaps no diarized speaker goes to the nearest speaker in time. **Fallback:** if the diarization models or library cannot load, or diarization throws or returns no speakers, label every tab segment `OTHERS` and set `diarization: "others"`. Mic segments stay `ME`. With no tab track, skip diarization and set `diarization: "none"`. A diarization failure never fails the meeting; it must still reach `ready`. A failure to download or load the diarization models counts as a diarization failure (fallback to `OTHERS`). Only decode, language-detection and transcription errors may set `failed`. **Numbering and rows:** create a speaker row only for a key that owns at least one segment. Number `S1…Sn` only over diarized clusters that own at least one transcript segment, in order of their first segment, so the numbering has no gaps. If a tab track is present but has no transcribed speech, set `diarization: "others"` and create no `OTHERS` row and no tab segments.
4. **Notes.** When `OPENROUTER_API_KEY` is set, `POST https://openrouter.ai/api/v1/chat/completions` with model `process.env.OPENROUTER_MODEL`, defaulting to `openai/gpt-4o-mini`. Send the transcript as lines `[S1] text` and ask for JSON `{ "summary": "...", "action_items": [{ "text": "...", "owner": "S1" | null }] }` written in the detected language, referring to speakers only by their keys in brackets. Convert those key references in the summary to `[[S1]]` placeholders. **Fallback:** when there is no key, or on any error or invalid JSON, build an extractive summary (the 3–5 highest-scoring sentences by word frequency, in transcript order) and action items from sentences that match commitment patterns in English and Croatian (for example "I'll", "I will", "we need to", "let's", "action item", "follow up", "ću ", "ćemo", "trebamo", "moramo", "pošaljem"). An item is owned by that segment's speaker when it starts with a first-person commitment. Set `notes_source: "fallback"`.
5. **Finish.** Write the speakers, segments, action items, summary, language, duration and `processed_at`, and set `status: "ready"`. Any uncaught error sets `status: "failed"` with a human-readable `error` and an `error_code` (`transcription_failed` when nothing more specific applies).

## Seed data

`cd server && node seed.js` creates the SQLite schema (if missing) and is idempotent. It recreates the demo user's meetings on each run. It creates:

- Demo user: **Alex Morgan**, `demo@huddlenotes.app` / `demo1234`. The seed prints these credentials to stdout.
- Three ready meetings with realistic speaker-labelled transcripts (at least 15 segments each), summaries and action items, all with `audio: { mic: false, tab: false }`:
  1. "Northwind discovery call": English, `diarization: "speakers"`. Speakers are `ME` renamed "Alex", `S1` renamed "Priya Shah", and `S2` unrenamed ("Speaker 2"). `notes_source: "ai"`.
  2. "Backend engineer debrief — Jonas Weber": English, `diarization: "speakers"`. Speakers are `ME` ("Me"), `S1` and `S2`, all unrenamed. `notes_source: "fallback"`.
  3. "Sprint 42 planiranje": **Croatian** (`language: "hr"`), `diarization: "speakers"`. Speakers are `ME` ("Me"), `S1` renamed "Marta", `S2` renamed "Ivan", and `S3` unrenamed. Croatian summary and action items, `notes_source: "ai"`.
  Every seeded mic segment is `track: "mic"` with `ME`, and every tab segment is `track: "tab"` with an `S…` key.
  Seeded summaries are stored with placeholders (`[[ME]]`, `[[S1]]`, …) wherever they mention a speaker, exactly like processed meetings, so renaming updates them. Seeded meetings have `language_setting: "auto"`. The AI-noted seeds have `notes_model: "openai/gpt-4o-mini"`, and the fallback seed has `notes_model: null`.
- The demo user starts with `token_version: 0`.

## Conventions

- All request and response bodies are JSON, except the multipart upload on `POST /meetings` and the audio stream.
- Timestamps are ISO 8601 UTC strings (for example `"2026-01-15T09:30:00Z"`). Segment `start` and `end` are seconds as numbers.
- IDs are UUID v4 strings. Speaker `key` is a short string, unique within its meeting.
- The backend never returns `user_id` or `password_hash` in response bodies.
- `POST` that creates returns `201 Created` with the created resource. `POST /meetings/:id/retry` returns `200`.
- `PUT` returns `200 OK` with the updated resource.
- `DELETE` returns `204 No Content`.
- Error responses use the shape `{ "error": "short_code", "message": "Human readable." }`. The frontend shows `message` verbatim.
- Optional env vars, none required: `PORT` (3001), `JWT_SECRET`, `DB_PATH` (`server/data.db`), `WHISPER_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `DIARIZATION_THRESHOLD` (speaker clustering threshold, default 0.5). The server loads `server/.env` if present (via `dotenv`), and a `server/.env.example` documents them.

## What agents must NOT do

- Do not add or remove endpoints without updating this file first.
- Do not change response shapes. The frontend and backend engineers build against this document in parallel, and shape drift breaks the build.
- Do not skip JWT middleware on protected routes. `?token=` is accepted **only** on the audio endpoint.
- Do not send audio anywhere off the machine. Only transcript text goes to OpenRouter, and only when a key is set.
