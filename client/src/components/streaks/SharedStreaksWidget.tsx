import { useEffect, useState } from 'react';
import { sharedStreaksAPI, type StreakDashboard } from '../../api/sharedStreaks';
import './SharedStreaks.css';

function formatRemain(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}h ${m}m left`;
}

export default function SharedStreaksWidget({
  compact = false,
  onOpen,
}: {
  compact?: boolean;
  onOpen?: () => void;
}) {
  const [data, setData] = useState<StreakDashboard | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const load = () => {
      sharedStreaksAPI.dashboard().then(setData).catch(() => undefined);
    };
    load();
    const poll = window.setInterval(load, 30000);
    const tick = window.setInterval(() => setNow(Date.now()), 30000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, []);

  const active = (data?.streaks || []).filter((card) => card.streak.status === 'active');
  const lead = active[0];
  const remain = lead?.streak.windowExpiresAt
    ? new Date(lead.recovering ? lead.streak.recoverUntil || '' : lead.streak.windowExpiresAt).getTime() - now
    : lead?.msRemaining || 0;
  const pending = (data?.streaks || []).filter((card) => card.incoming).length;

  if (!compact) return null;

  return (
    <button type="button" className="shared-streaks shared-streaks-teaser" onClick={onOpen}>
      <div className="shared-streaks-top">
        <h2>Shared Streaks</h2>
        <span className="shared-streaks-month">{data?.monthActivityCount || 0} this month</span>
      </div>
      <p className="streak-meta">
        {lead
          ? `${lead.partner.name} · ${lead.streak.streakCount}🔥 · ${formatRemain(remain)}${lead.session?.myDone ? ' · You finished' : ' · Your turn'}`
          : pending
            ? `${pending} streak invite${pending === 1 ? '' : 's'} waiting`
            : 'Open the menu module to start a friend or couple streak.'}
      </p>
    </button>
  );
}
