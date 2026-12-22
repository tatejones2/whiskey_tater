import { useEffect, useId, useState } from 'react';

/**
 * Dual-thumb range slider built from two native range inputs, so it works with
 * keyboard and screen readers. `value` is null (= full range, inactive) or [lo, hi].
 * Calls onChange(null) when set back to the full range.
 */
export default function RangeSlider({ label, min, max, step = 1, value, onChange, format = (v) => v }) {
  const id = useId();
  const [lo, hi] = value || [min, max];
  const [local, setLocal] = useState([lo, hi]);

  useEffect(() => setLocal([lo, hi]), [lo, hi]);

  const commit = (next) => {
    setLocal(next);
    onChange(next[0] <= min && next[1] >= max ? null : next);
  };

  const span = max - min || 1;
  const left = ((local[0] - min) / span) * 100;
  const right = ((local[1] - min) / span) * 100;
  const disabled = max <= min;

  return (
    <div className={`range ${value ? 'is-active' : ''}`}>
      <div className="range__head">
        <span className="range__label" id={`${id}-label`}>
          {label}
        </span>
        <span className="range__values num" aria-live="polite">
          {format(local[0])} – {format(local[1])}
        </span>
      </div>
      <div className="range__track-wrap">
        <div className="range__track" />
        <div className="range__fill" style={{ left: `${left}%`, width: `${right - left}%` }} />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={local[0]}
          disabled={disabled}
          aria-label={`Minimum ${label}`}
          aria-valuetext={String(format(local[0]))}
          onChange={(e) => commit([Math.min(Number(e.target.value), local[1]), local[1]])}
          className="range__input range__input--lo"
          style={{ zIndex: local[0] > max - span * 0.1 ? 5 : 3 }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={local[1]}
          disabled={disabled}
          aria-label={`Maximum ${label}`}
          aria-valuetext={String(format(local[1]))}
          onChange={(e) => commit([local[0], Math.max(Number(e.target.value), local[0])])}
          className="range__input range__input--hi"
          style={{ zIndex: 4 }}
        />
      </div>
    </div>
  );
}
