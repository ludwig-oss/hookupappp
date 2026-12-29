import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { sceneHubAPI } from '../api/sceneHub';
import './SceneHub.css';

export default function MissedVibesDrawer() {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<Array<{ id: string; name: string; username: string; profilePicture: string | null }>>([]);

  const load = () => {
    sceneHubAPI.missed().then((data) => setPeople(data.people || [])).catch(() => setPeople([]));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="missed-vibes">
      <button type="button" className="missed-vibes-toggle" onClick={() => { setOpen((v) => !v); load(); }}>
        Second Look · Missed Vibes ({people.length})
      </button>
      {open && (
        <div className="missed-vibes-drawer">
          <p>Last 5 skipped profiles from the past 24 hours. Reconsider them here.</p>
          {people.length === 0 && <p>No missed vibes yet.</p>}
          {people.map((person) => (
            <Link key={person.id} to={`/profile/${person.id}`} className="missed-vibe-row">
              {person.profilePicture ? <img src={person.profilePicture} alt="" /> : <span>{person.name[0]}</span>}
              <span>{person.name}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
