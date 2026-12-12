// Summary, action items, audio players and transcript for a ready meeting.
import { formatDuration, resolvePlaceholders } from '../lib/format.js';

export function AudioPlayers({ meeting, audioUrl }) {
  const tracks = [
    { track: 'mic', label: 'Your microphone' },
    { track: 'tab', label: 'Meeting audio' },
  ].filter((t) => meeting.audio?.[t.track]);
  if (tracks.length === 0) return null;
  return (
    <section className="card">
      {tracks.map((t) => (
        <div key={t.track} className="player">
          <p className="player-label">{t.label}</p>
          <audio controls preload="none" src={audioUrl(meeting.id, t.track)} data-testid={`audio-${t.track}`} />
        </div>
      ))}
    </section>
  );
}

export function Summary({ meeting }) {
  const source = meeting.notes_source === 'ai'
    ? `Notes by AI (${meeting.notes_model || 'unknown model'})`
    : meeting.notes_source === 'fallback' ? 'Basic notes (no AI key)' : null;
  return (
    <section className="card">
      <div className="section-head">
        <h2>Summary</h2>
        {source && <span className="muted small" data-testid="notes-source">{source}</span>}
      </div>
      <p data-testid="summary">{resolvePlaceholders(meeting.summary, meeting.speakers)}</p>
    </section>
  );
}

export function ActionItems({ meeting }) {
  const items = meeting.action_items || [];
  return (
    <section className="card">
      <h2>Action items</h2>
      {items.length === 0 ? (
        <p className="muted">No action items found</p>
      ) : (
        <ul className="action-items" data-testid="action-items">
          {items.map((a) => (
            <li key={a.id}>
              {resolvePlaceholders(a.text, meeting.speakers)}
              {a.owner_name && <span className="owner"> — {a.owner_name}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Transcript({ meeting }) {
  const segments = meeting.segments || [];
  return (
    <section className="card">
      <h2>Transcript</h2>
      {segments.length === 0 ? (
        <p className="muted">No speech detected.</p>
      ) : (
        <ol className="transcript" data-testid="transcript">
          {segments.map((s) => (
            <li key={s.id} className="segment">
              <span className="ts">{formatDuration(s.start)}</span>
              <span className={`speaker ${s.track}`}>{s.speaker_name}</span>
              <span className="text">{s.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
