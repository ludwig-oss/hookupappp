import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { accountAPI } from '../api/account';
import { profileAPI } from '../api/profile';
import { formatAxiosError } from '../lib/apiError';

const PAUSE_COPY = 'Pausing hides your profile from discovery immediately. Existing matches, chats, and Monthly Wrapped stay intact until you turn this back on.';
const ERASE_ITEMS = [
  'Photos, stories, and highlights',
  'Voice prompts and profile details',
  'Matches, messages, and Date Invites',
  'Monthly Wrapped stats and support history',
];
const EXIT_REASONS = [
  { id: 'met_someone', label: 'Met someone on the app!' },
  { id: 'taking_a_break', label: 'Taking a break' },
  { id: 'overwhelming', label: 'Too overwhelming' },
  { id: 'other', label: 'Other' },
];

export default function AccountControls() {
  const { logout, updateUser } = useContext(AuthContext);
  const [paused, setPaused] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    profileAPI
      .getCurrentUser()
      .then((profile) => {
        if (!cancelled) setPaused(profile.isPaused === true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const open = () => setDeleteOpen(true);
    window.addEventListener('hookup:confirm-delete-account', open);
    return () => window.removeEventListener('hookup:confirm-delete-account', open);
  }, []);

  const savePause = async (next: boolean) => {
    setError('');
    setBusy(true);
    try {
      const result = await accountAPI.setPaused(next);
      setPaused(result.isPaused);
      updateUser({ isPaused: result.isPaused });
      setPauseOpen(false);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not update pause.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (confirmText.trim() !== 'DELETE') {
      setError('Type DELETE to confirm.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await accountAPI.deleteAccount(reason || undefined);
      setDeleteOpen(false);
      logout();
    } catch (err) {
      setBusy(false);
      setError(formatAxiosError(err, 'Could not delete the account.'));
    }
  };

  return (
    <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid #e5e7eb' }}>
      <h3 style={{ marginBottom: 8, fontSize: 18 }}>Account & Privacy</h3>
      {error ? <div className="error-message" style={{ marginBottom: 12 }}>{error}</div> : null}
      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, cursor: 'pointer' }}>
        <span>
          <strong>Pause My Profile</strong>
          <span style={{ display: 'block', color: '#6b7280', fontSize: 13 }}>Hide from discovery. Matches, chats, and Wrapped stay until you come back.</span>
        </span>
        <input
          type="checkbox"
          checked={paused}
          disabled={busy}
          onChange={(event) => {
            if (event.target.checked) setPauseOpen(true);
            else void savePause(false);
          }}
          style={{ width: 22, height: 22 }}
        />
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={() => logout()}
        style={{ width: '100%', marginTop: 12, padding: 12, borderRadius: 8, border: '2px solid #111', background: '#111', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
      >
        Log out
      </button>
      <div style={{ marginTop: 64, paddingTop: 32, borderTop: '1px solid #e5e7eb' }}>
        <button
          type="button"
          className="danger-btn"
          disabled={busy}
          onClick={() => {
            setConfirmText('');
            setDeleteOpen(true);
          }}
          style={{ width: '100%', padding: 12 }}
        >
          Delete Account Permanently
        </button>
      </div>

      {pauseOpen ? (
        <Confirm
          title="Pause My Profile"
          body={PAUSE_COPY}
          yesLabel="Pause profile"
          busy={busy}
          onYes={() => void savePause(true)}
          onNo={() => setPauseOpen(false)}
        />
      ) : null}
      {deleteOpen ? (
        <div role="dialog" aria-modal="true" aria-label="Delete Account Permanently" className="craft-sheet-backdrop" onClick={() => setDeleteOpen(false)}>
          <div className="craft-sheet" onClick={(event) => event.stopPropagation()} style={{ width: 'min(440px, 100%)', marginBottom: 0 }}>
            <h3 style={{ marginTop: 0 }}>Delete Account Permanently</h3>
            <p style={{ color: '#374151', lineHeight: 1.45 }}>This cannot be undone. We will erase:</p>
            <ul style={{ color: '#374151', paddingLeft: 18 }}>
              {ERASE_ITEMS.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <p style={{ fontWeight: 600, marginBottom: 8 }}>Optional: why are you leaving?</p>
            <div style={{ display: 'grid', gap: 6, marginBottom: 12 }}>
              {EXIT_REASONS.map((item) => (
                <label key={item.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="radio" name="exit-reason" checked={reason === item.id} onChange={() => setReason(item.id)} />
                  {item.label}
                </label>
              ))}
            </div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>Type DELETE to confirm</label>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              style={{ width: '100%', boxSizing: 'border-box', padding: 10, marginBottom: 12 }}
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="back-btn" disabled={busy} onClick={() => setDeleteOpen(false)}>Cancel</button>
              <button type="button" className="danger-btn" disabled={busy || confirmText.trim() !== 'DELETE'} onClick={() => void confirmDelete()}>
                {busy ? 'Working…' : 'Delete forever'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Confirm({
  title,
  body,
  yesLabel,
  busy,
  onYes,
  onNo,
}: {
  title: string;
  body: string;
  yesLabel: string;
  busy: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="craft-sheet-backdrop" onClick={onNo}>
      <div className="craft-sheet" onClick={(event) => event.stopPropagation()} style={{ width: 'min(420px, 100%)', marginBottom: 0 }}>
        <h3 style={{ marginTop: 0 }}>{title}</h3>
        <p style={{ color: '#374151', lineHeight: 1.45 }}>{body}</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="back-btn" disabled={busy} onClick={onNo}>No</button>
          <button type="button" className="select-user-btn" disabled={busy} onClick={onYes}>
            {busy ? 'Working…' : yesLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
