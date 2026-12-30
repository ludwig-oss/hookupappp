import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { socialSuiteAPI } from './api';
import SocialSuiteShell from './SocialSuiteShell';
import { subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';
import type { GlowupPublic } from './types';

const REVERSE = ['Wardrobe refresh', 'New hairstyle', 'Grooming', 'Fitness routine', 'Trying new hobbies', 'Trying new social spots'];

export default function TrialDateScreen() {
  const { id } = useParams();
  const demo = useDemoMode();
  const [row, setRow] = useState<GlowupPublic | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const rows = await socialSuiteAPI.listGlowup();
    const next = rows.find((item) => item.id === id) || null;
    setRow(next);
    if (next?.mySuggestions.length) setPicked(next.mySuggestions);
  };

  useEffect(() => {
    void load().catch(() => setError('Could not load this glow-up date.'));
    return subscribeDemo(() => {
      void load().catch(() => setError('Could not load this glow-up date.'));
    });
  }, [id]);

  if (!row) {
    return (
      <SocialSuiteShell title="Shopping & Makeover Date">
        <p>{error || 'Loading…'}</p>
      </SocialSuiteShell>
    );
  }

  const toggle = (item: string) => {
    setPicked((current) => (current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item]));
  };

  return (
    <SocialSuiteShell title="Shopping & Makeover Date">
      {error ? <p>{error}</p> : null}
      <section className="social-suite-card">
        <p>Status: {row.status}</p>
        <p>Their ideas: {row.theirSuggestions.join(', ') || 'None yet'}</p>
        {demo && row.status === 'pending' ? (
          <button type="button" onClick={() => void socialSuiteAPI.simulateOtherAccept(row.id).then(setRow)}>
            Simulate Other User Accepting & Sending Reverse List
          </button>
        ) : null}
        <p>Add your own list of suggested changes in return.</p>
        <div className="social-suite-row">
          {REVERSE.map((item) => (
            <button key={item} type="button" className={picked.includes(item) ? 'is-active' : 'ghost'} onClick={() => toggle(item)}>
              {item}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void socialSuiteAPI.saveGlowupSuggestions(row.id, picked).then(setRow)}>Save my list</button>
      </section>
      <section className="social-suite-card">
        <h2>AI Makeover Guide</h2>
        <p>{row.makeoverGuide || 'Ask the coach for budget-friendly outfits, styling ideas, and public shopping or activity spots.'}</p>
        <button type="button" onClick={() => void socialSuiteAPI.buildGlowupGuide(row.id).then(setRow)}>Build makeover guide</button>
      </section>
      {row.status !== 'verdict' && row.status !== 'matched' && row.status !== 'passed' ? (
        <section className="social-suite-card">
          <button type="button" onClick={() => void socialSuiteAPI.completeGlowup(row.id).then(setRow)}>We finished the date</button>
        </section>
      ) : (
        <section className="social-suite-card">
          <h2>Tonight&apos;s Verdict</h2>
          <p>Private feedback stays between the two of you. It only becomes an official match if both vote yes.</p>
          <label>
            Post-date feedback
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What felt better after tonight?" />
          </label>
          {row.myVote ? (
            <p>Your vote is in. {row.matched == null ? 'Waiting for their private vote.' : row.matched ? 'You both chose Official Match.' : 'This glow-up date ended as a pass.'}</p>
          ) : (
            <div className="social-suite-row">
              <button type="button" onClick={() => void socialSuiteAPI.voteGlowup(row.id, 'match').then(setRow)}>Official Match</button>
              <button type="button" className="ghost" onClick={() => void socialSuiteAPI.voteGlowup(row.id, 'pass').then(setRow)}>Pass</button>
            </div>
          )}
          {demo && row.myVote && row.matched == null ? (
            <div className="social-suite-row">
              <button type="button" onClick={() => void socialSuiteAPI.simulateOtherVote(row.id, 'match').then(setRow)}>Simulate their Official Match</button>
              <button type="button" className="ghost" onClick={() => void socialSuiteAPI.simulateOtherVote(row.id, 'pass').then(setRow)}>Simulate their Pass</button>
            </div>
          ) : null}
        </section>
      )}
    </SocialSuiteShell>
  );
}
