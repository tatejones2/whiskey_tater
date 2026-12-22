/** A soft 1950s boomerang shape, for decorative corners. */
export default function Boomerang({ width = 120, color = 'currentColor', className = '', style }) {
  return (
    <svg
      className={className}
      style={style}
      width={width}
      height={width * 0.55}
      viewBox="0 0 200 110"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M8 92 C 30 20, 80 6, 104 40 C 124 8, 176 6, 194 30 C 170 30, 140 46, 120 80 C 108 100, 92 104, 80 84 C 64 60, 36 70, 8 92 Z"
        fill={color}
      />
    </svg>
  );
}
