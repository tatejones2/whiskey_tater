import { useState } from 'react';
import { resolveImage } from '../utils/format.js';
import BottlePlaceholder from './BottlePlaceholder.jsx';

/** The bottle's photo, or the illustrated placeholder if there is none (or it fails to load). */
export default function BottleImage({ bottle, className = '', animate = true }) {
  // Remember which source failed, not just that one did, so a new source gets its own try.
  const [failedSrc, setFailedSrc] = useState(null);
  const src = resolveImage(bottle.imageUrl);
  if (src && src !== failedSrc) {
    return (
      <img
        key={src}
        className={`bottle-photo ${className}`}
        src={src}
        alt={bottle.name}
        loading="lazy"
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <BottlePlaceholder
      className={className}
      type={bottle.type}
      status={bottle.status}
      fillLevel={bottle.fillLevel}
      seed={bottle.id}
      animate={animate}
      title={`${bottle.name} (no photo)`}
    />
  );
}
