import { describe, expect, it } from 'vitest';
import { effectiveFill, makeComparator, SORT_FIELDS, sortBottles } from './sort.js';

const b = (id, extra = {}) => ({ id, name: id, ...extra });

const names = (list) => list.map((x) => x.name);

describe('sortBottles — nulls last', () => {
  const list = [b('A', { score: 80 }), b('B', { score: null }), b('C', { score: 95 }), b('D'), b('E', { score: 70 })];

  it('sorts descending with unrated bottles last', () => {
    expect(names(sortBottles(list, 'score', 'desc'))).toEqual(['C', 'A', 'E', 'B', 'D']);
  });

  it('sorts ascending and STILL puts unrated bottles last', () => {
    expect(names(sortBottles(list, 'score', 'asc'))).toEqual(['E', 'A', 'C', 'B', 'D']);
  });

  it('treats empty strings and NaN as blank', () => {
    const l = [b('X', { price: '' }), b('Y', { price: 30 }), b('Z', { price: NaN }), b('W', { price: 10 })];
    expect(names(sortBottles(l, 'price', 'asc'))).toEqual(['W', 'Y', 'X', 'Z']);
    expect(names(sortBottles(l, 'price', 'desc'))).toEqual(['Y', 'W', 'X', 'Z']);
  });

  it('NAS (null age) goes last for age sorts in both directions', () => {
    const l = [b('NAS', { age: null }), b('Ten', { age: 10 }), b('Six', { age: 6 })];
    expect(names(sortBottles(l, 'age', 'desc'))).toEqual(['Ten', 'Six', 'NAS']);
    expect(names(sortBottles(l, 'age', 'asc'))).toEqual(['Six', 'Ten', 'NAS']);
  });
});

describe('sortBottles — field types', () => {
  it('sorts names case-insensitively and numerically', () => {
    const l = [b('eagle Rare 10'), b('Blanton’s'), b('Eagle Rare 2'), b('ardbeg')];
    expect(names(sortBottles(l, 'name', 'asc'))).toEqual(['ardbeg', 'Blanton’s', 'Eagle Rare 2', 'eagle Rare 10']);
  });

  it('sorts ISO dates (recently added first)', () => {
    const l = [b('old', { dateAdded: '2023-01-01' }), b('new', { dateAdded: '2025-02-01' }), b('mid', { dateAdded: '2024-06-14' })];
    expect(names(sortBottles(l, 'dateAdded', 'desc'))).toEqual(['new', 'mid', 'old']);
  });

  it('sorts type by the configured type order (Bourbon first)', () => {
    const l = [b('s', { type: 'Scotch' }), b('r', { type: 'Rye' }), b('b', { type: 'Bourbon' })];
    expect(names(sortBottles(l, 'type', 'asc'))).toEqual(['b', 'r', 's']);
  });

  it('fill level treats sealed as full and empty as zero', () => {
    expect(effectiveFill({ status: 'Sealed' })).toBe(100);
    expect(effectiveFill({ status: 'Empty', fillLevel: 40 })).toBe(0);
    expect(effectiveFill({ status: 'Open', fillLevel: 40 })).toBe(40);
    const l = [b('open', { status: 'Open', fillLevel: 40 }), b('empty', { status: 'Empty' }), b('sealed', { status: 'Sealed' })];
    expect(names(sortBottles(l, 'fillLevel', 'desc'))).toEqual(['sealed', 'open', 'empty']);
  });

  it('breaks ties by name so ordering is stable', () => {
    const l = [b('Zeta', { proof: 100 }), b('Alpha', { proof: 100 }), b('Mid', { proof: 90 })];
    expect(names(sortBottles(l, 'proof', 'desc'))).toEqual(['Alpha', 'Zeta', 'Mid']);
  });

  it('does not mutate the input', () => {
    const l = [b('B', { score: 1 }), b('A', { score: 2 })];
    sortBottles(l, 'score', 'desc');
    expect(names(l)).toEqual(['B', 'A']);
  });

  it('falls back to score for an unknown key', () => {
    const cmp = makeComparator('nope', 'desc');
    expect(cmp(b('a', { score: 90 }), b('b', { score: 80 }))).toBeLessThan(0);
  });

  it('has every sort option from the spec', () => {
    expect(Object.keys(SORT_FIELDS)).toEqual(
      expect.arrayContaining(['score', 'name', 'distillery', 'type', 'proof', 'age', 'price', 'purchaseDate', 'dateOpened', 'dateAdded', 'fillLevel'])
    );
  });
});
