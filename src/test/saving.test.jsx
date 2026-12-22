// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BACKUP_KEY, SAVE_FAILED, button, chooseImport, click, failWrites, makeBeta, makeBottle, openSite, pageText, raw,
  replaceCollection, setupBrowser, stored, teardownBrowser, type,
} from './app.jsx';

beforeEach(setupBrowser);
afterEach(teardownBrowser);

const fillNewBottle = () => {
  type(/^Name/, 'Test Gamma');
  type(/^Distillery/, 'Example Distilling');
  type(/^Proof/, '90');
};
const savedToast = () => screen.queryByText(/^Saved/);

describe('when the browser refuses to save', () => {
  it.each(['QuotaExceededError', 'SecurityError'])('adding a bottle says so and keeps the form filled in (%s)', async (name) => {
    await openSite('/add', [makeBottle()]);
    const before = raw();
    failWrites(undefined, name);
    fillNewBottle();
    click(button('Add to collection'));

    expect(savedToast()).toBeNull();
    expect(screen.getAllByRole('alert').map((el) => el.textContent).join(' ')).toMatch(SAVE_FAILED);
    expect(screen.getByLabelText(/^Name/).value).toBe('Test Gamma');
    expect(raw()).toBe(before);
  });

  it('retrying after a failed add saves the bottle once', async () => {
    await openSite('/add', [makeBottle()]);
    const allowWrites = failWrites();
    fillNewBottle();
    click(button('Add to collection'));
    allowWrites();
    click(button('Add to collection'));

    expect(stored().map((b) => b.name)).toEqual(['Test Alpha', 'Test Gamma']);
    expect(savedToast()).not.toBeNull();
    expect(pageText()).not.toMatch(SAVE_FAILED);
  });

  it('editing a bottle keeps the edits on screen and the stored copy unchanged', async () => {
    await openSite('/bottle/test-alpha-2025/edit', [makeBottle()]);
    const before = raw();
    failWrites();
    type('General notes', 'a new note');
    click(button('Save changes'));

    expect(savedToast()).toBeNull();
    expect(pageText()).toMatch(SAVE_FAILED);
    expect(screen.getByLabelText('General notes').value).toBe('a new note');
    expect(raw()).toBe(before);
  });

  it('logging a pour leaves the level alone and does not claim success', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle()]);
    const before = raw();
    failWrites();
    click(button(/Log a pour/));

    expect(screen.queryByText(/Poured one/)).toBeNull();
    expect(pageText()).toMatch(SAVE_FAILED);
    expect(screen.getByText('50% left')).toBeTruthy();
    expect(raw()).toBe(before);
  });

  it('deleting leaves the bottle in place and does not claim success', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle(), makeBeta()]);
    const before = raw();
    failWrites();
    click(button('Delete'));
    click(button('Delete bottle'));

    expect(screen.queryByText(/^Deleted/)).toBeNull();
    expect(pageText()).toMatch(SAVE_FAILED);
    expect(raw()).toBe(before);
    window.location.hash = '#/';
    await waitFor(() => expect(document.querySelectorAll('.bottle-card')).toHaveLength(2));
  });

  it('importing leaves the collection alone and does not claim success', async () => {
    await openSite('/stats', [makeBottle()]);
    const before = raw();
    const dialog = await chooseImport('new.json', JSON.stringify([makeBeta()]));
    failWrites();
    replaceCollection(dialog);

    expect(screen.queryByText(/^Imported/)).toBeNull();
    expect(pageText()).toMatch(SAVE_FAILED);
    expect(raw()).toBe(before);
    expect(screen.queryAllByText('Test Beta')).toHaveLength(0);
  });

  it('resetting leaves the collection alone and does not claim success', async () => {
    await openSite('/stats', [makeBottle()]);
    const before = raw();
    // A failed reset throws from an event handler on the old code; report it as a plain failure.
    const swallow = (e) => e.preventDefault();
    window.addEventListener('error', swallow);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('simulated', 'SecurityError');
    });
    click(button(/Reset to repo data/));
    click(button('Reset'));
    window.removeEventListener('error', swallow);

    expect(screen.queryByText('Reset to repo data', { selector: '.toast span' })).toBeNull();
    expect(raw()).toBe(before);
    expect(screen.getAllByText('Test Alpha').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  });
});

describe('saving', () => {
  it('clears the storage warning once a later save works', async () => {
    await openSite('/bottle/test-alpha-2025', [makeBottle()]);
    const allowWrites = failWrites();
    click(button(/Log a pour/));
    expect(document.querySelector('.storage-warning')).not.toBeNull();
    allowWrites();
    click(button(/Log a pour/));

    expect(document.querySelector('.storage-warning')).toBeNull();
    expect(stored()[0].fillLevel).toBe(45);
  });

  it('still works when only the backup reminder cannot be stored', async () => {
    await openSite('/add', [makeBottle()]);
    failWrites((key) => key === BACKUP_KEY);
    fillNewBottle();
    click(button('Add to collection'));

    expect(stored()).toHaveLength(2);
    expect(savedToast()).not.toBeNull();
  });
});

describe('saving while a photo is processing', () => {
  let finishPhoto;
  let failPhoto;
  const NEW_PHOTO = 'data:image/jpeg;base64,/9j/processed==';

  beforeEach(() => {
    // jsdom cannot decode images, so stand in for the browser's decoder and canvas.
    vi.stubGlobal(
      'Image',
      class {
        width = 100;
        height = 200;
        naturalWidth = 100;
        naturalHeight = 200;
        set src(_) {
          finishPhoto = () => this.onload();
          failPhoto = () => this.onerror(new Error('unreadable'));
        }
      }
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage() {}, fillRect() {} });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(NEW_PHOTO);
    finishPhoto = null;
  });
  afterEach(() => vi.unstubAllGlobals());

  const upload = async () => {
    const file = new File(['fake'], 'photo.jpg', { type: 'image/jpeg' });
    fireEvent.change(document.querySelector('.file-btn input'), { target: { files: [file] } });
    await waitFor(() => expect(finishPhoto).not.toBeNull());
  };
  const submitButton = () => document.querySelector('.bottle-form button[type="submit"]');

  it('waits for the photo, then saves it with the bottle', async () => {
    await openSite('/bottle/test-alpha-2025/edit', [makeBottle()]);
    const before = raw();
    await upload();

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent).toBe('Processing photo…');
    fireEvent.submit(document.querySelector('.bottle-form')); // e.g. Enter in a text field
    expect(raw()).toBe(before);

    finishPhoto();
    await waitFor(() => expect(submitButton().disabled).toBe(false));
    click(button('Save changes'));
    expect(stored()[0].imageUrl).toBe(NEW_PHOTO);
  });

  it('can be saved again after an unreadable photo', async () => {
    await openSite('/bottle/test-alpha-2025/edit', [makeBottle()]);
    await upload();
    expect(submitButton().disabled).toBe(true);
    failPhoto();
    await screen.findByText(/image couldn’t be read/);

    expect(submitButton().disabled).toBe(false);
    click(button('Save changes'));
    expect(savedToast()).not.toBeNull();
  });
});
