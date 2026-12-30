import { useEffect, useState } from 'react';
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

  return (
    <SocialSuiteShell title="Date & Activity Planner">
      <section className="social-suite-card">
        <p>Low-cost first dates, couple plans, friend hangouts, and family outings. Filter by category and budget.</p>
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
      {ideas.map((idea) => (
        <article key={idea.id} className="social-suite-card activity-idea">
          <h3>{idea.title}</h3>
          <p className="social-suite-muted">{idea.costLabel} · {idea.placeType}</p>
          <p>{idea.summary}</p>
          <p><strong>Save money:</strong> {idea.savingsTip}</p>
          <button type="button" className="ghost" onClick={() => void socialSuiteAPI.savePlan(idea.id)}>Save plan</button>
        </article>
      ))}
    </SocialSuiteShell>
  );
}
