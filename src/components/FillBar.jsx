import { useEffect, useState } from 'react';

/** Thin bar showing how much is left. Animates from empty on mount. */
export default function FillBar({ level = 0, showLabel = false, thin = false }) {
  const pct = Math.max(0, Math.min(100, Number(level) || 0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  return (
    <div className={`fill-bar ${thin ? 'fill-bar--thin' : ''}`}>
      <div
        className="fill-bar__track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={`Fill level ${pct}%`}
      >
        <div className="fill-bar__fill" style={{ width: `${shown}%` }} />
      </div>
      {showLabel && <span className="fill-bar__label num">{pct}% left</span>}
    </div>
  );
}
