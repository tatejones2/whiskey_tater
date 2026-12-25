/*
 * Everything that talks to Firebase. Loaded with import() only when online saving
 * is configured, so a browser-only build never downloads the SDK.
 *
 * Layout (separate from the old Bourbon Tater collections):
 *   wt_bottles/{encoded id}    one document per bottle; photos are Storage links
 *   wt_wishlist/{encoded id}   one document per wishlist item
 *   wt_photos/{bottle id}/{n}  photo files (Storage)
 * Anyone may read; only OWNER_UID may write. firestore.rules and storage.rules enforce it.
 */
import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { collection, doc, getFirestore, onSnapshot, writeBatch } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadString } from 'firebase/storage';
import { fingerprint } from '../utils/backup.js';
import { BOTTLES, PHOTOS, WISHLIST, firebaseConfig } from './config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const docId = (id) => encodeURIComponent(id);
/** Firestore refuses `undefined` values; a JSON round trip drops them like localStorage does. */
const clean = (x) => JSON.parse(JSON.stringify(x));

export const onUser = (cb) => onAuthStateChanged(auth, cb);
export const signIn = () => signInWithPopup(auth, new GoogleAuthProvider());
export const signOut = () => fbSignOut(auth);

/** Calls onData({ bottles?, wishlist? }) each time either collection changes. Returns an unsubscribe function. */
export function watch(onData, onError) {
  const sub = (name, key) =>
    onSnapshot(
      collection(db, name),
      (snap) => onData({ [key]: snap.docs.map((d) => d.data()) }),
      onError
    );
  const stops = [sub(BOTTLES, 'bottles'), sub(WISHLIST, 'wishlist')];
  return () => stops.forEach((stop) => stop());
}

/** Upload a data-URL photo; returns its download link. Same photo, same file, so retries don't pile up copies. */
async function uploadPhoto(bottleId, dataUrl) {
  const type = dataUrl.slice(5, dataUrl.indexOf(';')) || 'image/jpeg';
  const file = ref(storage, `${PHOTOS}/${docId(bottleId)}/${fingerprint(dataUrl)}.${type.split('/')[1] || 'jpg'}`);
  await uploadString(file, dataUrl, 'data_url', { contentType: type });
  return getDownloadURL(file);
}

/**
 * Write a plan from planSync() for each collection. Photos go to Storage first, so a
 * bottle document never loses its photo. Firestore batches hold at most 500 writes.
 */
export async function push({ bottles, wishlist }) {
  const writes = [];
  for (const b of bottles.set) {
    const imageUrl = b.imageUrl?.startsWith('data:') ? await uploadPhoto(b.id, b.imageUrl) : b.imageUrl;
    writes.push((batch) => batch.set(doc(db, BOTTLES, docId(b.id)), clean({ ...b, imageUrl: imageUrl ?? '' })));
  }
  for (const id of bottles.remove) writes.push((batch) => batch.delete(doc(db, BOTTLES, docId(id))));
  for (const w of wishlist.set) writes.push((batch) => batch.set(doc(db, WISHLIST, docId(w.id)), clean(w)));
  for (const id of wishlist.remove) writes.push((batch) => batch.delete(doc(db, WISHLIST, docId(id))));
  for (let i = 0; i < writes.length; i += 450) {
    const batch = writeBatch(db);
    writes.slice(i, i + 450).forEach((w) => w(batch));
    await batch.commit();
  }
}
