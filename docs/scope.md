# Sprint Zero — Scope

## Reference

- **Company URL:** https://circleback.ai
- **Repo URL:** not provided

## Build configuration

- **Project type:** web-app
- **Stack profile:** node-react
- **Data layer:** local

A React+Vite UI talking to an Express API, with data, auth, and recorded audio stored locally (SQLite plus files on disk), and transcription and diarization running locally with no API key.

## Build level

**MVP**

Real email + password auth and real data in SQLite, with the record → transcribe → notes → reopen loop working end-to-end in Chrome.

## Core loop

A user signs up and logs in, starts a local recording in Chrome for a meeting held in a Chrome tab (Google Meet, or the Zoom or Teams web client) by sharing the meeting tab plus their microphone (mic and tab recorded as separate tracks), stops it, and gets a speaker-labelled transcript and notes with a summary and action items. The meeting is saved to their list and can be reopened later.

## Processing requirements

- **Transcription:** local Whisper via transformers.js (multilingual model), no API key. The language is chosen per meeting on the recorder: "Auto-detect" (default), or Croatian, English and the other supported Whisper languages. It is stored on the meeting and passed to Whisper. If auto-detection fails, the app does **not** fall back to English. Instead the meeting fails with a prompt to choose the language and retry. Notes are written in the meeting's language.
- **Speakers:** the mic track is always the user, labelled "Me". Real diarization, offline and keyless (e.g. sherpa-onnx), runs **only on the tab track** and labels the other participants "Speaker 1", "Speaker 2", …. The mixed audio is never diarized. If diarization fails, the whole tab track is labelled "Others". Every label is renamable by the user.
- **Notes:** written by an LLM through OpenRouter (OpenAI-compatible API, `OPENROUTER_API_KEY`, model configurable) when the key is set; an extractive fallback (no LLM) when it is not. No Anthropic key.

## Demo data

Three realistic seeded meetings (one in Croatian) with speaker-labelled transcripts and notes, plus a demo login.

## Excludes

- Meeting bot joining calls
- Calendar integration
- CRM sync
- Slack / Notion / Zapier / webhooks
- Automatic emailing of notes
- Video recording
- Live transcription
- Desktop or mobile app
- File upload
- Real speaker names from voice
- Mixed languages in one meeting
- Translation
- Search across meetings
- Note templates
- Comments, public links, team workspaces, sharing
- Subscriptions and payments
- SSO / OAuth (email + password only)
- Participant recording notifications (consent is the user's responsibility)
- Cloud storage (audio and data stay on the user's machine)

## Assumptions made during scoping

- [ASSUMED] Transcription and diarization run server-side in the Node backend (the user's own machine), not in the browser, so the browser only records and uploads audio to the local API.
- [ASSUMED] "No key" still means the Whisper and diarization model files are downloaded once on first use (or by a setup script) from a public source and cached locally; after that, processing is fully offline.
- [ASSUMED] Processing is asynchronous: the meeting is saved immediately after stop with a status (processing / ready / failed) and the UI polls until notes are ready.
- [ASSUMED] Recording requires Chrome (tab audio via getDisplayMedia); other browsers get a clear "use Chrome" message.
- [ASSUMED] Seeded meetings ship with pre-written transcripts and notes and no audio files.
- [ASSUMED] Everyone speaking into the user's own microphone (for example people in the same room) is labelled "Me". Only remote participants on the tab are separated into speakers.
