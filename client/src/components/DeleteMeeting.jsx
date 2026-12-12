import { useState } from 'react';

// "Delete meeting" with an inline "Yes, delete" confirmation.
export default function DeleteMeeting({ onDelete }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

  async function handleConfirm() {
    setError(null);
    try {
      await onDelete();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="row">
      {!confirming ? (
        <button type="button" className="btn danger-outline" onClick={() => setConfirming(true)}
          data-testid="delete-meeting-button">Delete meeting</button>
      ) : (
        <>
          <span>Delete this meeting and its audio?</span>
          <button type="button" className="btn danger" onClick={handleConfirm}
            data-testid="confirm-delete-button">Yes, delete</button>
          <button type="button" className="btn" onClick={() => setConfirming(false)}>Cancel</button>
        </>
      )}
      {error && <p className="error small" role="alert">{error}</p>}
    </div>
  );
}
