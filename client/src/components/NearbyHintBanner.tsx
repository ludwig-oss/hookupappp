import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { circleHubAPI, type NearbyHint } from '../api/circleHub';
import './CircleHub.css';

export default function NearbyHintBanner() {
  const [hint, setHint] = useState<NearbyHint | null>(null);
  const [incoming, setIncoming] = useState(0);
  const [mutual, setMutual] = useState<Array<{ id: string; name: string; prompt: string }>>([]);
  const [note, setNote] = useState('');

  const load = () => {
    circleHubAPI.hint().then((data) => {
      setHint(data.hint);
      setIncoming(data.incomingCount || 0);
      setMutual(data.mutual || []);
    }).catch(() => undefined);
  };

  useEffect(() => {
    load();
    const id = window.setInterval(load, 60000);
    return () => window.clearInterval(id);
  }, []);

  if (!hint && incoming === 0 && mutual.length === 0) return null;

  return (
    <div className="nearby-hint-banner" role="status">
      <strong>Your Type Is Nearby</strong>
      {hint && <p>{hint.message}</p>}
      {incoming > 0 && <p>Someone nearby sent you a Vibe Wave. Wave back to reveal each other.</p>}
      {(hint || incoming > 0) && (
        <button
          type="button"
          onClick={async () => {
            const result = await circleHubAPI.wave();
            setNote(result.mutual?.length ? 'You both waved. Profiles are now open.' : 'Vibe Wave sent. Identities stay hidden until they wave back.');
            load();
          }}
        >
          Send a Vibe Wave
        </button>
      )}
      {note && <p>{note}</p>}
      {mutual.map((person) => (
        <div key={person.id} className="coffee-hello-card">
          <Link to={`/profile/${person.id}`}>{person.name}</Link>
          <span>{person.prompt || '15-Minute Coffee / Quick Hello Nearby'}</span>
        </div>
      ))}
    </div>
  );
}
