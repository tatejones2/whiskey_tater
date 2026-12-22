export default function ViewToggle({ view, onChange }) {
  return (
    <div className="view-toggle" role="group" aria-label="View mode">
      <span className={`view-toggle__puck is-${view}`} aria-hidden="true" />
      <button type="button" aria-pressed={view === 'grid'} onClick={() => onChange('grid')} title="Grid view">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          {[4, 13].map((x) => [4, 13].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="7" height="7" rx="2" fill="currentColor" />))}
        </svg>
        <span className="sr-only">Grid</span>
      </button>
      <button type="button" aria-pressed={view === 'list'} onClick={() => onChange('list')} title="List view">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          {[5, 11, 17].map((y) => (
            <rect key={y} x="4" y={y} width="16" height="3" rx="1.5" fill="currentColor" />
          ))}
        </svg>
        <span className="sr-only">List</span>
      </button>
    </div>
  );
}
