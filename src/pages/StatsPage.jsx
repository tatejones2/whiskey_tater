import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BottleCard from '../components/BottleCard.jsx';
import DataMenu from '../components/DataMenu.jsx';
import Atom from '../components/decor/Atom.jsx';
import Starburst from '../components/decor/Starburst.jsx';
import { STATUSES, WHISKEY_TYPES, typeColor } from '../config.js';
import { useCollection } from '../hooks/useCollection.jsx';
import { useCountUp } from '../hooks/useCountUp.js';
import { formatCurrency, isBlank } from '../utils/format.js';
import { averageScore, SCORE_BUCKETS } from '../utils/score.js';
import { sortBottles } from '../utils/sort.js';

const STATUS_COLORS = { Sealed: 'var(--teal)', Open: 'var(--avocado)', Empty: 'var(--muted)' };

/** Grow-in animation trigger: false on first paint, true right after. */
function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setM(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return m;
}

function StatTile({ label, value, format = (v) => Math.round(v), sub }) {
  const v = useCountUp(value ?? 0, { duration: 1200 });
  return (
    <div className="stat-tile">
      <span className="stat-tile__label">{label}</span>
      <span className="stat-tile__value num">{value == null ? '—' : format(v)}</span>
      {sub && <span className="stat-tile__sub">{sub}</span>}
    </div>
  );
}

/** Horizontal bar list. Each row is a link to the filtered collection. */
function BarList({ rows, total, unit = 'bottle' }) {
  const mounted = useMounted();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="bar-list">
      {rows.map((r, i) => {
        const pct = total ? Math.round((r.value / total) * 100) : 0;
        const tip = `${r.label}: ${r.value} ${r.value === 1 ? unit : `${unit}s`} · ${pct}% of collection`;
        return (
          <li key={r.label} style={{ '--i': i }}>
            <Link to={r.to} className="bar-row" aria-label={`${tip}. Show these bottles.`} data-tip={tip}>
              <span className="bar-row__label">{r.label}</span>
              <span className="bar-row__track">
                <span
                  className="bar-row__bar"
                  style={{ width: mounted ? `${(r.value / max) * 100}%` : 0, background: r.color || 'var(--teak)' }}
                />
              </span>
              <span className="bar-row__value num">{r.value}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function StatusBar({ counts, total }) {
  const mounted = useMounted();
  return (
    <div className="status-chart">
      <div className="seg-bar" role="img" aria-label={STATUSES.map((s) => `${s} ${counts[s]}`).join(', ')}>
        {STATUSES.filter((s) => counts[s] > 0).map((s) => (
          <Link
            key={s}
            to={`/?status=${s}`}
            className="seg-bar__seg"
            style={{ flexGrow: mounted ? counts[s] : 0.0001, background: STATUS_COLORS[s] }}
            data-tip={`${s}: ${counts[s]} · ${Math.round((counts[s] / total) * 100)}%`}
            aria-label={`${s}: ${counts[s]} bottles`}
          />
        ))}
      </div>
      <ul className="legend">
        {STATUSES.map((s) => (
          <li key={s}>
            <span className="legend__swatch" style={{ background: STATUS_COLORS[s] }} aria-hidden="true" />
            {s} <strong className="num">{counts[s]}</strong>
            <span className="muted num"> ({total ? Math.round((counts[s] / total) * 100) : 0}%)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScoreColumns({ buckets }) {
  const mounted = useMounted();
  const max = Math.max(1, ...buckets.map((b) => b.value));
  return (
    <div className="columns-chart">
      {buckets.map((b, i) => (
        <Link key={b.label} to={b.to} className="col" style={{ '--i': i }} data-tip={`${b.label}: ${b.value} rated bottles`} aria-label={`Score ${b.label}: ${b.value} bottles`}>
          <span className="col__value num">{b.value}</span>
          <span className="col__track">
            <span className="col__bar" style={{ height: mounted ? `${(b.value / max) * 100}%` : 0, background: b.color, minHeight: b.value ? 4 : 0 }} />
          </span>
          <span className="col__label num">{b.label}</span>
        </Link>
      ))}
    </div>
  );
}

const BUCKET_RANGES = { '<70': '0-69', '70–79': '70-79', '80–89': '80-89', '90+': '90-100' };

export default function StatsPage() {
  const { bottles } = useCollection();
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === '#data') {
      const t = setTimeout(() => document.getElementById('data')?.scrollIntoView({ behavior: 'smooth' }), 120);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [hash]);

  const s = useMemo(() => {
    const total = bottles.length;
    const value = bottles.reduce((sum, b) => sum + (Number(b.price) || 0), 0);
    const rated = bottles.filter((b) => !isBlank(b.score));
    const byType = WHISKEY_TYPES.map((t) => ({
      label: t,
      value: bottles.filter((b) => b.type === t).length,
      color: typeColor(t),
      to: `/?type=${encodeURIComponent(t)}`,
    })).filter((r) => r.value > 0);
    const status = Object.fromEntries(STATUSES.map((st) => [st, bottles.filter((b) => b.status === st).length]));
    const buckets = SCORE_BUCKETS.map((bk) => ({
      label: bk.label,
      color: bk.color,
      value: rated.filter((b) => bk.test(Number(b.score))).length,
      to: `/?score=${BUCKET_RANGES[bk.label]}&unrated=0`,
    }));
    const distMap = new Map();
    bottles.forEach((b) => distMap.set(b.distillery, (distMap.get(b.distillery) || 0) + 1));
    const distilleries = [...distMap.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([label, v]) => ({ label, value: v, to: `/?dist=${encodeURIComponent(label)}`, color: 'var(--teak)' }));
    const proofs = bottles.map((b) => Number(b.proof)).filter(Boolean);
    return {
      total,
      value,
      avg: averageScore(bottles),
      avgProof: proofs.length ? proofs.reduce((a, b) => a + b, 0) / proofs.length : null,
      ratedCount: rated.length,
      byType,
      status,
      buckets,
      distilleries,
      top: sortBottles(rated, 'score', 'desc').slice(0, 5),
      recent: sortBottles(bottles, 'dateAdded', 'desc').slice(0, 5),
      favorites: bottles.filter((b) => b.favorite).length,
    };
  }, [bottles]);

  return (
    <div className="page page-stats">
      <section className="hero hero--stats">
        <Atom className="hero__atom spin-slow" size={160} color="var(--teal)" />
        <div className="hero__text">
          <p className="eyebrow">By the numbers</p>
          <h1 className="page-title">
            Stats
            <Starburst size={34} points={8} color="var(--burnt-orange)" className="title-burst" />
          </h1>
        </div>
      </section>

      {s.total === 0 ? (
        <p className="muted">No bottles yet — stats will appear once you add some.</p>
      ) : (
        <>
          <div className="stat-tiles">
            <StatTile label="Total bottles" value={s.total} sub={`${s.favorites} favorites`} />
            <StatTile label="Collection value" value={s.value} format={formatCurrency} sub="what you paid" />
            <StatTile label="Average score" value={s.avg} format={(v) => v.toFixed(1)} sub={`${s.ratedCount} rated`} />
            <StatTile label="Average proof" value={s.avgProof} format={(v) => v.toFixed(1)} sub="across the shelf" />
          </div>

          <div className="chart-grid">
            <section className="chart-card" aria-labelledby="ch-type">
              <h2 id="ch-type" className="chart-card__title">
                Bottles by type
              </h2>
              <BarList rows={s.byType} total={s.total} />
            </section>

            <section className="chart-card" aria-labelledby="ch-status">
              <h2 id="ch-status" className="chart-card__title">
                Bottles by status
              </h2>
              <StatusBar counts={s.status} total={s.total} />
              <h2 id="ch-score" className="chart-card__title chart-card__title--spaced">
                Score distribution
              </h2>
              <ScoreColumns buckets={s.buckets} />
            </section>

            <section className="chart-card" aria-labelledby="ch-dist">
              <h2 id="ch-dist" className="chart-card__title">
                Top distilleries
              </h2>
              <BarList rows={s.distilleries} total={s.total} />
            </section>
          </div>

          <section className="stats-row" aria-labelledby="top-heading">
            <h2 id="top-heading" className="section-title">
              ★ Top 5 rated
            </h2>
            <ol className="bottle-grid bottle-grid--compact">
              {s.top.map((b, i) => (
                <li key={b.id} className="ranked" data-rank={i + 1}>
                  <BottleCard bottle={b} index={i} compact />
                </li>
              ))}
            </ol>
          </section>

          <section className="stats-row" aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="section-title">
              Recently added
            </h2>
            <ul className="bottle-grid bottle-grid--compact">
              {s.recent.map((b, i) => (
                <li key={b.id}>
                  <BottleCard bottle={b} index={i} compact />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <DataMenu />
    </div>
  );
}
