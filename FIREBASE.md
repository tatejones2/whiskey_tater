# Real bottles and online saving

The code for all of this is in the repo, but **nothing below has been run against
your Firebase projects yet**. Every step that touches Firebase is yours to run.
Steps 1 and 2 only read, and steps 3 onward only touch the project you choose for Whiskey Tater.

Firebase web settings (API key, project id and so on) are not secrets. They are already in the old
site's public JavaScript. The security rules are what protect your data.

---

## 0. Choose a project (recommended: a new one)

| | New Firebase project for Whiskey Tater | Reuse the old Bourbon Tater project |
|---|---|---|
| Old site | Keeps working exactly as now | Stops saving (and maybe loading) once you lock the rules, because it has no login |
| Old data | Untouched | Untouched (Whiskey Tater uses separate `wt_…` collections) but now behind your new rules |
| Setup | A few more clicks | Fewer clicks |

Unless you want the old site gone, **use a new project**.

## 1. Export the old data first (read-only)

1. Create a file called `.env` in the project root. It is gitignored, so it is never committed. Add these two lines, using the values from
   Firebase console → *old project* → ⚙ Project settings → General → Your apps → SDK setup and configuration:
   ```
   VITE_FIREBASE_API_KEY=…
   VITE_FIREBASE_PROJECT_ID=…
   ```
2. Run `npm run export:firebase`.
   It only reads the `bottles` and `wishlist` collections and downloads photo links. It writes:
   - `bourbon_tater_firebase_raw.json`: exactly what Firebase returned. Keep it somewhere safe.
   - `bourbon_tater_firebase_export.json`: `{ bottles, wishlist }`, ready to import.

   It prints a summary covering bottles by type and status, open bottles with no fill level, missing prices and scores, photos, and wishlist items.
3. Check the summary. Then go to Whiskey Tater → Stats → **Import JSON / CSV**, choose the export file, and check the dialog's
   counts. Only then press **Replace collection**, which replaces the sample bottles.
4. Press **Export JSON** once more so you have a backup in the new format.

## 2. See which rules are live now (old project)

Firebase console → *old project*:

- **Firestore Database → Rules.** This tab shows the live rules, and the clock icon shows their history.
- **Storage → Rules.** Same for photos.

Copy both into files on your computer before changing anything. How to read what you find:

- `allow read, write: if true;` means **anyone** who opens the old site, or reads its API key from the page,
  can change or delete your bottles right now.
- `allow read, write: if request.time < timestamp.date(…)` is "test mode". The same is true until that date,
  and after it **everything is refused**, so the old site stops working by itself.
- Anything mentioning `request.auth` means a login is required. The old site has no login, so if
  you see this, the old site already can't save.

**What breaks on the old site if you lock down that project** (owner-only writes): adding, editing and
deleting bottles, the wishlist, and photo uploads. If reads are locked too, it shows an empty shelf.
If you go with a new project (step 0), none of this changes.

## 3. Set up the Whiskey Tater project

1. Create the project (or pick the old one). Add a **Web app** and note its settings.
2. **Authentication → Sign-in method → Google**: enable it. Then go to **Authentication → Settings → Authorized domains**
   and add `tatejones2.github.io`. `localhost` is there already.
3. **Firestore Database**: create it in production mode. **Storage**: create the default bucket.
4. Add the rest of the settings to `.env`:
   ```
   VITE_FIREBASE_API_KEY=…        # this project's values now
   VITE_FIREBASE_AUTH_DOMAIN=…
   VITE_FIREBASE_PROJECT_ID=…
   VITE_FIREBASE_STORAGE_BUCKET=…
   VITE_FIREBASE_APP_ID=…
   VITE_OWNER_UID=               # fill in at step 5
   ```
5. Run `npm run dev`, open the site, and click **Owner sign in** at the bottom of the page. The footer shows
   *"Your user id is …"*. Put that id in `VITE_OWNER_UID` in `.env`, and in place of
   `REPLACE_WITH_OWNER_UID` in **both** `firestore.rules` and `storage.rules`.

## 4. Deploy the rules (this project only)

These files replace **all** Firestore and Storage rules in the project you deploy to (see step 0 and step 2).

```
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,storage --project YOUR_PROJECT_ID
```

Check them in the console's **Rules Playground**:

- An unauthenticated **get** on `/wt_bottles/test` should be allowed.
- An unauthenticated **create** should be denied.
- A create authenticated with your uid should be allowed.

## 5. First upload

Restart `npm run dev` and sign in. If your imported collection is in this browser, make any change, such as logging a pour and then pressing Undo. The
footer shows *Uploading…* and then *Saved online*. Photos move to Storage and bottles to `wt_bottles`.
Bottles marked as samples are never uploaded.

How online saving behaves:

- Everyone sees the online collection. Only you, signed in, see Add, Edit, Delete, Log a pour and Import.
  The rules refuse anyone else even if they bypass the page.
- A change saves in the browser first, then uploads. If it can't upload (offline, or signed out), the footer
  shows *Changes waiting to upload*. Nothing from online overwrites the change, and it uploads once you're signed in.
- Something is deleted online only if this browser had already seen it. So a fresh browser can never wipe the
  online copy.
- **Export JSON** still works and is still your backup.

## 6. Turn it on for the live site

GitHub repo → Settings → Secrets and variables → Actions → **Variables**. Add the six `VITE_…` values from
`.env`. The next deploy (a push to `main`) builds them in. Remove the variables to go back to browser-only saving.
