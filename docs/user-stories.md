# User stories

_Level: MVP. Expanded from `docs/prd.md`._

Screens and URLs referenced below: `/signup`, `/login`, `/meetings` (list), `/record` (recorder), `/meetings/:id` (meeting detail). Visible labels in quotes are exact so QA can drive them.

## Must-have

### Story 1 — Sign up

**Story:** As a new user, I want to sign up with email and password so that I can access the product.

**Acceptance criteria:**

- Given I am on `/signup`, when I fill "Name", "Email" and "Password" (at least 8 characters) and click "Sign up", then an account is created, a session is stored, and I land on `/meetings` showing the empty state "No meetings yet".
- Given the email is already registered, when I click "Sign up", then the message "An account with this email already exists" is visible and I stay on `/signup`.
- Given the password is under 8 characters, when I click "Sign up", then the message "Password must be at least 8 characters" is visible.
- Given I am on `/signup`, when I click "Log in instead", then I am on `/login`.

**Priority:** Must-have
**Effort:** Small

### Story 2 — Log in

**Story:** As a returning user, I want to log in so that I can see my own data.

**Acceptance criteria:**

- Given I have an account and am on `/login`, when I enter my email and password and click "Log in", then I land on `/meetings` and the header shows my email and a "Log out" button.
- Given the password is wrong, when I click "Log in", then the message "Invalid email or password" is visible and I stay on `/login`.
- Given I log in as the demo user (`demo@huddlenotes.app` / `demo1234`), then `/meetings` lists the three seeded meetings.

**Priority:** Must-have
**Effort:** Small

### Story 3 — Session persists across reload

**Story:** As a signed-in user, I want my session to persist across reloads so that I don't have to log in every time.

**Acceptance criteria:**

- Given I am signed in on `/meetings/:id`, when I reload the page, then I am still on `/meetings/:id`, signed in, with the meeting visible.
- Given I am not signed in, when I visit `/meetings`, `/record` or `/meetings/:id` directly, then I am redirected to `/login`.
- Given I am signed in, when I visit `/login` or `/signup`, then I am redirected to `/meetings`.

**Priority:** Must-have
**Effort:** Small

### Story 4 — Log out

**Story:** As a signed-in user, I want to log out so that my session ends.

**Acceptance criteria:**

- Given I am signed in, when I click "Log out" in the header, then the server revokes my session, the stored session is cleared, and I am on `/login`.
- Given I have logged out, when I visit `/meetings`, then I am redirected to `/login`.
- Given no valid session, when a request is made to a meetings endpoint, then it is rejected with 401.
- Given I kept a copy of my session token from before I clicked "Log out", when a request is made with that old token, then it is rejected with 401 on every protected endpoint (including `/auth/me` and audio playback).
- Given I log out on one device, then my sessions on other devices also end (accepted for MVP).

**Priority:** Must-have
**Effort:** Small

### Story 5 — Start a recording (tab + microphone)

**Story:** As a signed-in user, I want to start a recording by sharing a meeting tab and my microphone so that both sides of the conversation are captured.

**Acceptance criteria:**

- Given I am on `/meetings`, when I click "New recording", then I am on `/record`, which shows an optional "Meeting title" field, a "Meeting language" selector (default "Auto-detect", then Croatian, English and the other supported languages, loaded from the server), a consent note ("You are responsible for getting consent from everyone you record"), the hint "Use headphones for best speaker labels", and a "Start recording" button.
- Given I choose "Croatian" in "Meeting language" and record a meeting, then the meeting is saved with that language and transcribed in Croatian without automatic detection.
- There is no file-upload button or file picker on `/record` or anywhere else in the app.
- Given I am in Chrome on `/record`, when I click "Start recording", then Chrome asks me to pick a tab to share and asks for microphone access.
- Given I grant both and the shared tab has audio, then the page shows "Recording" with both "Microphone" and "Meeting tab" indicators active, and the mic and tab are recorded as two separate audio tracks. The microphone is captured with echo cancellation and noise suppression on.
- Given the shared source has no audio track, then the warning "No tab audio — only your microphone will be recorded. Tick 'Share tab audio' and pick a tab to capture others." is visible, with "Continue with mic only" and "Cancel" buttons.
- Given I deny microphone access, then recording does not start and the message "Microphone access is required to record" is visible.
- Given my browser is not Chrome, then `/record` shows "Recording requires Google Chrome" and "Start recording" is disabled.

**Priority:** Must-have
**Effort:** Medium

### Story 6 — Recording in progress and stop

**Story:** As a user who is recording, I want to see that recording is in progress, with elapsed time, and stop it with one click so that I control exactly what is captured.

**Acceptance criteria:**

- Given a recording is in progress, then a red "Recording" indicator and an elapsed timer in `mm:ss` that increases every second are visible.
- Given a recording is in progress, when I click "Stop recording", then both tracks are finalised and the page shows "Uploading…".
- Given a recording is in progress, when I click Chrome's own "Stop sharing", then recording stops exactly as if I had clicked "Stop recording".
- Given a recording is in progress, when I try to navigate away or close the tab, then the browser warns me that the recording will be lost.

**Priority:** Must-have
**Effort:** Medium

### Story 7 — Meeting saved immediately with processing status

**Story:** As a user who has stopped a recording, I want the meeting saved immediately with a "processing" status so that I know it was not lost while transcription runs.

**Acceptance criteria:**

- Given I stopped a recording, when the upload succeeds, then I am on `/meetings/:id` for the new meeting, showing the status badge "Processing" and the text "Transcribing and writing notes. This can take a few minutes."
- Given a meeting is processing, when I go to `/meetings`, then it is at the top of the list with the badge "Processing".
- Given a meeting is processing, when I reload `/meetings/:id`, then it still shows "Processing", and once processing finishes the page switches to the transcript and notes without a manual reload.
- Given no title was entered, then the meeting is titled "Meeting on <date, time>".

**Priority:** Must-have
**Effort:** Medium

### Story 8 — Local transcription with speaker labels

**Story:** As a user, I want my meeting transcribed locally in its own language, with each line labelled by speaker, so that I can read who said what.

**Acceptance criteria:**

- Given processing has completed, when I open `/meetings/:id`, then a "Transcript" section lists lines, each with a timestamp (`mm:ss`), a speaker name, and the text in the spoken language.
- Given processing has completed, then every line from my microphone is labelled "Me", and lines from the meeting tab are labelled "Speaker 1", "Speaker 2", … (speakers separated in the tab audio only).
- Given processing has completed, then the meeting shows its language (for example "English" or "Croatian") and the badge "Ready".
- Given I chose a language on `/record`, then the transcript is in that language and the meeting shows it.
- Given I left "Auto-detect" on and detection fails, then the badge is "Failed", and the message "Could not detect the meeting language. Choose the language and retry." is visible with a language selector next to "Retry processing". No language is guessed.
- Given diarization of the tab audio failed or was unavailable, then all meeting-tab lines are labelled "Others", my microphone lines are still "Me", and the meeting still reaches "Ready".
- Given I recorded with "Continue with mic only", then every line is labelled "Me".
- Given transcription itself fails, then the status badge is "Failed" with the error message visible and a "Retry processing" button.
- No API key or account is required for transcription.

**Priority:** Must-have
**Effort:** Large

### Story 9 — Notes with summary and action items

**Story:** As a user, I want notes with a summary and action items, written in the meeting's language, so that I don't have to write them myself.

**Acceptance criteria:**

- Given a ready meeting, then a "Summary" section shows a paragraph and an "Action items" section shows a list, each item with its text and, when known, an owner name.
- Given a meeting held in Croatian, then the summary and action items are in Croatian.
- Given an OpenRouter key is configured on the server, then the notes are AI-written, and the meeting shows "Notes by AI (<model>)".
- Given no key is configured, or the AI call fails, then the notes come from the fallback, the meeting shows "Basic notes (no AI key)", and it still reaches "Ready".
- Given no action items were found, then the "Action items" section shows "No action items found".

**Priority:** Must-have
**Effort:** Medium

### Story 10 — Meetings list

**Story:** As a user, I want to see a list of all my meetings, newest first, so that I can find a past meeting.

**Acceptance criteria:**

- Given I am signed in with meetings, when I open `/meetings`, then each meeting row shows title, date, duration (`mm:ss` or `h:mm:ss`), language and a status badge, ordered newest first.
- Given I have no meetings, then the empty state "No meetings yet" is visible with a "New recording" button.
- Given two users each have meetings, then each sees only their own.

**Priority:** Must-have
**Effort:** Small

### Story 11 — Reopen a past meeting

**Story:** As a user, I want to reopen a past meeting and see its notes and transcript so that I can refer back to it.

**Acceptance criteria:**

- Given a ready meeting in my list, when I click its row, then I am on `/meetings/:id` showing title, date, "Summary", "Action items" and "Transcript".
- Given I log out, log back in and reopen the same meeting, then the same summary, action items and transcript are shown.
- Given I open `/meetings/:id` for a meeting that does not exist or belongs to another user, then "Meeting not found" is visible with a link "Back to meetings".

**Priority:** Must-have
**Effort:** Small

### Story 12 — Rename a speaker

**Story:** As a user, I want to rename a speaker label so that the transcript and notes show real names.

**Acceptance criteria:**

- Given a ready meeting, then a "Speakers" panel lists each speaker, with "Me" first when my microphone has speech, each with an edit (pencil) button labelled "Rename <current name>". "Me" and "Others" can be renamed like any other speaker.
- Given I click "Rename Speaker 2", type "Ivan" and press Enter or click "Save", then every transcript line from that speaker shows "Ivan", and action items owned by that speaker show "Ivan".
- Given I renamed a speaker, when I reload, then the new name is still shown.
- Given I submit an empty name, then the name is not changed.

**Priority:** Must-have
**Effort:** Small

## Should-have

### Story 13 — Rename a meeting

**Story:** As a user, I want to rename a meeting so that my list has meaningful titles.

**Acceptance criteria:**

- Given I am on `/meetings/:id`, when I click "Edit title", change the text and click "Save", then the new title is shown on the page and in `/meetings`, and it persists after reload.

**Priority:** Should-have
**Effort:** Small

### Story 14 — Delete a meeting

**Story:** As a user, I want to delete a meeting so that I can remove recordings I no longer need.

**Acceptance criteria:**

- Given I am on `/meetings/:id`, when I click "Delete meeting" and then "Yes, delete" in the inline confirmation, then I am on `/meetings`, the meeting is gone, and its audio files are removed from disk.

**Priority:** Should-have
**Effort:** Small

### Story 15 — Play back audio

**Story:** As a user, I want to play back the recorded audio so that I can check what was actually said.

**Acceptance criteria:**

- Given a meeting recorded in the app, then `/meetings/:id` shows one audio player per recorded track, labelled "Your microphone" and "Meeting audio" (only "Your microphone" for a mic-only recording).
- Given a seeded meeting with no audio, then no audio player is shown.

**Priority:** Should-have
**Effort:** Small

### Story 16 — Retry failed processing

**Story:** As a user whose processing failed, I want to see a clear failed status and retry processing so that one error does not lose the meeting.

**Acceptance criteria:**

- Given a meeting with status "Failed", when I click "Retry processing", then the badge changes to "Processing" and the page updates when it completes.
- Given the failure was "Could not detect the meeting language", when I pick a language in the selector next to "Retry processing" and click it, then processing restarts in that language.

**Priority:** Should-have
**Effort:** Small

### Story 17 — Notes source visible

**Story:** As a user, I want to see whether my notes came from the AI writer or the basic fallback so that I know what quality to expect.

**Acceptance criteria:**

- Given a ready meeting, then either "Notes by AI (<model>)" or "Basic notes (no AI key)" is visible near the summary.

**Priority:** Should-have
**Effort:** Small

## Nice-to-have

- Search across all meetings by keyword.
- Ask a question across meetings and get an answer.
- See a live transcript while recording.
- Share or export notes.
- Push notes to Slack or Notion.

## Edge cases to discuss

- A very short recording (under 2 seconds) or a silent one: should we still create the meeting, then mark it ready with "No speech detected"? Proposed answer: yes.
- The user closes the tab mid-upload. The meeting is not created and the recording is lost; the `beforeunload` warning is the only guard at MVP.
- A long meeting (over 1 hour) makes large files and slow processing. The upload size limit is 500 MB and processing runs one meeting at a time.
- Someone else talks into the user's microphone (for example a colleague in the same room). Their lines are labelled "Me", because only the tab audio is split into speakers.
- The user records without headphones, so the microphone picks up the call. Echo cancellation reduces it, but some remote speech may still appear as duplicate "Me" lines. This is a known MVP limitation.
- The server restarts while a meeting is processing. On startup, meetings stuck in "processing" are re-queued.
- The transcription (Whisper) model download fails on first use (offline). The meeting is marked "Failed" with a message explaining that the models must be downloaded, and the user can retry. If only the speaker-detection model fails to download or load, the meeting still reaches "Ready", with the tab lines labelled "Others".

## Questions for the team

1. Should the Whisper model size be configurable? Proposed answer: yes, via an optional `WHISPER_MODEL` env var, defaulting to a small multilingual model.
2. Should the extractive fallback attempt to assign action-item owners? Proposed answer: only when the sentence starts with a first-person commitment ("I'll…", "Ja ću…"), assigning it to that line's speaker.
