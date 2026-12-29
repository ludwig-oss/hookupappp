import { useEffect, useState } from 'react';
import { circleHubAPI } from '../api/circleHub';
import './CircleHub.css';

export default function CircleOverlapModal({
  userId,
  onResolved,
}: {
  userId: string;
  onResolved?: (decision: 'hide' | 'continue') => void;
}) {
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!userId) return;
    circleHubAPI.overlap(userId).then((data) => {
      if (data.needed && data.message) setMessage(data.message);
    }).catch(() => undefined);
  }, [userId]);

  if (!message) return null;

  const decide = async (decision: 'hide' | 'continue') => {
    await circleHubAPI.decideOverlap(userId, decision);
    setMessage('');
    onResolved?.(decision);
  };

  return (
    <div className="circle-overlap-modal" role="dialog" aria-modal="true">
      <p>{message}</p>
      <div className="circle-overlap-actions">
        <button type="button" onClick={() => void decide('hide')}>Keep Circles Separate (Hide)</button>
        <button type="button" onClick={() => void decide('continue')}>Continue & Connect Respectfully</button>
      </div>
    </div>
  );
}
