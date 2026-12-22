/*
 * Uploaded photos live inside the bottle as data URLs. A CSV can't carry them, so
 * the export writes a marker instead. These helpers make sure an import never
 * stores that marker, and that replacing from a CSV doesn't throw photos away.
 */
export const PHOTO_MARKER = '(uploaded photo)';

export const isPhotoMarker = (v) => typeof v === 'string' && v.trim().toLowerCase() === PHOTO_MARKER;
export const isUploadedPhoto = (v) => typeof v === 'string' && v.startsWith('data:');

const hasUploadedPhoto = (b) => isUploadedPhoto(b?.imageUrl);

/**
 * Put uploaded photos from the current collection back into imported bottles.
 * `photoGaps` comes from normalizeCollection: which bottles had the marker, and
 * which had no image column at all. Returns { bottles, kept, missing }, where
 * `missing` counts photos the file mentions that aren't available here.
 */
export function restorePhotos({ bottles, photoGaps = [] }, current) {
  const photos = new Map(current.filter(hasUploadedPhoto).map((b) => [b.id, b.imageUrl]));
  const out = [...bottles];
  let kept = 0;
  let missing = 0;
  for (const { index, matchId, marker } of photoGaps) {
    const photo = matchId === null ? undefined : photos.get(matchId);
    if (photo) {
      out[index] = { ...out[index], imageUrl: photo };
      kept++;
    } else if (marker) missing++;
  }
  return { bottles: out, kept, missing };
}
