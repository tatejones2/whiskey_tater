import { WHISKEY_TYPES } from '../config.js';
import { isBlank } from './format.js';

const typeIndex = (t) => {
  const i = WHISKEY_TYPES.indexOf(t);
  return i === -1 ? WHISKEY_TYPES.length : i;
};

/** Fill level for sorting: sealed bottles are full, empties are 0. */
export const effectiveFill = (b) => {
  if (b.status === 'Sealed') return 100;
  if (b.status === 'Empty') return 0;
  return isBlank(b.fillLevel) ? null : Number(b.fillLevel);
};

/**
 * Every sort option. `get` returns the value to compare (blank = goes last).
 * `defaultDir` is the direction used when a user picks the field.
 */
export const SORT_FIELDS = {
  score: { label: 'Score', get: (b) => b.score, kind: 'number', defaultDir: 'desc' },
  name: { label: 'Name', get: (b) => b.name, kind: 'string', defaultDir: 'asc' },
  distillery: { label: 'Distillery', get: (b) => b.distillery, kind: 'string', defaultDir: 'asc' },
  type: { label: 'Type', get: (b) => (b.type ? typeIndex(b.type) : null), kind: 'number', defaultDir: 'asc' },
  proof: { label: 'Proof', get: (b) => b.proof, kind: 'number', defaultDir: 'desc' },
  age: { label: 'Age', get: (b) => b.age, kind: 'number', defaultDir: 'desc' },
  price: { label: 'Price', get: (b) => b.price, kind: 'number', defaultDir: 'desc' },
  purchaseDate: { label: 'Purchase date', get: (b) => b.purchaseDate, kind: 'string', defaultDir: 'desc' },
  dateOpened: { label: 'Date opened', get: (b) => b.dateOpened, kind: 'string', defaultDir: 'desc' },
  dateAdded: { label: 'Recently added', get: (b) => b.dateAdded, kind: 'string', defaultDir: 'desc' },
  fillLevel: { label: 'Fill level', get: effectiveFill, kind: 'number', defaultDir: 'desc' },
};

/** Own fields only, so a hand-typed `?sort=constructor` isn't mistaken for one. */
export const isSortField = (key) => Object.hasOwn(SORT_FIELDS, String(key));

export const SORT_OPTIONS = Object.entries(SORT_FIELDS).map(([value, f]) => ({
  value,
  label: f.label,
}));

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function compareRaw(a, b, kind) {
  if (kind === 'number') return Number(a) - Number(b);
  return collator.compare(String(a), String(b));
}

/**
 * Returns a comparator for the given field and direction.
 * Blank values (null / undefined / '' / NaN) ALWAYS sort last, whatever the direction.
 * Ties fall back to name A→Z so ordering is stable and predictable.
 */
export function makeComparator(key, dir = 'desc') {
  const field = isSortField(key) ? SORT_FIELDS[key] : SORT_FIELDS.score;
  const mult = dir === 'asc' ? 1 : -1;
  return (x, y) => {
    const a = field.get(x);
    const b = field.get(y);
    const aBlank = isBlank(a);
    const bBlank = isBlank(b);
    let c = 0;
    if (aBlank && !bBlank) return 1;
    if (!aBlank && bBlank) return -1;
    if (!aBlank && !bBlank) c = compareRaw(a, b, field.kind) * mult;
    if (c !== 0) return c;
    return collator.compare(x.name || '', y.name || '');
  };
}

export function sortBottles(bottles, key, dir) {
  return [...bottles].sort(makeComparator(key, dir));
}
