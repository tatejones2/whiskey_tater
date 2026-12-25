import { isBlank } from './format.js';
import { getScoreBand } from './score.js';

/** Score chart groups. Scores here run low, so the bottom is split finely. */
export const SCORE_BUCKETS = [
  { label: '<50', min: 0, max: 49 },
  { label: '50–59', min: 50, max: 59 },
  { label: '60–69', min: 60, max: 69 },
  { label: '70–79', min: 70, max: 79 },
  { label: '80–89', min: 80, max: 89 },
  { label: '90+', min: 90, max: 100 },
];

/** [{ label, value, color, to }] — `to` opens the collection filtered to that range, rated only. */
export function scoreBuckets(bottles) {
  const scores = bottles.filter((b) => !isBlank(b.score)).map((b) => Number(b.score));
  return SCORE_BUCKETS.map(({ label, min, max }) => ({
    label,
    // Same inclusive test as the score filter the link opens. Scores are whole numbers.
    value: scores.filter((s) => s >= min && s <= max).length,
    color: getScoreBand(min).color,
    to: `/?score=${min}-${max}&unrated=0`,
  }));
}

const hasPrice = (b) => !isBlank(b.price) && Number.isFinite(Number(b.price));

/**
 * What was paid. A missing price is not counted as $0: each figure says how many
 * bottles it couldn't include.
 *   total  every bottle
 *   shelf  bottles that aren't empty
 */
export function spending(bottles) {
  const sum = (list) => {
    const priced = list.filter(hasPrice);
    return {
      amount: priced.reduce((s, b) => s + Number(b.price), 0),
      count: list.length,
      missing: list.length - priced.length,
    };
  };
  return { total: sum(bottles), shelf: sum(bottles.filter((b) => b.status !== 'Empty')) };
}

/**
 * Bottles ranked by score per dollar: points per $10 = score ÷ price × 10.
 * Bottles missing a score or a price (or with a $0 price) are left out and counted.
 */
export function bestValue(bottles, n = 5) {
  const usable = bottles.filter((b) => !isBlank(b.score) && hasPrice(b) && Number(b.price) > 0);
  const ranked = usable
    .map((b) => ({ bottle: b, value: (Number(b.score) / Number(b.price)) * 10 }))
    .sort((a, b) => b.value - a.value || Number(b.bottle.score) - Number(a.bottle.score));
  return { top: ranked.slice(0, n), left: bottles.length - usable.length };
}
