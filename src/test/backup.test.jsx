// @vitest-environment jsdom
import { within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  PHOTO_A, PHOTO_B, PHOTO_MARKER, button, chooseImport, click, exportFile, makeBeta, makeBottle, openSite, raw,
  replaceCollection, setupBrowser, stored, teardownBrowser,
} from './app.jsx';

beforeEach(setupBrowser);
afterEach(teardownBrowser);

const byId = (id) => stored().find((b) => b.id === id);
const dataSection = () => document.getElementById('data').textContent;
const NEVER_EXPORTED = /haven’t exported a JSON backup/;
const OUT_OF_DATE = /Last JSON export: \w{3} \d{1,2}, \d{4}\. 1 change since then isn’t in it/;
const UP_TO_DATE = /Last JSON export: \w{3} \d{1,2}, \d{4}\. No changes since/;
/** Exactly one of the three messages must be showing. */
const expectBackupStatus = (expected) => {
  const shown = [NEVER_EXPORTED, OUT_OF_DATE, UP_TO_DATE].filter((re) => re.test(dataSection()));
  expect(shown).toEqual([expected]);
};
const pour = async () => {
  await openSite('/bottle/test-alpha-2025');
  click(button(/Log a pour/));
  await openSite('/stats');
};

describe('JSON backup', () => {
  it('restores every field, including uploaded photos, byte for byte', async () => {
    const original = [makeBottle({ imageUrl: PHOTO_A }), makeBeta({ imageUrl: PHOTO_B, price: 0, score: null, status: 'Sealed', fillLevel: 100 })];
    await openSite('/stats', original);
    const { name, text } = await exportFile(/Export JSON/);
    expect(name).toMatch(/\.json$/);

    // A different browser, holding something else.
    window.localStorage.clear();
    await openSite('/stats', [makeBottle({ id: 'other', name: 'Other' })]);
    replaceCollection(await chooseImport(name, text));

    expect(stored()).toEqual(original);
  });
});

describe('backup reminder', () => {
  it('treats existing local data with no record of an export as never backed up', async () => {
    await openSite('/stats', [makeBottle()]);
    expectBackupStatus(NEVER_EXPORTED);
  });

  it('is cleared by Export JSON, returns after a change, and survives a reload', async () => {
    await openSite('/stats', [makeBottle()]);
    await exportFile(/Export JSON/);
    expectBackupStatus(UP_TO_DATE);
    await openSite('/stats');
    expectBackupStatus(UP_TO_DATE);

    await pour();
    expectBackupStatus(OUT_OF_DATE);
  });

  it('counts every saved change since the export', async () => {
    await openSite('/stats', [makeBottle()]);
    await exportFile(/Export JSON/);
    await openSite('/bottle/test-alpha-2025');
    click(button(/Log a pour/));
    click(button(/Log a pour/));
    await openSite('/stats');
    expect(dataSection()).toMatch(/\. 2 changes since then aren’t in it/);
  });

  it('is not cleared by Export CSV', async () => {
    await openSite('/stats', [makeBottle()]);
    await exportFile(/Export JSON/);
    await pour();
    await exportFile(/Export CSV/);
    expectBackupStatus(OUT_OF_DATE);
    await openSite('/stats');
    expectBackupStatus(OUT_OF_DATE);
  });
});

describe('CSV and uploaded photos', () => {
  const exportCSV = async () => (await exportFile(/Export CSV/)).text;

  it('Replace keeps the uploaded photo of a bottle with the same id', async () => {
    const original = [makeBottle({ imageUrl: PHOTO_A }), makeBeta({ imageUrl: 'https://example.com/beta.jpg' })];
    await openSite('/stats', original);
    replaceCollection(await chooseImport('edited.csv', (await exportCSV()).replace('Test Alpha', 'Renamed Alpha')));

    expect(stored()).toEqual([{ ...original[0], name: 'Renamed Alpha' }, original[1]]);
  });

  it('leaves the image blank when no bottle has that id', async () => {
    await openSite('/stats', [makeBottle({ imageUrl: PHOTO_A })]);
    const csv = await exportCSV();
    replaceCollection(await chooseImport('edited.csv', csv.replace('test-alpha-2025', 'someone-else')));
    expect(byId('someone-else').imageUrl).toBe('');
  });

  it('respects an image cell that was cleared or changed', async () => {
    await openSite('/stats', [makeBottle({ imageUrl: PHOTO_A }), makeBeta({ imageUrl: PHOTO_B })]);
    const [header, alpha, ...rest] = (await exportCSV()).split(PHOTO_MARKER);
    const csv = `${header}${alpha}https://example.com/new.jpg${rest.join('')}`;
    replaceCollection(await chooseImport('edited.csv', csv));
    expect(byId('test-alpha-2025').imageUrl).toBe('');
    expect(byId('test-beta-2025').imageUrl).toBe('https://example.com/new.jpg');
  });

  it('Add never stores the placeholder text as an image', async () => {
    await openSite('/stats', [makeBottle({ imageUrl: PHOTO_A })]);
    const dialog = await chooseImport('edited.csv', await exportCSV());
    click(within(dialog).getByRole('button', { name: /Add them to my collection/ }));
    expect(stored()).toHaveLength(2);
    expect(byId('test-alpha-2025').imageUrl).toBe(PHOTO_A);
    expect(raw()).not.toContain(PHOTO_MARKER);
  });

  it('says in the dialog how many photos are kept and how many are not in the file', async () => {
    const photos = (n) => Array.from({ length: n }, (_, i) => makeBottle({ id: `b${i}`, name: `Bottle ${i}`, imageUrl: PHOTO_A }));
    await openSite('/stats', photos(5));
    const csv = (await exportCSV()).replace(/^b0,/m, 'x0,').replace(/^b1,/m, 'x1,');
    const dialog = await chooseImport('edited.csv', csv);
    const photoLines = [...dialog.querySelectorAll('p')].map((p) => p.textContent).filter((t) => /^\d+ uploaded photo/.test(t));
    expect(photoLines).toHaveLength(2);
    expect(photoLines[0]).toMatch(/^3 uploaded photos .*kept/);
    expect(photoLines[1]).toMatch(/^2 uploaded photos are not in this file/);
  });
});
