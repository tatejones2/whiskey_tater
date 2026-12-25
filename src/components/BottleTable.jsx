import { Link, useNavigate } from 'react-router-dom';
import { formatAge, formatCurrency, formatProof, isBlank } from '../utils/format.js';
import ScoreBadge from './ScoreBadge.jsx';
import StatusPill from './StatusPill.jsx';
import TypeBadge from './TypeBadge.jsx';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'distillery', label: 'Distillery', hideSm: true },
  { key: 'type', label: 'Type', hideSm: true },
  { key: 'proof', label: 'Proof', hideSm: true, num: true },
  { key: 'age', label: 'Age', hideSm: true, num: true },
  { key: 'score', label: 'Score', num: true },
  { key: 'fillLevel', label: 'Status' },
  { key: 'price', label: 'Price', hideSm: true, num: true },
];

export default function BottleTable({ bottles, sort, dir, onSort }) {
  const navigate = useNavigate();
  return (
    <div className="table-wrap">
      <table className="bottle-table">
        <thead>
          <tr>
            {COLUMNS.map((c) => {
              const active = sort === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  className={`${c.hideSm ? 'hide-sm' : ''} ${c.num ? 'is-num' : ''}`}
                  aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  <button type="button" className={`th-btn ${active ? 'is-active' : ''}`} onClick={() => onSort(c.key)}>
                    {c.label}
                    <span className={`th-arrow ${active ? `is-${dir}` : ''}`} aria-hidden="true">
                      ▲
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {bottles.map((b, i) => (
            <tr
              key={b.id}
              className={b.status === 'Empty' ? 'is-empty' : ''}
              style={{ '--i': Math.min(i, 25) }}
              onClick={(e) => {
                if (e.target.closest('a')) return;
                navigate(`/bottle/${encodeURIComponent(b.id)}`);
              }}
            >
              <td className="cell-name">
                <Link to={`/bottle/${encodeURIComponent(b.id)}`}>
                  {b.favorite && <span className="fav-inline" aria-label="Favorite">★ </span>}
                  {b.name}
                </Link>
                <span className="cell-sub num show-sm">
                  {[formatProof(b.proof), formatCurrency(b.price)].filter((x) => x && x !== '—').join(' · ')}
                </span>
              </td>
              <td className="hide-sm">{b.distillery}</td>
              <td className="hide-sm">
                <TypeBadge type={b.type} />
              </td>
              <td className="hide-sm is-num num">{formatProof(b.proof).replace(' proof', '')}</td>
              <td className="hide-sm is-num num">{formatAge(b.age)}</td>
              <td className="is-num">
                <ScoreBadge score={b.score} size="xs" />
              </td>
              <td>
                <StatusPill status={b.status} />
                {b.status === 'Open' && <span className="table-fill num"> {isBlank(b.fillLevel) ? 'Not set' : `${b.fillLevel}%`}</span>}
              </td>
              <td className="hide-sm is-num num">{formatCurrency(b.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
