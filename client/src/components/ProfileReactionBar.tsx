import { useState } from 'react';
import { sceneHubAPI } from '../api/sceneHub';
import './SceneHub.css';

const STICKERS = ['Same music taste!', 'Elite coffee spot', '10/10 energy'];

export default function ProfileReactionBar({ userId }: { userId: string }) {
  const [note, setNote] = useState('');
  const [sent, setSent] = useState('');

  return (
    <div className="profile-reaction-bar">
      <p>Vibe Check · react to their 15-second audio intro or profile</p>
      <div className="profile-reaction-stickers">
        {STICKERS.map((sticker) => (
          <button
            key={sticker}
            type="button"
            onClick={async () => {
              await sceneHubAPI.react(userId, sticker, note);
              setSent(sticker);
            }}
          >
            {sticker}
          </button>
        ))}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional text or voice-note caption" />
      {sent && <small>Sent: {sent}</small>}
    </div>
  );
}
