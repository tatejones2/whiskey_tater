import { useCountUp } from '../hooks/useCountUp.js';
import { getScoreBand } from '../utils/score.js';
import { isBlank } from '../utils/format.js';
import Starburst from './decor/Starburst.jsx';

/** Big number in a circle, colored by score band. "—" when unrated. */
export default function ScoreBadge({ score, size = 'md', animate = false, showLabel = false }) {
  const band = getScoreBand(score);
  const rated = !isBlank(score);
  const shown = useCountUp(rated ? Number(score) : null, { enabled: animate && rated });
  const label = rated ? `Score ${score} out of 100, ${band.label}` : 'Not rated yet';

  return (
    <div className={`score-badge score-badge--${size} band-${band.key}`} style={{ '--band': band.color }}>
      <div className="score-badge__ring" role="img" aria-label={label} title={label}>
        {band.starburst && <Starburst className="score-badge__burst" color="var(--mustard)" points={12} size="100%" />}
        <span className="score-badge__num num" aria-hidden="true">
          {rated ? Math.round(animate ? shown : score) : '—'}
        </span>
      </div>
      {showLabel && <span className="score-badge__label">{band.label}</span>}
    </div>
  );
}
