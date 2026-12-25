#!/usr/bin/env node
/*
 * One-time, READ-ONLY export of the old Bourbon Tater Firebase data.
 *
 *   npm run export:firebase
 *
 * Reads the Firestore collections `bottles` and `wishlist` (and downloads any photo
 * stored as a link), then writes two files to the project root:
 *
 *   bourbon_tater_firebase_raw.json     exactly what Firestore returned, untouched
 *   bourbon_tater_firebase_export.json  { bottles, wishlist } ready for Stats → Import
 *
 * It never writes, updates or deletes anything in Firebase: it only calls getDocs()
 * and downloads photo links. Both files are gitignored (/bourbon_tater*.json).
 *
 * Needs a .env file in the project root (never committed) with the old site's values:
 *   VITE_FIREBASE_API_KEY=...
 *   VITE_FIREBASE_PROJECT_ID=...
 * The other VITE_FIREBASE_* values may be there too; they aren't needed here.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { collection, getDocs, getFirestore } from 'firebase/firestore';
import { normalizeCollection } from '../src/utils/normalize.js';
import { cleanWishlist } from '../src/utils/wishlist.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW_FILE = join(root, 'bourbon_tater_firebase_raw.json');
const OUT_FILE = join(root, 'bourbon_tater_firebase_export.json');

/** KEY=VALUE lines; # comments and blank lines ignored; surrounding quotes removed. */
export function parseEnv(text) {
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return env;
}

/** Firestore Timestamps → ISO strings, recursively, so the importer can read dates. */
export function plain(value) {
  if (value && typeof value.toDate === 'function') return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  return value;
}

const PHOTO_KEYS = ['photoURL', 'photoUrl', 'imageUrl', 'image', 'photo'];

/** Replace a photo link with the photo itself (a data URL), so the export doesn't depend on the old Storage. */
async function embedPhoto(record, tally) {
  const key = PHOTO_KEYS.find((k) => typeof record[k] === 'string' && record[k].trim());
  if (!key) return record;
  const url = record[key].trim();
  if (url.startsWith('data:')) {
    tally.embedded++;
    return record;
  }
  if (!/^https?:\/\//i.test(url)) return record;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const type = res.headers.get('content-type') || 'image/jpeg';
    const bytes = Buffer.from(await res.arrayBuffer());
    tally.downloaded++;
    return { ...record, [key]: `data:${type};base64,${bytes.toString('base64')}` };
  } catch (err) {
    tally.failed.push(`${record.name || record.id}: ${err.message}`);
    return record; // keep the link; it still works while the old Storage exists
  }
}

async function main() {
  const envPath = join(root, '.env');
  if (!existsSync(envPath)) {
    console.error('No .env file. Create one in the project root with VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID.');
    process.exit(1);
  }
  const env = parseEnv(readFileSync(envPath, 'utf8'));
  const missing = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID'].filter((k) => !env[k]);
  if (missing.length) {
    console.error(`Missing in .env: ${missing.join(', ')}`);
    process.exit(1);
  }

  const app = initializeApp({ apiKey: env.VITE_FIREBASE_API_KEY, projectId: env.VITE_FIREBASE_PROJECT_ID });
  const db = getFirestore(app);
  const read = async (name) => (await getDocs(collection(db, name))).docs.map((d) => ({ id: d.id, ...plain(d.data()) }));

  console.log(`Reading project "${env.VITE_FIREBASE_PROJECT_ID}" (read-only)…`);
  const [rawBottles, rawWishlist] = await Promise.all([read('bottles'), read('wishlist').catch(() => [])]);
  writeFileSync(RAW_FILE, `${JSON.stringify({ bottles: rawBottles, wishlist: rawWishlist }, null, 2)}\n`);

  const tally = { embedded: 0, downloaded: 0, failed: [] };
  const withPhotos = [];
  for (const b of rawBottles) withPhotos.push(await embedPhoto(b, tally));
  const { bottles, skipped } = normalizeCollection(withPhotos);
  const wishlist = cleanWishlist(rawWishlist);
  writeFileSync(OUT_FILE, `${JSON.stringify({ bottles, wishlist }, null, 2)}\n`);

  const count = (key) =>
    Object.entries(bottles.reduce((acc, b) => ({ ...acc, [b[key]]: (acc[b[key]] || 0) + 1 }), {}))
      .map(([k, n]) => `${k} ${n}`)
      .join(', ');
  console.log(`
Bottles:   ${bottles.length}${skipped ? ` (${skipped} skipped: no name)` : ''}
  by type:   ${count('type') || '—'}
  by status: ${count('status') || '—'}
  open with no fill level ("Not set"): ${bottles.filter((b) => b.status === 'Open' && b.fillLevel == null).length}
  no price: ${bottles.filter((b) => b.price == null).length}, no score: ${bottles.filter((b) => b.score == null).length}
Photos:    ${tally.embedded} already embedded, ${tally.downloaded} downloaded, ${tally.failed.length} failed
${tally.failed.map((f) => `  ! ${f}`).join('\n')}
Wishlist:  ${wishlist.length} item${wishlist.length === 1 ? '' : 's'}

Wrote ${OUT_FILE}
  and ${RAW_FILE} (untouched copy)
Nothing in Firebase was changed. To use it: Stats → Import JSON / CSV, check the summary, then Replace.`);
  process.exit(0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((err) => {
  console.error(`Export failed: ${err.message}`);
  process.exit(1);
});
