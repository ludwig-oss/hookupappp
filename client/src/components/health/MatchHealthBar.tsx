import { useEffect, useState } from 'react';
import { matchHealthAPI, type MatchHealthSnapshot } from '../../api/matchHealth';
import './MatchHealth.css';

export default function MatchHealthBar({ onOpen, compact = false }: { onOpen: () => void; compact?: boolean }) {
  const [health, setHealth] = useState<MatchHealthSnapshot | null>(null);

  useEffect(() => {
    const load = () => {
      matchHealthAPI.get().then(setHealth).catch(() => setHealth(null));
    };
    load();
    const id = window.setInterval(load, 30000);
    return () => window.clearInterval(id);
  }, []);

  if (!health) return null;

  return (
    <div className={`match-health-bar${compact ? ' match-health-bar-compact' : ''}`} role="status">
      <div className="match-health-bar-top">
        <strong>Dating Health Bar</strong>
        <span>{health.percent}%</span>
        <span className="match-health-zone">{health.zone}</span>
      </div>
      <div className="match-health-track" aria-hidden>
        <div
          className={`match-health-fill${health.zone === 'low' ? ' is-low' : ''}${health.zone === 'critical' ? ' is-critical' : ''}`}
          style={{ width: `${Math.max(0, Math.min(100, health.percent))}%` }}
        />
      </div>
      {compact ? null : <p className="match-health-hint">{health.refillHint}</p>}
      <button type="button" onClick={onOpen}>Open Match Health</button>
    </div>
  );
}
