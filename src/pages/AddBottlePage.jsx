import { useNavigate } from 'react-router-dom';
import BottleForm from '../components/BottleForm.jsx';
import { useToast } from '../components/Toast.jsx';
import Starburst from '../components/decor/Starburst.jsx';
import { useCollection } from '../hooks/useCollection.jsx';
import { lastCollectionPath } from '../hooks/useCollectionQuery.js';

export default function AddBottlePage() {
  const { addBottle } = useCollection();
  const navigate = useNavigate();
  const toast = useToast();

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
        submitLabel="Add to collection"
        onCancel={() => navigate(lastCollectionPath())}
        onSubmit={(data) => {
          const result = addBottle(data);
          if (result.ok) {
            toast('Saved — welcome to the cabinet!');
            navigate(`/bottle/${encodeURIComponent(result.bottle.id)}`);
          }
          return result;
        }}
      />
    </div>
  );
}
