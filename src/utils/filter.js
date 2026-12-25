import { distilleryKey } from './distillery.js';
import { isBlank } from './format.js';

/**
 * Filter state shape. Arrays are multi-selects (OR within a group, AND across groups).
 * Ranges are `null` when inactive or `[min, max]` when active.
 */
export const DEFAULT_FILTERS = Object.freeze({
  q: '',
  types: [],
  statuses: [],
  distilleries: [],
  mashBills: [],
  subtypes: [],
  tags: [],
  score: null,
  includeUnrated: true,
  proof: null,
  price: null,
  favorites: false,
  rebuy: false,
});

/** Mash bill only makes sense for bourbon. */
export const mashBillApplies = (filters) =>
  filters.types.length === 0 || filters.types.includes('Bourbon');

const SEARCH_FIELDS = ['name', 'distillery', 'brand', 'subtype', 'type', 'notes', 'nose', 'palate', 'finish', 'origin'];

/**
 * Text as search compares it: lower case, accents dropped, apostrophes removed
 * ("Maker’s" → "makers"), other punctuation turned into spaces ("Brown-Forman" → "brown forman").
 */
export function searchText(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Case- and punctuation-insensitive search. Every word must appear somewhere in the bottle. */
export function matchesSearch(bottle, q) {
  const terms = searchText(q).split(' ').filter(Boolean);
  if (!terms.length) return true;
  const hay = searchText([...SEARCH_FIELDS.map((f) => bottle[f]), ...(bottle.tags || [])].filter(Boolean).join(' '));
  return terms.every((t) => hay.includes(t));
}

export function inRange(value, range) {
  if (!range) return true;
  if (isBlank(value)) return false;
  const n = Number(value);
  return n >= range[0] && n <= range[1];
}

const anyOf = (selected, value) => selected.length === 0 || selected.includes(value);

/** Each predicate is exported so tests (and facet counts) can use them individually. */
export const PREDICATES = {
  q: (b, f) => matchesSearch(b, f.q),
  types: (b, f) => anyOf(f.types, b.type),
  statuses: (b, f) => anyOf(f.statuses, b.status),
  // "Brown-Forman" also matches "Brown-Forman Distillery" (see distillery.js).
  distilleries: (b, f) => f.distilleries.length === 0 || f.distilleries.some((d) => distilleryKey(d) === distilleryKey(b.distillery)),
  mashBills: (b, f) => {
    if (!f.mashBills.length || !mashBillApplies(f)) return true;
    if (b.type === 'Bourbon') return f.mashBills.includes(b.mashBill || 'Unknown');
    // Non-bourbon passes only when the user explicitly asked for its type too.
    return f.types.length > 0;
  },
  subtypes: (b, f) => anyOf(f.subtypes, b.subtype),
  tags: (b, f) => f.tags.length === 0 || (b.tags || []).some((t) => f.tags.includes(t)),
  score: (b, f) => {
    if (isBlank(b.score)) return f.includeUnrated;
    return inRange(b.score, f.score);
  },
  proof: (b, f) => inRange(b.proof, f.proof),
  price: (b, f) => inRange(b.price, f.price),
  favorites: (b, f) => !f.favorites || !!b.favorite,
  rebuy: (b, f) => !f.rebuy || !!b.wouldRebuy,
};

export function matchesFilters(bottle, filters, { skip } = {}) {
  for (const [key, pred] of Object.entries(PREDICATES)) {
    if (key === skip) continue;
    if (!pred(bottle, filters)) return false;
  }
  return true;
}

export function filterBottles(bottles, filters) {
  const f = { ...DEFAULT_FILTERS, ...filters };
  return bottles.filter((b) => matchesFilters(b, f));
}

/**
 * Count of bottles per option for a multi-select group, computed against every
 * OTHER active filter (so counts show what you'd get by toggling that option).
 */
export function facetCounts(bottles, filters, group, getValues) {
  const f = { ...DEFAULT_FILTERS, ...filters };
  const counts = new Map();
  for (const b of bottles) {
    if (!matchesFilters(b, f, { skip: group })) continue;
    for (const v of [].concat(getValues(b)).filter((x) => !isBlank(x))) {
      counts.set(v, (counts.get(v) || 0) + 1);
    }
  }
  return counts;
}

/** Unique sorted values for a field across the collection. */
export function uniqueValues(bottles, getValues) {
  const set = new Set();
  bottles.forEach((b) => [].concat(getValues(b)).forEach((v) => !isBlank(v) && set.add(v)));
  return [...set].sort((a, b) => String(a).localeCompare(String(b)));
}

/** Min / max of a numeric field, rounded outward to `step`. */
export function rangeBounds(bottles, field, step = 1) {
  const vals = bottles.map((b) => b[field]).filter((v) => !isBlank(v)).map(Number);
  if (!vals.length) return [0, 0];
  return [Math.floor(Math.min(...vals) / step) * step, Math.ceil(Math.max(...vals) / step) * step];
}

export function activeFilterCount(filters) {
  const f = { ...DEFAULT_FILTERS, ...filters };
  let n = 0;
  ['types', 'statuses', 'distilleries', 'mashBills', 'subtypes', 'tags'].forEach((k) => (n += f[k].length));
  if (f.score) n++;
  if (!f.includeUnrated) n++;
  if (f.proof) n++;
  if (f.price) n++;
  if (f.favorites) n++;
  if (f.rebuy) n++;
  return n;
}
