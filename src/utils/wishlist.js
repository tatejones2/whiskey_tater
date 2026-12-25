import { makeId, todayISO } from './format.js';
import { toNumber } from './normalize.js';

export const WISHLIST_KEY = 'whiskeyCollection.wishlist.v1';

const text = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** Clean wishlist items from stored or imported data. Items need a name; ids are made unique. */
export function cleanWishlist(list) {
  if (!Array.isArray(list)) return [];
  const ids = [];
  const out = [];
  for (const w of list) {
    if (!w || typeof w !== 'object' || !text(w.name)) continue;
    let id = text(w.id);
    if (!id || ids.includes(id)) id = makeId(text(w.name), w.dateAdded || todayISO(), ids);
    ids.push(id);
    const price = toNumber(w.targetPrice);
    out.push({
      id,
      name: text(w.name),
      distillery: text(w.distillery),
      targetPrice: price != null && price >= 0 ? price : null,
      notes: text(w.notes),
      dateAdded: text(w.dateAdded) || todayISO(),
    });
  }
  return out;
}

/** The wishlist inside an imported file, or null if the file has none (e.g. a bare bottle array or a CSV). */
export const wishlistFrom = (data) => (data && !Array.isArray(data) && Array.isArray(data.wishlist) ? cleanWishlist(data.wishlist) : null);

/** A new item with an id that isn't taken. */
export function newWish(data, list) {
  const name = text(data.name);
  return cleanWishlist([{ ...data, id: makeId(name, todayISO(), list.map((w) => w.id)), dateAdded: todayISO() }])[0];
}

