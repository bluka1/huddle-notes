import { useState } from 'react';

function PencilIcon() {
  return (
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
      <path d="M12.1 1.3a1 1 0 0 1 1.4 0l1.2 1.2a1 1 0 0 1 0 1.4L5.5 13.1 2 14l.9-3.5 9.2-9.2z" />
    </svg>
  );
}

function SpeakerRow({ speaker, onRename }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(speaker.name);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const name = value.trim();
    if (!name) {
      setEditing(false); // an empty name leaves the speaker unchanged
      return;
    }
    try {
      await onRename(speaker.key, name);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    }
  }

  if (editing) {
    const inputId = `speaker-${speaker.key}`;
    return (
      <li>
        <form className="row" onSubmit={handleSubmit}>
          <label htmlFor={inputId} className="sr-only">Name for {speaker.name}</label>
          <input id={inputId} name="name" value={value} autoFocus maxLength={60}
            onChange={(e) => setValue(e.target.value)} data-testid={`speaker-input-${speaker.key}`} />
          <button type="submit" className="btn primary small" data-testid={`save-speaker-${speaker.key}`}>Save</button>
          <button type="button" className="btn small" onClick={() => setEditing(false)}>Cancel</button>
        </form>
        {error && <p className="error small" role="alert">{error}</p>}
      </li>
    );
  }

  return (
    <li className="row">
      <span className="speaker-name">{speaker.name}</span>
      <button type="button" className="btn small" data-testid={`rename-speaker-${speaker.key}`}
        onClick={() => { setValue(speaker.name); setError(null); setEditing(true); }}>
        <PencilIcon /> Rename {speaker.name}
      </button>
    </li>
  );
}

export default function SpeakersPanel({ speakers, onRename }) {
  // "Me" first when present; the rest keep the server's order.
  const ordered = [...speakers.filter((s) => s.key === 'ME'), ...speakers.filter((s) => s.key !== 'ME')];
  return (
    <section className="card">
      <h2>Speakers</h2>
      {ordered.length === 0 ? (
        <p className="muted">No speakers.</p>
      ) : (
        <ul className="plain-list">
          {ordered.map((s) => <SpeakerRow key={`${s.key}:${s.name}`} speaker={s} onRename={onRename} />)}
        </ul>
      )}
    </section>
  );
}
