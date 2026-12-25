import { describe, expect, it } from 'vitest';
import { activeFilterCount, DEFAULT_FILTERS, facetCounts, filterBottles, inRange, matchesSearch, rangeBounds } from './filter.js';
import { buildQuery, parseQuery } from './query.js';

const bottles = [
  { id: '1', name: "Blanton's", distillery: 'Buffalo Trace', type: 'Bourbon', mashBill: 'High Rye', status: 'Open', score: 88, proof: 93, price: 65, favorite: true, wouldRebuy: true, tags: ['Allocated'], notes: 'drop of water', subtype: 'Single Barrel' },
  { id: '2', name: 'Weller SR', distillery: 'Buffalo Trace', type: 'Bourbon', mashBill: 'Wheated', status: 'Sealed', score: null, proof: 90, price: 30, tags: ['Wheater'] },
  { id: '3', name: 'Rare Breed', distillery: 'Wild Turkey', type: 'Bourbon', mashBill: 'Traditional', status: 'Open', score: 90, proof: 116.8, price: 50, favorite: true, tags: [] },
  { id: '4', name: 'Pikesville', distillery: 'Heaven Hill', type: 'Rye', status: 'Empty', score: 89, proof: 110, price: null, wouldRebuy: true, tags: ['Cocktail'] },
  { id: '5', name: 'Lagavulin 16', distillery: 'Lagavulin', type: 'Scotch', status: 'Open', score: 92, proof: 86, price: 110, notes: 'peat smoke', tags: ['Peated'] },
];
const ids = (list) => list.map((b) => b.id);
const f = (patch) => ({ ...DEFAULT_FILTERS, ...patch });

describe('search', () => {
  it('ignores punctuation, including straight and curly apostrophes', () => {
    const mm = { name: 'Maker’s Mark 46', distillery: "Maker's Mark Distillery", tags: [] };
    const bf = { name: 'Old Forester', distillery: 'Brown-Forman', tags: [] };
    expect(matchesSearch(mm, 'makers mark')).toBe(true);
    expect(matchesSearch(mm, "maker's")).toBe(true);
    expect(matchesSearch(mm, 'maker’s 46')).toBe(true);
    expect(matchesSearch(bf, 'brown forman')).toBe(true);
    expect(matchesSearch(bf, 'brown-forman')).toBe(true);
    expect(matchesSearch(bf, 'makers')).toBe(false);
  });

  it('is case-insensitive across name, distillery, tags and notes', () => {
    expect(matchesSearch(bottles[0], 'BLANTON')).toBe(true);
    expect(matchesSearch(bottles[0], 'buffalo')).toBe(true);
    expect(matchesSearch(bottles[0], 'allocated')).toBe(true);
    expect(matchesSearch(bottles[4], 'PEAT')).toBe(true);
    expect(matchesSearch(bottles[4], 'wheat')).toBe(false);
  });
  it('requires every word to match', () => {
    expect(ids(filterBottles(bottles, f({ q: 'buffalo weller' })))).toEqual(['2']);
  });
});

describe('combined filters', () => {
  it('no filters returns everything', () => {
    expect(filterBottles(bottles, DEFAULT_FILTERS)).toHaveLength(5);
  });
  it('OR within a group', () => {
    expect(ids(filterBottles(bottles, f({ types: ['Rye', 'Scotch'] })))).toEqual(['4', '5']);
  });
  it('AND across groups', () => {
    expect(ids(filterBottles(bottles, f({ types: ['Bourbon'], statuses: ['Open'] })))).toEqual(['1', '3']);
    expect(ids(filterBottles(bottles, f({ types: ['Bourbon'], statuses: ['Open'], favorites: true, distilleries: ['Wild Turkey'] })))).toEqual(['3']);
  });
  it('tags match any selected tag', () => {
    expect(ids(filterBottles(bottles, f({ tags: ['Peated', 'Cocktail'] })))).toEqual(['4', '5']);
  });
  it('favorites and would-rebuy toggles', () => {
    expect(ids(filterBottles(bottles, f({ favorites: true })))).toEqual(['1', '3']);
    expect(ids(filterBottles(bottles, f({ rebuy: true })))).toEqual(['1', '4']);
  });
  it('mash bill limits bourbons and excludes other types when no type filter is set', () => {
    expect(ids(filterBottles(bottles, f({ mashBills: ['Wheated'] })))).toEqual(['2']);
  });
  it('mash bill is ignored when the type filter excludes bourbon', () => {
    expect(ids(filterBottles(bottles, f({ types: ['Rye'], mashBills: ['Wheated'] })))).toEqual(['4']);
  });
  it('mash bill + mixed types keeps the other explicitly-chosen types', () => {
    expect(ids(filterBottles(bottles, f({ types: ['Bourbon', 'Rye'], mashBills: ['High Rye'] })))).toEqual(['1', '4']);
  });
});

describe('range filters', () => {
  it('inRange is inclusive and rejects blanks when active', () => {
    expect(inRange(90, [90, 100])).toBe(true);
    expect(inRange(100, [90, 100])).toBe(true);
    expect(inRange(89, [90, 100])).toBe(false);
    expect(inRange(null, [0, 100])).toBe(false);
    expect(inRange(null, null)).toBe(true);
  });
  it('score range keeps unrated bottles by default', () => {
    expect(ids(filterBottles(bottles, f({ score: [90, 100] })))).toEqual(['2', '3', '5']);
  });
  it('score range with "include unrated" off', () => {
    expect(ids(filterBottles(bottles, f({ score: [90, 100], includeUnrated: false })))).toEqual(['3', '5']);
    expect(ids(filterBottles(bottles, f({ includeUnrated: false })))).toEqual(['1', '3', '4', '5']);
  });
  it('proof range', () => {
    expect(ids(filterBottles(bottles, f({ proof: [100, 120] })))).toEqual(['3', '4']);
  });
  it('price range excludes bottles with no price', () => {
    expect(ids(filterBottles(bottles, f({ price: [0, 200] })))).toEqual(['1', '2', '3', '5']);
  });
  it('ranges combine with other filters', () => {
    expect(ids(filterBottles(bottles, f({ proof: [85, 95], types: ['Bourbon'], statuses: ['Sealed'] })))).toEqual(['2']);
  });
  it('rangeBounds rounds outward to the step', () => {
    expect(rangeBounds(bottles, 'proof', 1)).toEqual([86, 117]);
    expect(rangeBounds(bottles, 'price', 5)).toEqual([30, 110]);
    expect(rangeBounds([], 'price', 5)).toEqual([0, 0]);
  });
});

describe('facets & counts', () => {
  it('counts per type ignore the type filter itself but respect others', () => {
    const c = facetCounts(bottles, f({ types: ['Bourbon'], statuses: ['Open'] }), 'types', (b) => b.type);
    expect(c.get('Bourbon')).toBe(2);
    expect(c.get('Scotch')).toBe(1);
    expect(c.get('Rye')).toBeUndefined();
  });
  it('activeFilterCount', () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilterCount(f({ types: ['Rye', 'Scotch'], score: [80, 100], favorites: true }))).toBe(4);
  });
});

describe('URL query round-trip', () => {
  it('serializes and parses filters, sort and view', () => {
    const state = {
      filters: f({ q: 'rare', types: ['Bourbon', 'Rye'], score: [80, 100], includeUnrated: false, favorites: true, distilleries: ['Buffalo Trace'] }),
      sort: 'proof',
      dir: 'asc',
      view: 'list',
    };
    const params = buildQuery(state);
    const parsed = parseQuery(new URLSearchParams(params.toString()));
    expect(parsed).toEqual(state);
  });
  it('omits defaults and falls back safely on junk', () => {
    expect(buildQuery({ filters: DEFAULT_FILTERS, sort: 'score', dir: 'desc', view: null }).toString()).toBe('');
    const parsed = parseQuery(new URLSearchParams('sort=bogus&score=abc&dir=sideways'));
    expect(parsed.sort).toBe('score');
    expect(parsed.dir).toBe('desc');
    expect(parsed.filters.score).toBeNull();
  });
  it('uses the field default direction when only sort is given', () => {
    expect(parseQuery(new URLSearchParams('sort=name')).dir).toBe('asc');
  });
});
