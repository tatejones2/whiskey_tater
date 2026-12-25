import { useMemo } from 'react';
import { MASH_BILLS, STATUSES, WHISKEY_TYPES } from '../config.js';
import { activeFilterCount, facetCounts, mashBillApplies, uniqueValues } from '../utils/filter.js';
import { distilleryKey, distilleryLabels } from '../utils/distillery.js';
import { formatCurrency } from '../utils/format.js';
import Modal from './Modal.jsx';
import RangeSlider from './RangeSlider.jsx';

function CheckGroup({ legend, options, selected, counts, onToggle, hideZero = false }) {
  const shown = hideZero ? options.filter((o) => (counts.get(o) || 0) > 0 || selected.includes(o)) : options;
  if (!shown.length) return null;
  return (
    <fieldset className="filter-group">
      <legend>{legend}</legend>
      <div className="check-list">
        {shown.map((o) => {
          const n = counts.get(o) || 0;
          return (
            <label key={o} className={`check ${n === 0 && !selected.includes(o) ? 'is-zero' : ''}`}>
              <input type="checkbox" checked={selected.includes(o)} onChange={() => onToggle(o)} />
              <span className="check__box" aria-hidden="true" />
              <span className="check__text">{o}</span>
              <span className="check__count num">({n})</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch__track" aria-hidden="true">
        <span className="switch__thumb" />
      </span>
      <span>{label}</span>
    </label>
  );
}

export default function FilterPanel({ open, onClose, bottles, query }) {
  const { filters, setFilter, toggleInList, clearFilters, bounds, results } = query;

  const distLabels = useMemo(() => distilleryLabels(bottles), [bottles]);
  const facets = useMemo(
    () => ({
      types: facetCounts(bottles, filters, 'types', (b) => b.type),
      statuses: facetCounts(bottles, filters, 'statuses', (b) => b.status),
      distilleries: facetCounts(bottles, filters, 'distilleries', (b) => distLabels.get(distilleryKey(b.distillery))),
      mashBills: facetCounts(bottles, filters, 'mashBills', (b) => (b.type === 'Bourbon' ? b.mashBill || 'Unknown' : null)),
      subtypes: facetCounts(bottles, filters, 'subtypes', (b) => b.subtype),
      tags: facetCounts(bottles, filters, 'tags', (b) => b.tags || []),
    }),
    [bottles, filters, distLabels]
  );
  const distilleries = useMemo(() => [...new Set(distLabels.values())].sort((a, b) => a.localeCompare(b)), [distLabels]);
  const subtypes = useMemo(() => uniqueValues(bottles, (b) => b.subtype), [bottles]);
  const tags = useMemo(() => uniqueValues(bottles, (b) => b.tags || []), [bottles]);
  const n = activeFilterCount(filters);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Filters"
      variant="drawer"
      className="filter-panel"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={clearFilters} disabled={n === 0 && !filters.q}>
            Clear all
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Show {results.length} {results.length === 1 ? 'bottle' : 'bottles'}
          </button>
        </>
      }
    >
      <div className="filter-toggles">
        <Toggle label="★ Favorites only" checked={filters.favorites} onChange={(v) => setFilter('favorites', v)} />
        <Toggle label="Would rebuy" checked={filters.rebuy} onChange={(v) => setFilter('rebuy', v)} />
      </div>

      <CheckGroup
        legend="Type"
        options={WHISKEY_TYPES}
        selected={filters.types}
        counts={facets.types}
        onToggle={(v) => toggleInList('types', v)}
        hideZero
      />
      <CheckGroup legend="Status" options={STATUSES} selected={filters.statuses} counts={facets.statuses} onToggle={(v) => toggleInList('statuses', v)} />
      {mashBillApplies(filters) && (
        <CheckGroup
          legend="Mash bill (bourbon)"
          options={MASH_BILLS}
          selected={filters.mashBills}
          counts={facets.mashBills}
          onToggle={(v) => toggleInList('mashBills', v)}
          hideZero
        />
      )}

      <fieldset className="filter-group">
        <legend>Ranges</legend>
        <RangeSlider label="Score" min={0} max={100} value={filters.score} onChange={(v) => setFilter('score', v)} />
        <label className="check check--inline">
          <input type="checkbox" checked={filters.includeUnrated} onChange={(e) => setFilter('includeUnrated', e.target.checked)} />
          <span className="check__box" aria-hidden="true" />
          <span className="check__text">Include unrated bottles</span>
        </label>
        <RangeSlider label="Proof" min={bounds.proof[0]} max={bounds.proof[1]} step={1} value={filters.proof} onChange={(v) => setFilter('proof', v)} />
        <RangeSlider
          label="Price"
          min={bounds.price[0]}
          max={bounds.price[1]}
          step={5}
          value={filters.price}
          onChange={(v) => setFilter('price', v)}
          format={formatCurrency}
        />
      </fieldset>

      <CheckGroup
        legend="Distillery"
        options={distilleries}
        selected={filters.distilleries}
        counts={facets.distilleries}
        onToggle={(v) => toggleInList('distilleries', v)}
      />
      <CheckGroup legend="Subtype" options={subtypes} selected={filters.subtypes} counts={facets.subtypes} onToggle={(v) => toggleInList('subtypes', v)} />
      <CheckGroup legend="Tags" options={tags} selected={filters.tags} counts={facets.tags} onToggle={(v) => toggleInList('tags', v)} />
    </Modal>
  );
}
