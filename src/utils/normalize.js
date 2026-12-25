import { MASH_BILLS, STATUSES, WHISKEY_TYPES } from '../config.js';
import { isBlank, makeId, todayISO } from './format.js';
import { isPhotoMarker } from './photos.js';
import { cleanPours } from './pour.js';

/*
 * Tolerant importer. Accepts bottles from this site, from the old Bourbon Tater
 * (Firestore) app, or from hand-made JSON / spreadsheets, and maps them onto the
 * Whiskey Tater data model with sensible defaults for anything missing.
 */

/** Return the first non-blank value among several possible field names (supports "a.b" paths). */
function pick(obj, ...keys) {
  for (const k of keys) {
    const v = k.split('.').reduce((o, part) => (o == null ? undefined : o[part]), obj);
    if (!isBlank(v)) return v;
  }
  return undefined;
}

export function toNumber(v) {
  if (isBlank(v)) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = parseFloat(String(v).replace(/[$,%\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function toBool(v) {
  if (typeof v === 'boolean') return v;
  if (isBlank(v)) return false;
  return /^(true|yes|y|1|x|✓|★)$/i.test(String(v).trim());
}

/** Handles ISO strings, Date objects, Firestore Timestamps ({seconds}), epoch ms, "6/14/2024". */
export function toISODate(v) {
  if (isBlank(v)) return '';
  let d;
  if (v instanceof Date) d = v;
  else if (typeof v === 'object' && v !== null) {
    const secs = v.seconds ?? v._seconds;
    if (secs != null) d = new Date(secs * 1000);
    else if (typeof v.toDate === 'function') d = v.toDate();
  } else if (typeof v === 'number') d = new Date(v > 1e11 ? v : v * 1000);
  else {
    const s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
    if (us) {
      const y = us[3].length === 2 ? `20${us[3]}` : us[3];
      return `${y}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
    }
    d = new Date(s);
  }
  if (!d || Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function normalizeType(raw) {
  if (isBlank(raw)) return 'Bourbon';
  const s = String(raw).toLowerCase();
  const exact = WHISKEY_TYPES.find((t) => t.toLowerCase() === s);
  if (exact) return exact;
  if (/tennessee/.test(s)) return 'Tennessee';
  if (/bourbon/.test(s)) return 'Bourbon';
  if (/\brye\b/.test(s)) return 'Rye';
  if (/wheat/.test(s)) return 'Wheat Whiskey';
  if (/scotch|islay|speyside|highland|lowland|campbeltown/.test(s)) return 'Scotch';
  if (/irish/.test(s)) return 'Irish';
  if (/japan/.test(s)) return 'Japanese';
  if (/canad/.test(s)) return 'Canadian';
  if (/american.*malt|single malt/.test(s)) return 'American Single Malt';
  return 'Other';
}

export function normalizeStatus(raw, fill) {
  const s = String(raw ?? '').toLowerCase().trim();
  if (/^(empty|finished|killed|kicked|done|gone)/.test(s)) return 'Empty';
  if (/^(open|opened|in.?progress|drinking)/.test(s)) return 'Open';
  if (/^(sealed|unopened|new|closed|bunker)/.test(s)) return 'Sealed';
  const exact = STATUSES.find((x) => x.toLowerCase() === s);
  if (exact) return exact;
  if (fill === 0) return 'Empty';
  if (fill != null && fill < 100) return 'Open';
  return 'Sealed';
}

export function normalizeMashBill(raw, type) {
  if (type !== 'Bourbon') return '';
  if (isBlank(raw)) return 'Unknown';
  const s = String(raw).toLowerCase();
  const exact = MASH_BILLS.find((m) => m.toLowerCase() === s);
  if (exact) return exact;
  if (/four|4.?grain/.test(s)) return 'Four Grain';
  // A recipe listing both rye and wheat (plus corn & barley) is a four-grain
  if (/\brye\b/.test(s) && /wheat/.test(s)) return 'Four Grain';
  if (/wheat/.test(s)) return 'Wheated';
  if (/high.?rye/.test(s)) return 'High Rye';
  if (/trad|low.?rye|standard/.test(s)) return 'Traditional';
  // Old site stored free text like "75% corn, 13% rye, 12% malted barley"
  const rye = /(\d+(?:\.\d+)?)\s*%\s*rye/.exec(s);
  if (rye) return Number(rye[1]) >= 20 ? 'High Rye' : 'Traditional';
  if (/corn/.test(s)) return 'Traditional';
  return 'Unknown';
}

/** Guess a subtype from the bottle name, e.g. "Evan Williams Bottled in Bond". */
function subtypeFromName(name, raw) {
  const s = `${name} ${pick(raw, 'tastingNotes.overall', 'personalNotes') ?? ''}`.toLowerCase();
  if (/store pick|single barrel select|private (barrel|selection)/.test(s)) return 'Store Pick';
  if (/bottled.?in.?bond|\bbib\b/.test(s)) return 'Bottled-in-Bond';
  if (/barrel proof|cask strength|barrel strength|full proof/.test(s)) return 'Barrel Proof';
  if (/single barrel/.test(s)) return 'Single Barrel';
  if (/small batch/.test(s)) return 'Small Batch';
  return '';
}

export function toTags(v) {
  if (isBlank(v)) return [];
  const arr = Array.isArray(v) ? v : String(v).split(/[,;|]/);
  return [...new Set(arr.map((t) => String(t).trim()).filter(Boolean))];
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

const IMAGE_KEYS = ['imageUrl', 'image', 'photoURL', 'photoUrl', 'photo', 'img'];

/** The image as given, except the CSV export's "(uploaded photo)" marker, which isn't an image. */
function toImageUrl(raw) {
  const url = String(pick(raw, ...IMAGE_KEYS) ?? '').trim();
  return isPhotoMarker(url) ? '' : url;
}

/**
 * Map one loose record onto the Whiskey Tater schema. Returns null if it has no name.
 * `reservedIds` are kept free for other records when an id has to be made up.
 */
export function normalizeBottle(raw, existingIds = [], reservedIds = []) {
  if (!raw || typeof raw !== 'object') return null;
  const name = pick(raw, 'name', 'title', 'bottle', 'bottleName', 'Name');
  if (isBlank(name)) return null;

  const type = normalizeType(pick(raw, 'type', 'category', 'style', 'whiskeyType', 'Type'));

  let proof = toNumber(pick(raw, 'proof', 'Proof'));
  const abv = toNumber(pick(raw, 'abv', 'ABV'));
  if (proof == null && abv != null) proof = Math.round(abv * 2 * 10) / 10;

  let fillLevel = toNumber(pick(raw, 'fillLevel', 'fill', 'fill_level', 'level', 'remaining'));
  if (fillLevel != null && fillLevel <= 1 && fillLevel > 0 && !Number.isInteger(fillLevel)) fillLevel *= 100;
  if (fillLevel != null) fillLevel = clamp(Math.round(fillLevel), 0, 100);

  const status = normalizeStatus(pick(raw, 'status', 'Status', 'state'), fillLevel);

  let score = toNumber(
    pick(raw, 'score', 'rating', 'points', 'Score', 'tastingNotes.overallScore', 'tastingNotes.score', 'overallScore')
  );
  if (score != null) {
    // Accept 0–10 or 0–5 scales and scale them up
    if (score <= 5 && String(pick(raw, 'ratingScale') || '') === '5') score *= 20;
    else if (score <= 10 && score % 1 !== 0) score *= 10;
    score = clamp(Math.round(score), 0, 100);
  }

  const dateAdded =
    toISODate(pick(raw, 'dateAdded', 'createdAt', 'created', 'addedAt', 'date_added')) ||
    toISODate(pick(raw, 'purchaseDate')) ||
    todayISO();

  const id =
    !isBlank(raw.id) && !existingIds.includes(String(raw.id))
      ? String(raw.id)
      : makeId(name, dateAdded, [...existingIds, ...reservedIds]);

  const age = toNumber(pick(raw, 'age', 'ageYears', 'age_statement', 'ageStatement', 'Age'));

  const bottle = {
    id,
    name: String(name).trim(),
    distillery: String(pick(raw, 'distillery', 'producer', 'maker', 'distiller', 'Distillery') ?? 'Unknown').trim(),
    brand: String(pick(raw, 'brand', 'Brand') ?? '').trim(),
    type,
    subtype: String(pick(raw, 'subtype', 'subType', 'expression', 'bottling') ?? '').trim() || subtypeFromName(name, raw),
    mashBill: normalizeMashBill(pick(raw, 'mashBill', 'mashbill', 'mash_bill', 'mash'), type),
    origin: String(pick(raw, 'origin', 'region', 'state', 'country', 'location') ?? '').trim(),
    proof,
    age: age && age > 0 ? age : null,
    sizeMl: toNumber(pick(raw, 'sizeMl', 'size', 'volume', 'ml')) ?? 750,
    // Only what was actually paid — MSRP isn't the same thing.
    price: toNumber(pick(raw, 'price', 'purchasePrice', 'cost', 'paid', 'Price')),
    purchaseDate: toISODate(pick(raw, 'purchaseDate', 'purchased', 'datePurchased', 'boughtOn')),
    purchasedFrom: String(pick(raw, 'purchasedFrom', 'purchaseLocation', 'store', 'shop', 'source') ?? '').trim(),
    status,
    fillLevel: status === 'Open' ? fillLevel ?? null : status === 'Sealed' ? 100 : 0,
    dateOpened: toISODate(pick(raw, 'dateOpened', 'openedAt', 'opened', 'openDate')),
    score,
    nose: String(pick(raw, 'nose', 'tastingNotes.nose', 'aroma') ?? '').trim(),
    palate: String(pick(raw, 'palate', 'tastingNotes.palate', 'taste') ?? '').trim(),
    finish: String(pick(raw, 'finish', 'tastingNotes.finish') ?? '').trim(),
    // Your own words only (old-site "description" was AI-written marketing copy, so it's not used).
    notes: [
      ...new Set(
        ['notes', 'Notes', 'tastingNotes.overall', 'personalNotes', 'review', 'comments']
          .map((k) => pick(raw, k))
          .filter((v) => !isBlank(v))
          .map((v) => String(v).trim())
      ),
    ].join('\n\n'),
    favorite: toBool(pick(raw, 'favorite', 'favourite', 'fav', 'starred')),
    wouldRebuy: toBool(pick(raw, 'wouldRebuy', 'rebuy', 'would_rebuy', 'buyAgain')),
    tags: toTags(pick(raw, 'tags', 'labels', 'Tags')),
    imageUrl: toImageUrl(raw),
    dateAdded,
  };
  const pours = cleanPours(raw.pours);
  if (pours.length) bottle.pours = pours;
  if (raw.sample) bottle.sample = true;
  if (raw.limitedRelease && !bottle.tags.includes('Limited')) bottle.tags.push('Limited');
  return bottle;
}

/** Pull a list of records out of whatever JSON shape was imported. */
export function extractRecords(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    for (const key of ['bottles', 'collection', 'items', 'data', 'whiskeys', 'records']) {
      if (Array.isArray(data[key])) return data[key];
    }
    // Firestore-style export: { id1: {...}, id2: {...} }
    const vals = Object.entries(data);
    if (vals.length && vals.every(([, v]) => v && typeof v === 'object' && !Array.isArray(v))) {
      return vals.map(([id, v]) => ({ id, ...v }));
    }
  }
  return [];
}

/**
 * Returns { bottles, skipped, total, photoGaps }. `photoGaps` lists the bottles whose
 * uploaded photo the file refers to but can't contain (see photos.js).
 */
export function normalizeCollection(data) {
  const records = extractRecords(data);
  const bottles = [];
  const photoGaps = [];
  // A made-up id must not take one that a later record already has.
  const reservedIds = records.filter((r) => !isBlank(r?.id)).map((r) => String(r.id));
  let skipped = 0;
  for (const r of records) {
    const b = normalizeBottle(r, bottles.map((x) => x.id), reservedIds);
    if (!b) {
      skipped++;
      continue;
    }
    const marker = isPhotoMarker(pick(r, ...IMAGE_KEYS));
    const noImageColumn = !IMAGE_KEYS.some((k) => k in r);
    if (marker || noImageColumn) {
      // Only an id written in the file identifies the bottle. A generated one is a guess.
      photoGaps.push({ index: bottles.length, matchId: String(r.id) === b.id ? b.id : null, marker });
    }
    bottles.push(b);
  }
  return { bottles, skipped, total: records.length, photoGaps };
}
