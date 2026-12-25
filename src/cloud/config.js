/*
 * Online saving is off unless the site was built with these Vite variables (see FIREBASE.md).
 * Without them the site saves in the browser only, exactly as before.
 */
const env = import.meta.env ?? {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** The one account allowed to edit. The security rules check the same id; this only decides what the page offers. */
export const OWNER_UID = env.VITE_OWNER_UID || '';

// Without OWNER_UID nobody can edit, but you can sign in once to see your id in the footer.
export const cloudEnabled = Object.values(firebaseConfig).every(Boolean);

/** Loads the Firebase code (only called when online saving is on). */
export const loadFirebase = () => import('./firebase.js');

/** Collections and photo folder used by Whiskey Tater. Separate from the old site's `bottles` / `wishlist`. */
export const BOTTLES = 'wt_bottles';
export const WISHLIST = 'wt_wishlist';
export const PHOTOS = 'wt_photos';
