import { useNavigate, useParams } from 'react-router-dom';
import BottleForm from '../components/BottleForm.jsx';
import { useToast } from '../components/Toast.jsx';
import Starburst from '../components/decor/Starburst.jsx';
import { useCollection } from '../hooks/useCollection.jsx';
import NotFoundPage from './NotFoundPage.jsx';

export default function EditBottlePage() {
  const { id } = useParams();
  const { getBottle, updateBottle } = useCollection();
  const navigate = useNavigate();
  const toast = useToast();
  const bottle = getBottle(id);

  if (!bottle) return <NotFoundPage message="That bottle isn't on the shelf." />;
  const detail = `/bottle/${encodeURIComponent(bottle.id)}`;

  return (
    <div className="page page-form">
      <header className="form-hero">
        <Starburst size={60} color="var(--mustard)" className="spin-slow" />
        <div>
          <p className="eyebrow">Editing</p>
          <h1 className="page-title">{bottle.name}</h1>
        </div>
      </header>
      <BottleForm
        initial={bottle}
        submitLabel="Save changes"
        onCancel={() => navigate(detail)}
        onSubmit={(data) => {
          const result = updateBottle(bottle.id, data);
          if (result.ok) {
            toast('Saved');
            navigate(detail);
          }
          return result;
        }}
      />
    </div>
  );
}
