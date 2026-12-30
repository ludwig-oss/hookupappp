import { useState } from 'react';
import { sharedStreaksAPI, type GameKind, type StreakKind } from '../../api/sharedStreaks';

const GAMES: Array<{ id: GameKind; label: string }> = [
  { id: 'prompt', label: 'Open prompt' },
  { id: 'would_you_rather', label: 'Would You Rather' },
  { id: 'two_truths', label: 'Two Truths and a Lie' },
  { id: 'gratitude', label: 'Compliment / gratitude' },
  { id: 'date_night', label: 'Date idea' },
  { id: 'vibe_check', label: 'Vibe check' },
];

export default function CommunityTaskCreator({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<StreakKind | 'both'>('friend');
  const [gameKind, setGameKind] = useState<GameKind>('prompt');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  return (
    <form
      className="community-creator"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setNote('');
        try {
          await sharedStreaksAPI.suggest({
            title,
            description,
            audience,
            category: audience === 'couple' ? 'couple' : 'friend',
            gameKind,
            payload: gameKind === 'would_you_rather' ? { optionA, optionB } : { prompt: description },
          });
          setTitle('');
          setDescription('');
          setNote('Submitted for review. Approved tasks can show up for other friends and couples.');
          onCreated();
        } catch (err: unknown) {
          const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
          setNote(message || 'Could not submit that activity.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Suggest an Activity</h3>
      <p className="streak-meta">Share a friend challenge, date idea, or mini-game. Mods approve it before it is recommended to other friends and couples.</p>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" maxLength={80} required />
      <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="How do you play?" rows={3} maxLength={280} required />
      <select value={audience} onChange={(e) => setAudience(e.target.value as StreakKind | 'both')}>
        <option value="friend">Friends</option>
        <option value="couple">Couples / matches</option>
        <option value="both">Both</option>
      </select>
      <select value={gameKind} onChange={(e) => setGameKind(e.target.value as GameKind)}>
        {GAMES.map((game) => (
          <option key={game.id} value={game.id}>{game.label}</option>
        ))}
      </select>
      {gameKind === 'would_you_rather' && (
        <>
          <input value={optionA} onChange={(e) => setOptionA(e.target.value)} placeholder="Option A" required />
          <input value={optionB} onChange={(e) => setOptionB(e.target.value)} placeholder="Option B" required />
        </>
      )}
      <div className="streak-actions">
        <button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Submit for approval'}</button>
      </div>
      {note && <p className="streak-meta">{note}</p>}
    </form>
  );
}
