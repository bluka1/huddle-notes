const LABELS = { processing: 'Processing', ready: 'Ready', failed: 'Failed' };

export default function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`} data-testid="status-badge">
      {LABELS[status] || status}
    </span>
  );
}
