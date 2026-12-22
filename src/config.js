// ─────────────────────────────────────────────────────────────
//  Site-wide settings. Change the title here to rename the site.
// ─────────────────────────────────────────────────────────────
export const SITE_TITLE = 'Whiskey Tater';
export const SITE_TAGLINE = 'A cabinet of bourbon & other fine whiskey';

export const DEFAULT_SORT = 'score';
export const DEFAULT_SORT_DIR = 'desc';
export const DEFAULT_VIEW = 'grid';

// Storage keys
export const STORAGE_KEY = 'whiskeyCollection.v1';
export const VIEW_KEY = 'whiskeyTater.view';
export const THEME_KEY = 'whiskeyTater.theme';
export const LAST_QUERY_KEY = 'whiskeyTater.lastQuery';

export const WHISKEY_TYPES = [
  'Bourbon',
  'Rye',
  'Wheat Whiskey',
  'Tennessee',
  'American Single Malt',
  'Scotch',
  'Irish',
  'Japanese',
  'Canadian',
  'Other',
];

export const MASH_BILLS = ['Traditional', 'High Rye', 'Wheated', 'Four Grain', 'Unknown'];

export const STATUSES = ['Sealed', 'Open', 'Empty'];

export const COMMON_SUBTYPES = [
  'Single Barrel',
  'Small Batch',
  'Bottled-in-Bond',
  'Barrel Proof',
  'Wheated',
  'Store Pick',
  'Finished',
  'Single Malt',
  'Blended',
  'Single Pot Still',
];

// Badge / placeholder colors per type (CSS variable names from theme.css)
export const TYPE_COLORS = {
  Bourbon: 'var(--teak)',
  Rye: 'var(--burnt-orange)',
  Scotch: 'var(--teal)',
  Irish: 'var(--avocado)',
  Japanese: 'var(--jp-red)',
};
export const typeColor = (type) => TYPE_COLORS[type] || 'var(--muted)';

// Quick-filter tabs above the collection
export const MAIN_TAB_TYPES = ['Bourbon', 'Rye', 'Scotch'];
export const OTHER_TYPES = WHISKEY_TYPES.filter((t) => !MAIN_TAB_TYPES.includes(t));
