import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { wrappedAPI, type WrappedPeriodType, type WrappedStats } from '../../api/wrapped';
import { requestReviewMilestone } from '../../api/support';
import WrappedStory from './WrappedStory';
import './WrappedStory.css';

function dismissKey(userId: string, periodKey: string) {
  return `wrapped-dismiss-${userId}-${periodKey}`;
}

export default function WrappedBanner() {
  const { user } = useContext(AuthContext);
  const [label, setLabel] = useState('');
  const [period, setPeriod] = useState<WrappedPeriodType | null>(null);
  const [periodKey, setPeriodKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [stats, setStats] = useState<WrappedStats | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    wrappedAPI
      .status()
      .then((status) => {
        if (cancelled || !status.featured) return;
        const key = dismissKey(user.id, status.featured.periodKey);
        if (localStorage.getItem(key) === '1') return;
        setLabel(status.featured.label);
        setPeriod(status.featured.periodType);
        setPeriodKey(status.featured.periodKey);
        setVisible(true);
      })
      .catch(() => {
        /* Wrapped stays hidden if status cannot load */
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const openStory = async () => {
    if (!period) return;
    setLoading(true);
    try {
      const recap = await wrappedAPI.recap(period);
      setStats(recap.stats);
      setOpen(true);
    } catch {
      setVisible(false);
    } finally {
      setLoading(false);
    }
  };

  const dismiss = () => {
    if (user?.id && periodKey) localStorage.setItem(dismissKey(user.id, periodKey), '1');
    setVisible(false);
  };

  if (!visible && !open) return null;

  return (
    <>
      {visible && (
        <div className="wrapped-banner">
          <div className="wrapped-banner-copy">
            <p className="wrapped-banner-kicker">Now unlocked</p>
            <p className="wrapped-banner-title">{label} is ready</p>
          </div>
          <div className="wrapped-banner-actions">
            <button type="button" className="wrapped-banner-open" onClick={openStory} disabled={loading}>
              {loading ? 'Opening…' : 'Watch'}
            </button>
            <button type="button" className="wrapped-banner-dismiss" onClick={dismiss}>
              Later
            </button>
          </div>
        </div>
      )}
      {open && stats && (
        <WrappedStory
          stats={stats}
          onClose={() => {
            setOpen(false);
            dismiss();
            requestReviewMilestone('wrapped');
          }}
        />
      )}
    </>
  );
}
