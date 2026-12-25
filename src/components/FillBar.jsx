import { useEffect, useState } from 'react';
import { isBlank } from '../utils/format.js';

/** Thin bar showing how much is left. Animates from empty on mount. A blank level shows "Not set". */
export default function FillBar({ level, showLabel = false, thin = false }) {
  const unknown = isBlank(level);
  const pct = unknown ? 0 : Math.max(0, Math.min(100, Number(level) || 0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  return (
    <div className={`fill-bar ${thin ? 'fill-bar--thin' : ''} ${unknown ? 'fill-bar--unknown' : ''}`}>
      <div
        className="fill-bar__track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={unknown ? undefined : pct}
        aria-label={unknown ? 'Fill level not set' : `Fill level ${pct}%`}
      >
        <div className="fill-bar__fill" style={{ width: `${shown}%` }} />
      </div>
      {(showLabel || unknown) && <span className="fill-bar__label num">{unknown ? 'Not set' : `${pct}% left`}</span>}
    </div>
  );
}
