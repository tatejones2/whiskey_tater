import { Link } from 'react-router-dom';
import { SITE_TITLE } from '../config.js';
import CloudStatus from './CloudStatus.jsx';
import Starburst from './decor/Starburst.jsx';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Starburst size={20} points={8} color="var(--mustard)" />
          <span>
            {SITE_TITLE} · est. {new Date().getFullYear()}
          </span>
        </div>
        <nav aria-label="Footer">
          <Link to="/">Collection</Link>
          <Link to="/stats">Stats</Link>
          <Link to="/stats#data">Import / Export data</Link>
        </nav>
        <p className="site-footer__note">Sip slowly. Drink responsibly.</p>
        <CloudStatus />
      </div>
    </footer>
  );
}
