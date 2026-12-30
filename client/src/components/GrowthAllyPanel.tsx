import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { circleHubAPI, type ConnectionMode, type GrowthAlly } from '../api/circleHub';
import './CircleHub.css';

export default function GrowthAllyPanel() {
  const [mode, setMode] = useState<ConnectionMode>('dating');
  const [people, setPeople] = useState<GrowthAlly[]>([]);
  const [goals, setGoals] = useState('');
  const [canHelp, setCanHelp] = useState('');
  const [needsHelp, setNeedsHelp] = useState('');

  const load = async () => {
    const status = await circleHubAPI.status();
    setMode(status.connectionMode);
    document.documentElement.classList.toggle('growth-friends', status.connectionMode === 'growth');
    setGoals((status.growthGoals || []).join(', '));
    setCanHelp((status.growthCanHelp || []).join(', '));
    setNeedsHelp((status.growthNeedsHelp || []).join(', '));
    if (status.connectionMode !== 'dating') {
      const growth = await circleHubAPI.growth();
      setPeople(growth.people || []);
    } else {
      setPeople([]);
    }
  };

  useEffect(() => {
    void load().catch(() => undefined);
  }, []);

  const saveMode = async (next: ConnectionMode) => {
    setMode(next);
    document.documentElement.classList.toggle('growth-friends', next === 'growth');
    await circleHubAPI.savePrefs({ connectionMode: next });
    await load();
  };

  return (
    <div className="growth-ally-panel">
      <div className="mode-switch" role="tablist" aria-label="Discovery mode">
        {(['dating', 'growth', 'both'] as ConnectionMode[]).map((item) => (
          <button key={item} type="button" className={mode === item ? 'is-active' : ''} onClick={() => void saveMode(item)}>
            {item === 'dating' ? 'Dating' : item === 'growth' ? 'Growth & Friends' : 'Both'}
          </button>
        ))}
      </div>
      {mode !== 'dating' && (
        <>
          <label>My Big Dreams / Current Goals
            <input value={goals} onChange={(e) => setGoals(e.target.value)} placeholder="Launching a business, Learning Spanish" />
          </label>
          <label>How I Can Help Others
            <input value={canHelp} onChange={(e) => setCanHelp(e.target.value)} placeholder="Tech advice, Fitness accountability" />
          </label>
          <label>Where I Need Support
            <input value={needsHelp} onChange={(e) => setNeedsHelp(e.target.value)} placeholder="Gym buddy, Study partner" />
          </label>
          <button
            type="button"
            onClick={async () => {
              await circleHubAPI.savePrefs({
                growthGoals: goals.split(',').map((s) => s.trim()).filter(Boolean),
                growthCanHelp: canHelp.split(',').map((s) => s.trim()).filter(Boolean),
                growthNeedsHelp: needsHelp.split(',').map((s) => s.trim()).filter(Boolean),
              });
              await load();
            }}
          >
            Save Growth Allies profile
          </button>
          {people.length === 0 ? <p>No profiles in your area yet—check back soon!</p> : null}
          {people.map((person) => (
            <Link key={person.id} to={`/profile/${person.id}`} className="growth-ally-card">
              <strong>{person.name}</strong>
              {person.helpBanner && <span className="help-banner">{person.helpBanner}</span>}
              <small>{(person.growthGoals || []).join(' · ')}</small>
            </Link>
          ))}
        </>
      )}
    </div>
  );
}
