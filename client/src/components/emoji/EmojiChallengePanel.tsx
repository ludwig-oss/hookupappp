import { useEffect, useState } from 'react';
import { voiceSpeedAPI, type EmojiChallengeCard } from '../../api/voiceSpeed';
import '../voice/VoiceSpeedDate.css';

export default function EmojiChallengePanel({ onOpenChat }: { onOpenChat: (userId: string, name: string) => void }) {
  const [challenges, setChallenges] = useState<EmojiChallengeCard[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    voiceSpeedAPI.emojiChallenges().then((data) => {
      setChallenges(data.challenges || []);
      setError('');
    }).catch(() => setError('Could not load emoji challenges.'));
  };

  useEffect(() => {
    load();
    const poll = window.setInterval(load, 12000);
    return () => window.clearInterval(poll);
  }, []);

  return (
    <section className="emoji-challenge-panel" aria-label="Emoji-Only Challenge">
      <h2>Emoji-Only Challenge</h2>
      <p>
        New matches start with an emoji-only round. Later chats can drop into another short emoji round.
        During a round, both of you can only send emojis until the messages run out or the timer ends.
      </p>
      {error && <p>{error}</p>}
      {challenges.length === 0 && <p>No emoji rounds are live right now. Open a new match chat to start one.</p>}
      {challenges.map((card) => (
        <div key={card.otherUserId} className="emoji-challenge-card">
          <strong>{card.name}</strong>
          <p>{card.banner}</p>
          <button type="button" onClick={() => onOpenChat(card.otherUserId, card.name)}>Open chat</button>
        </div>
      ))}
    </section>
  );
}
