import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import BottleCard from '../components/BottleCard.jsx';
import BottleImage from '../components/BottleImage.jsx';
import FillBar from '../components/FillBar.jsx';
import { ConfirmModal } from '../components/Modal.jsx';
import ScoreBadge from '../components/ScoreBadge.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../components/Toast.jsx';
import TypeBadge from '../components/TypeBadge.jsx';
import Starburst from '../components/decor/Starburst.jsx';
import { typeColor } from '../config.js';
import { useCollection } from '../hooks/useCollection.jsx';
import { usePour } from '../hooks/usePour.js';
import { lastCollectionPath } from '../hooks/useCollectionQuery.js';
import { formatAbv, formatAge, formatCurrency, formatDate, formatProof, formatSize, todayISO } from '../utils/format.js';
import { distilleryKey, distilleryLabels, sameDistillery } from '../utils/distillery.js';
import { isBlank } from '../utils/format.js';
import { POUR_STEP } from '../utils/pour.js';
import { getScoreBand } from '../utils/score.js';
import { sortBottles } from '../utils/sort.js';
import NotFoundPage from './NotFoundPage.jsx';

function Spec({ label, value }) {
  return (
    <div className="spec">
      <dt>{label}</dt>
      <dd>{value || '—'}</dd>
    </div>
  );
}

export default function BottleDetailPage() {
  const { id } = useParams();
  const { bottles, getBottle, removeBottle, updateBottle, cloud } = useCollection();
  const navigate = useNavigate();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const location = useLocation();
  const pour = usePour();
  const bottle = getBottle(id);
  /** The open "Log a pour" dialog: `level` is asked for only when the bottle's level isn't set. */
  const startPour = (b = bottle) => ({ level: isBlank(b?.fillLevel) ? 50 : null, note: '' });
  const [pourDialog, setPourDialog] = useState(() => (location.state?.pour && bottle?.status === 'Open' ? startPour() : null));
  // Pour Tonight sends unknown-level bottles here to ask; don't reopen on Back/refresh.
  useEffect(() => {
    if (location.state?.pour) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);
  const [deleteError, setDeleteError] = useState('');
  const [celebrate, setCelebrate] = useState(0);

  const related = useMemo(
    () =>
      bottle
        ? sortBottles(
            bottles.filter((b) => sameDistillery(b.distillery, bottle.distillery) && b.id !== bottle.id),
            'score',
            'desc'
          ).slice(0, 4)
        : [],
    [bottles, bottle]
  );

  if (!bottle) return <NotFoundPage message="That bottle isn't on the shelf." />;

  const band = getScoreBand(bottle.score);
  const back = lastCollectionPath();

  /** Save a quick update. Says so and returns false if it couldn't be saved. */
  const quickUpdate = (data) => {
    const result = updateBottle(bottle.id, data, { warn: true });
    if (!result.ok) toast(result.error, { tone: 'error' });
    return result.ok;
  };
  const crackOpen = () => {
    if (!quickUpdate({ status: 'Open', fillLevel: 95, dateOpened: bottle.dateOpened || todayISO() })) return;
    setCelebrate((c) => c + 1);
    toast(`Cracked open ${bottle.name}. Cheers!`);
  };
  /** An Undo button that puts back the fields a quick update changed. */
  const undoFor = (fields) => {
    const before = Object.fromEntries(fields.map((k) => [k, bottle[k] ?? null]));
    return {
      label: 'Undo',
      onClick: () => {
        if (quickUpdate(before)) toast('Undone', { tone: 'info' });
      },
    };
  };
  const logPour = () => {
    if (!pourDialog) return; // already logged; the dialog is closing
    const { level, note } = pourDialog;
    if (pour(bottle, level ?? bottle.fillLevel, note)) setPourDialog(null);
  };
  const killBottle = () => {
    const undo = undoFor(['status', 'fillLevel']);
    if (!quickUpdate({ status: 'Empty', fillLevel: 0 })) return;
    toast(`${bottle.name} is officially killed. RIP.`, { action: undo });
  };

  return (
    <article className="page page-detail" style={{ '--tint': typeColor(bottle.type) }}>
      <nav className="detail-nav" aria-label="Breadcrumb">
        <Link to={back} className="back-link">
          ← Back to collection
        </Link>
      </nav>

      <div className="detail-layout">
        <div className="detail-media">
          <div className="detail-media__frame">
            <div className="detail-media__sun" aria-hidden="true" />
            <Starburst size={420} points={16} color="var(--mustard)" className="detail-media__burst" />
            <BottleImage bottle={bottle} className="detail-media__img" key={`${bottle.status}-${celebrate}`} />
            {celebrate > 0 && (
              <div className="celebrate" key={celebrate} aria-hidden="true">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span key={i} style={{ '--a': `${i * 30}deg` }} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="detail-info">
          <div className="detail-badges">
            <TypeBadge type={bottle.type} />
            <StatusPill status={bottle.status} />
            {bottle.favorite && <span className="chip chip--fav">★ Favorite</span>}
            {bottle.wouldRebuy && <span className="chip chip--rebuy">↻ Would rebuy</span>}
          </div>
          <h1 className="detail-title">{bottle.name}</h1>
          <p className="detail-sub">
            {bottle.distillery}
            {bottle.brand && bottle.brand !== bottle.distillery && <> · {bottle.brand}</>}
            {bottle.origin && <> · {bottle.origin}</>}
          </p>

          <div className="detail-score">
            <ScoreBadge score={bottle.score} size="xl" animate />
            <div>
              <p className="detail-score__band" style={{ '--band': bottle.score == null ? undefined : band.color }}>
                {band.label}
              </p>
              <p className="muted">{bottle.score == null ? 'Pour one and give it a score.' : 'out of 100'}</p>
            </div>
          </div>

          {bottle.status === 'Open' && (
            <div className="detail-fill">
              <FillBar level={bottle.fillLevel} showLabel />
            </div>
          )}

          {cloud.canEdit && (
            <div className="quick-actions" aria-label="Quick updates">
              {bottle.status === 'Sealed' && (
                <button type="button" className="btn btn-accent" onClick={crackOpen}>
                  ✦ Crack it open
                </button>
              )}
              {bottle.status === 'Open' && (
                <>
                  <button type="button" className="btn btn-accent" onClick={() => setPourDialog(startPour())}>
                    🥃 Log a pour (−{POUR_STEP}%)
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={killBottle}>
                    Mark empty
                  </button>
                </>
              )}
            </div>
          )}

          <dl className="spec-grid">
            <Spec label="Distillery" value={bottle.distillery} />
            <Spec label="Type" value={bottle.type} />
            <Spec label="Subtype" value={bottle.subtype} />
            {bottle.type === 'Bourbon' && <Spec label="Mash bill" value={bottle.mashBill} />}
            <Spec label="Origin" value={bottle.origin} />
            <Spec label="Proof (ABV)" value={`${formatProof(bottle.proof)} (${formatAbv(bottle.proof)})`} />
            <Spec label="Age" value={formatAge(bottle.age, { long: true })} />
            <Spec label="Size" value={formatSize(bottle.sizeMl)} />
          </dl>

          <h2 className="section-title">Purchase</h2>
          <dl className="spec-grid spec-grid--3">
            <Spec label="Price" value={formatCurrency(bottle.price)} />
            <Spec label="Purchased" value={formatDate(bottle.purchaseDate)} />
            <Spec label="From" value={bottle.purchasedFrom} />
            {bottle.dateOpened && <Spec label="Opened" value={formatDate(bottle.dateOpened)} />}
            <Spec label="Added" value={formatDate(bottle.dateAdded)} />
          </dl>
        </div>
      </div>

      <section className="tasting" aria-labelledby="tasting-heading">
        <h2 id="tasting-heading" className="section-title">
          Tasting Notes
        </h2>
        <div className="tasting-grid">
          {[
            ['Nose', bottle.nose, '◐'],
            ['Palate', bottle.palate, '◑'],
            ['Finish', bottle.finish, '◒'],
          ].map(([label, text, icon], i) => (
            <div className="tasting-card" key={label} style={{ '--i': i }}>
              <h3>
                <span aria-hidden="true" className="tasting-card__icon">
                  {icon}
                </span>{' '}
                {label}
              </h3>
              <p>{text || <span className="muted">No notes yet.</span>}</p>
            </div>
          ))}
        </div>
        {bottle.notes && (
          <blockquote className="detail-notes">
            <p>{bottle.notes}</p>
          </blockquote>
        )}
        {bottle.tags?.length > 0 && (
          <ul className="tag-list" aria-label="Tags">
            {bottle.tags.map((t) => (
              <li key={t}>
                <Link className="chip" to={`/?tag=${encodeURIComponent(t)}`}>
                  {t}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {bottle.pours?.length > 0 && (
        <section className="pour-history" aria-labelledby="pours-heading">
          <h2 id="pours-heading" className="section-title">
            Pour history
          </h2>
          <ol className="pour-history__list">
            {[...bottle.pours].reverse().map((p) => (
              <li key={p.id}>
                <span className="pour-history__date">{formatDate(p.date)}</span>
                {p.from != null && p.to != null && (
                  <span className="pour-history__level num">
                    {p.from}% → {p.to}%
                  </span>
                )}
                {p.note && <span className="pour-history__note">{p.note}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="detail-actions">
        {cloud.canEdit && (
          <>
            <Link to={`/bottle/${encodeURIComponent(bottle.id)}/edit`} className="btn btn-primary">
              ✎ Edit
            </Link>
            <button type="button" className="btn btn-danger-outline" onClick={() => {
                setDeleteError('');
                setConfirmDelete(true);
              }}>
              Delete
            </button>
          </>
        )}
        <Link to={back} className="btn btn-secondary">
          ← Back to collection
        </Link>
      </div>

      {related.length > 0 && (
        <section className="related" aria-labelledby="related-heading">
          <h2 id="related-heading" className="section-title">
            More from {distilleryLabels(bottles).get(distilleryKey(bottle.distillery)) || bottle.distillery}
          </h2>
          <ul className="bottle-grid bottle-grid--row">
            {related.map((b, i) => (
              <li key={b.id}>
                <BottleCard bottle={b} index={i} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmModal
        open={pourDialog != null}
        onCancel={() => setPourDialog(null)}
        onConfirm={logPour}
        title={pourDialog?.level != null ? 'How full is it now?' : 'Log a pour'}
        confirmLabel="Log the pour"
      >
        {pourDialog?.level != null && (
          <div className="field">
            <p>The fill level for {bottle.name} isn’t set yet. Set it to how full it was before this pour.</p>
            <label htmlFor="ask-level">{pourDialog.level}% left before pouring</label>
            <input
              id="ask-level"
              type="range"
              className="slider"
              min={POUR_STEP}
              max="100"
              value={pourDialog.level}
              onChange={(e) => setPourDialog((d) => ({ ...d, level: Number(e.target.value) }))}
              style={{ '--pct': `${pourDialog.level}%` }}
            />
          </div>
        )}
        <div className="field">
          <label htmlFor="pour-note">Note (optional)</label>
          <input
            id="pour-note"
            type="text"
            maxLength={200}
            placeholder="e.g. With Dad after dinner"
            value={pourDialog?.note ?? ''}
            onChange={(e) => setPourDialog((d) => ({ ...d, note: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') logPour();
            }}
          />
        </div>
      </ConfirmModal>
      <ConfirmModal
        open={confirmDelete}
        title="Delete this bottle?"
        confirmLabel="Delete bottle"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          const result = removeBottle(bottle.id);
          if (!result.ok) {
            setDeleteError(result.error);
            return;
          }
          toast(`Deleted ${bottle.name}`, { tone: 'info' });
          navigate(back);
        }}
      >
        <p>
          <strong>{bottle.name}</strong> and its tasting notes will be removed from your collection. This can’t be undone (unless you
          have an export).
        </p>
        {deleteError && (
          <p className="form-error" role="alert">
            {deleteError}
          </p>
        )}
      </ConfirmModal>
    </article>
  );
}
