export const isBlank = (v) =>
  v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v));

/** Proof → ABV string, e.g. 107 → "53.5%" */
export function formatAbv(proof) {
  if (isBlank(proof)) return '—';
  const abv = Number(proof) / 2;
  return `${Number.isInteger(abv) ? abv : abv.toFixed(1)}%`;
}

export function formatProof(proof) {
  if (isBlank(proof)) return '—';
  const n = Number(proof);
  return `${Number.isInteger(n) ? n : n.toFixed(1)} proof`;
}

/** Age in years → "12 yr", null → "NAS" */
export function formatAge(age, { long = false } = {}) {
  if (isBlank(age)) return 'NAS';
  const n = Number(age);
  if (long) return `${n} year${n === 1 ? '' : 's'}`;
  return `${n} yr`;
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
export function formatCurrency(v) {
  if (isBlank(v)) return '—';
  return usd.format(Number(v));
}

/** ISO "YYYY-MM-DD" → "Jun 14, 2024" (no timezone drift). */
export function formatDate(iso) {
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatSize(ml) {
  if (isBlank(ml)) return '—';
  const n = Number(ml);
  return n >= 1000 ? `${n / 1000} L` : `${n} ml`;
}

export function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Unique id from name + year, avoiding collisions with existing ids. */
export function makeId(name, dateISO, existingIds = []) {
  const year = (dateISO || todayISO()).slice(0, 4);
  const base = `${slugify(name) || 'bottle'}-${year}`;
  const taken = new Set(existingIds);
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

/** Turn a stored image path into something the browser can load on any host. */
export function resolveImage(url) {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const base = import.meta.env?.BASE_URL ?? './';
  return `${base.replace(/\/?$/, '/')}${url.replace(/^\.?\/+/, '')}`;
}

export const pluralize = (n, word, plural = `${word}s`) => `${n} ${n === 1 ? word : plural}`;
