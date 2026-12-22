import { typeColor } from '../config.js';

export default function TypeBadge({ type, className = '' }) {
  return (
    <span className={`type-badge ${className}`} style={{ '--badge': typeColor(type) }}>
      {type}
    </span>
  );
}
