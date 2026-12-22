import { readRaw, writeRaw } from './storage.js';

/*
 * Remembers when the collection was last exported as JSON and how many changes
 * have been saved since. It is only a reminder: failing to write it never blocks a save.
 */
export const BACKUP_KEY = 'whiskeyCollection.backup.v1';

/** Changes since the last export before the collection page mentions it. */
export const NUDGE_AFTER = 5;

const NEVER = { lastExportAt: null, changes: 0, exported: null };

/** Short fingerprint of the exported data (FNV-1a plus length). */
export function fingerprint(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return `${str.length}-${(h >>> 0).toString(36)}`;
}

function read() {
  try {
    const s = JSON.parse(readRaw(BACKUP_KEY));
    if (!s || typeof s !== 'object') return NEVER;
    return {
      lastExportAt: typeof s.lastExportAt === 'string' && !Number.isNaN(Date.parse(s.lastExportAt)) ? s.lastExportAt : null,
      changes: Number.isInteger(s.changes) && s.changes > 0 ? s.changes : 0,
      exported: typeof s.exported === 'string' ? s.exported : null,
    };
  } catch {
    return NEVER;
  }
}

function write(status) {
  writeRaw(JSON.stringify(status), BACKUP_KEY);
  return status;
}

/**
 * Status for the collection currently in storage. If the count says "all exported"
 * but the data differs from what was exported (say storage was too full to record
 * the change), count it as at least one change.
 */
export function loadBackup(raw) {
  const s = read();
  if (s.lastExportAt && s.changes === 0 && raw && fingerprint(raw) !== s.exported) return { ...s, changes: 1 };
  return s;
}

/** Record one saved change. `known` is this tab's status, in case storage missed an earlier one. */
export function countChange(known) {
  const stored = read();
  const missed = stored.lastExportAt === known.lastExportAt ? known.changes : 0;
  return write({ ...stored, changes: Math.max(stored.changes, missed) + 1 });
}

export function recordExport(bottles) {
  return write({ lastExportAt: new Date().toISOString(), changes: 0, exported: fingerprint(JSON.stringify(bottles)) });
}
