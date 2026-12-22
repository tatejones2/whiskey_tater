const COLORS = { Sealed: 'var(--teal)', Open: 'var(--avocado)', Empty: 'var(--muted)' };

export default function StatusPill({ status }) {
  return (
    <span className={`status-pill status-${String(status).toLowerCase()}`} style={{ '--pill': COLORS[status] || 'var(--muted)' }}>
      <span className="status-dot" aria-hidden="true" />
      {status}
    </span>
  );
}
