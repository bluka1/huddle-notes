# Huddle Notes — PRD

_Built with Sprint Zero. Reference: Circleback. Level: MVP._

## 1. Problem statement

People who spend their day in calls on Zoom, Google Meet and Microsoft Teams lose decisions and follow-ups because they cannot take notes and take part at the same time. Hosted notetakers solve this by sending a bot into the call or uploading the audio to someone else's cloud, which many people and companies are not comfortable with. Huddle Notes gives a single user the same outcome (a speaker-labelled transcript, a summary and action items) with recording and transcription that happen entirely on their own machine, working with any meeting held in a Chrome tab: Google Meet, or the Zoom or Teams web client. Desktop meeting apps are not supported.

## 2. Goals

- Enable a signed-in user to start recording a meeting held in a Chrome tab in under 3 clicks (Start → pick the meeting tab → Share).
- Enable a user to get a speaker-labelled transcript, a summary and action items for a 30-minute meeting without any API key, with the meeting visible in their list with a "processing" status the moment they stop recording.
- Produce notes in the same language the meeting was held in, for every language the recorder offers (including Croatian), whether detected automatically or chosen by the user. The app never guesses a language.
- Let a user reopen any past meeting and see the same transcript and notes, after logging out and back in.
- Keep 100% of audio and meeting data on the user's machine; the only optional outbound call is the transcript text sent to OpenRouter when the user has set a key.

## 3. Non-goals

Pulled from the scope excludes. This build will not include:

- A meeting bot joining calls, or any calendar integration.
- CRM sync, or Slack, Notion, Zapier or webhooks.
- Automatic emailing of notes.
- Video recording, live (during-the-meeting) transcription, or capturing what is shown on screen.
- A desktop or mobile app; this is a Chrome web app only.
- File upload or importing past recordings.
- Identifying real speaker names from voices. The user's own microphone is "Me", other participants are numbered, and the user renames them.
- Mixed languages within one meeting, or translation.
- Search across meetings, "Ask" Q&A, or note templates and custom insights.
- Comments, public links, team workspaces or sharing.
- Subscriptions and payments.
- SSO or OAuth. Email and password only.
- Notifying participants that they are being recorded. Consent is the user's responsibility.
- Cloud storage. Audio and data stay on the user's machine.

Also out of scope from the reference at this level: tagging, automations, retention settings, admin roles and usage dashboards.

## 4. Users & use cases

Marta is a product manager in Zagreb who runs a weekly sync with her team on Google Meet, in Croatian. She opens Huddle Notes in Chrome, clicks "Start recording", picks the Meet tab and allows her microphone. When the call ends she clicks Stop. A few minutes later the meeting shows as ready, with a Croatian summary, a list of action items and a transcript where her own lines are labelled "Me" and her two colleagues on the call are Speaker 1 and Speaker 2. She renames Speaker 1 to "Ivan" and Speaker 2 to "Petra", and the transcript and notes update.

Daniel is an account executive who takes customer calls on Zoom's web client. He does not have an OpenRouter key yet, so his notes come from the extractive fallback: a short summary built from the key sentences, and action items picked out of lines like "I'll send the proposal by Friday". He adds a key later, and his next meeting's notes are written by the LLM.

A founder demoing the product logs in with the demo account and sees three realistic past meetings already there: a customer discovery call, a hiring debrief and a Croatian sprint planning meeting. They open each one to show what the output looks like before recording a live meeting.

## 5. User stories

### Must-have

1. As a new user, I want to sign up with email and password so that I can access the product.
2. As a returning user, I want to log in so that I can see my own data.
3. As a signed-in user, I want my session to persist across reloads so that I don't have to log in every time.
4. As a signed-in user, I want to log out so that my session ends.
5. As a signed-in user, I want to start a recording by sharing a meeting tab and my microphone so that both sides of the conversation are captured.
6. As a user who is recording, I want to see that recording is in progress, with elapsed time, and stop it with one click so that I control exactly what is captured.
7. As a user who has stopped a recording, I want the meeting saved immediately with a "processing" status so that I know it was not lost while transcription runs.
8. As a user, I want my meeting transcribed locally in its own language, with each line labelled by speaker, so that I can read who said what.
9. As a user, I want notes with a summary and action items, written in the meeting's language, so that I don't have to write them myself.
10. As a user, I want to see a list of all my meetings, newest first, so that I can find a past meeting.
11. As a user, I want to reopen a past meeting and see its notes and transcript so that I can refer back to it.
12. As a user, I want to rename a speaker label (for example "Speaker 2" to "Ivan") so that the transcript and notes show real names.

### Should-have

13. As a user, I want to rename a meeting so that my list has meaningful titles.
14. As a user, I want to delete a meeting so that I can remove recordings I no longer need.
15. As a user, I want to play back the recorded audio from the meeting page so that I can check what was actually said.
16. As a user whose processing failed, I want to see a clear failed status and retry processing so that one error does not lose the meeting.
17. As a user, I want to see whether my notes came from the AI writer or the basic fallback so that I know what quality to expect.

### Nice-to-have

These are from the reference and out of scope for this build:

- Search across meetings, and natural-language Q&A over meetings.
- Live transcript during the meeting.
- Sharing notes with colleagues.
- Automations to Slack, Notion and CRMs.

## 6. Acceptance criteria

**1. Sign up.** Given I am on the signup page, when I enter a new email and a password of at least 8 characters and submit, then an account is created, I am signed in, and I land on my (empty) meetings list. Given the email is already registered, when I submit, then I see "An account with this email already exists" and stay on the page.

**2. Log in.** Given I have an account, when I enter my correct email and password, then I land on my meetings list and see only my own meetings. Given the password is wrong, when I submit, then I see "Invalid email or password".

**3. Session persistence.** Given I am signed in, when I reload the page or close and reopen the tab, then I am still signed in and on the same page. Given I am not signed in, when I visit a meetings URL directly, then I am redirected to the login page.

**4. Log out.** Given I am signed in, when I click "Log out", then I am returned to the login page, and going back to a meetings URL redirects me to login. Requests made with the old session's token are rejected, even if someone kept a copy of it. Logging out ends the session on all devices.

**5. Start recording.** Given I am signed in and using Chrome, when I click "Start recording", then Chrome asks me to choose a tab to share (with "share tab audio" available) and asks for microphone access. When I grant both, then recording begins and the microphone and tab audio are captured as two separate tracks. Given I share a tab without audio, then I see a warning that only my microphone will be captured and can choose to continue or cancel. Given I deny the microphone, then recording does not start and I see why. Given I am not using Chrome, then I see "Recording requires Google Chrome". Given I am on the recorder, then I can choose the meeting language ("Auto-detect" by default, or Croatian, English and the other supported languages) before starting, and the choice is saved with the meeting.

**6. Recording in progress.** Given a recording is in progress, then I see a recording indicator and an elapsed timer that counts up. When I click "Stop", or stop sharing from Chrome's own bar, then recording ends and both tracks are finalised.

**7. Saved immediately.** Given I have just stopped a recording, when the upload finishes, then I am taken to the new meeting's page and it also appears at the top of my list with the status "Processing". The audio is stored on my machine. Given I reload while it is processing, then the meeting is still there with the same status, and it moves to "Ready" without further action from me.

**8. Local transcription with speakers.** Given a meeting is processing, when transcription completes, then the transcript is shown as a list of timestamped lines, each with a speaker label, in the language I picked on the recorder, or detected automatically when I left it on "Auto-detect". Given automatic detection fails, then the meeting is marked failed with "Could not detect the meeting language. Choose the language and retry.", and I can pick the language and retry. The app never falls back to a guessed language. Lines from my microphone are always labelled "Me". Lines from the meeting tab are labelled "Speaker 1", "Speaker 2", … by separating the speakers in the tab audio only. No API key is needed. Given speaker separation on the tab audio fails, then all tab lines are labelled "Others" (my lines stay "Me"), and the meeting still becomes ready.

**9. Notes.** Given transcription is complete, then the meeting shows a summary (a short paragraph) and a list of action items (each with optional owner), written in the meeting's language. Given an OpenRouter key is configured, then the notes are written by the configured AI model. Given no key is configured, or the AI call fails, then notes are produced by the basic fallback and the meeting still becomes ready.

**10. Meetings list.** Given I am signed in, when I open the meetings list, then I see my meetings newest first, each with title, date, duration, detected language and status. I never see another user's meetings. Given I have no meetings, then I see an empty state with a "New recording" button.

**11. Reopen a meeting.** Given a ready meeting in my list, when I click it, then I see its title, date, summary, action items and full speaker-labelled transcript. When I log out, log back in and reopen it, then I see exactly the same content. Given I open another user's meeting URL, then I see "Meeting not found".

**12. Rename a speaker.** Given a ready meeting, when I rename "Speaker 2" to "Ivan", then every transcript line from that speaker shows "Ivan", the new name persists after reload, and the action item owners and summary show "Ivan" where they referred to that speaker.

## 7. Risks & assumptions

**Risks**

- **Model size and first-run download.** The Whisper (transformers.js) and sherpa-onnx diarization models are hundreds of MB and must be downloaded once from a public model host. Offline first-run fails. Mitigation: a setup/download step with progress in the server logs.
- **CPU speed.** Local transcription of a 30-minute meeting may take several minutes on a laptop. Processing must be asynchronous with status polling.
- **Native dependencies.** `sherpa-onnx-node` and audio decoding (ffmpeg via a bundled binary) are platform-specific; install can fail on some machines. Mitigation: if diarization cannot load, label the tab track "Others" (the mic is always "Me") rather than failing the meeting.
- **Chrome capture quirks.** Tab audio is only available when the user ticks "share tab audio" and picks a tab, not a window. Sharing the meeting tab may mute it locally unless audio is played back. Chrome requires a video track for tab sharing; it is kept open but never recorded, so only the tab's audio is saved.
- **Echo without headphones.** If the user plays the call through speakers, the microphone picks up other participants, and their words can also appear as "Me" lines. Mitigation: echo cancellation and noise suppression on the mic, and a "Use headphones for best speaker labels" hint. Remaining duplicates are a known MVP limitation.
- **Language detection.** Auto-detection can fail on short, quiet or noisy recordings. Mitigation: the user can choose the language up front, or choose it and retry after a failure.
- **OpenRouter.** Sends transcript text to a third party when the key is set; model availability and cost vary. Fallback keeps the loop working without it.
- **Data layer.** Local SQLite plus audio files on disk under the server folder; a single machine, a single process. Fine for the demo, not for multi-user hosting.

**Assumptions**

- [ASSUMPTION] Users record in Chrome desktop; other browsers are told to use Chrome.
- [ASSUMPTION] The language is set once per meeting (chosen on the recorder, or detected once), not per line, matching the "no mixed languages" exclude.
- [ASSUMPTION] Speaker labels are stored per meeting; renaming in one meeting does not affect others.
- [ASSUMPTION] The microphone track belongs to the user and is never split into speakers; anyone else talking into the same microphone is also labelled "Me".
- [ASSUMPTION] Seeded demo meetings have transcripts and notes but no audio file; audio playback is hidden for them.
- [ASSUMPTION] Product name "Huddle Notes" is a working title.

## 8. Open questions

- Should the Whisper model size (tiny / base / small) be configurable to trade accuracy for speed? Defaulting to a small multilingual model, configurable by environment variable.
- Should audio files be deleted after processing to save disk space? Defaulting to keeping them for playback.

## 9. Success metrics

- **Leading:** share of recordings that reach "Ready" without a failed status (target: 9 out of 10 in demo runs), and the time from Stop to Ready for a 10-minute meeting (target: under 3 minutes on a modern laptop).
- **Lagging:** number of meetings each user reopens after the day they were recorded (shows the notes are worth keeping), and share of meetings where the user renamed at least one speaker (shows they trust and use the transcript).
