/** A mid-century "atomic" starburst. `points` spikes, alternating long/short. */
export default function Starburst({ size = 48, points = 12, color = 'currentColor', inner = 0.38, className = '', style }) {
  const r = 50;
  const coords = [];
  const n = points * 2;
  for (let i = 0; i < n; i++) {
    const long = i % 4 === 0;
    const rad = i % 2 === 0 ? (long ? r : r * 0.78) : r * inner;
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    coords.push(`${(50 + rad * Math.cos(a)).toFixed(2)},${(50 + rad * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <polygon points={coords.join(' ')} fill={color} />
    </svg>
  );
}
