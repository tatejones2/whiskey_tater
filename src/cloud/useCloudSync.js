import { useCallback, useEffect, useRef, useState } from 'react';
import { readRaw, removeRaw, writeRaw } from '../utils/storage.js';
import { OWNER_UID, cloudEnabled, loadFirebase } from './config.js';
import { isEmptyPlan, planSync } from './plan.js';

/*
 * Keeps this browser and the online copy in step (only when online saving is configured).
 *
 * - Everyone sees the online copy as it changes.
 * - Only the owner, signed in, can change it. Changes save in this browser first
 *   (as always), are marked "waiting to upload", then uploaded.
 * - While changes are waiting, the online copy does not overwrite them. They upload
 *   when the owner is signed in, even after a reload.
 */

/** Counter of local changes not yet uploaded, kept in storage so it survives a reload. */
const PENDING_KEY = 'whiskeyCollection.cloud.pending';
const pendingCount = () => Number(readRaw(PENDING_KEY)) || 0;

/**
 * `getLocal()` returns { bottles, wishlist } as saved in this browser.
 * `applyRemote({ bottles, wishlist })` shows (and saves locally) the online copy.
 * Status: off | loading | synced | waiting (changes not uploaded) | saving | error
 */
export function useCloudSync({ getLocal, applyRemote }) {
  const [state, setState] = useState({ status: cloudEnabled ? 'loading' : 'off', user: null, error: '' });
  const fb = useRef(null);
  const remote = useRef({ bottles: null, wishlist: null });
  const base = useRef(null); // the online copy when this browser last matched it
  const owner = useRef(false);
  const busy = useRef(false);
  const timer = useRef(null);
  const set = (patch) => setState((s) => ({ ...s, ...patch }));
  const loaded = () => remote.current.bottles !== null && remote.current.wishlist !== null;

  const adopt = useCallback(() => {
    applyRemote(remote.current);
    base.current = remote.current;
    set({ status: 'synced', error: '' });
  }, [applyRemote]);

  /** Upload what's waiting. Safe to call any time; does nothing unless it can. */
  const flush = useCallback(async () => {
    if (!fb.current || !owner.current || !loaded() || busy.current) return;
    if (!pendingCount()) return adopt();
    busy.current = true;
    const started = pendingCount();
    set({ status: 'saving', error: '' });
    try {
      const local = getLocal();
      const plan = {
        bottles: planSync(local.bottles, remote.current.bottles, base.current?.bottles),
        wishlist: planSync(local.wishlist, remote.current.wishlist, base.current?.wishlist),
      };
      if (!isEmptyPlan(plan.bottles) || !isEmptyPlan(plan.wishlist)) await fb.current.push(plan);
      busy.current = false;
      if (pendingCount() !== started) return flush(); // more changes came in while uploading
      removeRaw(PENDING_KEY);
      adopt(); // now matches, with photo links in place of embedded photos
    } catch (err) {
      busy.current = false;
      set({ status: 'error', error: `Not uploaded yet: ${err.message}` });
    }
  }, [getLocal, adopt]);

  useEffect(() => {
    if (!cloudEnabled) return undefined;
    let alive = true;
    const stops = [];
    loadFirebase()
      .then((mod) => {
        if (!alive) return;
        fb.current = mod;
        stops.push(
          mod.onUser((user) => {
            owner.current = Boolean(OWNER_UID) && user?.uid === OWNER_UID;
            set({ user });
            flush();
          }),
          mod.watch(
            (part) => {
              remote.current = { ...remote.current, ...part };
              if (!loaded()) return;
              if (!pendingCount()) adopt();
              else if (owner.current) flush();
              else set({ status: 'waiting' });
            },
            (err) => set({ status: 'error', error: `Couldn’t load the online collection: ${err.message}` })
          )
        );
      })
      .catch((err) => set({ status: 'error', error: `Couldn’t load online saving: ${err.message}` }));
    return () => {
      alive = false;
      clearTimeout(timer.current);
      stops.forEach((stop) => stop());
    };
  }, [adopt, flush]);

  /** Call after every saved local change. */
  const changed = useCallback(() => {
    if (!cloudEnabled) return;
    writeRaw(String(pendingCount() + 1), PENDING_KEY);
    set({ status: 'waiting' });
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 400);
  }, [flush]);

  const isOwner = Boolean(OWNER_UID) && state.user?.uid === OWNER_UID;
  return {
    enabled: cloudEnabled,
    status: state.status,
    error: state.error,
    user: state.user,
    isOwner,
    // Editing waits for the online copy, so an edit can't be built on stale data.
    canEdit: !cloudEnabled || (isOwner && state.status !== 'loading'),
    changed,
    retry: flush,
    signIn: () => fb.current?.signIn().catch((err) => set({ error: `Sign-in failed: ${err.message}` })),
    signOut: () => fb.current?.signOut(),
  };
}
