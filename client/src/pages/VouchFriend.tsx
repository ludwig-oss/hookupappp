import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { vibeAPI } from '../api/vibe';

export default function VouchFriend() {
  const { token = '' } = useParams();
  const [firstName, setFirstName] = useState('');
  const [friendName, setFriendName] = useState('');
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    vibeAPI.publicVouchInfo(token).then((info) => setFirstName(info.firstName)).catch(() => setError('This invite is no longer valid.'));
  }, [token]);

  const submit = async () => {
    setError('');
    try {
      await vibeAPI.submitVouch(token, friendName, note);
      setDone(true);
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not save that vouch.');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#120610', color: '#fff', padding: 24 }}>
      <div style={{ maxWidth: 440, margin: '40px auto', background: '#1a1018', borderRadius: 16, padding: 20 }}>
        <h1>Green Flag vouch</h1>
        {done ? (
          <p>Thank you. Your note will show on {firstName || 'their'} profile.</p>
        ) : (
          <>
            <p>Write one sentence about {firstName || 'your friend'}. No account needed.</p>
            <input value={friendName} onChange={(e) => setFriendName(e.target.value)} placeholder="Your name" style={{ width: '100%', marginBottom: 8, padding: 10 }} />
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Best cook I know and always shows up on time" rows={3} style={{ width: '100%', marginBottom: 8, padding: 10 }} />
            <button type="button" onClick={() => void submit()} style={{ padding: '10px 14px' }}>Send vouch</button>
          </>
        )}
        {error && <p style={{ color: '#ffb3c6' }}>{error}</p>}
      </div>
    </div>
  );
}
