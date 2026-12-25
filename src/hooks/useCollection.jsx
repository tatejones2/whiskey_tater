import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import seedData from '../data/bottles.json';
import { STORAGE_KEY } from '../config.js';
import { BACKUP_KEY, countChange, loadBackup, recordExport } from '../utils/backup.js';
import { isBlank, makeId, todayISO } from '../utils/format.js';
import { normalizeCollection } from '../utils/normalize.js';
import { isPhotoMarker } from '../utils/photos.js';
import { readCollection, readCorruptCopies, readRaw, removeRaw, writeRaw } from '../utils/storage.js';
import { cleanWishlist, WISHLIST_KEY } from '../utils/wishlist.js';
import { useCloudSync } from '../cloud/useCloudSync.js';

/** The saved wishlist. `damaged` is the raw text when it couldn't be read. */
function readWishlist() {
  const raw = readRaw(WISHLIST_KEY);
  if (raw === null) return { items: [] };
  try {
    return { items: cleanWishlist(JSON.parse(raw)) };
  } catch {
    return { items: [], damaged: raw };
  }
}

/*
 * The ONLY place the app changes collection data (storage details: utils/storage.js).
 * To move to a real backend later, swap the storage functions and keep the
 * context API the same.
 *
 * Every change is written to storage FIRST and shown only if that worked, so the
 * screen never claims something is saved when it isn't. Mutations return
 * { ok: true, … } or { ok: false, error }.
 */

const CollectionContext = createContext(null);

const repoBottles = () => normalizeCollection(seedData).bottles;

const BLOCKED =
  'Not saved: some of your saved data couldn’t be read, and saving now would overwrite it. Download or discard it first (see the notice at the top of the page).';
const READ_ONLY = 'Only the owner can make changes. Sign in (bottom of the page) to edit.';
const GONE = 'Not saved: that bottle is no longer in your collection. It may have been removed in another tab.';

/**
 * Current state from storage. `fallback` is shown when nothing readable is stored.
 * `released` is damaged data the user has already downloaded, so it may be overwritten.
 */
function load({ fallback, released = null } = {}) {
  const { raw, bottles, damage, blocked } = readCollection();
  return {
    raw,
    bottles: bottles ?? fallback ?? repoBottles(),
    customized: bottles !== null,
    damage,
    blocked: blocked && raw !== released,
    released,
    copies: readCorruptCopies(),
  };
}

/** Keep status-dependent fields consistent. */
function tidy(b) {
  const out = { ...b };
  if (out.type !== 'Bourbon') out.mashBill = '';
  if (out.status === 'Sealed') out.fillLevel = 100;
  if (out.status === 'Empty') out.fillLevel = 0;
  // An open bottle with no level stays unknown ("Not set"), never a guessed number.
  if (out.status === 'Open' && isBlank(out.fillLevel)) out.fillLevel = null;
  if (isPhotoMarker(out.imageUrl)) out.imageUrl = '';
  return out;
}

export function CollectionProvider({ children }) {
  const [state, setState] = useState(load);
  const [backup, setBackup] = useState(() => loadBackup(state.raw));
  const [storageError, setStorageError] = useState(null);
  const [wishlist, setWishlist] = useState(() => readWishlist().items);

  // The latest values, available immediately (React state only updates on the next
  // render, too late for a second change made in the same tick).
  const latest = useRef(state);
  const latestBackup = useRef(backup);
  const apply = useCallback((next) => {
    latest.current = next;
    setState(next);
  }, []);
  const applyBackup = useCallback((next) => {
    latestBackup.current = next;
    setBackup(next);
  }, []);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === null || e.key.startsWith(STORAGE_KEY)) {
        const { bottles, released } = latest.current;
        const next = load({ released });
        // Another tab's reset shows the repo data; unreadable data must not hide what's on screen.
        apply(next.damage?.unreadable ? { ...next, bottles } : next);
      }
      if (e.key === null || e.key === BACKUP_KEY) applyBackup(loadBackup(readRaw()));
      if (e.key === null || e.key === WISHLIST_KEY) setWishlist(readWishlist().items);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [apply, applyBackup]);

  /** What a change should build on: another tab may have saved since we last looked. */
  const sync = useCallback(() => {
    const cur = latest.current;
    const raw = readRaw();
    if (raw !== null && raw !== cur.raw) apply(load({ fallback: cur.bottles, released: cur.released }));
    return latest.current;
  }, [apply]);

  /** Show the online copy (and keep it in this browser too). Not a change of ours, so not counted or uploaded. */
  const applyRemote = useCallback(
    ({ bottles: list, wishlist: items }) => {
      const cur = latest.current;
      const bottles = list.map(tidy);
      // Damaged local data that couldn't be set aside is never overwritten; the online copy is shown anyway.
      const raw = cur.blocked ? cur.raw : JSON.stringify(bottles);
      if (!cur.blocked) writeRaw(raw);
      apply({ ...cur, raw, bottles, customized: true, damage: cur.blocked ? cur.damage : null });
      const clean = cleanWishlist(items);
      writeRaw(JSON.stringify(clean), WISHLIST_KEY);
      setWishlist(clean);
    },
    [apply]
  );
  const getLocal = useCallback(() => ({ bottles: latest.current.bottles, wishlist: readWishlist().items }), []);
  const cloud = useCloudSync({ getLocal, applyRemote });
  const canEdit = useRef(cloud.canEdit);
  canEdit.current = cloud.canEdit;
  const cloudChanged = cloud.changed;

  const changed = useCallback(() => {
    setStorageError(null);
    applyBackup(countChange(latestBackup.current));
    cloudChanged();
  }, [applyBackup, cloudChanged]);

  /**
   * `updater` gets the current list and returns the new one, or null if the change no longer applies.
   * `warn` also puts a failure in the page-wide banner, for changes with no form or dialog to show it in.
   */
  const commit = useCallback(
    (updater, { warn = false } = {}) => {
      if (!canEdit.current) return { ok: false, error: READ_ONLY };
      const cur = sync();
      if (cur.blocked) return { ok: false, error: BLOCKED };
      const bottles = updater(cur.bottles);
      if (!bottles) return { ok: false, error: GONE };
      const raw = JSON.stringify(bottles);
      const error = writeRaw(raw);
      if (error) {
        if (warn) setStorageError(error);
        return { ok: false, error };
      }
      apply({ ...cur, raw, bottles, customized: true, damage: null });
      changed();
      return { ok: true };
    },
    [sync, apply, changed]
  );

  const getBottle = useCallback((id) => state.bottles.find((b) => b.id === id), [state.bottles]);

  const addBottle = useCallback(
    (data) => {
      const dateAdded = data.dateAdded || todayISO();
      let bottle;
      const result = commit((list) => {
        const ids = list.map((b) => b.id);
        bottle = tidy({ ...data, id: makeId(data.name, dateAdded, ids), dateAdded });
        delete bottle.sample;
        return [...list, bottle];
      });
      return result.ok ? { ok: true, bottle } : result;
    },
    [commit]
  );

  const updateBottle = useCallback(
    (id, data, options) =>
      commit((list) => {
        if (!list.some((b) => b.id === id)) return null;
        return list.map((b) => {
          if (b.id !== id) return b;
          const next = tidy({ ...b, ...data, id });
          delete next.sample; // once edited, it's yours
          next.tags = (next.tags || []).filter((t) => t !== 'Sample');
          return next;
        });
      }, options),
    [commit]
  );

  const removeBottle = useCallback((id) => commit((list) => list.filter((b) => b.id !== id)), [commit]);

  /** Takes the new list, or a function from the latest list to the new one. */
  const replaceAll = useCallback(
    (next) => commit((list) => (typeof next === 'function' ? next(list) : next).map(tidy)),
    [commit]
  );

  /** `updater` gets the latest saved wishlist and returns the new one. Writes first, like bottles. */
  const saveWishlist = useCallback(
    (updater) => {
      if (!canEdit.current) return { ok: false, error: READ_ONLY };
      const cur = readWishlist();
      // Never overwrite a wishlist that couldn't be read without keeping a copy of it.
      if (cur.damaged && writeRaw(cur.damaged, `${WISHLIST_KEY}.corrupt`)) return { ok: false, error: BLOCKED };
      const next = cleanWishlist(updater(cur.items));
      const error = writeRaw(JSON.stringify(next), WISHLIST_KEY);
      if (error) return { ok: false, error };
      setWishlist(next);
      changed();
      return { ok: true };
    },
    [changed]
  );
  const latestWishlist = useCallback(() => readWishlist().items, []);

  /** The newest saved bottles, including any change from another tab that isn't on screen yet. */
  const latestBottles = useCallback(() => sync().bottles, [sync]);

  const resetToRepo = useCallback(() => {
    if (sync().blocked) return { ok: false, error: BLOCKED };
    const error = removeRaw();
    if (error) return { ok: false, error };
    apply(load());
    changed();
    return { ok: true };
  }, [sync, apply, changed]);

  /** Parse + validate an imported file's JSON. Doesn't change anything. */
  const previewImport = useCallback((data) => normalizeCollection(data), []);

  /** Call after starting a JSON export of `bottles`. */
  const markExported = useCallback((bottles) => applyBackup(recordExport(bottles)), [applyBackup]);

  /** The user has downloaded the damaged data that couldn't be set aside, so saving may resume. */
  const releaseDamaged = useCallback(() => {
    const cur = latest.current;
    if (cur.blocked) apply({ ...cur, blocked: false, released: cur.raw });
  }, [apply]);

  /** Permanently delete damaged data, keeping whatever could be read from it. */
  const discardDamaged = useCallback(() => {
    const cur = sync();
    // Settle the damaged original first, so a failure here leaves the copies alone.
    if (cur.damage) {
      const raw = cur.damage.unreadable ? null : JSON.stringify(cur.bottles);
      const error = raw === null ? removeRaw() : writeRaw(raw);
      if (error) return { ok: false, error };
    }
    for (const { key } of readCorruptCopies().reverse()) removeRaw(key);
    setStorageError(null);
    apply(load());
    return { ok: true };
  }, [sync, apply]);

  /** Null, or everything the "couldn't be read" notice needs. */
  const recovery = useMemo(() => {
    const { damage, blocked, copies, raw } = state;
    if (!damage && !copies.length) return null;
    const files = copies.map((c) => c.raw);
    if (damage && !files.includes(raw)) files.push(raw);
    return { damage, blocked, files };
  }, [state]);

  const value = useMemo(
    () => ({
      bottles: state.bottles,
      wishlist,
      saveWishlist,
      latestWishlist,
      cloud,
      isCustomized: state.customized,
      hasSamples: state.bottles.some((b) => b.sample),
      storageError,
      recovery,
      backup: {
        lastExportAt: backup.lastExportAt,
        changes: backup.changes,
        hasUnexported: state.customized && (!backup.lastExportAt || backup.changes > 0),
      },
      getBottle,
      addBottle,
      updateBottle,
      removeBottle,
      replaceAll,
      latestBottles,
      resetToRepo,
      previewImport,
      markExported,
      releaseDamaged,
      discardDamaged,
    }),
    [
      state, storageError, recovery, backup, getBottle, addBottle, updateBottle, removeBottle, replaceAll,
      latestBottles, resetToRepo, previewImport, markExported, releaseDamaged, discardDamaged, wishlist, saveWishlist,
      latestWishlist, cloud,
    ]
  );

  return <CollectionContext.Provider value={value}>{children}</CollectionContext.Provider>;
}

export function useCollection() {
  const ctx = useContext(CollectionContext);
  if (!ctx) throw new Error('useCollection must be used inside <CollectionProvider>');
  return ctx;
}
