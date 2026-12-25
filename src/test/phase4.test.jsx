// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  button, chooseImport, click, exportFile, logPour, makeBeta, makeBottle, openSite, pageText, replaceCollection, setupBrowser, stored,
  teardownBrowser, type,
} from './app.jsx';
import { WISHLIST_KEY } from '../utils/wishlist.js';
import { todayISO } from '../utils/format.js';

beforeEach(setupBrowser);
afterEach(teardownBrowser);

const storedWishlist = () => JSON.parse(window.localStorage.getItem(WISHLIST_KEY) ?? '[]');
const WISH = { id: 'stagg-2026', name: 'George T. Stagg', distillery: 'Buffalo Trace', targetPrice: 150, notes: 'Lottery', dateAdded: '2026-01-02' };

describe('pour history', () => {
  it('saves the date and note, shows it on the bottle page, and Undo removes the entry', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle({ fillLevel: 50 })]);
    logPour('With Dad');
    expect(stored()[0]).toMatchObject({ fillLevel: 45, pours: [{ date: todayISO(), note: 'With Dad', from: 50, to: 45 }] });
    expect(within(screen.getByRole('region', { name: 'Pour history' })).getByText('With Dad')).toBeTruthy();

    click(await screen.findByRole('button', { name: 'Undo' }));
    expect(stored()[0].fillLevel).toBe(50);
    expect(stored()[0].pours).toEqual([]);
  });

  it('round-trips pour history and the wishlist through a JSON backup', async () => {
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify([WISH]));
    const original = [makeBottle({ pours: [{ id: 'p1', date: '2026-03-01', note: 'Neat', from: 60, to: 55 }] })];
    await openSite('/stats', original);
    const { name, text } = await exportFile(/Export JSON/);
    expect(JSON.parse(text)).toEqual({ bottles: original, wishlist: [WISH] });

    window.localStorage.clear();
    await openSite('/stats', [makeBeta()]);
    replaceCollection(await chooseImport(name, text));
    expect(stored()).toEqual(original);
    expect(storedWishlist()).toEqual([WISH]);
  });

  it('still imports a bare list of bottles, leaving the wishlist alone', async () => {
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify([WISH]));
    await openSite('/stats', [makeBeta()]);
    replaceCollection(await chooseImport('old.json', JSON.stringify([makeBottle()])));
    expect(stored().map((b) => b.id)).toEqual(['test-alpha-2025']);
    expect(storedWishlist()).toEqual([WISH]);
  });

  it('repairs a damaged history without losing the bottle', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle({ pours: [{ date: '2026-03-01', note: 5 }, 'junk', { note: 'no date' }] })]);
    logPour();
    const pours = stored()[0].pours;
    expect(pours).toHaveLength(2);
    expect(pours[0]).toMatchObject({ date: '2026-03-01', note: '' });
  });
});

describe('Pour Tonight', () => {
  const pick = async (...options) => {
    click(button(/Pour Tonight/));
    for (const o of options) click(await screen.findByLabelText(o));
    click(await screen.findByRole('button', { name: 'Pour!' }));
  };

  it('"Pour it" logs the pour', async () => {
    await openSite('/', [makeBottle({ fillLevel: 50 })]);
    await pick();
    click(await screen.findByRole('button', { name: /Pour it/ }));
    expect(stored()[0]).toMatchObject({ fillLevel: 45, pours: [{ from: 50, to: 45 }] });
  });

  it('"90+ only" and "Nearly empty" narrow the choice', async () => {
    const low = makeBottle({ score: 80, fillLevel: 20 });
    const top = makeBeta({ score: 95, fillLevel: 60, status: 'Open' });
    const unknown = makeBottle({ id: 'u', name: 'Unknown Level', score: 99, fillLevel: null });
    await openSite('/', [low, top, unknown]);
    await pick('90+ only', /Nearly empty/);
    expect(pageText()).toContain('No open bottles match those options.');
    click(screen.getByLabelText('90+ only'));
    click(screen.getByRole('button', { name: 'Pour!' }));
    expect(screen.getByLabelText(/Tonight you're pouring/).textContent).toContain('Test Alpha');
  });
});

describe('wishlist', () => {
  it('adds an item, and "Bought it" opens a prefilled form that takes it off the list once saved', async () => {
    await openSite('/wishlist', [makeBottle()]);
    type(/^Name/, 'Blanton’s Gold');
    type(/^Distillery/, 'Buffalo Trace');
    type(/^Target price/, '120');
    click(button('+ Add to wishlist'));
    expect(storedWishlist()).toMatchObject([{ name: 'Blanton’s Gold', distillery: 'Buffalo Trace', targetPrice: 120 }]);

    click(button('Bought it'));
    expect(screen.getByLabelText(/^Name/).value).toBe('Blanton’s Gold');
    expect(screen.getByLabelText(/^Distillery/).value).toBe('Buffalo Trace');
    type(/^Proof/, '130');
    click(button('Add to collection'));
    expect(stored().some((b) => b.name === 'Blanton’s Gold')).toBe(true);
    expect(storedWishlist()).toEqual([]);
  });
});

describe('best value', () => {
  it('ranks by points per $10 and leaves out bottles missing a score or price', async () => {
    await openSite('/stats', [
      makeBottle({ score: 90, price: 30 }), // 30.0
      makeBeta({ score: 95, price: 100 }), // 9.5
      makeBottle({ id: 'c', name: 'Gamma', score: null, price: 20 }),
    ]);
    const section = screen.getByRole('region', { name: /Best value/ });
    const rows = within(section).getAllByRole('listitem').map((li) => li.textContent);
    expect(rows[0]).toMatch(/Test Alpha.*30\.0/);
    expect(rows[1]).toMatch(/Test Beta.*9\.5/);
    expect(section.textContent).toContain('score ÷ price × 10');
    expect(section.textContent).toContain('1 bottle has no score or price');
  });
});
