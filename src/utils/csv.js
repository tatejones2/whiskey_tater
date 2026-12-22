import { isUploadedPhoto, PHOTO_MARKER } from './photos.js';

export const CSV_COLUMNS = [
  'id', 'name', 'distillery', 'brand', 'type', 'subtype', 'mashBill', 'origin', 'proof', 'age',
  'sizeMl', 'price', 'purchaseDate', 'purchasedFrom', 'status', 'fillLevel', 'dateOpened', 'score',
  'nose', 'palate', 'finish', 'notes', 'favorite', 'wouldRebuy', 'tags', 'imageUrl', 'dateAdded',
];

export function escapeCell(v) {
  if (v === null || v === undefined) return '';
  let s = Array.isArray(v) ? v.join('; ') : String(v);
  // Photos stored as data URLs are huge — leave them out of spreadsheets.
  if (isUploadedPhoto(s)) s = PHOTO_MARKER;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(bottles) {
  const rows = [CSV_COLUMNS.join(',')];
  for (const b of bottles) rows.push(CSV_COLUMNS.map((c) => escapeCell(b[c])).join(','));
  return rows.join('\r\n');
}

/** Minimal RFC-4180 parser → array of objects keyed by header row. */
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ''])));
}

export function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
