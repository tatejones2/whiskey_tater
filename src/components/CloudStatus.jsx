import { useCollection } from '../hooks/useCollection.jsx';

const LABEL = {
  loading: 'Loading the online collection…',
  synced: 'Saved online',
  waiting: 'Changes waiting to upload',
  saving: 'Uploading…',
  error: 'Not saved online',
};

/** Footer line for online saving: status, and sign in / out. Nothing when online saving is off. */
export default function CloudStatus() {
  const { cloud } = useCollection();
  if (!cloud.enabled) return null;
  const { status, error, user, isOwner } = cloud;
  return (
    <div className={`cloud-status is-${status}`} role="status">
      <span>
        {LABEL[status]}
        {status === 'waiting' && !isOwner && ' (sign in to upload them)'}
      </span>
      {error && <span className="cloud-status__error">{error}</span>}
      {status === 'error' && isOwner && (
        <button type="button" className="link-btn" onClick={cloud.retry}>
          Try again
        </button>
      )}
      {user && !isOwner && (
        <span className="cloud-status__uid">
          Signed in as {user.email || 'you'}, who can’t edit. Your user id is <code>{user.uid}</code>.
        </span>
      )}
      {user ? (
        <button type="button" className="link-btn" onClick={cloud.signOut}>
          Sign out
        </button>
      ) : (
        <button type="button" className="link-btn" onClick={cloud.signIn}>
          Owner sign in
        </button>
      )}
    </div>
  );
}
