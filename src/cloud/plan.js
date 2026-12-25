/*
 * Decides what to upload. Pure, so it can be tested without Firebase.
 *
 * local   what this browser has now
 * remote  what the server has now
 * base    what the server had when this browser last matched it (null if never)
 *
 * Only items that differ are written. An item is deleted online only if it was in
 * `base` (so this browser had seen it) and is gone locally: a browser that never
 * loaded the online copy can add and change things but can never delete them.
 * Sample bottles are never uploaded.
 */
const byId = (list) => new Map((list || []).map((x) => [x.id, x]));
/** Same content regardless of key order (Firestore returns fields in its own order). */
const canon = (v) =>
  Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

export function planSync(local, remote, base) {
  const mine = (local || []).filter((x) => !x.sample);
  const theirs = byId(remote);
  const seen = byId(base);
  const localIds = new Set(mine.map((x) => x.id));
  return {
    set: mine.filter((x) => !theirs.has(x.id) || !same(x, theirs.get(x.id))),
    remove: [...theirs.keys()].filter((id) => !localIds.has(id) && seen.has(id)),
  };
}

export const isEmptyPlan = (p) => !p.set.length && !p.remove.length;
