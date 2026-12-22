import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BottleGrid from '../components/BottleGrid.jsx';
import BottlePlaceholder from '../components/BottlePlaceholder.jsx';
import BottleTable from '../components/BottleTable.jsx';
import FilterChips from '../components/FilterChips.jsx';
import FilterPanel from '../components/FilterPanel.jsx';
import QuickTabs from '../components/QuickTabs.jsx';
import SummaryStrip from '../components/SummaryStrip.jsx';
import Toolbar from '../components/Toolbar.jsx';
import Boomerang from '../components/decor/Boomerang.jsx';
import Starburst from '../components/decor/Starburst.jsx';
import { SITE_TAGLINE } from '../config.js';
import { useCollection } from '../hooks/useCollection.jsx';
import { useCollectionQuery } from '../hooks/useCollectionQuery.js';
import { NUDGE_AFTER } from '../utils/backup.js';

function EmptyCollection() {
  return (
    <div className="empty-state empty-state--big">
      <div className="empty-state__art" aria-hidden="true">
        <Starburst size={180} color="var(--mustard)" className="spin-slow" />
        <BottlePlaceholder type="Bourbon" status="Empty" seed="empty" className="empty-state__bottle" />
      </div>
      <h1 className="page-title">The cabinet is empty</h1>
      <p>Every great collection starts with one bottle.</p>
      <div className="empty-state__actions">
        <Link to="/add" className="btn btn-primary btn-lg">
          + Add your first bottle
        </Link>
        <Link to="/stats#data" className="btn btn-secondary">
          Import a collection
        </Link>
      </div>
    </div>
  );
}

function NoMatches({ onClear }) {
  return (
    <div className="empty-state">
      <div className="empty-state__art empty-state__art--sm" aria-hidden="true">
        <BottlePlaceholder type="Other" status="Empty" seed="nomatch" className="empty-state__bottle wobble" />
      </div>
      <h2>No pours match these filters</h2>
      <p className="muted">Try loosening a filter or two.</p>
      <button type="button" className="btn btn-primary" onClick={onClear}>
        Clear filters
      </button>
    </div>
  );
}

export default function CollectionPage() {
  const { bottles, hasSamples, backup } = useCollection();
  const query = useCollectionQuery(bottles);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const location = useLocation();
  const { results, view } = query;

  if (!bottles.length) return <EmptyCollection />;

  return (
    <div className="page page-collection">
      <section className="hero">
        <Boomerang className="hero__boomerang" width={220} color="var(--mustard)" />
        <div className="hero__text">
          <p className="eyebrow">{SITE_TAGLINE}</p>
          <h1 className="page-title">
            The Collection
            <Starburst size={34} points={8} color="var(--burnt-orange)" className="title-burst" />
          </h1>
        </div>
        <SummaryStrip bottles={bottles} filters={query.filters} setFilters={query.setFilters} />
      </section>

      {hasSamples && (
        <div className="sample-banner" role="note">
          <Starburst size={26} points={8} color="var(--mustard)" />
          <p>
            <strong>These are sample bottles.</strong> Add your own, edit these, or{' '}
            <Link to="/stats#data">import your collection</Link> to replace them.
          </p>
        </div>
      )}

      {backup.hasUnexported && backup.changes >= NUDGE_AFTER && (
        <p className="backup-nudge">
          {backup.changes} changes {backup.lastExportAt ? 'since your last JSON export' : 'not yet in a JSON export'}. <Link to="/stats#data">Back up your collection</Link>
        </p>
      )}

      <QuickTabs filters={query.filters} setFilters={query.setFilters} />
      <Toolbar query={query} onOpenFilters={() => setFiltersOpen(true)} />
      <FilterChips query={query} />

      <p className="results-count" aria-live="polite">
        Showing <strong className="num">{results.length}</strong> of <span className="num">{bottles.length}</span> bottles
      </p>

      {results.length === 0 ? (
        <NoMatches onClear={query.clearFilters} />
      ) : view === 'list' ? (
        <BottleTable bottles={results} sort={query.sort} dir={query.dir} onSort={query.sortBy} />
      ) : (
        <BottleGrid bottles={results} animKey={location.search} />
      )}

      <FilterPanel open={filtersOpen} onClose={() => setFiltersOpen(false)} bottles={bottles} query={query} />
    </div>
  );
}
