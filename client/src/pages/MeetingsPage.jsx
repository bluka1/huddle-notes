// /meetings: the user's meetings, newest first (the server orders them).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../api/client.js';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDate, formatDuration } from '../lib/format.js';

export default function MeetingsPage() {
  const api = useApi();
  const [meetings, setMeetings] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.listMeetings().then(setMeetings).catch((err) => setError(err.message));
  }, [api]);

  const newButton = (
    <Link to="/record" className="btn primary" data-testid="new-recording-button">New recording</Link>
  );

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!meetings) return <p className="loading">Loading meetings…</p>;

  if (meetings.length === 0) {
    return (
      <div className="card empty">
        <h1>No meetings yet</h1>
        <p className="muted">Record a meeting you join in a Chrome tab to get a transcript and notes.</p>
        {newButton}
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <h1>Meetings</h1>
        {newButton}
      </div>
      <ul className="meeting-list" data-testid="meeting-list">
        {meetings.map((m) => (
          <li key={m.id}>
            <Link to={`/meetings/${m.id}`} className="meeting-row" data-testid="meeting-row">
              <span className="meeting-title">{m.title}</span>
              <span className="muted">{formatDate(m.created_at)}</span>
              <span className="muted">{formatDuration(m.duration_seconds)}</span>
              <span className="muted">{m.language_name || '—'}</span>
              <StatusBadge status={m.status} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
