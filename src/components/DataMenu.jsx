import { useRef, useState } from 'react';
import { useCollection } from '../hooks/useCollection.jsx';
import { downloadFile, parseCSV, toCSV } from '../utils/csv.js';
import { makeId, pluralize, todayISO } from '../utils/format.js';
import { restorePhotos } from '../utils/photos.js';
import { wishlistFrom } from '../utils/wishlist.js';
import { ConfirmModal } from './Modal.jsx';
import { useToast } from './Toast.jsx';

const formatDay = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** When the last JSON export was started, and whether anything has changed since. */
function BackupStatus({ backup, isCustomized }) {
  if (!isCustomized && !backup.lastExportAt) return null;
  const { lastExportAt, changes, hasUnexported } = backup;
  let text;
  if (!lastExportAt) text = 'You haven’t exported a JSON backup from this browser yet. Until you do, this browser holds the only copy of your changes.';
  else if (!isCustomized && changes > 0)
    text = `Last JSON export: ${formatDay(lastExportAt)}. This browser has gone back to the repo data since, so that file may be the only copy of what’s in it.`;
  else if (hasUnexported) text = `Last JSON export: ${formatDay(lastExportAt)}. ${pluralize(changes, 'change')} since then ${changes === 1 ? 'isn’t' : 'aren’t'} in it.`;
  else text = `Last JSON export: ${formatDay(lastExportAt)}. No changes since. Make sure you still have the file.`;
  return <p className={`backup-status ${hasUnexported ? 'is-due' : ''}`}>{text}</p>;
}

/** Add imported bottles to the current ones (samples make way), giving a new id to any that clash. */
function mergeBottles(current, incoming) {
  const existing = new Set(current.map((b) => b.id));
  const taken = new Set([...existing, ...incoming.map((b) => b.id)]);
  const added = incoming.map((b) => {
    if (!existing.has(b.id)) return b;
    const id = makeId(b.name, b.dateAdded, taken);
    taken.add(id);
    return { ...b, id };
  });
  return [...current.filter((b) => !b.sample), ...added];
}

/** Export / Import / Reset controls. */
export default function DataMenu() {
  const { cloud, bottles, latestBottles, latestWishlist, saveWishlist, replaceAll, resetToRepo, previewImport, markExported, backup, isCustomized } =
    useCollection();
  const toast = useToast();
  const fileRef = useRef(null);
  const [pending, setPending] = useState(null); // { bottles, skipped, total, fileName }
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState('');
  const [saveError, setSaveError] = useState(''); // shown inside whichever dialog is open

  const exportJSON = () => {
    const list = latestBottles();
    const file = { bottles: list, wishlist: latestWishlist() };
    downloadFile('bottles.json', `${JSON.stringify(file, null, 2)}\n`, 'application/json');
    markExported(list);
    toast('Export started. Check that bottles.json arrived.');
  };
  const exportCSV = () => {
    downloadFile(`whiskey-tater-${todayISO()}.csv`, toCSV(latestBottles()), 'text/csv;charset=utf-8');
    toast('Exported CSV');
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const data = /\.csv$/i.test(file.name) ? parseCSV(text) : JSON.parse(text);
      const result = previewImport(data);
      if (!result.bottles.length) {
        setError(`No bottles found in ${file.name}. Each bottle needs at least a name.`);
        return;
      }
      setSaveError('');
      setPending({ ...result, wishlist: wishlistFrom(data), fileName: file.name });
    } catch {
      setError(`Couldn't read ${file.name}. Is it valid JSON or CSV?`);
    }
  };

  /** The bottles are saved by now; a wishlist that fails to save is reported on its own. */
  const importWishlist = (updater) => {
    const result = saveWishlist(updater);
    if (!result.ok) toast(`The wishlist in this file wasn’t saved: ${result.error}`, { tone: 'error' });
  };

  const doReplace = () => {
    const result = replaceAll((current) => restorePhotos(pending, current).bottles);
    if (!result.ok) {
      setSaveError(result.error);
      return;
    }
    toast(`Imported ${pending.bottles.length} bottles`);
    if (pending.wishlist) importWishlist(() => pending.wishlist);
    setPending(null);
  };
  const doMerge = () => {
    const result = replaceAll((current) => mergeBottles(current, pending.bottles));
    if (!result.ok) {
      setSaveError(result.error);
      return;
    }
    toast(`Added ${pending.bottles.length} bottles`);
    if (pending.wishlist) importWishlist((current) => [...current, ...pending.wishlist]);
    setPending(null);
  };

  // What Replace would do: uploaded photos a CSV can't carry are kept from the current collection.
  const photos = pending && restorePhotos(pending, bottles);

  const typeSummary = pending
    ? Object.entries(
        pending.bottles.reduce((acc, b) => ({ ...acc, [b.type]: (acc[b.type] || 0) + 1 }), {})
      ).sort((a, b) => b[1] - a[1])
    : [];

  return (
    <section className="data-menu" id="data" aria-labelledby="data-heading">
      <h2 id="data-heading" className="section-title">
        Your Data
      </h2>
      <p className="muted">
        {cloud.enabled ? (
          <>Changes save online, so they show on every device. Export JSON now and then as a backup you keep.</>
        ) : (
          <>
            Changes save in this browser. Export <code>bottles.json</code> and commit it to the repo to update the live site.
            {isCustomized ? ' You have local changes.' : ' Showing the repo data.'}
          </>
        )}
      </p>
      <div className="data-menu__actions">
        <button type="button" className="btn btn-primary" onClick={exportJSON}>
          ⤓ Export JSON
        </button>
        {cloud.canEdit && (
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            ⤒ Import JSON / CSV
          </button>
        )}
        <button type="button" className="btn btn-secondary" onClick={exportCSV}>
          ⤓ Export CSV
        </button>
        {!cloud.enabled && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSaveError('');
              setConfirmReset(true);
            }}
            disabled={!isCustomized}
          >
            ↺ Reset to repo data
          </button>
        )}
        <input ref={fileRef} type="file" accept=".json,.csv,application/json,text/csv" hidden onChange={onFile} />
      </div>
      <p className="muted data-menu__note">
        JSON is the full backup: bottles, pour history, wishlist and uploaded photos. A CSV leaves uploaded photos out.
      </p>
      <BackupStatus backup={backup} isCustomized={isCustomized} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <ConfirmModal
        open={!!pending}
        title={pending ? `Import ${pending.bottles.length} bottles?` : 'Import'}
        confirmLabel="Replace collection"
        danger
        onCancel={() => setPending(null)}
        onConfirm={doReplace}
      >
        {pending && (
          <>
            <p>
              From <strong>{pending.fileName}</strong>. This will <strong>replace</strong> your current collection of {bottles.length}{' '}
              bottles.
            </p>
            <ul className="import-summary">
              {typeSummary.map(([t, n]) => (
                <li key={t}>
                  <span className="num">{n}</span> {t}
                </li>
              ))}
            </ul>
            {pending.wishlist && (
              <p>
                Its wishlist of {pluralize(pending.wishlist.length, 'item')} will replace your current wishlist (or be added to it, if you add
                the bottles instead).
              </p>
            )}
            {pending.skipped > 0 && <p className="muted">{pending.skipped} records were skipped because they had no name.</p>}
            {photos.kept > 0 && (
              <p>
                {pluralize(photos.kept, 'uploaded photo')} not in this file will be <strong>kept</strong> from your current collection.
              </p>
            )}
            {photos.missing > 0 && (
              <p>
                {pluralize(photos.missing, 'uploaded photo')} {photos.missing === 1 ? 'is' : 'are'} <strong>not in this file</strong> and can’t be
                restored from it.
              </p>
            )}
            {saveError && (
              <p className="form-error" role="alert">
                {saveError}
              </p>
            )}
            <p className="muted">
              Prefer to keep what you have?{' '}
              <button type="button" className="link-btn" onClick={doMerge}>
                Add them to my collection instead
              </button>
              {photos.kept > 0 && ' (added copies won’t have those photos)'}
            </p>
          </>
        )}
      </ConfirmModal>

      <ConfirmModal
        open={confirmReset}
        title="Reset to repo data?"
        confirmLabel="Reset"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          const result = resetToRepo();
          if (!result.ok) {
            setSaveError(result.error);
            return;
          }
          setConfirmReset(false);
          toast('Reset to repo data');
        }}
      >
        <p>This clears every change saved in this browser and reloads the bottles from the repo. Export first if you want a backup.</p>
        {saveError && (
          <p className="form-error" role="alert">
            {saveError}
          </p>
        )}
      </ConfirmModal>
    </section>
  );
}
