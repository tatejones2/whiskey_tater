import { describe, expect, it } from 'vitest';
import { parseEnv, plain } from '../../scripts/export-firebase.mjs';

describe('Firebase export script helpers', () => {
  it('reads .env lines, ignoring comments and quotes', () => {
    expect(parseEnv('# c\nVITE_FIREBASE_API_KEY="abc"\n\nVITE_FIREBASE_PROJECT_ID = old-proj \n')).toEqual({
      VITE_FIREBASE_API_KEY: 'abc',
      VITE_FIREBASE_PROJECT_ID: 'old-proj',
    });
  });

  it('turns Firestore timestamps into ISO dates, deeply', () => {
    const ts = { toDate: () => new Date('2024-05-06T07:08:09Z') };
    expect(plain({ dateAdded: ts, notes: { at: ts }, tags: ['a'] })).toEqual({
      dateAdded: '2024-05-06T07:08:09.000Z',
      notes: { at: '2024-05-06T07:08:09.000Z' },
      tags: ['a'],
    });
  });
});
