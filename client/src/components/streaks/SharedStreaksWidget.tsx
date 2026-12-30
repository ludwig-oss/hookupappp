import { useEffect, useMemo, useState } from 'react';
import { sharedStreaksAPI, type StreakDashboard, type StreakKind } from '../../api/sharedStreaks';
import ActivityPlayModal from './ActivityPlayModal';
import CommunityTaskCreator from './CommunityTaskCreator';
import './SharedStreaks.css';

function formatRemain(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}h ${m}m left`;
}

export default function SharedStreaksWidget({ expanded = false }: { expanded?: boolean }) {
  const [data, setData] = useState<StreakDashboard | null>(null);
  const [error, setError] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [kind, setKind] = useState<StreakKind>('friend');
  const [playId, setPlayId] = useState<string | null>(null);
  const [playActivityId, setPlayActivityId] = useState<string | undefined>(undefined);
  const [now, setNow] = useState(Date.now());

  const load = () => {
    sharedStreaksAPI.dashboard().then((next) => {
      setData(next);
      setError('');
      if (!partnerId && next.partners[0]) {
        setPartnerId(next.partners[0].id);
        setKind(next.partners[0].kinds.includes('couple') ? 'couple' : 'friend');
      }
    }).catch(() => setError('Sign in to load shared streaks.'));
  };

  useEffect(() => {
    load();
    const poll = window.setInterval(load, 30000);
    const tick = window.setInterval(() => setNow(Date.now()), 30000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, []);

  const selected = useMemo(() => data?.partners.find((p) => p.id === partnerId) || null, [data, partnerId]);

  if (!data && !error) return <div className="shared-streaks"><p className="streak-meta">Loading shared streaks…</p></div>;

  return (
    <section className="shared-streaks" aria-label="Shared streaks">
      <div className="shared-streaks-top">
        <h2>Shared Streaks</h2>
        <span className="shared-streaks-month">{data?.monthActivityCount || 0} activities · {data?.monthBatch}</span>
      </div>
      <p className="streak-meta">Keep a daily streak with a friend or a match. Both of you finish today’s task within 24 hours.</p>
      {error && <p className="streak-urgency-critical">{error}</p>}

      {(data?.streaks || []).map((card) => {
        const remain = card.streak.windowExpiresAt ? new Date(card.recovering ? card.streak.recoverUntil || '' : card.streak.windowExpiresAt).getTime() - now : card.msRemaining;
        return (
          <article key={card.streak.id} className="streak-card">
            <div className="streak-card-head">
              {card.partner.profilePicture ? <img className="streak-avatar" src={card.partner.profilePicture} alt="" /> : <div className="streak-avatar" />}
              <div>
                <strong>{card.partner.name}</strong>
                <p className="streak-meta">{card.streak.kind === 'couple' ? 'Couple / match' : 'Friend'} · {card.streak.status}</p>
              </div>
              <div className="streak-count">{card.streak.streakCount}🔥</div>
            </div>
            {card.streak.status === 'active' && (
              <p className={`streak-meta streak-urgency-${card.urgency}`}>
                {card.recovering ? `Recovery window · ${formatRemain(remain)}` : formatRemain(remain)}
                {card.frozen ? ' · Freeze on' : ''}
                {card.session?.myDone ? ' · You finished' : ' · Your turn'}
                {card.session?.partnerDone ? ' · They finished' : ' · Waiting on them'}
              </p>
            )}
            <div className="streak-actions">
              {card.incoming && (
                <>
                  <button type="button" onClick={() => void sharedStreaksAPI.accept(card.streak.id).then(load)}>Accept streak</button>
                  <button type="button" onClick={() => void sharedStreaksAPI.decline(card.streak.id).then(load)}>Decline</button>
                </>
              )}
              {card.outgoing && <span className="streak-meta">Invite sent</span>}
              {card.streak.status === 'active' && (
                <>
                  <button type="button" onClick={() => { setPlayActivityId(undefined); setPlayId(card.streak.id); }}>
                    {card.recovering ? 'Play recovery' : 'Play today'}
                  </button>
                  <button type="button" disabled={card.frozen || card.streak.freezeTokens <= 0} onClick={() => void sharedStreaksAPI.freeze(card.streak.id).then(load)}>
                    Freeze ({card.streak.freezeTokens})
                  </button>
                </>
              )}
            </div>
          </article>
        );
      })}

      <div className="streak-start-row">
        <select value={partnerId} onChange={(e) => {
          const id = e.target.value;
          setPartnerId(id);
          const next = data?.partners.find((p) => p.id === id);
          if (next) setKind(next.kinds.includes('couple') && !next.kinds.includes('friend') ? 'couple' : next.kinds[0]);
        }}>
          <option value="">Start a streak with…</option>
          {(data?.partners || []).map((partner) => (
            <option key={partner.id} value={partner.id}>{partner.name} · {partner.reason}</option>
          ))}
        </select>
        {selected && (
          <select value={kind} onChange={(e) => setKind(e.target.value as StreakKind)}>
            {selected.kinds.includes('friend') || selected.kinds.includes('couple') ? <option value="friend">Friend streak</option> : null}
            {selected.kinds.includes('couple') ? <option value="couple">Couple / match streak</option> : null}
          </select>
        )}
        <button
          type="button"
          disabled={!partnerId}
          onClick={() => void sharedStreaksAPI.request(partnerId, kind).then(load).catch((err) => setError(err?.response?.data?.error || 'Could not start'))}
        >
          Invite
        </button>
      </div>
      {!data?.partners.length && <p className="streak-meta">Add Inner Circle friends, match with someone, or confirm a relationship to start a streak.</p>}

      {expanded && (
        <>
          <h3>Community picks</h3>
          {(data?.community || []).length === 0 && <p className="streak-meta">Approved community tasks will land here, ranked by times played.</p>}
          {(data?.community || []).map((activity) => (
            <div key={activity.id} className="community-card">
              <strong>{activity.title}</strong>
              <p>{activity.description}</p>
              <p>By {activity.creatorName || 'Community'} · {activity.timesPlayed} plays · {activity.audience}</p>
              {(data?.streaks || []).filter((card) => card.streak.status === 'active').slice(0, 1).map((card) => (
                <button key={card.streak.id} type="button" onClick={() => { setPlayActivityId(activity.id); setPlayId(card.streak.id); }}>
                  Play with {card.partner.name}
                </button>
              ))}
            </div>
          ))}
          {(data?.mySuggestions || []).map((activity) => (
            <p key={activity.id} className="streak-meta">Your suggestion “{activity.title}” is {activity.status}.</p>
          ))}
          <CommunityTaskCreator onCreated={load} />
        </>
      )}

      {playId && (
        <ActivityPlayModal
          streakId={playId}
          activityId={playActivityId}
          onClose={() => setPlayId(null)}
          onDone={load}
        />
      )}
    </section>
  );
}
