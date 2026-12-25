import { activeFilterCount } from '../utils/filter.js';
import SearchBox from './SearchBox.jsx';
import SortControl from './SortControl.jsx';
import ViewToggle from './ViewToggle.jsx';

export default function Toolbar({ query, onOpenFilters }) {
  const n = activeFilterCount(query.filters);
  return (
    <div className="toolbar">
      <SearchBox value={query.filters.q} onChange={(q) => query.setFilter('q', q)} />
      <div className="toolbar__controls">
        <SortControl sort={query.sort} dir={query.dir} onSort={(s) => query.setSort(s)} onToggleDir={query.toggleDir} />
        <button type="button" className={`btn btn-secondary filters-btn ${n ? 'has-count' : ''}`} onClick={onOpenFilters} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <span className="filters-btn__label">Filters</span>
          {n > 0 && (
            <span className="count-dot num" aria-label={`${n} active`}>
              {n}
            </span>
          )}
        </button>
        <ViewToggle view={query.view} onChange={query.setView} />
      </div>
    </div>
  );
}
