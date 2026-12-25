/*
 * Helpers for tests that drive the whole site in jsdom, starting from the real
 * entry point (main.jsx). All data here is made up.
 */
import ReactDOM from 'react-dom/client';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';

// Newer Node versions have their own localStorage global, which hides jsdom's. Use jsdom's everywhere.
for (const name of ['localStorage', 'sessionStorage', 'Storage']) {
  Object.defineProperty(globalThis, name, { value: globalThis.jsdom.window[name], configurable: true, writable: true });
}

export const KEY = 'whiskeyCollection.v1';
export const CORRUPT_KEY = 'whiskeyCollection.v1.corrupt';
export const BACKUP_KEY = 'whiskeyCollection.backup.v1';
export const PHOTO_MARKER = '(uploaded photo)';
export const PHOTO_A = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ+synthetic/A==';
export const PHOTO_B = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ+synthetic/B==';

export const makeBottle = (over = {}) => ({
  id: 'test-alpha-2025',
  name: 'Test Alpha',
  distillery: 'Example Distilling',
  brand: '',
  type: 'Bourbon',
  subtype: '',
  mashBill: 'High Rye',
  origin: 'Nowhere, USA',
  proof: 100,
  age: null,
  sizeMl: 750,
  price: 40,
  purchaseDate: '2025-01-02',
  purchasedFrom: 'Example Shop',
  status: 'Open',
  fillLevel: 50,
  dateOpened: '2025-01-03',
  score: 88,
  nose: 'oak',
  palate: 'honey',
  finish: 'long',
  notes: 'line one\nline "two", with a comma',
  favorite: true,
  wouldRebuy: false,
  tags: ['Test'],
  imageUrl: '',
  dateAdded: '2025-01-02',
  ...over,
});
export const makeBeta = (over = {}) => makeBottle({ id: 'test-beta-2025', name: 'Test Beta', ...over });

/** What is in storage right now, exactly / parsed. */
export const raw = (key = KEY) => window.localStorage.getItem(key);
export const stored = () => JSON.parse(raw());
export const storedValues = () => Object.keys(window.localStorage).map((k) => window.localStorage.getItem(k));

export const downloads = [];
let root = null;

/** Call from beforeEach. */
export function setupBrowser() {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.localStorage.clear();
  window.sessionStorage.clear();
  downloads.length = 0;
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  window.matchMedia = (query) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} });
  URL.createObjectURL = (blob) => {
    downloads.push({ blob });
    return 'blob:test';
  };
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    if (this.download) downloads.at(-1).name = this.download;
  });
}

/** Call from afterEach. */
export async function teardownBrowser() {
  await closeSite();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  window.location.hash = '';
}

/** Start the site at a hash path. `data` is an array of bottles, or a raw string to store as is. */
export async function openSite(path = '/', data) {
  await closeSite();
  if (data !== undefined) window.localStorage.setItem(KEY, typeof data === 'string' ? data : JSON.stringify(data));
  window.location.hash = `#${path}`;
  document.body.innerHTML = '<div id="root"></div>';
  vi.resetModules();
  const createRoot = ReactDOM.createRoot;
  const spy = vi.spyOn(ReactDOM, 'createRoot').mockImplementation((...args) => (root = createRoot(...args)));
  await act(async () => {
    await import('../main.jsx');
  });
  spy.mockRestore();
}

export async function closeSite() {
  if (root) await act(async () => root.unmount());
  root = null;
}

/** Make writes fail for the keys `match` accepts. Returns a function that lets them succeed again. */
export function failWrites(match = (key) => key === KEY, name = 'QuotaExceededError') {
  const original = Storage.prototype.setItem;
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function setItem(key, value) {
    if (match(key)) throw new DOMException('simulated', name);
    return original.call(this, key, value);
  });
  return () => spy.mockRestore();
}

export const click = (el) => fireEvent.click(el);
export const button = (name) => screen.getByRole('button', { name });
export const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
export const pageText = () => document.body.textContent;

export const SAVE_FAILED = /storage (is )?full|could ?n[o’']t (be )?save|not saved|could not (be )?save/i;
export const DAMAGED = /damaged|corrupt|unreadable|could ?n[o’']t (be )?read|could not (be )?read/i;

/** Choose a file in Stats → Import and wait for the confirmation dialog. */
export async function chooseImport(name, content) {
  const file = new File([content], name);
  file.text = async () => content;
  fireEvent.change(document.querySelector('.data-menu input[type="file"]'), { target: { files: [file] } });
  return screen.findByRole('dialog');
}
export const replaceCollection = (dialog) => click(within(dialog).getByRole('button', { name: 'Replace collection' }));

export async function exportFile(name) {
  const before = downloads.length;
  click(button(name));
  await waitFor(() => {
    if (downloads.length === before) throw new Error('nothing was downloaded');
  });
  return lastDownload();
}

export function lastDownload() {
  const { blob, name } = downloads.at(-1);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name, text: reader.result });
    reader.onerror = reject;
    reader.readAsText(blob);
  });
}

/** Log a pour on the bottle page: opens the dialog (unless it's still open) and confirms it. */
export function logPour(note) {
  const named = { name: /Log a pour|How full/ };
  const openDialog = () => screen.queryAllByRole('dialog', named).find((d) => !d.closest('.is-closing'));
  let dialog = openDialog();
  if (!dialog) {
    click(button(/Log a pour/));
    dialog = openDialog();
  }
  if (note) fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: note } });
  click(within(dialog).getByRole('button', { name: 'Log the pour' }));
}
