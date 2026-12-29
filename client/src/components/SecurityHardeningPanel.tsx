import { useState } from 'react';
import { sceneHubAPI } from '../api/sceneHub';
import { clearAuth } from '../lib/authStorage';
import './SceneHub.css';

export default function SecurityHardeningPanel() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  return (
    <div className="security-panel">
      <h3>Campus badge & session freeze</h3>
      <p>Verify a university email for Campus Mode. Sign out every device if a phone is lost.</p>
      <div className="double-date-row">
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.edu" />
        <button
          type="button"
          onClick={async () => {
            try {
              await sceneHubAPI.campus(email);
              setMessage('Campus badge added.');
            } catch (err: any) {
              setMessage(err.response?.data?.error || 'Could not verify campus email');
            }
          }}
        >
          Verify campus email
        </button>
      </div>
      <button
        type="button"
        className="security-revoke"
        onClick={async () => {
          await sceneHubAPI.revokeSessions();
          clearAuth();
          window.location.href = '/login';
        }}
      >
        Sign out all devices
      </button>
      {message && <p>{message}</p>}
    </div>
  );
}
