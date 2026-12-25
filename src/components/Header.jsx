import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { SITE_TITLE } from '../config.js';
import { useCollection } from '../hooks/useCollection.jsx';
import { useTheme } from '../hooks/useTheme.js';
import Atom from './decor/Atom.jsx';
import Boomerang from './decor/Boomerang.jsx';
import Starburst from './decor/Starburst.jsx';
import PourTonight from './PourTonight.jsx';

export default function Header() {
  const [theme, toggleTheme] = useTheme();
  const [pourOpen, setPourOpen] = useState(false);
  const { cloud } = useCollection();

  return (
    <header className="site-header">
      <div className="site-header__decor" aria-hidden="true">
        <Starburst className="decor-burst decor-burst--a" size={90} color="var(--mustard)" />
        <Boomerang className="decor-boomerang" width={140} color="var(--burnt-orange)" />
        <Atom className="decor-atom" size={70} color="var(--cream)" />
        <Starburst className="decor-burst decor-burst--b" size={40} points={8} color="var(--teal-light)" />
      </div>
      <div className="site-header__inner container">
        <Link to="/" className="logo" aria-label={`${SITE_TITLE} — home`}>
          <span className="logo__mark" aria-hidden="true">
            <Starburst size={46} points={12} color="var(--mustard)" className="logo__burst" />
            <svg className="logo__glass" viewBox="0 0 32 32" width="26" height="26">
              <path d="M5 7h22l-2.4 19.2A3 3 0 0 1 21.6 29H10.4a3 3 0 0 1-3-2.8z" fill="var(--cream)" />
              <path d="M7 16h18l-1.3 10a2 2 0 0 1-2 1.8H10.3a2 2 0 0 1-2-1.8z" fill="var(--teak)" />
              <rect x="11" y="12" width="7" height="7" rx="1.5" fill="#fff" opacity="0.7" transform="rotate(-12 14 15)" />
            </svg>
          </span>
          <span className="logo__text">{SITE_TITLE}</span>
        </Link>

        <nav className="main-nav" aria-label="Main">
          <NavLink to="/" end className="nav-link">
            Collection
          </NavLink>
          <NavLink to="/stats" className="nav-link">
            Stats
          </NavLink>
          <NavLink to="/wishlist" className="nav-link">
            Wishlist
          </NavLink>
          <button type="button" className="nav-link nav-link--btn pour-btn" onClick={() => setPourOpen(true)}>
            <span aria-hidden="true" className="pour-btn__icon">
              ✦
            </span>
            Pour Tonight
          </button>
        </nav>
        <div className="header-actions">
          <button
            type="button"
            className="icon-btn theme-btn"
            onClick={toggleTheme}
            aria-label={theme === 'lounge' ? 'Switch to light theme' : 'Switch to dark walnut lounge theme'}
            title={theme === 'lounge' ? 'Lights up' : 'Walnut lounge'}
          >
            {theme === 'lounge' ? (
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <circle cx="12" cy="12" r="4.5" fill="currentColor" />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                  <path key={a} d="M12 2.5v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" transform={`rotate(${a} 12 12)`} />
                ))}
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="currentColor" />
              </svg>
            )}
          </button>
          {cloud.canEdit && (
            <NavLink to="/add" className="btn btn-primary btn-add">
              <span aria-hidden="true">+</span> Add Bottle
            </NavLink>
          )}
        </div>
      </div>
      <PourTonight open={pourOpen} onClose={() => setPourOpen(false)} />
    </header>
  );
}
