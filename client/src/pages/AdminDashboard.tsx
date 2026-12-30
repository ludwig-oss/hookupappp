import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminOpsAPI, pulseAPI } from '../api/pulse';
import { loadAppConfig } from '../hooks/useFeatureFlag';

export default function AdminDashboard() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string; username: string; role: string }>>([]);
  const [feedback, setFeedback] = useState<Array<{ id: string; sentiment: string; wishText: string; categoryTag: string | null; status: string; flaggedUrgent: boolean }>>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [flags, setFlags] = useState<Record<string, { enabled: boolean; audience: 'all' | 'staff' | 'off' }>>({});
  const [bannerTitle, setBannerTitle] = useState('New Update: You asked, we built it!');
  const [bannerDescription, setBannerDescription] = useState('');
  const [bannerActive, setBannerActive] = useState(false);
  const [latestVersion, setLatestVersion] = useState('1.0.0');
  const [minSupportedVersion, setMinSupportedVersion] = useState('1.0.0');
  const [pendingActivities, setPendingActivities] = useState<Array<{ id: string; title: string; description: string; creatorName: string | null; audience: string }>>([]);
  const [reports, setReports] = useState<Array<{ id: string; category: string; description: string; status: string }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; category: string; summary: string; priority: string }>>([]);
  const [error, setError] = useState('');

  const load = async () => {
    const [userRes, feedbackRes, queue, config, pending] = await Promise.all([
      adminOpsAPI.searchUsers(query),
      adminOpsAPI.feedback(statusFilter || undefined),
      adminOpsAPI.safetyQueue(),
      pulseAPI.config(),
      adminOpsAPI.pendingStreakActivities(),
    ]);
    setUsers(userRes.users);
    setFeedback(feedbackRes.feedback);
    setReports(queue.reports);
    setPendingActivities(pending.activities);
    setTickets(queue.tickets);
    setFlags(config.rawFlags || {});
    setBannerTitle(config.whatsNewBanner.title);
    setBannerDescription(config.whatsNewBanner.description);
    setBannerActive(config.whatsNewBanner.active);
    setLatestVersion(config.latestVersion);
    setMinSupportedVersion(config.minSupportedVersion);
  };

  useEffect(() => {
    pulseAPI.config()
      .then((config) => {
        setAllowed(config.role === 'ADMIN');
        if (config.role === 'ADMIN') return load();
      })
      .catch(() => setAllowed(false));
  }, []);

  if (allowed === null) return <p style={{ padding: 24 }}>Loading admin…</p>;
  if (!allowed) return <p style={{ padding: 24 }}>Admin only.</p>;

  return (
    <div style={{ maxWidth: 920, margin: '0 auto', padding: 20, color: '#111' }}>
      <p><Link to="/settings">← Settings</Link> · <Link to="/admin/safety">Safety review</Link> · <Link to="/admin/coaches">Coach review</Link></p>
      <h1>Admin</h1>
      {error && <p style={{ color: '#b91c1c' }}>{error}</p>}

      <section style={{ marginBottom: 28 }}>
        <h2>Manage roles</h2>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, or username" />
          <button type="button" onClick={() => void load().catch((e) => setError(e.message))}>Search</button>
        </div>
        {users.map((user) => (
          <div key={user.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '8px 0', borderBottom: '1px solid #eee' }}>
            <span>{user.name} · @{user.username} · {user.email} · {user.role}</span>
            {user.role !== 'ADMIN' && (
              <button
                type="button"
                onClick={() => void adminOpsAPI.setRole(user.id, user.role === 'GUIDE' ? 'USER' : 'GUIDE').then(() => load()).catch((e) => setError(e.response?.data?.error || e.message))}
              >
                {user.role === 'GUIDE' ? 'Revoke Guide' : 'Make Guide'}
              </button>
            )}
          </div>
        ))}
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2>Feature wish-list</h2>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All</option>
          <option value="new">New</option>
          <option value="planned">Planned</option>
          <option value="shipped">Shipped</option>
        </select>
        <button type="button" onClick={() => void load()}>Filter</button>
        {feedback.map((row) => (
          <div key={row.id} style={{ padding: '10px 0', borderBottom: '1px solid #eee' }}>
            <p style={{ margin: 0 }}><strong>{row.sentiment}</strong> · {row.categoryTag || 'untagged'} · {row.status}{row.flaggedUrgent ? ' · urgent' : ''}</p>
            <p>{row.wishText || 'No extra note'}</p>
            <button type="button" onClick={() => void adminOpsAPI.updateFeedback(row.id, { status: 'planned' }).then(() => load())}>Planned</button>
            <button type="button" onClick={() => void adminOpsAPI.updateFeedback(row.id, { status: 'shipped' }).then(() => load())}>Shipped</button>
          </div>
        ))}
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2>Feature flags and What's New</h2>
        {Object.entries(flags).map(([key, flag]) => (
          <div key={key} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <strong style={{ minWidth: 220 }}>{key}</strong>
            <label><input type="checkbox" checked={flag.enabled} onChange={(e) => setFlags({ ...flags, [key]: { ...flag, enabled: e.target.checked } })} /> On</label>
            <select value={flag.audience} onChange={(e) => setFlags({ ...flags, [key]: { ...flag, audience: e.target.value as 'all' | 'staff' | 'off' } })}>
              <option value="all">Everyone</option>
              <option value="staff">Admins and Guides only</option>
              <option value="off">Off</option>
            </select>
          </div>
        ))}
        <label>Latest version <input value={latestVersion} onChange={(e) => setLatestVersion(e.target.value)} /></label>
        <label>Minimum version <input value={minSupportedVersion} onChange={(e) => setMinSupportedVersion(e.target.value)} /></label>
        <label><input type="checkbox" checked={bannerActive} onChange={(e) => setBannerActive(e.target.checked)} /> Show What's New banner</label>
        <input value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} style={{ width: '100%', margin: '8px 0' }} />
        <textarea value={bannerDescription} onChange={(e) => setBannerDescription(e.target.value)} rows={3} style={{ width: '100%' }} />
        <button
          type="button"
          onClick={() => void adminOpsAPI.saveConfig({
            featureFlags: flags,
            latestVersion,
            minSupportedVersion,
            whatsNewBanner: { active: bannerActive, title: bannerTitle, description: bannerDescription },
          }).then(() => loadAppConfig(true))}
        >
          Save config
        </button>
      </section>

      <section style={{ marginBottom: 28 }}>
        <h2>Community streak activities</h2>
        {pendingActivities.length === 0 && <p>No pending suggestions.</p>}
        {pendingActivities.map((activity) => (
          <div key={activity.id} style={{ padding: '8px 0', borderBottom: '1px solid #eee' }}>
            <p><strong>{activity.title}</strong> · {activity.audience} · {activity.creatorName || 'Unknown'}</p>
            <p>{activity.description}</p>
            <button type="button" onClick={() => void adminOpsAPI.decideStreakActivity(activity.id, 'approved').then(() => load())}>Approve</button>
            <button type="button" onClick={() => void adminOpsAPI.decideStreakActivity(activity.id, 'rejected').then(() => load())}>Reject</button>
          </div>
        ))}
      </section>

      <section>
        <h2>Safety and reports</h2>
        {tickets.map((ticket) => (
          <p key={ticket.id}>{ticket.priority} · {ticket.category}: {ticket.summary}</p>
        ))}
        {reports.map((report) => (
          <div key={report.id} style={{ padding: '8px 0', borderBottom: '1px solid #eee' }}>
            <p>{report.category} · {report.status}: {report.description}</p>
            <button type="button" onClick={() => void adminOpsAPI.updateReport(report.id, 'resolved').then(() => load())}>Resolve</button>
          </div>
        ))}
      </section>
    </div>
  );
}
