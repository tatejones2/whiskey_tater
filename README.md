# 🥃 Whiskey Tater

A personal, Mid-Century Modern home for a whiskey collection (mostly bourbon). It shows every bottle on one page with sorting, filtering, search, 100-point scores and tasting notes. There's no backend: the site runs entirely in the browser and deploys free to GitHub Pages.

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest unit tests (sort, filter, importer)
npm run build    # production build in dist/
```

## How your data works

| Where | What |
|---|---|
| `src/data/bottles.json` | The collection the **live site** starts with. Commit changes here to update the site. |
| Your browser (`localStorage` key `whiskeyCollection.v1`) | Anything you add, edit or delete in the site. Once you make a change, this copy takes priority on that browser. |

The repo ships with **15 sample bottles**. Each has `"sample": true` and a `Sample` tag, and a banner on the home page reminds you they're placeholders. Editing a sample bottle turns it into a real one.

### Adding bottles

**In the browser:** click **+ Add Bottle**, fill in the form, and save. Changes stick on that device right away. If the browser can't save (for example, its storage is full), the site says so and keeps what you typed.

**To publish them to the live site:**
1. Open **Stats → Your Data → Export JSON**. This downloads `bottles.json`.
2. Replace `src/data/bottles.json` with the downloaded file.
3. Commit and push. The GitHub Action rebuilds the site.
4. (Optional) Click **Reset to repo data** so this browser goes back to reading the repo copy.

### Photos
- Put images in `public/bottles/` and set the bottle's image to `bottles/your-file.jpg`, or
- paste any `https://` image URL, or
- click **Upload photo** in the form. The photo is resized and stored inside the bottle data (handy, but it makes `bottles.json` bigger).

Bottles without a photo get an illustrated bottle in their type's color, filled to their current fill level.

### Importing (including from the old Bourbon Tater site)
**Stats → Import JSON / CSV** accepts:
- this site's own export,
- a plain array or `{ "bottles": [...] }`,
- a Firestore-style object keyed by document id,
- a CSV with a header row.

The importer accepts a lot of different field names and fills in defaults for anything missing. It knows the old Bourbon Tater fields (`purchasePrice`, `purchaseLocation`, `msrp`, `mashbill`, `abv`, `region`, `photoURL`, `personalNotes`, `tastingNotes.overall`, `tastingNotes.overallScore`, lowercase `sealed/open/empty`, Firestore `{seconds}` timestamps), plus common alternatives like `rating`, `points`, `cost`, `store`, `finished` and `unopened`. Before anything changes you see a summary and choose to **replace** your collection or **add** to it.

### Backups
Until you export, your changes exist only in this browser, and clearing its data deletes them. (Safari can also delete a site's data by itself if you don't visit for a while.) **Stats → Your Data** shows when you last exported and whether anything has changed since. The site can only tell that a download *started*, so check that the file arrived and keep it somewhere safe.

| | Export JSON (full backup) | Export CSV (for spreadsheets) |
|---|---|---|
| Bottle details, scores, notes, tags | Yes | Yes |
| Photos added with **Upload photo** | Yes, in full | **No.** The cell says `(uploaded photo)` |
| Photos set by path (`bottles/…`) or web address | The link only | The link only |

A linked photo isn't inside either file. Keep the images in `public/bottles/` yourself, and remember that a web address stops working if that site removes the picture.

To restore, choose **Import JSON / CSV** and then **Replace collection**. If you replace from a CSV, bottles whose `id` matches one you already have keep their uploaded photo. Clearing or changing the `imageUrl` cell removes or changes it. A CSV can't bring back a photo that isn't in this browser.

**If saved data is damaged:** the site keeps the unreadable original, shows a notice, and lets you download or discard it. If there's no room to keep a copy, it won't save anything until you do one or the other.

## Using the site
- **Search:** press `/` anywhere to jump to it. It matches name, distillery, brand, tags and notes.
- **Sort:** pick a field and flip the direction. In List view you can also click a column header. Unrated or blank values always go last.
- **Filters:** type, status, distillery, mash bill, subtype, tags, ranges for score, proof and price, Favorites, and Would rebuy. Every active filter shows as a removable chip.
- **Bookmarkable views:** search, sort, filters and view mode are all saved in the URL, so you can bookmark something like `#/?type=Bourbon&score=90-100`.
- **Pour Tonight ✦** (in the header) picks a random *open* bottle, optionally limited to one type.
- **Quick updates** on a bottle's page: *Crack it open*, *Log a pour (−5%)*, *Mark empty*.
- **Walnut lounge** dark theme: the moon button in the header.

## Customizing
- **Site title, tagline, default sort:** `src/config.js`
- **Colors and fonts:** `src/styles/theme.css`
- **Whiskey types, mash bills, subtypes:** `src/config.js`
- **All data access:** `src/hooks/useCollection.jsx`. The browser storage calls are in `src/utils/storage.js`; swap those to move to a real backend later.

## Deploying to GitHub Pages

The site uses `HashRouter` and Vite `base: './'`, so it works at any repo path without extra configuration.

**Option A: GitHub Actions (recommended).**
1. Push this project to a GitHub repo on the `main` branch.
2. In the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Every push to `main` runs the tests, builds the site and deploys it (`.github/workflows/deploy.yml`).

**Option B: manual.** Run `npm run deploy`. This builds the site and pushes `dist/` to a `gh-pages` branch. Then set **Settings → Pages → Source** to that branch.

## Project layout
```
src/
  config.js                 site title, types, defaults
  data/bottles.json         the collection
  hooks/useCollection.jsx   data context (add/update/remove/import/reset/backup)
  hooks/useCollectionQuery.js  search + filter + sort, synced to the URL
  utils/                    pure helpers: sort, filter, query, normalize (importer), csv, score, format, storage, backup, photos (+ tests)
  components/               cards, table, toolbar, filter drawer, modal, toast, form, decor…
  pages/                    Collection, Bottle detail, Add, Edit, Stats, 404
  styles/                   theme.css (tokens), global.css, components.css, pages.css
```
