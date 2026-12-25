import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCollection } from '../hooks/useCollection.jsx';
import { usePour } from '../hooks/usePour.js';
import { isBlank } from '../utils/format.js';
import { prefersReducedMotion } from '../hooks/useCountUp.js';
import { WHISKEY_TYPES } from '../config.js';
import BottleCard from './BottleCard.jsx';
import Modal from './Modal.jsx';
import Starburst from './decor/Starburst.jsx';

/** Random picker: chooses a random OPEN bottle, with a slot-machine shuffle. */
export default function PourTonight({ open, onClose }) {
  const { bottles } = useCollection();
  const [type, setType] = useState('');
  const [topOnly, setTopOnly] = useState(false); // 90+ only
  const [lowOnly, setLowOnly] = useState(false); // nearly empty: a known level of 25% or less
  const pour = usePour();
  const navigate = useNavigate();
  const [phase, setPhase] = useState('idle'); // idle | spinning | done
  const [reel, setReel] = useState('');
  const [pick, setPick] = useState(null);
  const timer = useRef(null);
  const stageRef = useRef(null);
  const resultRef = useRef(null);

  // The Spin button is disabled mid-spin, so keep focus on the stage, then on the result.
  useEffect(() => {
    if (phase === 'spinning') stageRef.current?.focus();
    if (phase === 'done') resultRef.current?.focus();
  }, [phase, pick]);

  const openBottles = useMemo(() => bottles.filter((b) => b.status === 'Open'), [bottles]);
  const types = useMemo(() => WHISKEY_TYPES.filter((t) => openBottles.some((b) => b.type === t)), [openBottles]);
  const pool = useMemo(
    () =>
      openBottles.filter(
        (b) =>
          (!type || b.type === type) &&
          (!topOnly || Number(b.score) >= 90) &&
          (!lowOnly || (!isBlank(b.fillLevel) && Number(b.fillLevel) <= 25))
      ),
    [openBottles, type, topOnly, lowOnly]
  );

  /** Log it here; a bottle with no fill level set goes to its page, which asks how full it is. */
  const pourIt = () => {
    if (isBlank(pick.fillLevel)) {
      onClose();
      navigate(`/bottle/${encodeURIComponent(pick.id)}`, { state: { pour: true } });
      return;
    }
    if (pour(pick, pick.fillLevel)) onClose();
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) {
      clearTimeout(timer.current);
      setPhase('idle');
      setPick(null);
    }
  }, [open]);

  const spin = () => {
    if (!pool.length) return;
    clearTimeout(timer.current);
    // Avoid picking the same bottle twice in a row when there's a choice.
    const candidates = pool.length > 1 && pick ? pool.filter((b) => b.id !== pick.id) : pool;
    const winner = candidates[Math.floor(Math.random() * candidates.length)];
    if (prefersReducedMotion()) {
      setPick(winner);
      setPhase('done');
      return;
    }
    setPhase('spinning');
    setPick(null);
    let i = 0;
    const steps = 16;
    const tick = () => {
      i++;
      if (i >= steps) {
        setReel(winner.name);
        setPick(winner);
        setPhase('done');
        return;
      }
      setReel(pool[Math.floor(Math.random() * pool.length)].name);
      timer.current = setTimeout(tick, 40 + i * i * 2.2); // decelerate
    };
    tick();
  };

  return (
    <Modal open={open} onClose={onClose} title="Pour Tonight" className="pour-modal">
      <p className="pour-intro">Can't decide? Let the cabinet choose one of your open bottles.</p>
      <div className="pour-controls">
        <label htmlFor="pour-type" className="sr-only">
          Whiskey type
        </label>
        <div className="select-wrap">
          <select id="pour-type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Any type ({openBottles.length} open)</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t} ({openBottles.filter((b) => b.type === t).length})
              </option>
            ))}
          </select>
        </div>
        <div className="pour-options" role="group" aria-label="Only choose from">
          <label className="pour-option">
            <input type="checkbox" checked={topOnly} onChange={(e) => setTopOnly(e.target.checked)} /> 90+ only
          </label>
          <label className="pour-option">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Nearly empty (≤25%)
          </label>
        </div>
        <button type="button" className="btn btn-primary pour-go" onClick={spin} disabled={!pool.length || phase === 'spinning'}>
          {phase === 'done' ? 'Spin again' : 'Pour!'}
        </button>
      </div>

      <div className={`pour-stage is-${phase}`} aria-live="polite" ref={stageRef} tabIndex={-1}>
        {phase === 'idle' && (
          <div className="pour-empty">
            <Starburst size={90} color="var(--mustard)" className="pour-empty__burst" />
            <p>{pool.length ? 'Ready when you are.' : openBottles.length ? 'No open bottles match those options.' : 'No open bottles to choose from. Crack one open!'}</p>
          </div>
        )}
        {phase === 'spinning' && <div className="pour-reel">{reel}</div>}
        {phase === 'done' && pick && (
          <div className="pour-result" ref={resultRef} tabIndex={-1} aria-label={`Tonight you're pouring ${pick.name}`}>
            <Starburst size={260} points={16} color="var(--mustard)" className="pour-result__burst" />
            <p className="pour-result__kicker">Tonight you're pouring…</p>
            <div className="pour-result__card" onClickCapture={onClose}>
              <BottleCard bottle={pick} compact />
            </div>
            <button type="button" className="btn btn-accent pour-it" onClick={pourIt}>
              🥃 Pour it
            </button>
            <Link to={`/bottle/${encodeURIComponent(pick.id)}`} className="link-btn" onClick={onClose}>
              View tasting notes →
            </Link>
          </div>
        )}
      </div>
    </Modal>
  );
}
