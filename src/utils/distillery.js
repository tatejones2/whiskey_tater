/*
 * Distillery names often appear with and without a trailing word like
 * "Distillery" ("Brown-Forman" / "Brown-Forman Distillery"). Two names are the
 * same distillery only when they differ by such a word. The stored names are
 * never changed; this only decides how bottles are grouped and labeled.
 */

const SUFFIX = /\s+(distillery|distilleries|distillers|distilling(\s+co(mpany)?\.?)?|company|co\.?|inc\.?|llc)$/i;

/** Grouping key: lower case, curly apostrophes straightened, one trailing suffix removed. */
export function distilleryKey(name) {
  return String(name ?? '')
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(SUFFIX, '')
    .toLowerCase();
}

/**
 * key → label for every distillery in the collection. The label is the shortest
 * spelling in use, so a name that has no shorter partner keeps its suffix.
 */
export function distilleryLabels(bottles) {
  const labels = new Map();
  for (const b of bottles) {
    const name = String(b.distillery ?? '').trim();
    if (!name) continue;
    const key = distilleryKey(name);
    const cur = labels.get(key);
    if (!cur || name.length < cur.length || (name.length === cur.length && name < cur)) labels.set(key, name);
  }
  return labels;
}

/** Groups with more than one spelling: [[label, [spellings…]], …]. For showing which names were merged. */
export function mergedDistilleries(bottles) {
  const spellings = new Map();
  for (const b of bottles) {
    const name = String(b.distillery ?? '').trim();
    if (!name) continue;
    const key = distilleryKey(name);
    spellings.set(key, new Set([...(spellings.get(key) || []), name]));
  }
  const labels = distilleryLabels(bottles);
  return [...spellings]
    .filter(([, set]) => set.size > 1)
    .map(([key, set]) => [labels.get(key), [...set].sort()]);
}

export const sameDistillery = (a, b) => distilleryKey(a) === distilleryKey(b);
