import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast.jsx';
import Starburst from '../components/decor/Starburst.jsx';
import { useCollection } from '../hooks/useCollection.jsx';
import { formatCurrency } from '../utils/format.js';
import { newWish } from '../utils/wishlist.js';

const BLANK = { name: '', distillery: '', targetPrice: '', notes: '' };

/** Bottles to look for. Saved in this browser and in JSON backups, apart from the collection. */
export default function WishlistPage() {
  const { wishlist, saveWishlist } = useCollection();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const add = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Give it a name.');
    if (form.targetPrice !== '' && !(Number(form.targetPrice) >= 0)) return setError('Target price must be a number of dollars.');
    const result = saveWishlist((list) => [...list, newWish(form, list)]);
    if (!result.ok) return setError(result.error);
    setError('');
    setForm(BLANK);
    toast(`Added ${form.name.trim()} to the wishlist`);
  };

  const remove = (item) => {
    const result = saveWishlist((list) => list.filter((w) => w.id !== item.id));
    if (!result.ok) return toast(result.error, { tone: 'error' });
    toast(`Removed ${item.name}`, {
      action: {
        label: 'Undo',
        onClick: () => {
          const r = saveWishlist((list) => (list.some((w) => w.id === item.id) ? list : [...list, item]));
          if (!r.ok) toast(r.error, { tone: 'error' });
        },
      },
    });
  };

  return (
    <div className="page page-wishlist">
      <header className="form-hero">
        <Starburst size={60} color="var(--mustard)" className="spin-slow" />
        <div>
          <p className="eyebrow">On the hunt</p>
          <h1 className="page-title">Wishlist</h1>
        </div>
      </header>

      <form className="wish-form" onSubmit={add} noValidate>
        <div className="field">
          <label htmlFor="w-name">
            Name <span className="req" aria-hidden="true">*</span>
          </label>
          <input id="w-name" value={form.name} onChange={set('name')} placeholder="e.g. George T. Stagg" required />
        </div>
        <div className="field">
          <label htmlFor="w-distillery">Distillery</label>
          <input id="w-distillery" value={form.distillery} onChange={set('distillery')} />
        </div>
        <div className="field">
          <label htmlFor="w-price">Target price ($)</label>
          <input id="w-price" type="number" inputMode="decimal" min="0" step="1" value={form.targetPrice} onChange={set('targetPrice')} />
        </div>
        <div className="field wish-form__notes">
          <label htmlFor="w-notes">Notes</label>
          <input id="w-notes" value={form.notes} onChange={set('notes')} placeholder="Where you saw it, who has it…" />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary">
          + Add to wishlist
        </button>
      </form>

      {wishlist.length === 0 ? (
        <p className="muted wish-empty">Nothing on the wishlist yet.</p>
      ) : (
        <ul className="wish-list" aria-label="Wishlist">
          {wishlist.map((w) => (
            <li key={w.id} className="wish-item">
              <div className="wish-item__text">
                <h2 className="wish-item__name">{w.name}</h2>
                <p className="wish-item__meta">
                  {[w.distillery, w.targetPrice != null && `Target ${formatCurrency(w.targetPrice)}`].filter(Boolean).join(' · ')}
                </p>
                {w.notes && <p className="wish-item__notes">{w.notes}</p>}
              </div>
              <div className="wish-item__actions">
                <button type="button" className="btn btn-accent" onClick={() => navigate('/add', { state: { wish: w } })}>
                  Bought it
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => remove(w)} aria-label={`Remove ${w.name}`}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
