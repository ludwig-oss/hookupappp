import { useEffect, useState } from 'react';
import { vibeAPI } from '../api/vibe';

export default function DateCheckinBanner() {
  const [checkin, setCheckin] = useState<{ id: string } | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    vibeAPI.checkins().then((data) => setCheckin(data.checkins[0] || null)).catch(() => undefined);
  }, []);

  if (!checkin && !note) return null;

  const answer = async (response: 'yes' | 'no' | 'later') => {
    if (!checkin) return;
    const result = await vibeAPI.respondCheckin(checkin.id, response);
    setNote(
      result.mutual
        ? 'You both want a second date. Check the chat for a prompt to plan it.'
        : response === 'later'
          ? 'Okay — I will ask again later.'
          : 'Saved privately.'
    );
    setCheckin(null);
  };

  return (
    <div style={{ margin: '8px 12px', padding: 12, borderRadius: 12, background: 'rgba(255,143,171,0.16)', color: '#fff' }}>
      {checkin ? (
        <>
          <strong>How did the date go?</strong>
          <p style={{ margin: '6px 0 10px', fontSize: 13 }}>This stays private unless you both want a second date.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => void answer('yes')}>Yes, interested in Date 2</button>
            <button type="button" onClick={() => void answer('no')}>Not this time</button>
            <button type="button" onClick={() => void answer('later')}>Ask me later</button>
          </div>
        </>
      ) : (
        <p>{note}</p>
      )}
    </div>
  );
}
