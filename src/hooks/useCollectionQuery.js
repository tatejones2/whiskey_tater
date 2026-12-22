import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DEFAULT_VIEW, LAST_QUERY_KEY, VIEW_KEY } from '../config.js';
import { DEFAULT_FILTERS, filterBottles, rangeBounds } from '../utils/filter.js';
import { buildQuery, parseQuery } from '../utils/query.js';
import { isSortField, SORT_FIELDS, sortBottles } from '../utils/sort.js';

const storedView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : DEFAULT_VIEW;
  } catch {
    return DEFAULT_VIEW;
  }
};

/**
 * Search + filter + sort state, stored in the URL query string so views can be
 * bookmarked and survive refresh / Back.
 */
export function useCollectionQuery(bottles) {
  const [params, setParams] = useSearchParams();
  const key = params.toString();

  const parsed = useMemo(() => parseQuery(new URLSearchParams(key)), [key]);
  const { filters, sort, dir } = parsed;
  const view = parsed.view || storedView();

  // Remember the last collection URL so "Back to collection" restores it.
  useEffect(() => {
    try {
      sessionStorage.setItem(LAST_QUERY_KEY, key ? `?${key}` : '');
    } catch {
      /* ignore */
    }
  }, [key]);

  const write = useCallback(
    (next) => {
      const merged = { filters, sort, dir, view: parsed.view, ...next };
      setParams(buildQuery(merged), { replace: true });
    },
    [filters, sort, dir, parsed.view, setParams]
  );

  const setFilters = useCallback((patch) => write({ filters: { ...filters, ...patch } }), [filters, write]);
  const setFilter = useCallback((k, v) => setFilters({ [k]: v }), [setFilters]);
  const toggleInList = useCallback(
    (k, v) => {
      const list = filters[k];
      setFilter(k, list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
    },
    [filters, setFilter]
  );
  const clearFilters = useCallback(() => write({ filters: { ...DEFAULT_FILTERS } }), [write]);

  const setSort = useCallback(
    (s, d) => write({ sort: s, dir: d || (isSortField(s) ? SORT_FIELDS[s].defaultDir : 'desc') }),
    [write]
  );
  /** Column-header behaviour: same column flips direction, new column uses its default. */
  const sortBy = useCallback(
    (s) => (s === sort ? write({ dir: dir === 'asc' ? 'desc' : 'asc' }) : setSort(s)),
    [sort, dir, write, setSort]
  );
  const toggleDir = useCallback(() => write({ dir: dir === 'asc' ? 'desc' : 'asc' }), [dir, write]);
  const setView = useCallback(
    (v) => {
      try {
        localStorage.setItem(VIEW_KEY, v);
      } catch {
        /* ignore */
      }
      write({ view: v });
    },
    [write]
  );

  const results = useMemo(() => sortBottles(filterBottles(bottles, filters), sort, dir), [bottles, filters, sort, dir]);

  const bounds = useMemo(
    () => ({
      score: [0, 100],
      proof: rangeBounds(bottles, 'proof', 1),
      price: rangeBounds(bottles, 'price', 5),
    }),
    [bottles]
  );

  return {
    filters,
    sort,
    dir,
    view,
    results,
    bounds,
    setFilter,
    setFilters,
    toggleInList,
    clearFilters,
    setSort,
    sortBy,
    toggleDir,
    setView,
  };
}

export function lastCollectionPath() {
  try {
    return `/${sessionStorage.getItem(LAST_QUERY_KEY) || ''}`;
  } catch {
    return '/';
  }
}
