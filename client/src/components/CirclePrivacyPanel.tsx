import { useEffect, useState } from 'react';
import { circleHubAPI, sha256Hex, type CircleStatus } from '../api/circleHub';
import './CircleHub.css';

const CHAPTERS = [
  ['exploring_socializing', 'Exploring & Socializing'],
  ['career_family', 'Career & Family Building'],
  ['single_parent', 'Single Parent Schedule-Aware'],
  ['empty_nester', 'Empty Nester / Reinventing'],
  ['active_retiree', 'Active Retiree'],
  ['companionship_lat', 'Companionship / Living Apart Together'],
  ['gentle_pace', 'Gentle Pace / Widowed'],
];

export default function CirclePrivacyPanel() {
  const [status, setStatus] = useState<CircleStatus | null>(null);
  const [phones, setPhones] = useState('');
  const [friend, setFriend] = useState('');
  const [note, setNote] = useState('');

  const load = () => circleHubAPI.status().then(setStatus).catch(() => setStatus(null));
  useEffect(() => { void load(); }, []);
  if (!status) return null;

  return (
    <div className="circle-privacy-panel">
      <h3>Circle privacy & life chapter</h3>
      <label>
        <input
          type="checkbox"
          checked={status.nearbyHintsEnabled}
          onChange={async (e) => setStatus(await circleHubAPI.savePrefs({ nearbyHintsEnabled: e.target.checked }))}
        />
        Nearby Hints
      </label>
      <label>
        <input
          type="checkbox"
          checked={status.hideFromMyCircle}
          onChange={async (e) => setStatus(await circleHubAPI.savePrefs({ hideFromMyCircle: e.target.checked }))}
        />
        Hide from My Circle
      </label>
      <label>
        <input
          type="checkbox"
          checked={status.comfortViewEnabled}
          onChange={async (e) => {
            const next = await circleHubAPI.savePrefs({ comfortViewEnabled: e.target.checked });
            setStatus(next);
            document.documentElement.classList.toggle('comfort-view', next.comfortViewEnabled);
          }}
        />
        Comfort & Clarity View
      </label>
      {status.comfortViewSuggested && <p>Comfort View is suggested for easier reading and larger Pass / Connect buttons.</p>}
      <p>Life chapter</p>
      <div className="chapter-grid">
        {CHAPTERS.map(([id, label]) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={status.lifeChapters.includes(id)}
              onChange={async (e) => {
                const next = e.target.checked
                  ? [...status.lifeChapters, id]
                  : status.lifeChapters.filter((item) => item !== id);
                setStatus(await circleHubAPI.savePrefs({ lifeChapters: next }));
              }}
            />
            {label}
          </label>
        ))}
      </div>
      <p>Sync hashed contacts. Numbers are hashed on this device; raw phones are not stored.</p>
      <textarea value={phones} onChange={(e) => setPhones(e.target.value)} placeholder="Paste phone numbers, one per line" />
      <button
        type="button"
        onClick={async () => {
          const hashes = await Promise.all(
            phones.split(/\n+/).map((line) => line.trim()).filter((line) => line.replace(/\D/g, '')).map((line) => sha256Hex(line))
          );
          const result = await circleHubAPI.syncHashes(hashes);
          setNote(`Stored ${result.stored} contact hashes.`);
        }}
      >
        Sync hashed contacts
      </button>
      <div className="inner-circle-row">
        <input value={friend} onChange={(e) => setFriend(e.target.value)} placeholder="Trusted friend username" />
        <button type="button" onClick={async () => { await circleHubAPI.addInnerCircle(friend); setFriend(''); await load(); }}>
          Add trusted friend
        </button>
      </div>
      {status.innerCircle.map((person) => (
        <div key={person.id} className="inner-circle-row">
          <span>{person.name}</span>
          <button type="button" onClick={async () => { await circleHubAPI.removeInnerCircle(person.id); await load(); }}>Remove</button>
        </div>
      ))}
      {note && <p>{note}</p>}
    </div>
  );
}
