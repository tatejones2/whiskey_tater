import { STORAGE_KEY } from '../config.js';
import { isBlank, makeId } from './format.js';
import { normalizeStatus, normalizeType, toISODate, toNumber, toTags } from './normalize.js';
import { cleanPours, poursAreClean } from './pour.js';

/*
 * Low-level access to the saved collection: reading, writing, checking records,
 * and setting damaged data aside so that nothing overwrites the only copy of it.
 * Only useCollection.jsx and ErrorBoundary.jsx should need this file.
 */

/** First slot for damaged data. More copies go to `….corrupt.2`, `….corrupt.3`, … */
export const CORRUPT_KEY = `${STORAGE_KEY}.corrupt`;
const corruptKey = (n) => (n === 1 ? CORRUPT_KEY : `${CORRUPT_KEY}.${n}`);

/** The raw stored string, or null if there is none (or storage is unavailable). */
export function readRaw(key = STORAGE_KEY) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns null on success, or a message to show the user. */
export function writeRaw(raw, key = STORAGE_KEY) {
  try {
    localStorage.setItem(key, raw);
    return null;
  } catch (err) {
    if (!/quota/i.test(err?.name || '') && err?.code !== 22) return 'Could not save to browser storage, so that change was not saved.';
    return `Browser storage is full, so that change was not saved. ${
      readRaw(CORRUPT_KEY) === null
        ? 'Try a smaller photo, or export your data.'
        : 'To free up space, download the damaged data and then discard it (see the notice at the top of the page).'
    }`;
  }
}

/** Returns null on success, or a message to show the user. */
export function removeRaw(key = STORAGE_KEY) {
  try {
    localStorage.removeItem(key);
    return null;
  } catch {
    return 'Could not change browser storage.';
  }
}

/** Every preserved copy of damaged data: [{ key, raw }] */
export function readCorruptCopies() {
  const copies = [];
  for (let n = 1; ; n++) {
    const raw = readRaw(corruptKey(n));
    if (raw === null) return copies;
    copies.push({ key: corruptKey(n), raw });
  }
}

/** Set damaged data aside without touching earlier copies. False if it couldn't be stored. */
function preserve(raw) {
  const copies = readCorruptCopies();
  if (copies.some((c) => c.raw === raw)) return true;
  return writeRaw(raw, corruptKey(copies.length + 1)) === null;
}

const TEXT_FIELDS = [
  'distillery', 'brand', 'type', 'subtype', 'mashBill', 'origin', 'purchaseDate', 'purchasedFrom', 'status',
  'dateOpened', 'nose', 'palate', 'finish', 'notes', 'imageUrl', 'dateAdded',
];
const NUMBER_FIELDS = ['proof', 'age', 'sizeMl', 'price', 'fillLevel', 'score'];

const isText = (v) => v === undefined || typeof v === 'string';
const isNumeric = (v) => isBlank(v) || (typeof v !== 'object' && Number.isFinite(Number(v)));

const DATE_FIELDS = ['purchaseDate', 'dateOpened', 'dateAdded'];

/** A missing value written as null is harmless: leave the field out rather than calling it damage. */
function withoutNulls(b) {
  const nulls = [...TEXT_FIELDS, 'tags', 'pours'].filter((k) => b[k] === null);
  if (!nulls.length) return b;
  const out = { ...b };
  nulls.forEach((k) => delete out[k]);
  return out;
}

/** A readable stand-in for a text field that isn't text, or undefined to leave the field out. */
function repairText(b, k) {
  if (k === 'type') return normalizeType(undefined);
  if (k === 'status') return normalizeStatus(undefined, toNumber(b.fillLevel));
  if (DATE_FIELDS.includes(k)) return toISODate(b[k]) || undefined;
  return typeof b[k] === 'object' ? undefined : String(b[k]);
}

/** Fix only the fields the app can't use. Returns the same object if there are none. */
function repairFields(b) {
  const fixes = {};
  if (typeof b.name !== 'string') fixes.name = String(b.name);
  for (const k of TEXT_FIELDS) if (!isText(b[k])) fixes[k] = repairText(b, k);
  for (const k of NUMBER_FIELDS) if (!isNumeric(b[k])) fixes[k] = toNumber(b[k]);
  if (b.tags !== undefined && !(Array.isArray(b.tags) && b.tags.every((t) => typeof t === 'string'))) {
    fixes.tags = Array.isArray(b.tags) ? toTags(b.tags.filter((t) => typeof t !== 'object')) : typeof b.tags === 'object' ? [] : toTags(b.tags);
  }
  if (b.pours !== undefined && !poursAreClean(b.pours)) fixes.pours = cleanPours(b.pours);
  return Object.keys(fixes).length ? { ...b, ...fixes } : b;
}

const storedId = (b) => (typeof b?.id === 'string' || typeof b?.id === 'number' ? String(b.id) : '');
const hasName = (b) => (typeof b.name === 'string' ? b.name.trim() !== '' : typeof b.name === 'number');

/**
 * Check stored records. Sound ones pass through untouched. Where one has a name,
 * only its unusable fields are repaired. The rest are dropped.
 */
function checkRecords(list) {
  const bottles = [];
  const ids = new Set();
  const reserved = new Set(list.map(storedId));
  let dropped = 0;
  let repaired = 0;
  for (const item of list) {
    if (!item || typeof item !== 'object' || Array.isArray(item) || !hasName(item)) {
      dropped++;
      continue;
    }
    const original = withoutNulls(item);
    let b = repairFields(original);
    let id = storedId(b);
    if (!id || ids.has(id)) id = makeId(b.name, b.dateAdded, [...ids, ...reserved]);
    if (id !== b.id) b = { ...b, id };
    if (b !== original) repaired++;
    ids.add(id);
    bottles.push(b);
  }
  return { bottles, dropped, repaired };
}

function parseList(raw) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Read the saved collection. Damaged data is set aside first.
 *
 *   raw        what was in storage (null if nothing)
 *   bottles    usable bottles, or null if there are none to use (nothing saved, or unreadable)
 *   damage     null, or { unreadable, dropped, repaired }
 *   blocked    true if damaged data could NOT be set aside, so saving would destroy it
 */
export function readCollection() {
  const raw = readRaw();
  if (!raw) return { raw, bottles: null, damage: null, blocked: false };
  const list = parseList(raw);
  if (!list) {
    return { raw, bottles: null, damage: { unreadable: true, dropped: 0, repaired: 0 }, blocked: !preserve(raw) };
  }
  const { bottles, dropped, repaired } = checkRecords(list);
  if (!dropped && !repaired) return { raw, bottles, damage: null, blocked: false };
  return { raw, bottles, damage: { unreadable: false, dropped, repaired }, blocked: !preserve(raw) };
}
