import { SORT_OPTIONS } from '../utils/sort.js';

export default function SortControl({ sort, dir, onSort, onToggleDir }) {
  return (
    <div className="sort-control">
      <label htmlFor="sort-select" className="sort-control__label">
        Sort by
      </label>
      <div className="select-wrap">
        <select id="sort-select" value={sort} onChange={(e) => onSort(e.target.value)}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className={`dir-btn is-${dir}`}
        onClick={onToggleDir}
        aria-label={dir === 'asc' ? 'Ascending order — switch to descending' : 'Descending order — switch to ascending'}
        title={dir === 'asc' ? 'Ascending' : 'Descending'}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M12 4v16M6 14l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
