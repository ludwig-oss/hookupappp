import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { sceneHubAPI } from '../api/sceneHub';
import './SceneHub.css';

export default function DoubleDatePanel() {
  const { user } = useContext(AuthContext);
  const [username, setUsername] = useState('');
  const [links, setLinks] = useState<Array<{ id: string; userA: string; userB: string; status: string }>>([]);
  const [error, setError] = useState('');

  const load = () => {
    sceneHubAPI.doubleDate().then((data) => setLinks(data.links || [])).catch(() => setLinks([]));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="double-date-panel">
      <h4>Bring a Friend · Double-Date Mode</h4>
      <p>Link a friend for low-pressure group hangouts. Matching still uses the same Yes/No interest flow.</p>
      <div className="double-date-row">
        <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Friend username" />
        <button
          type="button"
          onClick={async () => {
            setError('');
            try {
              await sceneHubAPI.requestDoubleDate(username);
              setUsername('');
              load();
            } catch (err: any) {
              setError(err.response?.data?.error || 'Could not send invite');
            }
          }}
        >
          Link friend
        </button>
      </div>
      {error && <p className="live-scene-error">{error}</p>}
      {links.map((link) => {
        const incoming = String(link.userB) === String(user?.id) && link.status === 'pending';
        return (
          <div key={link.id} className="double-date-link">
            <span>{link.status === 'linked' ? 'Linked for Double-Date Mode' : 'Invite pending'}</span>
            {incoming && (
              <button type="button" onClick={async () => { await sceneHubAPI.respondDoubleDate(link.id, true); load(); }}>
                Accept
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
