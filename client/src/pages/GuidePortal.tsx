import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { staffAPI } from '../api/pulse';

export default function GuidePortal() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [inbox, setInbox] = useState<Awaited<ReturnType<typeof staffAPI.inbox>> | null>(null);
  const [error, setError] = useState('');

  const load = () => staffAPI.inbox().then(setInbox).catch((e) => setError(e.response?.data?.error || 'Could not load the Guide portal'));

  useEffect(() => {
    staffAPI.me()
      .then((me) => {
        setAllowed(me.isGuide);
        if (me.isGuide) return load();
      })
      .catch(() => setAllowed(false));
  }, []);

  if (allowed === null) return <p style={{ padding: 24 }}>Loading Guide portal…</p>;
  if (!allowed) return <p style={{ padding: 24 }}>App Guides only.</p>;

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: 20 }}>
      <p><Link to="/home" state={{ openWidget: 'help' }}>← Help and Concierge</Link></p>
      <h1>App Guide portal</h1>
      <p>Help newcomers, review feature ideas, and handle first-line safety reports. Admins keep final oversight.</p>
      {error && <p style={{ color: '#b91c1c' }}>{error}</p>}

      <h2>Open questions and tickets</h2>
      {(inbox?.tickets || []).map((ticket) => (
        <p key={ticket.id}>{ticket.priority} · {ticket.category}: {ticket.summary}</p>
      ))}

      <h2>Feature suggestions</h2>
      {(inbox?.feedback || []).map((row) => (
        <div key={row.id} style={{ padding: '8px 0', borderBottom: '1px solid #eee' }}>
          <p>{row.sentiment} · {row.categoryTag || 'untagged'}: {row.wishText || 'No extra note'}</p>
          <button type="button" onClick={() => void staffAPI.updateFeedback(row.id, { flaggedUrgent: true }).then(() => load())}>
            Flag urgent for Admin
          </button>
        </div>
      ))}

      <h2>Safety reports</h2>
      {(inbox?.reports || []).map((report) => (
        <div key={report.id} style={{ padding: '8px 0', borderBottom: '1px solid #eee' }}>
          <p>{report.category} · {report.status}: {report.description}</p>
          <button type="button" onClick={() => void staffAPI.updateReport(report.id, 'reviewing').then(() => load())}>Reviewing</button>
          <button type="button" onClick={() => void staffAPI.updateReport(report.id, 'escalated').then(() => load())}>Escalate to Admin</button>
        </div>
      ))}
    </div>
  );
}
