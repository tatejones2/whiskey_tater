import { isBlank } from './format.js';

export const SCORE_BANDS = [
  { key: 'legendary', min: 95, label: 'Legendary', color: 'var(--mustard)', starburst: true },
  { key: 'outstanding', min: 90, label: 'Outstanding', color: 'var(--mustard)' },
  { key: 'excellent', min: 85, label: 'Excellent', color: 'var(--teak)' },
  { key: 'verygood', min: 80, label: 'Very Good', color: 'var(--avocado)' },
  { key: 'good', min: 70, label: 'Good', color: 'var(--teal)' },
  { key: 'notforme', min: -Infinity, label: 'Not for me', color: 'var(--muted)' },
];

export const UNRATED_BAND = {
  key: 'unrated',
  label: 'Unrated',
  color: 'transparent',
  outline: true,
};

/** score → { key, label, color, starburst?, outline? } */
export function getScoreBand(score) {
  if (isBlank(score)) return UNRATED_BAND;
  const n = Number(score);
  return SCORE_BANDS.find((b) => n >= b.min);
}

export function averageScore(bottles) {
  const rated = bottles.filter((b) => !isBlank(b.score));
  if (!rated.length) return null;
  return rated.reduce((sum, b) => sum + Number(b.score), 0) / rated.length;
}
