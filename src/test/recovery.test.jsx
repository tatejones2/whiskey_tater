// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CORRUPT_KEY, DAMAGED, KEY, SAVE_FAILED, button, click, downloads, failWrites, lastDownload, makeBeta, makeBottle, openSite,
  pageText, raw, setupBrowser, stored, storedValues, teardownBrowser,
} from './app.jsx';

beforeEach(setupBrowser);
afterEach(teardownBrowser);

const TRUNCATED = `${JSON.stringify([makeBottle({ notes: 'précious “notes” ✓' })]).slice(0, -20)}`;
const PARTLY_DAMAGED = JSON.stringify([null, makeBottle(), 'junk']);

/** Change something, whatever the collection currently holds. */
async function makeAnEdit() {
  await openSite('/');
  const open = [...document.querySelectorAll('.bottle-card')].find((el) => /^Open/.test(el.querySelector('.bottle-card__status').textContent));
  await openSite(open.getAttribute('href').replace(/^#/, ''));
  click(button(/Log a pour/));
}

describe('damaged saved data', () => {
  it.each([
    ['truncated JSON', TRUNCATED],
    ['JSON that is not a list', '{"oops":true}'],
    ['a list with unusable entries', PARTLY_DAMAGED],
  ])('keeps an exact copy, and still has it after a later edit: %s', async (_, damaged) => {
    await openSite('/', damaged);
    expect(raw(CORRUPT_KEY)).toBe(damaged);
    await makeAnEdit();
    expect(raw(CORRUPT_KEY)).toBe(damaged);
    expect(stored().every((b) => b && b.name)).toBe(true);
  });

  it('warns, and downloads exactly what was stored', async () => {
    await openSite('/', TRUNCATED);
    expect(pageText()).toMatch(DAMAGED);
    click(button(/download/i));
    expect((await lastDownload()).text).toBe(TRUNCATED);
  });

  it('keeps the usable bottles from a partly damaged list', async () => {
    await openSite('/', PARTLY_DAMAGED);
    expect(document.querySelectorAll('.bottle-card')).toHaveLength(1);
    expect(screen.getByText('Test Alpha')).toBeTruthy();
  });

  it('opens when nothing in the list is usable', async () => {
    await openSite('/', '[null]');
    expect(screen.getByRole('link', { name: /home/ })).toBeTruthy();
    expect(pageText()).toMatch(DAMAGED);
    expect(raw(CORRUPT_KEY)).toBe('[null]');
  });

  it('does not overwrite a different copy kept earlier', async () => {
    window.localStorage.setItem(CORRUPT_KEY, 'an earlier damaged copy');
    await openSite('/', TRUNCATED);
    await makeAnEdit();
    expect(storedValues()).toContain('an earlier damaged copy');
    expect(storedValues()).toContain(TRUNCATED);
  });

  it('shows no warning for healthy data', async () => {
    await openSite('/', [makeBottle(), makeBeta()]);
    expect(pageText()).not.toMatch(DAMAGED);
    expect(raw(CORRUPT_KEY)).toBeNull();
  });
});

describe('damaged data when storage is too full to keep a copy', () => {
  const blockCopy = () => failWrites((key) => key.startsWith(KEY) && key !== KEY);
  const pour = () => click(button(/Log a pour/));
  const openDamaged = () => openSite('/bottle/test-alpha-2025', PARTLY_DAMAGED);

  it('refuses to overwrite the original', async () => {
    blockCopy();
    await openDamaged();
    pour();
    expect(raw()).toBe(PARTLY_DAMAGED);
    expect(screen.queryByText(/Poured one/)).toBeNull();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  });

  it('allows saving once the original has been downloaded', async () => {
    blockCopy();
    await openDamaged();
    click(button(/download/i));
    expect((await lastDownload()).text).toBe(PARTLY_DAMAGED);
    pour();
    expect(stored()).toHaveLength(1);
    expect(stored()[0].fillLevel).toBe(45);
    expect(pageText()).not.toMatch(SAVE_FAILED);
  });

  it('allows saving once the original has been discarded', async () => {
    blockCopy();
    await openDamaged();
    click(button(/discard/i));
    const dialog = screen.queryByRole('dialog');
    if (dialog) click(within(dialog).getByRole('button', { name: /discard/i }));
    pour();
    expect(stored()[0].fillLevel).toBe(45);
    expect(downloads).toHaveLength(0);
  });
});

describe('a crash while drawing the page', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => {
    vi.doUnmock('../pages/StatsPage.jsx');
    vi.doUnmock('../hooks/useCollection.jsx');
  });
  const crash = () => {
    throw new Error('simulated crash');
  };
  const openCrashed = (path, data) => openSite(path, data).catch(() => {});

  it.each([
    ['a page', () => vi.doMock('../pages/StatsPage.jsx', () => ({ default: crash }))],
    [
      'the collection provider',
      () => vi.doMock('../hooks/useCollection.jsx', async (original) => ({ ...(await original()), CollectionProvider: crash })),
    ],
  ])('offers a way back and the saved data, and clears nothing: %s', async (_, breakIt) => {
    breakIt();
    await openCrashed('/stats?type=Rye', [makeBottle()]);
    const before = raw();

    click(button('Download saved data'));
    expect((await lastDownload()).text).toBe(before);
    expect(raw()).toBe(before);

    const back = screen.queryByRole('link', { name: 'Back to the collection' }) ?? button('Back to the collection');
    click(back);
    expect(window.location.hash).not.toContain('?');
    expect(raw()).toBe(before);
  });
});

describe('unexpected sort names in a link', () => {
  it.each(['constructor', 'toString', '__proto__'])('?sort=%s falls back to the default sort', async (name) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await openSite(`/?sort=${name}`, [makeBottle({ score: 70 }), makeBeta({ score: 95 })]).catch(() => {});
    expect([...document.querySelectorAll('.bottle-card__name')].map((el) => el.textContent)).toEqual(['Test Beta', 'Test Alpha']);
  });
});
