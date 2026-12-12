// In-page confirmation shown when the user tries to leave during a recording.
export default function LeavePrompt({ onKeep, onDiscard }) {
  return (
    <div className="modal-backdrop">
      <div className="modal card" role="alertdialog" aria-modal="true" aria-labelledby="leave-title"
        data-testid="leave-dialog">
        <h2 id="leave-title">Leave and discard this recording?</h2>
        <p className="muted small">The audio recorded so far will be lost.</p>
        <div className="row">
          <button type="button" className="btn primary" onClick={onKeep} autoFocus
            data-testid="keep-recording-button">Keep recording</button>
          <button type="button" className="btn danger" onClick={onDiscard}
            data-testid="discard-and-leave-button">Discard and leave</button>
        </div>
      </div>
    </div>
  );
}
