import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { mechanicsAPI, type ChatCapacity } from '../api/mechanics';
import './ChatCapacityBanner.css';

export default function ChatCapacityBanner() {
  const { user } = useContext(AuthContext);
  const [capacity, setCapacity] = useState<ChatCapacity | null>(null);
  const [intentMissing, setIntentMissing] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    mechanicsAPI
      .status()
      .then((status) => {
        if (cancelled) return;
        setCapacity(status.capacity);
        setIntentMissing(!status.relationshipIntent);
      })
      .catch(() => {
        /* banner stays hidden if status cannot load */
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (!capacity?.paused && !intentMissing) return null;

  return (
    <div className="chat-capacity-banner" role="status">
      {capacity?.paused && (
        <p>
          <strong>Focus on your 5 current connections!</strong> Matching is paused while you have {capacity.activeCount} open chats.
          Archive a conversation, unmatch, or mark one as moved off-app to meet someone new.
        </p>
      )}
      {intentMissing && (
        <p>Add your relationship intention on your profile so people know what you are looking for.</p>
      )}
    </div>
  );
}
