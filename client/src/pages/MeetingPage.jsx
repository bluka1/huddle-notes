// /meetings/:id: one meeting. Polls every 3 seconds while it is processing.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';
import TitleEditor from '../components/TitleEditor.jsx';
import SpeakersPanel from '../components/SpeakersPanel.jsx';
import RetryPanel from '../components/RetryPanel.jsx';
import DeleteMeeting from '../components/DeleteMeeting.jsx';
import { AudioPlayers, Summary, ActionItems, Transcript } from '../components/MeetingNotes.jsx';
import { formatDate, formatDuration } from '../lib/format.js';

const POLL_MS = 3000;

export default function MeetingPage() {
  const { id } = useParams();
  const api = useApi();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    return api.getMeeting(id)
      .then((m) => { setMeeting(m); setError(null); })
      .catch((err) => {
        if (err.status === 404) setNotFound(true);
        else setError(err.message);
      });
  }, [api, id]);

  useEffect(() => {
    setMeeting(null);
    setNotFound(false);
    load();
  }, [load]);

  // Poll while processing; the timer is cleared on unmount or status change.
  const status = meeting?.status;
  useEffect(() => {
    if (status !== 'processing') return undefined;
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [status, load]);

  if (notFound) {
    return (
      <div className="card empty">
        <h1>Meeting not found</h1>
        <Link to="/meetings" className="btn">Back to meetings</Link>
      </div>
    );
  }
  if (!meeting) return error ? <p className="error" role="alert">{error}</p> : <p className="loading">Loading meeting…</p>;

  const renameTitle = async (title) => setMeeting(await api.renameMeeting(id, title));
  const renameSpeaker = async (key, name) => setMeeting(await api.renameSpeaker(id, key, name));
  const retry = async (language) => setMeeting(await api.retryMeeting(id, language));
  const remove = async () => {
    await api.deleteMeeting(id);
    navigate('/meetings', { replace: true });
  };

  return (
    <div className="meeting">
      <Link to="/meetings" className="muted small">← Back to meetings</Link>
      <TitleEditor key={meeting.title} title={meeting.title} onSave={renameTitle} />
      <div className="meta row">
        <StatusBadge status={meeting.status} />
        <span className="muted">{formatDate(meeting.created_at)}</span>
        <span className="muted">{formatDuration(meeting.duration_seconds)}</span>
        {meeting.language_name && <span className="muted" data-testid="meeting-language">{meeting.language_name}</span>}
      </div>
      {error && <p className="error small">{error}</p>}

      {meeting.status === 'processing' && (
        <section className="card">
          <p>Transcribing and writing notes. This can take a few minutes.</p>
        </section>
      )}

      {meeting.status === 'failed' && <RetryPanel meeting={meeting} onRetry={retry} />}

      <AudioPlayers meeting={meeting} audioUrl={api.audioUrl} />

      {meeting.status === 'ready' && (
        <>
          <Summary meeting={meeting} />
          <ActionItems meeting={meeting} />
          <SpeakersPanel speakers={meeting.speakers || []} onRename={renameSpeaker} />
          <Transcript meeting={meeting} />
        </>
      )}

      <DeleteMeeting onDelete={remove} />
    </div>
  );
}
