/** Orbiting-ellipse atomic accent. */
export default function Atom({ size = 80, color = 'currentColor', className = '', style }) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g fill="none" stroke={color} strokeWidth="3">
        <ellipse cx="50" cy="50" rx="46" ry="16" />
        <ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(60 50 50)" />
        <ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(120 50 50)" />
      </g>
      <circle cx="50" cy="50" r="7" fill={color} />
    </svg>
  );
}
