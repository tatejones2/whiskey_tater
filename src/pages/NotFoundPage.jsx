import { Link } from 'react-router-dom';
import BottlePlaceholder from '../components/BottlePlaceholder.jsx';
import Starburst from '../components/decor/Starburst.jsx';

export default function NotFoundPage({ message = "This page isn't in the cabinet." }) {
  return (
    <div className="page empty-state empty-state--big">
      <div className="empty-state__art" aria-hidden="true">
        <Starburst size={180} color="var(--mustard)" className="spin-slow" />
        <BottlePlaceholder type="Other" status="Empty" seed="404" className="empty-state__bottle wobble" />
      </div>
      <p className="eyebrow">404 · Bottle not found</p>
      <h1 className="page-title">Somebody finished it.</h1>
      <p>{message}</p>
      <Link to="/" className="btn btn-primary">
        Back to the collection
      </Link>
    </div>
  );
}
