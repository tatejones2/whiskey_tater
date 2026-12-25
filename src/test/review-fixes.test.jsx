// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CORRUPT_KEY, KEY, PHOTO_A, PHOTO_B, PHOTO_MARKER, SAVE_FAILED, button, chooseImport, click, exportFile, failWrites, makeBeta,
  makeBottle, openSite, pageText, raw, replaceCollection, setupBrowser, stored, teardownBrowser, type, logPour,
} from './app.jsx';

beforeEach(setupBrowser);
afterEach(teardownBrowser);

const gamma = (over) => makeBottle({ id: 'test-gamma-2025', name: 'Test Gamma', ...over });
/** Another tab saves, and this one hasn't received the storage event yet. */
const otherTabSaves = (bottles) => window.localStorage.setItem(KEY, JSON.stringify(bottles));
const dataSection = () => document.getElementById('data').textContent;

describe('changes another tab saved a moment ago', () => {
  it('survive "Add them"', async () => {
    await openSite('/stats', [makeBottle()]);
    const dialog = await chooseImport('more.json', JSON.stringify([gamma()]));
    otherTabSaves([makeBottle({ notes: 'from the other tab' }), makeBeta()]);
    click(within(dialog).getByRole('button', { name: /Add them/ }));

    expect(stored().map((b) => b.name)).toEqual(['Test Alpha', 'Test Beta', 'Test Gamma']);
    expect(stored()[0].notes).toBe('from the other tab');
  });

  it('supply the photo that a CSV Replace keeps', async () => {
    await openSite('/stats', [makeBottle({ imageUrl: PHOTO_A })]);
    const csv = `id,name,imageUrl\ntest-alpha-2025,Test Alpha,${PHOTO_MARKER}`;
    const dialog = await chooseImport('bottles.csv', csv);
    otherTabSaves([makeBottle({ imageUrl: PHOTO_B })]);
    replaceCollection(dialog);

    expect(stored()[0].imageUrl).toBe(PHOTO_B);
  });

  it('are in the JSON export', async () => {
    await openSite('/stats', [makeBottle()]);
    otherTabSaves([makeBottle(), makeBeta()]);
    const { text } = await exportFile(/Export JSON/);

    expect(JSON.parse(text)).toEqual({ bottles: stored(), wishlist: [] });
    expect(dataSection()).toMatch(/No changes since/);
  });
});

/** The pour just logged adds a history entry; these tests are about the other fields. */
const withoutPours = ({ pours, ...b }) => b;

describe('repairing damaged records', () => {
  it('changes only the unusable fields', async () => {
    const good = { name: 'Test Single Barrel', subtype: '', score: 9.5, notes: ' spaced ', futureField: { kept: true } };
    await openSite('/bottle/test-alpha-2025', [makeBottle({ ...good, tags: 'One, Two', price: '$45', origin: { x: 1 } })]);
    logPour();

    const { origin, ...rest } = makeBottle({ ...good, tags: ['One', 'Two'], price: 45, fillLevel: 45 });
    expect(stored().map(withoutPours)).toEqual([rest]);
  });

  it('gives a duplicate a new id and nothing else, without taking a later bottle’s id', async () => {
    const twin = makeBottle({ score: 9.5 });
    const later = makeBottle({ id: 'test-alpha-2025-2', name: 'Later' });
    await openSite('/bottle/test-alpha-2025-2', [makeBottle(), twin, later]);
    logPour();

    expect(stored().map(withoutPours)).toEqual([makeBottle(), { ...twin, id: 'test-alpha-2025-3' }, { ...later, fillLevel: 45 }]);
    expect(stored()[2].pours).toHaveLength(1);
  });
});

describe('a failed save', () => {
  it('is reported once in a form, and not after Cancel', async () => {
    await openSite('/bottle/test-alpha-2025/edit', [makeBottle()]);
    failWrites();
    type('General notes', 'a new note');
    click(button('Save changes'));

    const alerts = screen.getAllByRole('alert').filter((el) => SAVE_FAILED.test(el.textContent));
    expect(alerts).toHaveLength(1);
    expect(alerts[0].closest('.form-actions')).not.toBeNull();
    click(button('Cancel'));
    await waitFor(() => expect(button(/Log a pour/)).toBeTruthy());
    expect(pageText()).not.toMatch(SAVE_FAILED);
  });

  it('suggests discarding the damaged copy when there is one', async () => {
    window.localStorage.setItem(CORRUPT_KEY, 'an earlier damaged copy');
    await openSite('/bottle/test-alpha-2025', [makeBottle()]);
    failWrites();
    logPour();

    expect(document.querySelector('.storage-warning').textContent).toMatch(/full.*download the damaged data and then discard it/);
  });
});

it('does not say "no changes" after an export and a reset', async () => {
  await openSite('/stats', [makeBottle()]);
  await exportFile(/Export JSON/);
  click(button(/Reset to repo data/));
  click(button('Reset'));

  expect(raw()).toBeNull();
  expect(dataSection()).not.toMatch(/No changes since/);
  expect(dataSection()).toMatch(/Last JSON export: .*gone back to the repo data/);
});

it('importing keeps a row’s own id and photo when an earlier row has no id', async () => {
  await openSite('/stats', [makeBottle({ imageUrl: PHOTO_A })]);
  const row = (id, notes) => `${id},Test Alpha,2025-01-02,${notes},${PHOTO_MARKER}`;
  replaceCollection(await chooseImport('b.csv', ['id,name,dateAdded,notes,imageUrl', row('', 'no id'), row('test-alpha-2025', 'has id')].join('\n')));

  expect(stored().map((b) => [b.notes, b.id, b.imageUrl])).toEqual([
    ['no id', 'test-alpha-2025-2', ''],
    ['has id', 'test-alpha-2025', PHOTO_A],
  ]);
});

it('says so when the page crashes again after going back', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.doMock('../hooks/useCollection.jsx', async (original) => ({
    ...(await original()),
    CollectionProvider: () => {
      throw new Error('simulated crash');
    },
  }));
  try {
    await openSite('/stats', [makeBottle()]).catch(() => {});
    expect(pageText()).not.toMatch(/didn’t help/);
    fireEvent.click(button('Back to the collection'));
    expect(pageText()).toMatch(/Going back didn’t help.*Download it.*reload the page/);
    expect(button('Reload the page')).toBeTruthy();
  } finally {
    vi.doUnmock('../hooks/useCollection.jsx');
  }
});
