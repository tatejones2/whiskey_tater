import { useEffect, useState } from 'react';
import { HashRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Footer from './components/Footer.jsx';
import Header from './components/Header.jsx';
import { ConfirmModal } from './components/Modal.jsx';
import { ToastProvider, useToast } from './components/Toast.jsx';
import { CollectionProvider, useCollection } from './hooks/useCollection.jsx';
import AddBottlePage from './pages/AddBottlePage.jsx';
import BottleDetailPage from './pages/BottleDetailPage.jsx';
import CollectionPage from './pages/CollectionPage.jsx';
import EditBottlePage from './pages/EditBottlePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import StatsPage from './pages/StatsPage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';
import { downloadFile } from './utils/csv.js';
import { pluralize } from './utils/format.js';

/** Scroll to top when moving between pages (but not when only the query string changes). */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

/** Re-mount the detail page per bottle so its local state resets. */
function DetailRoute() {
  const { id } = useParams();
  return <BottleDetailPage key={id} />;
}

function StorageWarning() {
  const { storageError } = useCollection();
  if (!storageError) return null;
  return (
    <div className="storage-warning" role="alert">
      {storageError}
    </div>
  );
}

function damageSummary({ damage, blocked }) {
  if (!damage) return 'A copy of saved data that couldn’t be read is still kept in this browser.';
  const what = damage.unreadable
    ? 'Your saved collection couldn’t be read, so you’re seeing the repo bottles.'
    : [
        damage.dropped > 0 && `${pluralize(damage.dropped, 'saved entry', 'saved entries')} couldn’t be read and ${damage.dropped === 1 ? 'is' : 'are'} not shown.`,
        damage.repaired > 0 && `${pluralize(damage.repaired, 'saved entry', 'saved entries')} had damaged fields and may look different.`,
      ]
        .filter(Boolean)
        .join(' ');
  const safety = blocked
    ? 'There’s no room to set the original aside, so nothing can be saved until you download or discard it.'
    : 'The original is kept safely in this browser.';
  return `${what} ${safety}`;
}

/** Shown while there is damaged saved data the user hasn't dealt with. */
function RecoveryNotice() {
  const { recovery, releaseDamaged, discardDamaged } = useCollection();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  if (!recovery) return null;
  const { files } = recovery;

  const download = (raw, i) => {
    downloadFile(`whiskey-tater-damaged-data${files.length > 1 ? `-${i + 1}` : ''}.txt`, raw, 'text/plain');
    toast('Download started. Check that the file arrived.');
    // Only the data at risk of being overwritten holds up saving; it is always last.
    if (i === files.length - 1) releaseDamaged();
  };
  const discard = () => {
    const result = discardDamaged();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setConfirming(false);
    toast('Damaged data discarded', { tone: 'info' });
  };

  return (
    <div className="recovery-notice" role="alert">
      <div className="container recovery-notice__inner">
        <p>
          <strong>Some saved data is damaged.</strong> {damageSummary(recovery)}
        </p>
        <div className="recovery-notice__actions">
          {files.map((raw, i) => (
            <button key={i} type="button" className="btn btn-secondary" onClick={() => download(raw, i)}>
              Download {files.length > 1 ? `copy ${i + 1}` : 'damaged data'}
            </button>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setError('');
              setConfirming(true);
            }}
          >
            Discard
          </button>
        </div>
      </div>
      <ConfirmModal
        open={confirming}
        title="Discard damaged data?"
        confirmLabel="Discard"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={discard}
      >
        <p>This permanently deletes the damaged data from this browser. The bottles you can see now stay. Download it first if you might want to recover anything.</p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </ConfirmModal>
    </div>
  );
}

function Shell() {
  const { pathname } = useLocation();
  return (
    <>
      <a href="#main" className="skip-link" onClick={(e) => {
        e.preventDefault();
        document.getElementById('main')?.focus();
      }}>
        Skip to content
      </a>
      <Header />
      <StorageWarning />
      <RecoveryNotice />
      <main id="main" tabIndex={-1} className="container main">
        <div className="route-fade" key={pathname}>
          <Routes>
            <Route path="/" element={<CollectionPage />} />
            <Route path="/bottle/:id" element={<DetailRoute />} />
            <Route path="/bottle/:id/edit" element={<EditBottlePage />} />
            <Route path="/add" element={<AddBottlePage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <CollectionProvider>
          <ToastProvider>
            <ScrollToTop />
            <Shell />
          </ToastProvider>
        </CollectionProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}
