import { formatCurrency } from '../utils/format.js';

const LIST_LABELS = {
  types: 'Type',
  statuses: 'Status',
  distilleries: 'Distillery',
  mashBills: 'Mash bill',
  subtypes: 'Subtype',
  tags: 'Tag',
};

export function buildChips(filters, { setFilter, setFilters }) {
  const chips = [];
  if (filters.q) chips.push({ key: 'q', label: `“${filters.q}”`, remove: () => setFilter('q', '') });
  for (const [k, name] of Object.entries(LIST_LABELS)) {
    filters[k].forEach((v) =>
      chips.push({
        key: `${k}:${v}`,
        label: `${name}: ${v}`,
        remove: () => setFilter(k, filters[k].filter((x) => x !== v)),
      })
    );
  }
  if (filters.score) chips.push({ key: 'score', label: `Score ${filters.score[0]}–${filters.score[1]}`, remove: () => setFilter('score', null) });
  if (!filters.includeUnrated) chips.push({ key: 'unrated', label: 'Rated only', remove: () => setFilter('includeUnrated', true) });
  if (filters.proof) chips.push({ key: 'proof', label: `${filters.proof[0]}–${filters.proof[1]} proof`, remove: () => setFilter('proof', null) });
  if (filters.price)
    chips.push({
      key: 'price',
      label: `${formatCurrency(filters.price[0])}–${formatCurrency(filters.price[1])}`,
      remove: () => setFilter('price', null),
    });
  if (filters.favorites) chips.push({ key: 'fav', label: '★ Favorites', remove: () => setFilters({ favorites: false }) });
  if (filters.rebuy) chips.push({ key: 'rebuy', label: 'Would rebuy', remove: () => setFilter('rebuy', false) });
  return chips;
}

export default function FilterChips({ query }) {
  const chips = buildChips(query.filters, query);
  if (!chips.length) return null;
  return (
    <div className="filter-chips" aria-label="Active filters">
      <ul>
        {chips.map((c) => (
          <li key={c.key}>
            <button type="button" className="chip chip--removable" onClick={c.remove} aria-label={`Remove filter ${c.label}`}>
              {c.label}
              <span aria-hidden="true" className="chip__x">
                ×
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn" onClick={query.clearFilters}>
        Clear all
      </button>
    </div>
  );
}
