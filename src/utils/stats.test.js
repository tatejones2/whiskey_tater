import { describe, expect, it } from 'vitest';
import { distilleryKey, distilleryLabels, mergedDistilleries } from './distillery.js';
import { normalizeBottle } from './normalize.js';
import { scoreBuckets, spending } from './stats.js';
import { filterBottles, DEFAULT_FILTERS } from './filter.js';

const b = (over) => ({ name: 'X', status: 'Sealed', ...over });

describe('distillery grouping', () => {
  it('treats names that differ only by a trailing "Distillery" as one', () => {
    expect(distilleryKey('Brown-Forman Distillery')).toBe(distilleryKey('Brown-Forman'));
    expect(distilleryKey('Maker’s Mark Distillery')).toBe(distilleryKey("Maker's Mark"));
    expect(distilleryKey('Heaven Hill')).not.toBe(distilleryKey('Buffalo Trace'));
  });

  it('labels a group by its shortest spelling and keeps a lone suffixed name as is', () => {
    const bottles = [b({ distillery: 'Brown-Forman Distillery' }), b({ distillery: 'Brown-Forman' }), b({ distillery: 'Frey Ranch Distillery' })];
    const labels = distilleryLabels(bottles);
    expect(labels.get(distilleryKey('Brown-Forman Distillery'))).toBe('Brown-Forman');
    expect(labels.get(distilleryKey('Frey Ranch Distillery'))).toBe('Frey Ranch Distillery');
    expect(mergedDistilleries(bottles)).toEqual([['Brown-Forman', ['Brown-Forman', 'Brown-Forman Distillery']]]);
  });

  it('filters by distillery across both spellings', () => {
    const bottles = [b({ id: 1, distillery: 'Brown-Forman Distillery' }), b({ id: 2, distillery: 'Brown-Forman' }), b({ id: 3, distillery: 'Heaven Hill' })];
    const out = filterBottles(bottles, { ...DEFAULT_FILTERS, distilleries: ['Brown-Forman'] });
    expect(out.map((x) => x.id)).toEqual([1, 2]);
  });
});

describe('score chart groups', () => {
  it('splits low scores into 10-point groups with filter links', () => {
    const buckets = scoreBuckets([10, 45, 50, 59, 60, 72, 85, 90, 95, null].map((score) => b({ score })));
    expect(buckets.map((x) => [x.label, x.value])).toEqual([
      ['<50', 2], ['50–59', 2], ['60–69', 1], ['70–79', 1], ['80–89', 1], ['90+', 2],
    ]);
    expect(buckets[1].to).toBe('/?score=50-59&unrated=0');
  });
});

describe('spending', () => {
  it('totals what was paid and counts missing prices instead of treating them as $0', () => {
    const s = spending([b({ price: 50 }), b({ price: 30, status: 'Empty' }), b({ price: null }), b({ price: '', status: 'Open' })]);
    expect(s.total).toEqual({ amount: 80, count: 4, missing: 2 });
    expect(s.shelf).toEqual({ amount: 50, count: 3, missing: 2 });
  });
});

describe('unknown fill level', () => {
  it('imports an open bottle without a level as unknown, not a guess', () => {
    expect(normalizeBottle({ name: 'Old Open', status: 'Open' }).fillLevel).toBeNull();
    expect(normalizeBottle({ name: 'Known', status: 'Open', fillLevel: 40 }).fillLevel).toBe(40);
  });
});
