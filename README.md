# Huddle Notes

A local-first meeting note taker. Join a meeting in a Chrome tab (Google Meet, or the Zoom or
Teams web client), record it, and get a speaker-labelled transcript, a summary and action items
that you can reopen later. Transcription and speaker separation run on your own machine.

Scoped from [Circleback](https://circleback.ai) and built with the Sprint Zero sub-agent kit
(FDE Bootcamp, Assignment 2B). MVP level: real accounts, real data, one core loop end to end.

## Core loop

Sign up or log in → **Start recording** → pick the meeting tab and tick **Share tab audio** →
**Stop recording** → the meeting is processed locally → transcript ("Me" for your microphone,
"Speaker 1, 2, …" for the others, all renamable), summary and action items → reopen it any time
from the meetings list.

## Run it

Requires Node.js 20+ and Chrome.

```bash
# terminal 1: backend on http://localhost:3001
cd server
npm install
npm run download-models   # once, about 560 MB (Whisper + speaker models)
node seed.js              # creates the database with three demo meetings
npm start

# terminal 2: frontend on http://localhost:5173
cd client
npm install
npm run dev
```

Demo login: `demo@huddlenotes.app` / `demo1234`.

No account, key or `.env` is needed. For AI-written notes, put `OPENROUTER_API_KEY=...` in
`server/.env` (optionally `OPENROUTER_MODEL`); without it, notes come from a built-in extractive
summary. See `server/.env.example` for every setting.

## Privacy

Audio, transcripts and the database stay on your machine (`server/data/`, `server/data.db`).
When an OpenRouter key is set, the transcript text is sent to OpenRouter and the chosen model
provider to write the notes. Without a key, nothing leaves the machine.

## Tests

```bash
cd server
node test/speech.test.js                       # unit test, no server needed
node test/make-fixtures.js test/fixtures       # macOS: generate test speech
node test/integration.test.js test/fixtures    # against a running backend
```

## Specs

The six Sprint Zero documents in [`docs/`](docs/) are the source of truth:

| File | What it holds |
|---|---|
| [`scope.md`](docs/scope.md) | Build level, core loop, excludes |
| [`reference-brief.md`](docs/reference-brief.md) | What Circleback does |
| [`prd.md`](docs/prd.md) | What we built and why |
| [`decisions.md`](docs/decisions.md) | Every scope cut and technical choice, plus known limitations |
| [`user-stories.md`](docs/user-stories.md) | Acceptance criteria QA tested against |
| [`api-contract.md`](docs/api-contract.md) | The interface backend and frontend were built from |

## Known limitations

Desktop meeting apps are not supported (use the web client). Auto-detect can mistake Croatian
for another language, so pick the language for non-English meetings. Use headphones, or remote
speech can also appear as "Me". The full list is in [`docs/decisions.md`](docs/decisions.md).

## Rebuilding with Sprint Zero

`.claude/` (agents and slash commands) and `CLAUDE.md` come from the Sprint Zero kit (MIT, see
`LICENSE`). They are kept so the pipeline can regenerate specs or rebuild:
`/sprint-zero https://circleback.ai --rebuild`. A rebuild regenerates `server/` and `client/`, so
commit first. The kit's `--present` mode needs its presenter UI, which was removed.
