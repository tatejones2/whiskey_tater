import { useLayoutEffect, useRef, useState } from 'react';
import { OTHER_TYPES } from '../config.js';

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

const TABS = [
  { key: 'all', label: 'All', apply: { types: [], favorites: false } },
  { key: 'bourbon', label: 'Bourbon', apply: { types: ['Bourbon'], favorites: false } },
  { key: 'rye', label: 'Rye', apply: { types: ['Rye'], favorites: false } },
  { key: 'scotch', label: 'Scotch', apply: { types: ['Scotch'], favorites: false } },
  { key: 'other', label: 'Other Whiskey', apply: { types: OTHER_TYPES, favorites: false } },
  { key: 'fav', label: '★ Favorites', apply: { types: [], favorites: true } },
];

export default function QuickTabs({ filters, setFilters }) {
  const active = TABS.find((t) => sameSet(t.apply.types, filters.types) && t.apply.favorites === filters.favorites)?.key;
  const listRef = useRef(null);
  const [puck, setPuck] = useState(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  // Fade an edge only while there are more tabs scrolled out of view on that side.
  const updateEdges = () => {
    const el = listRef.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  };

  // Slide the highlight "puck" under the active tab.
  useLayoutEffect(() => {
    const measure = () => {
      const el = listRef.current?.querySelector('[aria-pressed="true"]');
      setPuck(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
      updateEdges();
    };
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready?.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [active]);

  return (
    <div
      className={`quick-tabs ${edges.left ? 'fade-left' : ''} ${edges.right ? 'fade-right' : ''}`}
      role="group"
      aria-label="Quick filters"
      ref={listRef}
      onScroll={updateEdges}
    >
      {puck && <span className="quick-tabs__puck" style={{ transform: `translateX(${puck.left}px)`, width: puck.width }} aria-hidden="true" />}
      {TABS.map((t) => (
        <button
          key={t.key}
          type="button"
          aria-pressed={active === t.key}
          className={`quick-tab quick-tab--${t.key} ${active === t.key ? 'is-active' : ''}`}
          onClick={() => setFilters({ ...t.apply, mashBills: t.key === 'all' || t.key === 'bourbon' ? filters.mashBills : [] })}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
