import { useEffect, useState } from 'react';
import { sceneHubAPI, type MomentumStatus } from '../api/sceneHub';
import './SceneHub.css';

export default function DailyMomentumBar({
  compact = false,
  profile = false,
  onOpen,
}: {
  compact?: boolean;
  profile?: boolean;
  onOpen?: () => void;
}) {
  const [status, setStatus] = useState<MomentumStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    sceneHubAPI.momentum().then(setStatus).catch(() => setStatus(null));
  };

  useEffect(() => {
    load();
    const id = window.setInterval(load, 45000);
    return () => window.clearInterval(id);
  }, []);

  if (!status) return null;
  const frozen = status.streakFreezeUntil && new Date(status.streakFreezeUntil).getTime() > Date.now();

  if (compact) {
    return (
      <button type="button" className="momentum-bar momentum-bar-compact" onClick={onOpen} aria-label="Daily Connection">
        <strong>Daily Connection</strong>
        <span>{status.percent}%</span>
        <span className="momentum-streak">{status.connectionStreak}d</span>
        <div className="momentum-track" aria-hidden>
          <div className="momentum-fill" style={{ width: `${Math.max(0, Math.min(100, status.percent))}%` }} />
        </div>
      </button>
    );
  }

  return (
    <div className={`momentum-bar${profile ? ' momentum-bar-profile' : ''}`} role="status">
      <div className="momentum-bar-top">
        <strong>Daily Connection</strong>
        <span>{status.percent}%</span>
        <span className="momentum-streak">{status.connectionStreak}-day streak</span>
      </div>
      <div className="momentum-track" aria-hidden>
        <div className="momentum-fill" style={{ width: `${Math.max(0, Math.min(100, status.percent))}%` }} />
      </div>
      <p className="momentum-hint">
        Picks {status.picks ? 'done' : '+25%'} · Opener {status.opener ? 'done' : '+30%'} · Reply {status.reply ? 'done' : '+25%'} · Scene {status.scene ? 'done' : '+20%'}
      </p>
      <button
        type="button"
        className="momentum-freeze"
        disabled={busy || Boolean(frozen)}
        onClick={async () => {
          setBusy(true);
          try {
            await sceneHubAPI.freezeStreak();
            load();
          } finally {
            setBusy(false);
          }
        }}
      >
        {frozen ? 'Weekend Pause on' : 'Weekend Pause / Streak Freeze'}
      </button>
    </div>
  );
}
