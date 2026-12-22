import { DEFAULT_SORT, DEFAULT_SORT_DIR } from '../config.js';
import { DEFAULT_FILTERS } from './filter.js';
import { isSortField, SORT_FIELDS } from './sort.js';

// URL param names ↔ filter keys for the multi-selects. Repeated params, e.g. ?type=Bourbon&type=Rye
const LIST_PARAMS = {
  types: 'type',
  statuses: 'status',
  distilleries: 'dist',
  mashBills: 'mash',
  subtypes: 'sub',
  tags: 'tag',
};
const RANGE_PARAMS = { score: 'score', proof: 'proof', price: 'price' };

function parseRange(str) {
  if (!str) return null;
  const m = /^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/.exec(str);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = Number(m[2]);
  return lo <= hi ? [lo, hi] : [hi, lo];
}

/** URLSearchParams → { filters, sort, dir, view } */
export function parseQuery(params) {
  const filters = { ...DEFAULT_FILTERS };
  filters.q = params.get('q') || '';
  for (const [key, p] of Object.entries(LIST_PARAMS)) filters[key] = params.getAll(p).filter(Boolean);
  for (const [key, p] of Object.entries(RANGE_PARAMS)) filters[key] = parseRange(params.get(p));
  filters.includeUnrated = params.get('unrated') !== '0';
  filters.favorites = params.get('fav') === '1';
  filters.rebuy = params.get('rebuy') === '1';

  const sortParam = params.get('sort');
  const sort = isSortField(sortParam) ? sortParam : DEFAULT_SORT;
  const dirParam = params.get('dir');
  const dir = dirParam === 'asc' || dirParam === 'desc' ? dirParam : sortParam ? SORT_FIELDS[sort].defaultDir : DEFAULT_SORT_DIR;
  const view = params.get('view') === 'list' ? 'list' : params.get('view') === 'grid' ? 'grid' : null;
  return { filters, sort, dir, view };
}

/** { filters, sort, dir, view } → URLSearchParams (defaults omitted to keep URLs short) */
export function buildQuery({ filters, sort, dir, view }) {
  const p = new URLSearchParams();
  const f = { ...DEFAULT_FILTERS, ...filters };
  if (f.q) p.set('q', f.q);
  for (const [key, name] of Object.entries(LIST_PARAMS)) f[key].forEach((v) => p.append(name, v));
  for (const [key, name] of Object.entries(RANGE_PARAMS)) if (f[key]) p.set(name, `${f[key][0]}-${f[key][1]}`);
  if (!f.includeUnrated) p.set('unrated', '0');
  if (f.favorites) p.set('fav', '1');
  if (f.rebuy) p.set('rebuy', '1');
  if (sort && sort !== DEFAULT_SORT) p.set('sort', sort);
  if (dir && !(dir === DEFAULT_SORT_DIR && (!sort || sort === DEFAULT_SORT))) p.set('dir', dir);
  if (view) p.set('view', view);
  return p;
}
