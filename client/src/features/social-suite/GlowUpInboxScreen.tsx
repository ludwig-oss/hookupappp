import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { socialSuiteAPI } from './api';
import DemoProfileDeck from './DemoProfileDeck';
import SocialSuiteShell from './SocialSuiteShell';
import { subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';
import type { GlowupPublic } from './types';

export default function GlowUpInboxScreen() {
  const demo = useDemoMode();
  const [rows, setRows] = useState<GlowupPublic[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    socialSuiteAPI.listGlowup().then(setRows).catch(() => setError('Could not load glow-up dates.'));
  };

  useEffect(() => {
    load();
    return subscribeDemo(() => load());
  }, []);

  const respond = async (id: string, accept: boolean) => {
    await socialSuiteAPI.respondGlowup(id, accept);
    load();
  };

  return (
    <SocialSuiteShell title="Glow-Up Dates">
      <DemoProfileDeck />
      {error ? <p>{error}</p> : null}
      {rows.length === 0 ? <p className="social-suite-muted">No glow-up invites yet. Pass on a profile and choose Yes, I See Potential to start one.</p> : null}
      {rows.map((row) => (
        <article key={row.id} className="social-suite-card">
          <h3>{row.role === 'to' ? 'Someone sees potential in you' : 'You sent a glow-up invite'}</h3>
          <p className="social-suite-muted">Status: {row.status}</p>
          {row.mySuggestions.length ? <p>Your ideas: {row.mySuggestions.join(', ')}</p> : null}
          {row.theirSuggestions.length ? <p>Their ideas: {row.theirSuggestions.join(', ')}</p> : null}
          {row.role === 'to' && row.status === 'pending' ? (
            <div className="social-suite-row">
              <button type="button" onClick={() => void respond(row.id, true)}>Accept challenge</button>
              <button type="button" className="ghost" onClick={() => void respond(row.id, false)}>Pass</button>
            </div>
          ) : null}
          {demo && row.role === 'from' && row.status === 'pending' ? (
            <button type="button" onClick={() => void socialSuiteAPI.simulateOtherAccept(row.id).then(load)}>
              Simulate Other User Accepting & Sending Reverse List
            </button>
          ) : null}
          {['accepted', 'dating', 'verdict', 'matched', 'passed'].includes(row.status) ? (
            <Link to={`/trial-date/${row.id}`}>Open Shopping & Makeover Date</Link>
          ) : null}
        </article>
      ))}
    </SocialSuiteShell>
  );
}
