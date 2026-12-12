# Reference brief — Circleback

**Company URL:** https://circleback.ai
**Repo URL:** not provided
**Language(s):** n/a

---

## What it does

Circleback is a Y Combinator-backed AI meeting notetaker. It records online meetings (Zoom, Google Meet, Microsoft Teams, Webex, Slack huddles and others) and in-person conversations, then turns them into a speaker-labelled transcript, organised notes and action items. Users can search those notes and ask questions about them, and automations push the results into other tools. It is used by individuals and teams who spend much of their day in meetings and do not want to take notes by hand or lose decisions and follow-ups.

## Core user flow

1. The user signs up and, optionally, connects a calendar (Google or Outlook) so Circleback knows about upcoming meetings.
2. A meeting starts. Circleback captures it either with a bot that joins the call or with its bot-free desktop app, which records system audio and the microphone locally (mobile handles in-person meetings).
3. When the meeting ends, Circleback transcribes the audio (100+ languages) and identifies each speaker.
4. AI writes the meeting notes: an organised summary, action items with owners, and tags. Recent releases also capture what was shown on screen.
5. The meeting appears in the user's meeting list, where they can reopen notes and the transcript, share them, search across meetings, or ask "Ask Circleback" a question.
6. Automations (triggered by tags) can send the notes to Slack, Notion, a CRM, Linear and so on.

## How it works (high level)

- Capture happens on three surfaces: a cloud meeting bot, a native desktop recorder (macOS and Windows) and mobile apps. All three upload audio, and optionally video, to the cloud.
- A transcription pipeline produces a timestamped, speaker-attributed transcript. Speakers are matched to participant names where possible.
- An LLM generates structured notes, action items, tags and custom insights from the transcript. The same corpus powers search and natural-language Q&A across meetings.
- An integration and automation layer (webhooks, Zapier, Make, an API, an MCP server, a CLI, and native connectors to Notion, HubSpot, Salesforce, Attio, Slack, Linear and others) runs rules after each meeting.

## Feature inventory

| Feature | What it does |
|---------|--------------|
| Email + password / account signup | Creates a user account (enterprise adds SSO via SAML/OIDC and SCIM) |
| Meeting bot | A bot participant joins Zoom/Meet/Teams/Webex calls and records them |
| Personalised notetaker participant | Lets users customise the bot's name/identity (Pro) |
| Bot-free desktop recording | Desktop app records any meeting on the computer from system audio + mic, with optional video |
| Mobile and Apple Watch recording | Records in-person meetings, including from the lock screen |
| Import past recordings | Upload existing audio/video files, or import from Fathom, Fireflies, Granola, Read AI |
| Calendar integration | Google/Outlook calendar sync, upcoming-meeting notifications, auto-join |
| Transcription (100+ languages) | High-accuracy transcription with handling for technical terms and accents |
| Speaker-labelled transcripts | Each speaker is identified, ideally by name |
| Live transcript | Shows words as they are spoken during a meeting |
| AI meeting notes | Organised, structured notes written automatically |
| Action items | Captured, assigned to owners and organised after every meeting |
| Screen-content capture | Notes include slides, dashboards and docs shown on screen (needs video) |
| Automatic tagging | Tags meetings, such as by "Customers", to drive automations |
| Custom AI insights | User-defined extraction prompts, such as customer details (Pro) |
| Meeting list / history | Browse past meetings (30 days on Free, unlimited on Pro+) |
| Search across meetings | Find past conversations |
| Ask Circleback | Natural-language Q&A over all meetings and the live transcript |
| Email view and draft | Drafts follow-up emails from meeting context |
| Sharing and viewers | Share notes/transcripts, automatic sharing, viewer seats |
| Teams / workspaces | Group users into teams with admin and member roles |
| Automations | Rule-based triggers that send notes to Slack, Notion, CRMs and more |
| Integrations | Slack, Notion, Linear, HubSpot, Salesforce, Attio, Asana, monday.com and others |
| API, MCP server, CLI, webhooks | Programmatic access to meetings and notes |
| Recording storage controls | Keep notes without storing raw audio/video, with configurable retention |
| Billing and plans | Free / Pro $15 / Business $25 / Enterprise $35 per user per month |
| Usage dashboard, admin settings | Org-level controls (Business+) |
| Security and compliance | SOC 2, GDPR, HIPAA, DPA/BAA, no training on customer data |

## Who it's for

The person setting it up is a professional or team lead who spends much of their day in calls (sales, customer success, product, recruiting, founders) and wants notes and follow-ups handled automatically. The end user is that same person reading notes and action items after each meeting, plus colleagues who receive shared notes or automated updates.

## Things worth flagging

- **AI is the product.** Transcription, speaker identification and note-writing are all ML/LLM steps. Circleback uses cloud models; our build replaces them with local Whisper (transformers.js), local diarization (sherpa-onnx) and OpenRouter for notes, with an extractive fallback when no key is set.
- **Capture surfaces dominate the engineering cost.** Bots and native desktop apps are a large part of Circleback. The closest thing a web app can do is record a Chrome tab's audio plus the mic through `getDisplayMedia` and `getUserMedia`, which is Chrome-only and requires the user to pick the meeting tab each time.
- **Speaker names vs. speaker labels.** Circleback maps voices to participant names using calendar and bot data. Without a bot or calendar, the honest output is anonymous clusters ("Speaker 1, 2…") that the user renames.
- **Local models are heavy.** Whisper and diarization models are hundreds of MB and must be downloaded once. Transcribing a 30-minute meeting on CPU can take minutes, so processing has to be asynchronous with a visible status.
- **The integrations and automation layer is broad but shallow.** It is valuable for retention but unrelated to the core loop, and it is the obvious thing to cut.
