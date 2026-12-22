import { describe, expect, it } from 'vitest';
import seed from '../data/bottles.json';
import { parseCSV, toCSV } from './csv.js';
import { formatAbv, formatAge, makeId } from './format.js';
import { normalizeBottle, normalizeCollection, toISODate } from './normalize.js';
import { getScoreBand } from './score.js';

describe('normalizeBottle (tolerant importer)', () => {
  it('maps old Bourbon Tater (Firestore) fields', () => {
    const b = normalizeBottle({
      id: 'abc123',
      name: 'Eagle Rare 10',
      distillery: 'Buffalo Trace',
      type: 'Kentucky Straight Bourbon',
      mashbill: '~10% rye',
      abv: 45,
      status: 'open',
      purchasePrice: 39.99,
      purchaseLocation: 'Costco',
      personalNotes: 'Solid',
      tastingNotes: { overall: 'Cherry and oak', overallScore: 87 },
      photoURL: 'https://example.com/er.jpg',
      dateAdded: { seconds: 1718323200, nanoseconds: 0 },
      region: 'Kentucky',
    });
    expect(b).toMatchObject({
      id: 'abc123',
      type: 'Bourbon',
      mashBill: 'Traditional',
      proof: 90,
      status: 'Open',
      price: 39.99,
      purchasedFrom: 'Costco',
      score: 87,
      imageUrl: 'https://example.com/er.jpg',
      origin: 'Kentucky',
      notes: 'Cherry and oak\n\nSolid',
    });
    expect(b.dateAdded).toMatch(/^2024-06-1[34]$/);
  });

  it('fills sensible defaults for a bare record', () => {
    const b = normalizeBottle({ name: 'Mystery Bottle' });
    expect(b).toMatchObject({ type: 'Bourbon', status: 'Sealed', score: null, sizeMl: 750, tags: [], favorite: false, distillery: 'Unknown' });
    expect(b.id).toMatch(/^mystery-bottle-\d{4}$/);
  });

  it('skips records without a name', () => {
    expect(normalizeBottle({ distillery: 'x' })).toBeNull();
    const r = normalizeCollection([{ name: 'A' }, {}, { title: 'B' }]);
    expect(r.bottles).toHaveLength(2);
    expect(r.skipped).toBe(1);
  });

  it('accepts wrapped and keyed collections and de-duplicates ids', () => {
    expect(normalizeCollection({ bottles: [{ name: 'A' }] }).bottles).toHaveLength(1);
    const keyed = normalizeCollection({ x1: { name: 'A' }, x2: { name: 'B' } });
    expect(keyed.bottles.map((b) => b.id)).toEqual(['x1', 'x2']);
    const dup = normalizeCollection([{ id: 'same', name: 'A' }, { id: 'same', name: 'B' }]);
    expect(new Set(dup.bottles.map((b) => b.id)).size).toBe(2);
  });

  it('classifies free-text mash bills from the old site', () => {
    const mb = (m) => normalizeBottle({ name: 'x', type: 'Bourbon', mashbill: m }).mashBill;
    expect(mb('70% Corn, 16% Red Winter Wheat, 14% Malted Barley')).toBe('Wheated');
    expect(mb('66% Corn, 12% Malted Barley, 11% Rye, 11% Wheat')).toBe('Four Grain');
    expect(mb('60% Corn, 36% Rye, 4% Malted Barley')).toBe('High Rye');
    expect(mb('72% Corn, 18% Rye, 10% Malted Barley')).toBe('Traditional');
    expect(mb('Buffalo Trace Mashbill #1 (low rye)')).toBe('Traditional');
    expect(mb('High-rye')).toBe('High Rye');
    expect(mb('')).toBe('Unknown');
  });

  it('keeps only real notes and real prices, and guesses subtype from the name', () => {
    const b = normalizeBottle({
      name: 'Evan Williams Bottled in Bond',
      description: 'AI marketing blurb',
      msrp: 20,
      personalNotes: 'Bought two',
      tastingNotes: { overall: 'Great value' },
    });
    expect(b.notes).toBe('Great value\n\nBought two');
    expect(b.price).toBeNull();
    expect(b.subtype).toBe('Bottled-in-Bond');
  });

  it('parses common status words and string booleans/tags', () => {
    expect(normalizeBottle({ name: 'x', status: 'finished' }).status).toBe('Empty');
    expect(normalizeBottle({ name: 'x', status: 'unopened' }).status).toBe('Sealed');
    const b = normalizeBottle({ name: 'x', favorite: 'yes', tags: 'Allocated; BTAC', score: '91' });
    expect(b.favorite).toBe(true);
    expect(b.tags).toEqual(['Allocated', 'BTAC']);
    expect(b.score).toBe(91);
  });

  it('handles date formats', () => {
    expect(toISODate('2024-06-14T10:00:00Z')).toBe('2024-06-14');
    expect(toISODate('6/14/2024')).toBe('2024-06-14');
    expect(toISODate('')).toBe('');
  });

  it('accepts the repo sample data unchanged in shape', () => {
    const r = normalizeCollection(seed);
    expect(r.bottles).toHaveLength(seed.length);
    expect(r.bottles[0].id).toBe(seed[0].id);
  });
});

describe('CSV', () => {
  it('round-trips through export and parse', () => {
    const csv = toCSV([{ id: 'a', name: 'Say "hi", friend', tags: ['x', 'y'], score: 90, notes: 'line1\nline2' }]);
    const [row] = parseCSV(csv);
    expect(row.name).toBe('Say "hi", friend');
    expect(row.notes).toBe('line1\nline2');
    expect(normalizeBottle(row).tags).toEqual(['x', 'y']);
  });
});

describe('format & score helpers', () => {
  it('formats ABV and age', () => {
    expect(formatAbv(107)).toBe('53.5%');
    expect(formatAbv(100)).toBe('50%');
    expect(formatAge(null)).toBe('NAS');
    expect(formatAge(12)).toBe('12 yr');
  });
  it('makes unique ids', () => {
    expect(makeId("Blanton's Original", '2024-06-14')).toBe('blantons-original-2024');
    expect(makeId('A', '2024-01-01', ['a-2024', 'a-2024-2'])).toBe('a-2024-3');
  });
  it('maps scores to bands', () => {
    expect(getScoreBand(96).label).toBe('Legendary');
    expect(getScoreBand(90).label).toBe('Outstanding');
    expect(getScoreBand(85).label).toBe('Excellent');
    expect(getScoreBand(80).label).toBe('Very Good');
    expect(getScoreBand(70).label).toBe('Good');
    expect(getScoreBand(69).label).toBe('Not for me');
    expect(getScoreBand(null).label).toBe('Unrated');
  });
});
