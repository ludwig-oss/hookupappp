import { useEffect, useMemo, useState } from 'react';
import { sharedStreaksAPI, type SharedActivity, type StreakDashboard, type StreakKind } from '../../api/sharedStreaks';
import ActivityPlayModal from './ActivityPlayModal';
import CommunityTaskCreator from './CommunityTaskCreator';
import './SharedStreaks.css';

type PanelTab = 'streaks' | 'month' | 'community' | 'suggest';

function formatRemain(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h <= 0) return `${m}m ${s}s left`;
  return `${h}h ${m}m left`;
}

function audienceLabel(activity: SharedActivity): string {
  if (activity.audience === 'couple') return 'Couples / matches';
  if (activity.audience === 'friend') return 'Friends';
  return 'Friends & couples';
}

export default function SharedStreaksPanel() {
  const [data, setData] = useState<StreakDashboard | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<PanelTab>('streaks');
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
    }).catch(() => setError((current) => current || 'Could not refresh shared streaks.'));
  };

  useEffect(() => {
    load();
    const poll = window.setInterval(load, 20000);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, []);

  const selected = useMemo(() => data?.partners.find((p) => p.id === partnerId) || null, [data, partnerId]);
  const activeStreak = (data?.streaks || []).find((card) => card.streak.status === 'active') || null;

  const openPlay = (streakId: string, activityId?: string) => {
    setPlayActivityId(activityId);
    setPlayId(streakId);
  };

  if (!data && !error) {
    return <section className="shared-streaks shared-streaks-panel"><p className="streak-meta">Loading shared streaks…</p></section>;
  }

  return (
    <section className="shared-streaks shared-streaks-panel" aria-label="Shared streaks and activities">
      <div className="shared-streaks-top">
        <h2>Shared Streaks & Activities</h2>
        <span className="shared-streaks-month">{data?.monthActivityCount || 0} activities · {data?.monthBatch}</span>
      </div>
      <p className="streak-meta">Pair with a friend or a match. Both of you finish today’s shared task within 24 hours to keep the streak alive.</p>
      {error && <p className="streak-urgency-critical">{error}</p>}

      <div className="streak-tabs" role="tablist" aria-label="Streak module">
        {([
          ['streaks', 'Streaks'],
          ['month', 'This month'],
          ['community', 'Community'],
          ['suggest', 'Suggest'],
        ] as Array<[PanelTab, string]>).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-on' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'streaks' && (
        <>
          {(data?.streaks || []).length === 0 && (
            <p className="streak-meta">No streaks yet. Invite a friend, match, or partner below.</p>
          )}
          {(data?.streaks || []).map((card) => {
            const remain = card.streak.windowExpiresAt
              ? new Date(card.recovering ? card.streak.recoverUntil || '' : card.streak.windowExpiresAt).getTime() - now
              : card.msRemaining;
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
                {card.activity && card.streak.status === 'active' && (
                  <p className="streak-meta">Today: {card.activity.title}</p>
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
                      <button type="button" onClick={() => openPlay(card.streak.id)}>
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
        </>
      )}

      {tab === 'month' && (
        <>
          <h3>This month’s rotating tasks</h3>
          <p className="streak-meta">The catalog unlocks 100+ new activities every month. Friend streaks get wingman reviews, vibe checks, and polls. Couple streaks get quizzes, date planners, and gratitude swaps.</p>
          {(data?.featured || []).map((activity) => (
            <div key={activity.id} className="community-card">
              <strong>{activity.title}</strong>
              <p>{activity.description}</p>
              <p>{audienceLabel(activity)} · {activity.gameKind.replace(/_/g, ' ')}</p>
              {activeStreak && (
                <button type="button" onClick={() => openPlay(activeStreak.streak.id, activity.id)}>
                  Play with {activeStreak.partner.name}
                </button>
              )}
            </div>
          ))}
        </>
      )}

      {tab === 'community' && (
        <>
          <h3>Community picks</h3>
          <p className="streak-meta">Popular user-created tasks, ranked by times played, with creator credit.</p>
          {(data?.community || []).length === 0 && <p className="streak-meta">Approved community tasks will land here after review.</p>}
          {(data?.community || []).map((activity) => (
            <div key={activity.id} className="community-card">
              <strong>{activity.title}</strong>
              <p>{activity.description}</p>
              <p>By {activity.creatorName || 'Community'} · {activity.timesPlayed} plays · {audienceLabel(activity)}</p>
              {activeStreak && (
                <button type="button" onClick={() => openPlay(activeStreak.streak.id, activity.id)}>
                  Play with {activeStreak.partner.name}
                </button>
              )}
            </div>
          ))}
          {(data?.mySuggestions || []).map((activity) => (
            <p key={activity.id} className="streak-meta">Your suggestion “{activity.title}” is {activity.status}.</p>
          ))}
        </>
      )}

      {tab === 'suggest' && <CommunityTaskCreator onCreated={load} />}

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
