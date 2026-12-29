import { useEffect, useState } from 'react';
import { vibeAPI, type VibeUser } from '../api/vibe';
import { useFeatureFlag } from '../hooks/useFeatureFlag';
import './DiscoveryExtras.css';

const DEALBREAKER_OPTIONS = [
  { id: 'intent', label: 'Relationship intent' },
  { id: 'smoking', label: 'Smoking' },
  { id: 'drinking', label: 'Drinking' },
  { id: 'kids', label: 'Kids' },
  { id: 'verified', label: 'Verified only' },
];

export default function DiscoveryExtras({
  onQueue,
}: {
  onQueue?: (users: VibeUser[], label: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [banner, setBanner] = useState('');
  const [djOpen, setDjOpen] = useState(false);
  const [djTitle, setDjTitle] = useState('');
  const [djLine, setDjLine] = useState('');
  const [djUsers, setDjUsers] = useState<VibeUser[]>([]);
  const [pivots, setPivots] = useState<string[]>([]);
  const [freeOn, setFreeOn] = useState(false);
  const [activity, setActivity] = useState('Coffee');
  const [dealbreakers, setDealbreakers] = useState<string[]>([]);
  const [invitePath, setInvitePath] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const vibeRadioOn = useFeatureFlag('enableVibeRadio');
  const djOn = useFeatureFlag('enableMatchmakerDJ');
  const liveMeetupOn = useFeatureFlag('enableLiveMeetupWindow');

  useEffect(() => {
    vibeAPI.status().then((status) => {
      setDealbreakers(status.dealbreakers || []);
      setFreeOn(Boolean(status.freeTonight));
      if (status.freeTonightActivity) setActivity(status.freeTonightActivity);
    }).catch(() => {
      const saved = localStorage.getItem('hookup-dealbreakers');
      if (saved) {
        try { setDealbreakers(JSON.parse(saved)); } catch { /* ignore */ }
      }
    });
  }, []);

  const runSearch = async (q: string) => {
    setBusy(true);
    setError('');
    try {
      const result = await vibeAPI.search(q);
      setBanner(result.query ? `Showing people into ${result.query}` : '');
      onQueue?.(result.users, result.query);
    } catch {
      setError('Could not search that vibe.');
    } finally {
      setBusy(false);
    }
  };

  const startDj = async (pivot?: string) => {
    setBusy(true);
    setError('');
    try {
      const set = await vibeAPI.dj(pivot);
      setDjOpen(true);
      setDjTitle(set.title);
      setDjLine(set.commentary);
      setDjUsers(set.users);
      setPivots(set.nextPivots || []);
      onQueue?.(set.users, set.title);
      if (typeof window !== 'undefined' && window.speechSynthesis && set.commentary) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(set.commentary));
      }
    } catch {
      setError('Matchmaker DJ could not start.');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setQuery('');
    setBanner('');
    setDjOpen(false);
    onQueue?.([], '');
  };

  return (
    <div className="discovery-extras">
      {vibeRadioOn && (
      <form
        className="discovery-search"
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Coffee & bookstores, Afrobeats, run club…"
          aria-label="Search a vibe"
        />
        <button type="submit" disabled={busy || !query.trim()}>Search</button>
      </form>
      )}

      <div className="discovery-actions">
        {djOn && (
        <button type="button" className="dj-btn" disabled={busy} onClick={() => void startDj()}>
          AI Matchmaker DJ
        </button>
        )}
        {liveMeetupOn && (
        <>
        <label className="free-tonight">
          <input
            type="checkbox"
            checked={freeOn}
            onChange={(e) => {
              const on = e.target.checked;
              setFreeOn(on);
              void vibeAPI.freeTonight(on, activity).catch(() => setFreeOn(!on));
            }}
          />
          Free in the next 2 hours
        </label>
        <select value={activity} onChange={(e) => setActivity(e.target.value)} aria-label="Free tonight activity">
          <option>Coffee</option>
          <option>Walk</option>
          <option>Quick Drink</option>
        </select>
        </>
        )}
      </div>

      {banner && (
        <button type="button" className="vibe-banner" onClick={reset}>
          Showing people into {banner.replace(/^Showing people into /, '')} • Tap to reset
        </button>
      )}

      {djOpen && (
        <div className="dj-card">
          <div className="dj-wave" aria-hidden>
            <span /><span /><span /><span /><span />
          </div>
          <p className="dj-kicker">Matchmaker DJ · {djTitle}</p>
          <p>{djLine}</p>
          <div className="dj-set">
            {djUsers.map((user) => (
              <span key={user.id}>{user.name}</span>
            ))}
          </div>
          <div className="dj-pivots">
            {pivots.map((pivot) => (
              <button key={pivot} type="button" onClick={() => void startDj(pivot)}>{pivot}</button>
            ))}
          </div>
        </div>
      )}

      <div className="dealbreakers">
        <p>Free dealbreakers (up to 3)</p>
        <div>
          {DEALBREAKER_OPTIONS.map((opt) => {
            const on = dealbreakers.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                className={on ? 'is-on' : ''}
                onClick={() => {
                  const next = on ? dealbreakers.filter((id) => id !== opt.id) : [...dealbreakers, opt.id].slice(0, 3);
                  setDealbreakers(next);
                  localStorage.setItem('hookup-dealbreakers', JSON.stringify(next));
                  void vibeAPI.dealbreakers(next).catch(() => undefined);
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        className="vouch-btn"
        onClick={() => {
          void vibeAPI.greenFlagInvite().then((invite) => {
            const url = `${window.location.origin}${invite.path}`;
            setInvitePath(url);
            void navigator.clipboard?.writeText(url).catch(() => undefined);
          });
        }}
      >
        Copy friend vouch link
      </button>
      {invitePath && <p className="vouch-url">{invitePath}</p>}
      {error && <p className="discovery-error">{error}</p>}
    </div>
  );
}

export function VibeBadges({ user }: { user: Partial<VibeUser> }) {
  return (
    <div className="vibe-badges">
      {user.freeTonight && <span className="free-badge">Free tonight · {user.freeTonightActivity || 'Coffee'}</span>}
      {(user.sharedContext || []).map((badge) => <span key={badge}>{badge}</span>)}
      {(user.greenFlags || []).slice(0, 1).map((flag) => (
        <span key={flag.note} className="green-flag">Green flag: {flag.note}</span>
      ))}
      {(user.interests || []).slice(0, 3).map((tag) => (
        <button
          key={tag}
          type="button"
          className="more-like"
          onClick={() => {
            void vibeAPI.moreLike(user.id, tag).then((result) => {
              window.dispatchEvent(new CustomEvent('vibe:queue', { detail: result }));
            });
          }}
        >
          More like {tag}
        </button>
      ))}
    </div>
  );
}
