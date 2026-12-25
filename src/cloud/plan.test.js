import { describe, expect, it } from 'vitest';
import { isEmptyPlan, planSync } from './plan.js';

const a = { id: 'a', name: 'A', score: 90 };
const b = { id: 'b', name: 'B' };

describe('planSync', () => {
  it('uploads only new and changed items', () => {
    const plan = planSync([{ ...a, score: 91 }, b], [a, b], [a, b]);
    expect(plan).toEqual({ set: [{ ...a, score: 91 }], remove: [] });
  });

  it('deletes online only what this browser had seen and then removed', () => {
    expect(planSync([a], [a, b], [a, b]).remove).toEqual(['b']);
    // Never loaded the online copy: b may be someone else's newer bottle, so keep it.
    expect(planSync([a], [a, b], null).remove).toEqual([]);
    // Added online after this browser last looked: keep it.
    expect(planSync([a], [a, b], [a]).remove).toEqual([]);
  });

  it('ignores field order', () => {
    expect(planSync([{ name: 'A', score: 90, id: 'a', tags: ['x'] }], [{ id: 'a', tags: ['x'], score: 90, name: 'A' }], null).set).toEqual([]);
  });

  it('never uploads sample bottles', () => {
    expect(planSync([{ ...b, sample: true }], [], null).set).toEqual([]);
  });

  it('knows when there is nothing to do', () => {
    expect(isEmptyPlan(planSync([a, b], [a, b], [a, b]))).toBe(true);
  });
});
