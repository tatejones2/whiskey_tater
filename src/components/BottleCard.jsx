import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { typeColor } from '../config.js';
import { formatAge, formatProof } from '../utils/format.js';
import BottleImage from './BottleImage.jsx';
import FillBar from './FillBar.jsx';
import ScoreBadge from './ScoreBadge.jsx';
import StatusPill from './StatusPill.jsx';
import TypeBadge from './TypeBadge.jsx';

export default function BottleCard({ bottle, index = 0, compact = false }) {
  const ref = useRef(null);

  // Subtle 3D tilt that follows the pointer.
  const onMove = (e) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  const status = bottle.status;
  return (
    <Link
      ref={ref}
      to={`/bottle/${encodeURIComponent(bottle.id)}`}
      className={`bottle-card ${status === 'Empty' ? 'is-empty' : ''} ${compact ? 'bottle-card--compact' : ''}`}
      style={{ '--i': Math.min(index, 20), '--tint': typeColor(bottle.type) }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <div className="bottle-card__media">
        <div className="bottle-card__arch" aria-hidden="true" />
        <BottleImage bottle={bottle} className="bottle-card__img" />
        {bottle.favorite && (
          <span className="fav-star" title="Favorite" aria-label="Favorite">
            ★
          </span>
        )}
        <div className="bottle-card__score">
          <ScoreBadge score={bottle.score} size={compact ? 'sm' : 'md'} />
        </div>
      </div>
      <div className="bottle-card__body">
        <TypeBadge type={bottle.type} />
        <h3 className="bottle-card__name">{bottle.name}</h3>
        <p className="bottle-card__distillery">{bottle.distillery}</p>
        {!compact && (
          <p className="bottle-card__meta num">
            {formatProof(bottle.proof)} · {formatAge(bottle.age)}
          </p>
        )}
        <div className="bottle-card__status">
          <StatusPill status={status} />
          {status === 'Open' && <FillBar level={bottle.fillLevel} thin />}
        </div>
      </div>
    </Link>
  );
}
