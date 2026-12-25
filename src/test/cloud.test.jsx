// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { button, click, logPour, makeBeta, makeBottle, openSite, pageText, setupBrowser, stored, teardownBrowser, type } from './app.jsx';

/* Online saving with a fake Firebase: what each visitor can do, and what gets uploaded. */
const fake = vi.hoisted(() => ({ user: null, onUser: null, onData: null, pushes: [], reset() {
  this.user = null;
  this.onUser = null;
  this.onData = null;
  this.pushes = [];
} }));

const fakeFirebase = {
  onUser: (cb) => {
    fake.onUser = cb;
    cb(fake.user);
    return () => {};
  },
  watch: (cb) => {
    fake.onData = cb;
    return () => {};
  },
  push: async (plan) => {
    fake.pushes.push(plan);
  },
  signIn: async () => {},
  signOut: async () => {},
};
vi.mock('../cloud/config.js', async (original) => ({
  ...(await original()),
  cloudEnabled: true,
  OWNER_UID: 'owner-1',
  loadFirebase: async () => fakeFirebase,
}));

/** The online copy arrives (or changes). */
const online = async (bottles, wishlist = []) => {
  await waitFor(() => expect(fake.onData).toBeTruthy());
  await act(async () => fake.onData({ bottles, wishlist }));
};

beforeEach(() => {
  setupBrowser();
  fake.reset();
});
afterEach(teardownBrowser);

describe('online saving', () => {
  it('shows visitors the online collection but offers no editing, and refuses changes', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBeta()]);
    await online([makeBottle({ fillLevel: 50 })]);
    expect(stored().map((b) => b.id)).toEqual(['test-alpha-2025']); // kept in this browser too
    expect(screen.queryByRole('button', { name: /Log a pour/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Edit/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Add Bottle/ })).toBeNull();
    expect(pageText()).toContain('Owner sign in');

    await openSite('/wishlist');
    await online([makeBottle()]);
    type(/^Name/, 'Stagg');
    click(button('+ Add to wishlist'));
    expect(pageText()).toMatch(/Only the owner can make changes/);
    expect(fake.pushes).toEqual([]);
  });

  it('uploads the owner’s changes, and only what changed', async () => {
    fake.user = { uid: 'owner-1' };
    await openSite('/bottle/test-alpha-2025');
    const other = makeBeta();
    await online([makeBottle({ fillLevel: 50 }), other]);
    logPour('Neat');
    await waitFor(() => expect(fake.pushes).toHaveLength(1), { timeout: 2000 });
    const { bottles } = fake.pushes[0];
    expect(bottles.set.map((b) => [b.id, b.fillLevel])).toEqual([['test-alpha-2025', 45]]);
    expect(bottles.remove).toEqual([]);
    await waitFor(() => expect(pageText()).toContain('Saved online'));
  });

  it('keeps changes made before a reload until they are uploaded', async () => {
    fake.user = { uid: 'owner-1' };
    await openSite('/bottle/test-alpha-2025');
    await online([makeBottle({ fillLevel: 50 })]);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    logPour(); // saved here, upload scheduled…
    vi.useRealTimers();

    // …but the page is reloaded first, by someone who isn't signed in.
    fake.reset();
    await openSite('/bottle/test-alpha-2025');
    await online([makeBottle({ fillLevel: 50 })]);
    expect(stored()[0].fillLevel).toBe(45); // the older online copy didn't overwrite it
    expect(pageText()).toContain('Changes waiting to upload');

    await act(async () => fake.onUser({ uid: 'owner-1' }));
    await waitFor(() => expect(fake.pushes).toHaveLength(1));
    expect(fake.pushes[0].bottles.set[0].fillLevel).toBe(45);
  });
});
