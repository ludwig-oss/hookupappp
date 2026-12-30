import { useEffect, useState } from 'react';
import { matchHealthAPI, type MatchHealthSnapshot } from '../../api/matchHealth';
import './MatchHealth.css';

function stamp(value: string | null) {
  if (!value) return 'None yet';
  return new Date(value).toLocaleString();
}

export default function MatchHealthPanel({
  onOpenShortcut,
}: {
  onOpenShortcut: (id: 'voicespeed' | 'dailyreels') => void;
}) {
  const [health, setHealth] = useState<MatchHealthSnapshot | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    matchHealthAPI.get().then((next) => {
      setHealth(next);
      setError('');
    }).catch(() => setError('Could not load Match Health.'));
  };

  useEffect(() => {
    load();
  }, []);

  if (!health) {
    return (
      <section className="match-health-panel">
        <h2>Match Health Bar</h2>
        <p>{error || 'Loading…'}</p>
      </section>
    );
  }

  return (
    <section className="match-health-panel" aria-label="Match Health Bar">
      <h2>Match Health Bar</h2>
      <p>Dating Health drops after {health.graceHours} hours without a match, chat, or date. New activity refills it to 100%.</p>
      <div className="match-health-bar-top" style={{ marginTop: 10 }}>
        <strong>{health.percent}%</strong>
        <span className="match-health-zone">{health.zone}</span>
      </div>
      <div className="match-health-track" aria-hidden>
        <div
          className={`match-health-fill${health.zone === 'low' ? ' is-low' : ''}${health.zone === 'critical' ? ' is-critical' : ''}`}
          style={{ width: `${Math.max(0, Math.min(100, health.percent))}%` }}
        />
      </div>
      <p>Idle for {health.idleHours} hours.</p>
      <p>Last match: {stamp(health.lastMatchAt)}</p>
      <p>Last chat: {stamp(health.lastChatAt)}</p>
      <p>Last date: {stamp(health.lastDateAt)}</p>
      {health.snoozeUntil && <p>Alarm snoozed until {stamp(health.snoozeUntil)}.</p>}
      {health.alarmOff && <p>Alarm is off until your Dating Health refills.</p>}
      <div className="match-health-actions">
        <button
          type="button"
          className={health.soundEnabled ? '' : 'ghost'}
          onClick={() => void matchHealthAPI.prefs({ soundEnabled: !health.soundEnabled }).then(setHealth)}
        >
          Sound {health.soundEnabled ? 'on' : 'off'}
        </button>
        <button
          type="button"
          className={health.vibrateEnabled ? '' : 'ghost'}
          onClick={() => void matchHealthAPI.prefs({ vibrateEnabled: !health.vibrateEnabled }).then(setHealth)}
        >
          Vibration {health.vibrateEnabled ? 'on' : 'off'}
        </button>
        <button type="button" className="ghost" onClick={() => void matchHealthAPI.snooze(30).then(setHealth)}>Snooze 30 min</button>
        <button type="button" className="ghost" onClick={() => void matchHealthAPI.off().then(setHealth)}>Turn Off</button>
      </div>
      <p>Need a refill? Jump into a discovery feature.</p>
      <div className="match-health-actions">
        {health.shortcuts.map((item) => (
          <button key={item.id} type="button" onClick={() => onOpenShortcut(item.id)}>{item.label}</button>
        ))}
      </div>
    </section>
  );
}
