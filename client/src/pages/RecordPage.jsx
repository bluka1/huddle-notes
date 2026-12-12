// /record: the in-browser recorder. There is no file upload anywhere.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate, useOutletContext } from 'react-router-dom';
import { useApi } from '../api/client.js';
import { useRecorder, isChromeLike, NO_TAB_AUDIO_WARNING } from '../recorder/useRecorder.js';
import { formatDuration } from '../lib/format.js';
import LeavePrompt from '../components/LeavePrompt.jsx';

const FALLBACK_LANGUAGES = [{ code: 'auto', name: 'Auto-detect' }];

export default function RecordPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('auto');
  const [languages, setLanguages] = useState(FALLBACK_LANGUAGES);
  const [langError, setLangError] = useState(null);
  const chrome = isChromeLike();

  useEffect(() => {
    api.languages().then(setLanguages).catch((err) => setLangError(err.message));
  }, [api]);

  // The recorder reads the latest form values when it stops.
  const settings = useRef({ title, language });
  settings.current = { title, language };
  const getSettings = useCallback(() => settings.current, []);
  // Set when leaving is allowed (upload finished, or the user chose to discard).
  const allowLeave = useRef(false);
  const onUploaded = useCallback((meeting) => {
    allowLeave.current = true;
    navigate(`/meetings/${meeting.id}`);
  }, [navigate]);

  const rec = useRecorder({ upload: api.createMeeting, getSettings, onUploaded });
  const busy = rec.phase !== 'idle';

  // Block in-app navigation (links, back/forward) while a recording would be lost.
  const active = useRef(false);
  active.current = rec.active;
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    active.current && !allowLeave.current && currentLocation.pathname !== nextLocation.pathname);

  // "Log out" asks the same question (it is routed through the layout's guard).
  const { registerLeaveGuard } = useOutletContext();
  const [pendingAction, setPendingAction] = useState(null);
  useEffect(() => {
    registerLeaveGuard(rec.active ? (action) => setPendingAction(() => action) : null);
    return () => registerLeaveGuard(null);
  }, [rec.active, registerLeaveGuard]);

  const showPrompt = blocker.state === 'blocked' || pendingAction !== null;
  function keepRecording() {
    if (blocker.state === 'blocked') blocker.reset();
    setPendingAction(null);
  }
  function discardAndLeave() {
    allowLeave.current = true;
    rec.discard();
    if (blocker.state === 'blocked') blocker.proceed();
    if (pendingAction) {
      const action = pendingAction;
      setPendingAction(null);
      action();
    }
  }

  return (
    <div className="card recorder">
      {showPrompt && <LeavePrompt onKeep={keepRecording} onDiscard={discardAndLeave} />}
      <h1>New recording</h1>

      <div className="field">
        <label htmlFor="title">Meeting title</label>
        <input id="title" name="title" placeholder="Optional" value={title} disabled={busy}
          onChange={(e) => setTitle(e.target.value)} data-testid="title-input" />
      </div>

      <div className="field">
        <label htmlFor="language">Meeting language</label>
        <select id="language" name="language" value={language} disabled={busy}
          onChange={(e) => setLanguage(e.target.value)} data-testid="language-select">
          {languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
        </select>
        {langError && <p className="error small">{langError}</p>}
      </div>

      <p className="note">You are responsible for getting consent from everyone you record</p>
      <p className="hint">Use headphones for best speaker labels</p>

      {!chrome && <p className="error" role="alert">Recording requires Google Chrome</p>}
      {rec.error && <p className="error" role="alert">{rec.error}</p>}

      {rec.phase === 'idle' && (
        <button type="button" className="btn primary" onClick={rec.start} disabled={!chrome}
          data-testid="start-recording-button">Start recording</button>
      )}

      {rec.phase === 'no-tab-audio' && (
        <div className="warning" role="alert">
          <p>{NO_TAB_AUDIO_WARNING}</p>
          <div className="row">
            <button type="button" className="btn primary" onClick={rec.continueMicOnly}>Continue with mic only</button>
            <button type="button" className="btn" onClick={rec.cancel}>Cancel</button>
          </div>
        </div>
      )}

      {rec.phase === 'recording' && (
        <div className="recording-panel">
          <div className="row">
            <span className="rec-dot" aria-hidden="true" />
            <strong className="rec-label">Recording</strong>
            <span className="timer" data-testid="recording-timer">{formatDuration(rec.elapsed)}</span>
          </div>
          <div className="row">
            <span className="indicator on">Microphone</span>
            <span className={`indicator ${rec.hasTab ? 'on' : 'off'}`}>Meeting tab</span>
          </div>
          <button type="button" className="btn danger" onClick={rec.finish}
            data-testid="stop-recording-button">Stop recording</button>
        </div>
      )}

      {rec.phase === 'uploading' && <p className="loading">Uploading…</p>}

      {rec.phase === 'upload-failed' && (
        <button type="button" className="btn primary" onClick={rec.retryUpload}>Try upload again</button>
      )}
    </div>
  );
}
