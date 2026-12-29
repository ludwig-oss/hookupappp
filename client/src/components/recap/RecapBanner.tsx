import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { recapAPI, type RecapPeriodType, type RecapStats } from '../../api/recap';
import { requestReviewMilestone } from '../../api/support';
import RecapStory from './RecapStory';
import './RecapStory.css';

function dismissKey(userId: string, periodKey: string) {
  return `recap-dismiss-${userId}-${periodKey}`;
}

export default function RecapBanner() {
  const { user } = useContext(AuthContext);
  const [label, setLabel] = useState('');
  const [period, setPeriod] = useState<RecapPeriodType | null>(null);
  const [periodKey, setPeriodKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [stats, setStats] = useState<RecapStats | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    recapAPI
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
        /* Recap stays hidden if status cannot load */
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const openStory = async () => {
    if (!period) return;
    setLoading(true);
    try {
      const recap = await recapAPI.recap(period);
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
        <div className="recap-banner">
          <div className="recap-banner-copy">
            <p className="recap-banner-kicker">Now unlocked</p>
            <p className="recap-banner-title">{label} is ready</p>
          </div>
          <div className="recap-banner-actions">
            <button type="button" className="recap-banner-open" onClick={openStory} disabled={loading}>
              {loading ? 'Opening…' : 'Watch'}
            </button>
            <button type="button" className="recap-banner-dismiss" onClick={dismiss}>
              Later
            </button>
          </div>
        </div>
      )}
      {open && stats && (
        <RecapStory
          stats={stats}
          onClose={() => {
            setOpen(false);
            dismiss();
            requestReviewMilestone('recap');
          }}
        />
      )}
    </>
  );
}
