import { useLocation, useNavigate } from 'react-router-dom';
import BottleForm from '../components/BottleForm.jsx';
import { useToast } from '../components/Toast.jsx';
import Starburst from '../components/decor/Starburst.jsx';
import { useCollection } from '../hooks/useCollection.jsx';
import { lastCollectionPath } from '../hooks/useCollectionQuery.js';

export default function AddBottlePage() {
  const { addBottle, saveWishlist } = useCollection();
  const navigate = useNavigate();
  const toast = useToast();
  // "Bought it" on the wishlist: prefill what we know; the item leaves the wishlist once the bottle is saved.
  const wish = useLocation().state?.wish;
  const initial = wish && { name: wish.name, distillery: wish.distillery, notes: wish.notes };

  return (
    <div className="page page-form">
      <header className="form-hero">
        <Starburst size={60} color="var(--mustard)" className="spin-slow" />
        <div>
          <p className="eyebrow">New arrival</p>
          <h1 className="page-title">Add a Bottle</h1>
        </div>
      </header>
      <BottleForm
        initial={initial}
        submitLabel="Add to collection"
        onCancel={() => navigate(lastCollectionPath())}
        onSubmit={(data) => {
          const result = addBottle(data);
          if (result.ok) {
            const moved = wish && saveWishlist((list) => list.filter((w) => w.id !== wish.id)).ok;
            toast(moved ? `Saved, and crossed ${wish.name} off the wishlist.` : 'Saved — welcome to the cabinet!');
            navigate(`/bottle/${encodeURIComponent(result.bottle.id)}`);
          }
          return result;
        }}
      />
    </div>
  );
}
