import { useEffect, useMemo, useState } from 'react';
import { connectionsAPI } from '../../api/connections';
import {
  PLACE_OPTIONS,
  detectCurrentPlace,
  isMovementPlace,
  matchesPlace,
  readHeadedToday,
  writeHeadedToday,
} from '../../lib/placeActivity';
import { socialSuiteAPI } from './api';
import SocialSuiteShell from './SocialSuiteShell';
import { subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';
import type { ActivityBudget, ActivityCategory, ActivityIdea } from './types';

const CATEGORIES: Array<{ id: ActivityCategory | ''; label: string }> = [
  { id: '', label: 'All' },
  { id: 'first-dates', label: 'First Dates' },
  { id: 'couples', label: 'Couples' },
  { id: 'friends', label: 'Friends' },
  { id: 'family', label: 'Family Planning' },
];

const BUDGETS: Array<{ id: ActivityBudget | ''; label: string }> = [
  { id: '', label: 'Any budget' },
  { id: 'free', label: 'Free' },
  { id: 'under-15', label: 'Under €15/$15' },
  { id: 'budget', label: 'Budget-Friendly' },
];

export default function ActivitiesScreen() {
  const demo = useDemoMode();
  const [category, setCategory] = useState<ActivityCategory | ''>('');
  const [budget, setBudget] = useState<ActivityBudget | ''>('');
  const [ideas, setIdeas] = useState<ActivityIdea[]>([]);
  const [error, setError] = useState('');
  const [headed, setHeaded] = useState(readHeadedToday());
  const [herePlace, setHerePlace] = useState('');
  const [hereLabel, setHereLabel] = useState('');
  const [checking, setChecking] = useState(false);
  const [activeId, setActiveId] = useState('');

  useEffect(() => {
    const load = () => {
      socialSuiteAPI
        .activities(category, budget)
        .then(setIdeas)
        .catch(() => setError('Could not load activity ideas.'));
    };
    load();
    return subscribeDemo(load);
  }, [category, budget, demo]);

  const chooseHeaded = (place: string) => {
    const next = headed === place ? '' : place;
    setHeaded(next);
    writeHeadedToday(next);
    setError('');
  };

  const checkHere = async () => {
    setChecking(true);
    setError('');
    try {
      if (demo) {
        const simulated = headed || 'park';
        setHerePlace(simulated);
        setHereLabel(`Demo location · ${simulated}`);
        return;
      }
      const found = await detectCurrentPlace((lat, lon) => connectionsAPI.reverseGeocode(lat, lon));
      setHerePlace(found.place);
      setHereLabel(found.label);
      if (!found.place) setError('Could not match this spot to a park, library, market, or similar place. Pick where you are headed today.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check your location.');
    } finally {
      setChecking(false);
    }
  };

  const ranked = useMemo(() => {
    return [...ideas].sort((a, b) => {
      const aOn = matchesPlace(a.placeType, herePlace) || matchesPlace(a.placeType, headed) ? 1 : 0;
      const bOn = matchesPlace(b.placeType, herePlace) || matchesPlace(b.placeType, headed) ? 1 : 0;
      return bOn - aOn;
    });
  }, [ideas, herePlace, headed]);

  const activate = async (idea: ActivityIdea) => {
    const movement = isMovementPlace(idea.placeType);
    const ready = !movement || matchesPlace(idea.placeType, herePlace) || matchesPlace(idea.placeType, headed);
    if (!ready) {
      setError(`This one starts when you are at a ${idea.placeType}, or after you say you are headed there today.`);
      return;
    }
    setError('');
    setActiveId(idea.id);
    await socialSuiteAPI.savePlan(idea.id);
  };

  return (
    <SocialSuiteShell title="Date & Activity Planner">
      <section className="social-suite-card">
        <p>Low-cost first dates, couple plans, friend hangouts, and family outings. Filter by category and budget.</p>
        <p>Where are you headed today? Movement plans turn on when you pick a place or when you are already there.</p>
        <div className="social-suite-row">
          {PLACE_OPTIONS.map((item) => (
            <button key={item.id} type="button" className={headed === item.id ? 'is-active' : 'ghost'} onClick={() => chooseHeaded(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="social-suite-row">
          <button type="button" onClick={() => void checkHere()} disabled={checking}>
            {checking ? 'Checking…' : 'Check if I am there now'}
          </button>
        </div>
        {headed ? <p className="social-suite-muted">Planning for: {headed}</p> : null}
        {hereLabel ? <p className="social-suite-muted">You are near: {hereLabel}{herePlace ? ` · ${herePlace}` : ''}</p> : null}
        <div className="social-suite-row social-suite-tabs">
          {CATEGORIES.map((item) => (
            <button key={item.label} type="button" className={category === item.id ? 'is-active' : 'ghost'} onClick={() => setCategory(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="social-suite-row">
          {BUDGETS.map((item) => (
            <button key={item.label} type="button" className={budget === item.id ? 'is-active' : 'ghost'} onClick={() => setBudget(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {error ? <p>{error}</p> : null}
      </section>
      {ranked.map((idea) => {
        const movement = isMovementPlace(idea.placeType);
        const arrived = matchesPlace(idea.placeType, herePlace);
        const planned = matchesPlace(idea.placeType, headed);
        const live = arrived || planned;
        return (
          <article key={idea.id} className={`social-suite-card activity-idea${live ? ' is-live' : ''}`}>
            <h3>{idea.title}</h3>
            <p className="social-suite-muted">{idea.costLabel} · {idea.placeType}{movement ? ' · movement' : ''}</p>
            <p>{idea.summary}</p>
            <p><strong>Save money:</strong> {idea.savingsTip}</p>
            {movement ? (
              <p className="social-suite-muted">
                {arrived ? 'You are at this kind of place. This activity is on.' : planned ? 'You are headed here today. This activity is planned.' : 'Turns on when you arrive or when you say you are headed here today.'}
              </p>
            ) : null}
            <button type="button" className="ghost" onClick={() => void activate(idea)}>
              {activeId === idea.id ? 'Activity on' : movement ? (live ? 'Start this outing' : 'Plan or arrive to start') : 'Save plan'}
            </button>
          </article>
        );
      })}
    </SocialSuiteShell>
  );
}
