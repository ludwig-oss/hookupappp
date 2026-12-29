import { useEffect, useState } from 'react';
import { profileAPI } from '../api/profile';
import { PARTNERSHIP_STYLE_OPTIONS, partnershipLabel, type RoadmapGoal } from '../lib/partnership';
import './PartnershipSuite.css';

export default function PartnershipRoadmapPanel({
  isOwnProfile,
  profile,
  onSaved,
}: {
  isOwnProfile: boolean;
  profile: Record<string, unknown> | null;
  onSaved?: () => void;
}) {
  const [style, setStyle] = useState(String(profile?.partnershipStyle || ''));
  const [goals, setGoals] = useState<RoadmapGoal[]>(
    Array.isArray(profile?.roadmapGoals) ? (profile?.roadmapGoals as RoadmapGoal[]) : []
  );
  const [note, setNote] = useState('');

  useEffect(() => {
    setStyle(String(profile?.partnershipStyle || ''));
    setGoals(Array.isArray(profile?.roadmapGoals) ? (profile?.roadmapGoals as RoadmapGoal[]) : []);
  }, [profile]);

  const badges = Array.isArray(profile?.effortBadges) ? (profile?.effortBadges as string[]) : [];
  const alignment = profile?.alignment as
    | { alignment: number; reliability: number; label: string; sharedDirection?: string[] }
    | undefined;
  const styleLabel = String(profile?.partnershipStyleLabel || partnershipLabel(style) || '');
  const visibleGoals = (isOwnProfile ? goals : goals.filter((goal) => goal.title)).slice(0, 3);

  const save = async () => {
    await profileAPI.updateProfile({
      partnershipStyle: style || null,
      roadmapGoals: goals.filter((goal) => goal.title.trim()).slice(0, 3),
    });
    setNote('Roadmap saved.');
    onSaved?.();
  };

  return (
    <section className="partnership-suite">
      <h3>My 3-Year Vision & Roadmap</h3>
      {styleLabel ? <p className="partnership-badge">{styleLabel}</p> : null}
      {badges.length > 0 && (
        <div className="effort-badges">
          {badges.map((badge) => (
            <span key={badge}>{badge}</span>
          ))}
        </div>
      )}
      {!isOwnProfile && alignment ? (
        <div className="alignment-bar">
          <strong>Partnership Alignment · {alignment.alignment}%</strong>
          <div className="meter"><span style={{ width: `${alignment.alignment}%` }} /></div>
          <p>{alignment.label}. Reliability {alignment.reliability}%.</p>
          {(alignment.sharedDirection || []).length > 0 && (
            <p>Shared direction: {(alignment.sharedDirection || []).join(', ')}</p>
          )}
        </div>
      ) : null}
      {visibleGoals.filter((goal) => goal.title).length > 0 && (
        <ul className="roadmap-view">
          {visibleGoals.filter((goal) => goal.title).map((goal) => (
            <li key={goal.title}>
              <span>{goal.title}</span>
              <div className="meter" aria-label={`${goal.title} ${goal.progress}%`}>
                <span style={{ width: `${goal.progress}%` }} />
              </div>
              <small>{goal.progress}%</small>
            </li>
          ))}
        </ul>
      )}
      {isOwnProfile ? (
        <>
          <label>
            Partnership style
            <select value={style} onChange={(e) => setStyle(e.target.value)}>
              <option value="">Optional — choose a style</option>
              {PARTNERSHIP_STYLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </label>
          <p>Milestone progress</p>
          {[0, 1, 2].map((index) => {
            const goal = goals[index] || { title: '', progress: 0 };
            return (
              <div key={index} className="roadmap-row">
                <input
                  value={goal.title}
                  placeholder={index === 0 ? 'Buying first home' : index === 1 ? 'Launching a studio' : 'Building debt-free savings'}
                  onChange={(e) => {
                    const next = [...goals];
                    next[index] = { ...goal, title: e.target.value };
                    setGoals(next);
                  }}
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={goal.progress}
                  onChange={(e) => {
                    const next = [...goals];
                    next[index] = { ...goal, progress: Number(e.target.value) };
                    setGoals(next);
                  }}
                />
                <span>{goal.progress}%</span>
              </div>
            );
          })}
          <button type="button" onClick={() => void save()}>Save partnership roadmap</button>
          {note && <p>{note}</p>}
        </>
      ) : visibleGoals.filter((goal) => goal.title).length === 0 ? (
        <p>No 3-year roadmap milestones yet.</p>
      ) : null}
    </section>
  );
}
