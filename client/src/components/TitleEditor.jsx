import { useState } from 'react';

// Meeting title with "Edit title" -> input + "Save".
export default function TitleEditor({ title, onSave }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      await onSave(value.trim());
      setEditing(false);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!editing) {
    return (
      <div className="title-row">
        <h1 data-testid="meeting-title">{title}</h1>
        <button type="button" className="btn small" onClick={() => { setValue(title); setEditing(true); }}
          data-testid="edit-title-button">Edit title</button>
      </div>
    );
  }

  return (
    <form className="title-row" onSubmit={handleSubmit}>
      <label htmlFor="meeting-title-input" className="sr-only">Title</label>
      <input id="meeting-title-input" name="title" value={value} autoFocus
        onChange={(e) => setValue(e.target.value)} data-testid="title-input" />
      <button type="submit" className="btn primary small" data-testid="save-title">Save</button>
      <button type="button" className="btn small" onClick={() => setEditing(false)}>Cancel</button>
      {error && <p className="error small" role="alert">{error}</p>}
    </form>
  );
}
