import { isBlank, todayISO } from './format.js';
import { toISODate, toNumber } from './normalize.js';

/** How much one logged pour takes off the fill level, in percent. */
export const POUR_STEP = 5;

const level = (v) => {
  const n = toNumber(v);
  return n == null ? null : Math.max(0, Math.min(100, Math.round(n)));
};

/** A clean pour history from whatever was stored or imported. Bad entries are dropped. */
export function cleanPours(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => p && typeof p === 'object' && !Array.isArray(p))
    .map((p) => ({
      id: isBlank(p.id) || typeof p.id === 'object' ? `p${Math.random().toString(36).slice(2, 10)}` : String(p.id),
      date: toISODate(p.date) || '',
      note: typeof p.note === 'string' ? p.note.trim() : '',
      from: level(p.from),
      to: level(p.to),
    }))
    .filter((p) => p.date);
}

/** True when a stored history needs no cleaning. */
export const poursAreClean = (list) =>
  Array.isArray(list) &&
  list.every(
    (p) =>
      p && typeof p === 'object' && typeof p.id === 'string' && typeof p.date === 'string' && p.date &&
      typeof p.note === 'string' && (p.from === null || Number.isFinite(p.from)) && (p.to === null || Number.isFinite(p.to))
  );

/** The fields to save for one pour from `from` percent, plus the new history entry. */
export function pourChange(bottle, from, note = '') {
  const to = Math.max(0, Number(from) - POUR_STEP);
  const entry = { id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, date: todayISO(), note: note.trim(), from: Number(from), to };
  return {
    entry,
    fields: { status: to === 0 ? 'Empty' : 'Open', fillLevel: to, pours: [...(bottle.pours || []), entry] },
  };
}
