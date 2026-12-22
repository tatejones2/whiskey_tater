import { useCountUp } from '../hooks/useCountUp.js';
import { averageScore } from '../utils/score.js';

function Stat({ value, label, active, onClick, decimals = 0, accent }) {
  const v = useCountUp(value ?? 0, { duration: 1100 });
  return (
    <li>
      <button
        type="button"
        className={`summary-stat ${active ? 'is-active' : ''}`}
        onClick={onClick}
        aria-pressed={active}
        style={accent ? { '--accent': accent } : undefined}
      >
        <span className="summary-stat__num num">{value == null ? '—' : v.toFixed(decimals)}</span>
        <span className="summary-stat__label">{label}</span>
      </button>
    </li>
  );
}

export default function SummaryStrip({ bottles, filters, setFilters }) {
  const count = (s) => bottles.filter((b) => b.status === s).length;
  const avg = averageScore(bottles);
  const only = (s) => filters.statuses.length === 1 && filters.statuses[0] === s;
  const toggleStatus = (s) => setFilters({ statuses: only(s) ? [] : [s] });

  return (
    <ul className="summary-strip" aria-label="Collection summary">
      <Stat
        value={bottles.length}
        label="Bottles"
        active={filters.statuses.length === 0 && filters.includeUnrated && !filters.score}
        onClick={() => setFilters({ statuses: [], includeUnrated: true, score: null })}
      />
      <Stat value={count('Sealed')} label="Sealed" active={only('Sealed')} onClick={() => toggleStatus('Sealed')} accent="var(--teal)" />
      <Stat value={count('Open')} label="Open" active={only('Open')} onClick={() => toggleStatus('Open')} accent="var(--avocado)" />
      <Stat value={count('Empty')} label="Empty" active={only('Empty')} onClick={() => toggleStatus('Empty')} accent="var(--muted)" />
      <Stat
        value={avg}
        decimals={1}
        label="Avg score"
        accent="var(--mustard)"
        active={!filters.includeUnrated}
        onClick={() => setFilters({ includeUnrated: !filters.includeUnrated })}
      />
    </ul>
  );
}
