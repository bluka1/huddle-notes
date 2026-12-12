# Huddle Notes server

The Express API for Huddle Notes. It stores accounts and meetings in a local SQLite file (`server/data.db`), keeps recorded audio under `server/data/audio/`, and transcribes and labels speakers on your own machine.

**No account, API key or `.env` is needed.** The seed prints the demo login.

## Run it

```bash
cd server
npm install
npm run download-models   # one time, about 560 MB (Whisper + speaker models)
node seed.js              # creates the database and prints the demo login
node index.js             # http://localhost:3001
```

Demo login: `demo@huddlenotes.app` / `demo1234`.

`npm run download-models` is optional. If you skip it, the models download the first time a recording is processed, so that first meeting takes longer.

## What happens to a recording

The browser uploads two files when you stop: your microphone (`mic`) and the meeting tab (`tab`). The server saves the meeting straight away with status `processing`, then works through a queue, one meeting at a time:

1. **Decode** both tracks to 16 kHz audio with a bundled ffmpeg.
2. **Transcribe** each track with local Whisper (`onnx-community/whisper-small`). The language is the one you picked, or it is detected once. If detection fails, the meeting fails and asks you to pick a language. It never guesses English.
3. **Label speakers.** Microphone lines are always "Me". Only the tab track is split into "Speaker 1", "Speaker 2", … with sherpa-onnx. If that fails, tab lines become "Others" and the meeting still finishes.
4. **Write notes.** OpenRouter writes them if `OPENROUTER_API_KEY` is set. Otherwise a built-in extractive summary picks the key sentences and commitments.

Transcription and speaker detection run in short-lived child processes, so a crash in either one cannot take down the API.

## Optional settings

Copy `.env.example` to `.env` only if you want to change something: `PORT`, `JWT_SECRET`, `DB_PATH`, `WHISPER_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `DIARIZATION_THRESHOLD`.

## Files

- `index.js`: starts Express, re-queues unfinished meetings on boot.
- `db.js`: SQLite schema, created automatically.
- `auth.js`, `routes/auth.js`: signup, login, logout (logout revokes old tokens).
- `routes/meetings.js`: upload, list, detail, rename, delete, retry, speaker rename, audio.
- `processing/`: the queue and pipeline (decode, Whisper, diarization, notes).
- `seed.js`, `seed-data.js`: the demo account and three meetings.

The API is documented in `docs/api-contract.md`.
