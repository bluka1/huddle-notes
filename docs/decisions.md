# Decisions

_Sprint Zero build compared to Circleback. Level: MVP._

## Why this document exists

Huddle Notes is a simplified, local-first take on Circleback. Circleback has three capture surfaces (bot, desktop, mobile), a cloud AI pipeline, search and Q&A, and a broad automation layer. At MVP level we kept one thing working end to end: record a browser meeting in Chrome, transcribe it on the user's own machine, label the speakers, write notes, and reopen the meeting later. Everything else was cut, simplified, or replaced with a local equivalent. This document lists those choices so stakeholders know what is missing on purpose.

## Scope decisions

### Chrome tab capture instead of a bot or desktop app

- **Reference does:** Sends a meeting bot into the call, or records system audio with a native desktop app.
- **We chose to:** Record the meeting tab's audio plus the microphone in Chrome, using Chrome's built-in "share a tab" prompt.
- **Reason:** A meeting bot depends on a cloud service that joins calls on the user's behalf, and a desktop recorder depends on a native app with system-audio permissions. Both are excluded in scope. Chrome tab capture is the only way a web app can record a meeting that runs in a browser tab (the web clients of Zoom, Google Meet and Microsoft Teams) with no extra install. The core loop only needs the meeting's audio and the user's voice, and tab capture provides both.

### Desktop meeting apps not supported

- **Reference does:** Its desktop app records any meeting on the computer, including the Zoom and Teams desktop apps, by capturing system audio.
- **We chose not to:** Huddle Notes records only meetings that run in a Chrome tab. Users join Zoom or Teams through the web client instead of the desktop app.
- **Reason:** On macOS, Chrome cannot capture system audio or another app's audio without extra software, so a Zoom or Teams desktop call is invisible to the recorder. The core loop still works because Zoom, Teams and Google Meet all offer a web client that can be shared as a tab. A virtual audio device such as BlackHole, which routes desktop-app audio into a capturable input, is a v2 option.

### Mic and tab kept as separate tracks

- **Reference does:** Records a single mixed stream, either from the bot or from the desktop.
- **We chose to:** Keep the microphone and the tab audio as two separate recordings.
- **Reason:** The mic track is always the user ("Me"), so it never needs diarization. Only the tab track (the other participants) is split into speakers, and if that fails it is labelled "Others". This keeps the user's own lines correctly attributed in every case, which protects the core loop.

### Local transcription instead of cloud transcription

- **Reference does:** Transcribes in the cloud with high-accuracy models in 100+ languages.
- **We chose to:** Run Whisper locally (multilingual model via transformers.js) in the language chosen on the recorder, with "Auto-detect" as the default. If detection fails, the user picks the language and retries (see "Meeting language chosen on the recorder, never guessed").
- **Reason:** Scope requires no keys and no cloud storage. Accuracy and speed will be lower, which is acceptable for MVP.

### Numbered speakers instead of names

- **Reference does:** Identifies each speaker by name using calendar and bot participant data.
- **We chose to:** Label the user's mic track "Me", and run offline diarization (sherpa-onnx) on the tab track only, producing "Speaker 1, 2, …" for the other participants. Every label can be renamed.
- **Reason:** Real speaker names depend on a participant list (from a meeting bot or a calendar) or on voice profiles of known people. All three are excluded in scope. The core loop still works because numbered labels separate who said what, and the user can rename them in a few seconds. Diarizing only the tab track avoids mixing the user's own voice into the clusters, which would make the result less reliable. The tradeoff is that other people talking into the user's microphone (for example in the same room) are also labelled "Me".

### Summary and action items only

- **Reference does:** Writes structured notes, action items with owners, tags, custom AI insights, and screen-content capture.
- **We chose to:** Write a summary and action items in the meeting's language, using OpenRouter when a key is set and an extractive fallback otherwise.
- **Reason:** Summary and action items are the core loop's output. Note templates depend on a template editor and per-template prompts. Screen-content capture depends on recording video. Both are excluded in scope. The core loop still works because the summary and action items are produced from the transcript alone.

### No live transcript

- **Reference does:** Shows words as they are spoken during the meeting.
- **We chose to:** Process only after the user stops recording.
- **Reason:** Live transcription depends on a streaming speech model fast enough to keep up with speech, and local models are too slow for that on a laptop. It is excluded in scope. The core loop still works because the user needs the transcript and notes after the meeting, not during it.

### No calendar, no auto-join

- **Reference does:** Syncs Google and Outlook calendars and auto-joins upcoming meetings.
- **We chose not to:** The user starts every recording by hand.
- **Reason:** Auto-join depends on OAuth access to Google or Outlook calendars and on a bot or background app that starts recording on its own. Both are excluded in scope. The core loop still works because the user opens the recorder and clicks "Start recording" when the meeting begins.

### No search, Ask, or email drafting

- **Reference does:** Search across meetings, natural-language Q&A, and follow-up email drafting.
- **We chose not to:** The only navigation is a meetings list, newest first.
- **Reason:** Search depends on a full-text or semantic index over all transcripts. Ask depends on an LLM answering across many meetings. Email drafting and sending depend on mailbox access. All three are excluded in scope. The core loop still works because it only needs one meeting at a time, which the user reopens from the newest-first list.

### No integrations, automations, API or MCP

- **Reference does:** Connects to Slack, Notion, CRMs, Linear, Zapier, webhooks, and offers an API, MCP server and CLI.
- **We chose not to:** Notes live only in the app.
- **Reason:** Each integration depends on OAuth or API credentials for a third-party service, plus a rules engine that decides when to send. CRM sync, Slack, Notion, Zapier and webhooks are excluded in scope. The core loop still works because it ends when the notes are saved and can be reopened in the app.

### No sharing, teams or viewers

- **Reference does:** Shares notes automatically, with viewer seats, teams, and admin roles.
- **We chose not to:** Each user sees only their own meetings.
- **Reason:** Sharing depends on multi-user permissions, team membership, and either public links or a hosted server that other people can reach. Comments, public links, team workspaces and sharing are excluded in scope. The core loop still works because it is for one user recording and rereading their own meetings.

### No file import

- **Reference does:** Imports past recordings and data from other notetakers.
- **We chose not to:** Recordings come only from the in-browser recorder.
- **Reason:** Importing depends on a file picker, handling many audio and video formats, and per-vendor importers for other notetakers. File upload is excluded in scope. The core loop still works because the in-browser recorder produces the audio itself. There is no upload button or file picker anywhere in the UI. The only way the UI creates a meeting is the in-browser recorder.

### No mobile or in-person recording

- **Reference does:** Mobile and Apple Watch apps record in-person meetings.
- **We chose not to:** This is a Chrome-only web app.
- **Reason:** In-person recording depends on native iOS, Android or watchOS apps with microphone access. Desktop and mobile apps are excluded in scope. The core loop still works because it targets online meetings that run in a Chrome tab.

### No plans, billing or retention tiers

- **Reference does:** Free, Pro, Business and Enterprise plans, with history and storage limits and retention settings.
- **We chose not to:** Unlimited local history, with audio kept until the user deletes the meeting.
- **Reason:** Plans and limits depend on a payment provider, metering, and a hosted service to enforce them. Subscriptions and payments are excluded in scope. The core loop still works because every user runs their own copy. Audio, transcripts and the database stay on the user's machine. When `OPENROUTER_API_KEY` is set, the transcript text is sent to OpenRouter and the chosen model provider to write the notes. Without a key, nothing leaves the machine.

### One language per meeting

- **Reference does:** Transcribes meetings in 100+ languages.
- **We chose not to:** Each meeting is transcribed in a single language, chosen on the recorder or detected once. Speech in a second language is transcribed as if it were the meeting language.
- **Reason:** Mixed-language meetings depend on detecting the language for each segment and switching the model as the language changes, which is slower and less reliable on a local model. This is excluded in scope. The core loop still works because most meetings are held in one language, and the user can pick it up front.

### No translation

- **Reference does:** Writes notes in the user's chosen language.
- **We chose not to:** The transcript, summary and action items are always in the meeting's own language.
- **Reason:** Translation depends on a translation model, or on an LLM pass that needs a key and has no fallback. It is excluded in scope. The core loop still works because the user reads the notes in the language the meeting was held in.

### Email and password only

- **Reference does:** Offers SSO (SAML/OIDC) and SCIM on Enterprise.
- **We chose to:** Use email and password login.
- **Reason:** SSO and OAuth depend on registering the app with an identity provider (Google, Microsoft, Okta) and on a public callback URL. Both are excluded in scope. The core loop still works because email and password give each user a private account.

### No recording notification to participants

- **Reference does:** The bot is visible in the call as a participant.
- **We chose not to:** Nothing is announced to other participants.
- **Reason:** Notifying participants depends on being inside the call, as a bot or a chat message, which a tab recorder is not. It is excluded in scope. The core loop still works because recording happens locally. Consent is the user's responsibility, which the recording screen states.

## Technical decisions

### Stack: React (Vite) + Express + local SQLite

- **We chose:** A React (Vite) frontend in `client/` and an Express backend in `server/`, with SQLite (`better-sqlite3`) and a self-issued login token, all in plain JavaScript.
- **Reason:** The local data layer means the demo runs with zero setup: no account, no `.env`. Sprint Zero ships from a small catalog of stacks so the build stays predictable.

### Audio and models on disk, processed in the backend

- **We chose:** The browser uploads two audio files when the user stops. The server stores them under `server/data/audio/`, decodes them with a bundled ffmpeg, and runs Whisper (`@huggingface/transformers`) on each track and sherpa-onnx diarization on the tab track only. A background job processes one meeting at a time.
- **Reason:** Keeps audio on the user's machine and keeps the browser simple. Running one meeting at a time avoids overloading a laptop CPU.

### Asynchronous processing with polling

- **We chose:** A meeting is created at upload with status `processing`, then moves to `ready` or `failed`. The UI polls the meeting until its status changes. Retry is available on failure.
- **Reason:** Local transcription can take minutes, and the user must see the meeting saved immediately.

### Graceful fallbacks at every AI step

- **We chose:** The mic track is always "Me", with no diarization involved. If diarization of the tab track fails, all tab lines become "Others". If OpenRouter is not configured or fails, notes come from an extractive fallback. Each meeting records which notes source was used.
- **Reason:** A working 80% at the chosen scope beats a broken 100%. No single optional component can block the core loop.

### OpenRouter for notes, model configurable

- **We chose:** An OpenAI-compatible call to OpenRouter using `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (with a sensible default), read from optional env vars.
- **Reason:** Scope says no Anthropic key. OpenRouter lets the user choose any model. It is optional, so the default build still needs no `.env`. Audio and transcripts stay local. When the key is set, the transcript text is sent to OpenRouter and the chosen model provider to write the notes. Without a key, nothing leaves the machine.

### Speaker names stored per meeting, applied at read time

- **We chose:** Transcript segments store a speaker key: `ME` for every mic segment, and `S1`, `S2`, … (or `OTHERS` on fallback) for tab segments. A per-meeting speaker table maps keys to display names. Action item owners reference speaker keys where possible, so a rename updates everywhere.
- **Reason:** Renaming must update the transcript and notes without regenerating them.

### Logout revokes the session on the server

- **We chose:** Each user has a `token_version`. Every login token carries it, and logging out (`POST /auth/logout`) increments it, so a token from before logout is rejected everywhere. This follows the PRD ("requests made with the old session are rejected") over the earlier contract draft, which only cleared the browser.
- **Reason:** A copied or leftover token should not keep working after the user logs out. The cost is one database read per request and that logging out ends the session on every device, which is acceptable for MVP. QA tests that the old token gets 401 after logout.

### Meeting language chosen on the recorder, never guessed

- **We chose:** A "Meeting language" selector on `/record` with "Auto-detect" as the default, then Croatian, English and the other supported Whisper languages. The choice is stored on the meeting (`language_setting`) and passed to Whisper. If auto-detection fails, the meeting fails with "Could not detect the meeting language. Choose the language and retry.", and the user picks the language and retries. There is no fallback to English.
- **Reason:** Transcribing in the wrong language produces confident garbage and notes in the wrong language. Letting the user decide is better than guessing, and choosing up front skips detection altogether.

### Speaker numbering and silent tracks

- **We chose:** Only speakers who own at least one transcript line get a row, and tab speakers are numbered without gaps in order of their first line. A tab track with no speech has no "Others" speaker. "Me" appears only when the microphone has speech.
- **Reason:** Users should never see "Speaker 3" with no lines, or an empty "Others".

### Speaker-detection failures never fail a meeting

- **We chose:** If the diarization models fail to download or load, or diarization errors, the tab lines become "Others" and the meeting still reaches Ready. Only audio decoding, language detection and transcription failures mark a meeting "Failed".
- **Reason:** Speaker labels are an enhancement on top of the transcript, which is the core loop's output.

### Echo handling and the headphones hint

- **We chose:** The microphone is recorded with the browser's echo cancellation and noise suppression on, and `/record` shows "Use headphones for best speaker labels".
- **Reason:** Without headphones, the mic re-records the call, so remote speech can appear again as "Me" lines. Echo cancellation reduces this but does not remove it. Remaining duplicates are a known MVP limitation.

### One audio player per track

- **We chose:** The meeting page shows "Your microphone" and "Meeting audio" players, one for each recorded track. Seeded meetings show none.
- **Reason:** The tracks are stored separately, and the contract serves them separately. Mixing them for playback would add work for little benefit at MVP.

### UI labels and seed placeholders

- **We chose:** UI labels follow `docs/user-stories.md` exactly ("New recording" on the meetings list, "Start recording" on `/record`). Seeded summaries use the same `[[ME]]`/`[[S1]]` speaker placeholders as processed meetings.
- **Reason:** QA drives the exact labels, and renaming a speaker on a seeded meeting must update its summary just as it does on a recorded one.

### Testing: Playwright via MCP

- **We chose:** Playwright, driven by the QA sub-agent through the Playwright MCP, plus API integration tests for the processing pipeline.
- **Reason:** Browser-driven tests catch the real user journey, including the login flow. Real tab capture cannot be automated in a headless browser, so QA tests recording at the API level by uploading prepared audio, and covers the UI with seeded meetings.

### QA audio uploads use the recorder's own endpoint

- **We chose:** QA sends prepared `mic` and `tab` audio files to `POST /meetings`, the same endpoint and multipart format the browser recorder uses when the user clicks "Stop recording". It is not a separate test or import endpoint.
- **Reason:** This exercises exactly the processing path a real recording takes. The UI has no upload button or file picker, so file upload stays excluded for users. The endpoint accepts files because that is how the recorder delivers its two tracks.

### Build level: MVP

- **We chose:** MVP.
- **Reason:** The goal is to prove that local recording, transcription, diarization and notes actually work end to end with real accounts and real data. A clickable mock could not show that.

### Frontend implementation choices

- **We chose:** "Chrome" on `/record` means a Chromium-based browser (`navigator.userAgentData` brand "Google Chrome" or "Chromium") that supports `getDisplayMedia` and `audio/webm;codecs=opus` recording. Firefox and Safari see "Recording requires Google Chrome" with "Start recording" disabled.
- **Reason:** Playwright's bundled Chromium reports the brand "Chromium", not "Google Chrome". A strict Chrome check would disable the recorder in QA's browser. Edge and Brave also work for tab capture, so blocking them adds nothing.

- **We chose:** If the upload after "Stop recording" fails, the recorded audio is kept in memory and the page offers "Try upload again". While recording, the app asks for confirmation before navigating to another screen inside the app, and the `beforeunload` warning covers closing or reloading the tab.
- **Reason:** A failed upload or a stray click should not lose the meeting. The recording is the core loop's only input, and it cannot be recovered once discarded.

- **We chose:** The landing page at `/` links to "Features" and "How it works" instead of "Pricing", and styling is one plain CSS file rather than Tailwind.
- **Reason:** Payments are excluded, so there is no pricing to show. Plain CSS keeps the client to three runtime dependencies (react, react-dom, react-router-dom).

- **We chose:** On page load, only a `401` from `GET /auth/me` clears the stored token. A network error (backend not running yet) keeps the user signed in. The header email stays hidden until the next reload with the backend up.
- **Reason:** Restarting the backend should not sign everyone out.

### Backend implementation choices

- **Processing runs in child processes.** The queue lives in the Express process (one meeting at a time, in creation order, re-queued on boot), but Whisper and sherpa-onnx each run in their own short-lived `child_process.fork` worker. This keeps the two native ONNX runtimes apart and means a native crash becomes a diarization fallback (or a `transcription_failed` meeting) instead of killing the API. Workers exit if the server stops.
- **Whisper settings.** `whisper-small` with an fp32 encoder and an 8-bit decoder on CPU, 30 s chunks with a 5 s stride and timestamps. Any failure to load the model is reported as `model_download_failed`.
- **Language detection.** transformers.js does not report the detected language, so the server runs one Whisper decoder step on up to 30 s of sound from the track with the most sound, and reads the language token. There is no confidence threshold: a code outside the `GET /languages` table fails the meeting with `language_detection_failed`.
- **Silence and hallucinations.** An energy gate sends only the parts of each track with sound to Whisper (the rest is zeroed). Lines that fall in silence, stock phrases ("Thanks for watching", "Hvala na gledanju"), and a lone "Thank you" or "Hvala" with under one second of sound under it are dropped. A real, very short "Thank you" can be lost.
- **Diarization models.** pyannote segmentation 3.0 plus the 3D-Speaker ERes2Net embedding model from the sherpa-onnx releases, clustering threshold 0.5 (override with `DIARIZATION_THRESHOLD`).
- **No-speech meetings** are stored with `notes_source: "fallback"` and `notes_model: null`, since the "No speech detected." summary is not AI-written.
- **Placeholders in action items too.** Action item text is stored with the same `[[S1]]` placeholders as the summary and resolved at read time, so a rename also updates speaker references inside item text. AI replies that reference a speaker key that does not exist lose the brackets, and unknown owners become `null`.
- **Re-seeding keeps the demo user's token version.** A new demo user starts at `token_version: 0`. Re-running the seed does not reset it, so tokens revoked by an earlier logout stay revoked.
- **The fallback seed meeting's notes are produced by the real extractive fallback**, so the demo shows exactly what users without an OpenRouter key get.
- **Upload limit.** 413 applies to any single file over 500 MB and to a mic plus tab total over 500 MB.

## Known limitations

- **Auto-detect can misidentify Croatian.** In a real test, Croatian speech was detected as German with p=0.96 by `whisper-small`. For non-English meetings, choose the language on the recorder instead of "Auto-detect".
- **Speaker separation is untested on real Croatian calls.** The diarization embedding model was trained mostly on Chinese speech. It separated speakers correctly on generated English test audio, but has not been tried on a real multi-speaker Croatian meeting. If it fails, tab lines fall back to "Others".
- **Long meetings are untested for speed.** Whisper runs on the CPU. Meetings of 30 minutes or more have not been measured and may take many minutes to process.
- **Echo without headphones.** Remote speech picked up by the microphone can appear again as "Me" lines (see "Echo handling and the headphones hint").
- **Very short real phrases can be dropped.** A lone "Thank you" or "Hvala" is filtered as a likely Whisper hallucination.
- **Notes with an OpenRouter key leave the machine.** The transcript text is sent to OpenRouter and the model provider; audio never is.

## What we'd add next

1. **Search across meetings.** This gives the most value per hour: SQLite full-text search over transcripts and notes is cheap and makes the history useful.
2. **Live transcript.** A smaller Whisper model streaming chunks while recording, so users see that capture works.
3. **Export or share notes.** Copying as Markdown, or a share link, gets notes to colleagues without integrations.
4. **Speaker memory across meetings.** Reuse voice embeddings to suggest "Ivan" in the next meeting after a rename.
5. **Slack or Notion push.** This is the first automation users ask for once the notes are good.
