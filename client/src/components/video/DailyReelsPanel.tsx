import { useEffect, useState } from 'react';
import { videoDiscoveryAPI, type DailyReelState } from '../../api/videoDiscovery';
import { prepareAndUploadFile } from '../../lib/uploadMedia';
import './VideoDiscovery.css';

export default function DailyReelsPanel({ onOpenChat }: { onOpenChat: (userId: string, name?: string) => void }) {
  const [data, setData] = useState<DailyReelState | null>(null);
  const [error, setError] = useState('');
  const [promptId, setPromptId] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [watching, setWatching] = useState<string | null>(null);

  const load = () => {
    videoDiscoveryAPI.reels().then((next) => {
      setData(next);
      setPromptId((current) => current || next.prompt.id);
      setError('');
    }).catch(() => setError('Could not load daily reels.'));
  };

  useEffect(() => {
    load();
  }, []);

  const publish = async (file: File | null) => {
    if (!file || !promptId) return;
    setBusy(true);
    setError('');
    try {
      const mediaUrl = await prepareAndUploadFile(file, 'posts');
      const mediaType = file.type.startsWith('video/') ? 'video' : 'photo';
      setData(await videoDiscoveryAPI.postReel({ promptId, mediaUrl, mediaType, caption }));
      setCaption('');
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(message || (err instanceof Error ? err.message : 'Could not post that reel.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="daily-reels" aria-label="Daily activity reels">
      <h2>Daily Activity Reels</h2>
      <p>Post today’s prompt. We match you from these daily posts, keep 3 active matches, and hold the rest in Potential Matches.</p>
      {error && <p>{error}</p>}
      <div className="reel-prompt-banner">Today’s prompt: {data?.prompt.text || 'Loading…'}</div>
      <div className="reel-actions">
        {(data?.prompts || []).map((prompt) => (
          <button key={prompt.id} type="button" className={promptId === prompt.id ? '' : 'ghost'} onClick={() => setPromptId(prompt.id)}>
            {prompt.text}
          </button>
        ))}
      </div>
      <textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Optional caption" rows={2} />
      <input type="file" accept="image/*,video/*" disabled={busy} onChange={(e) => void publish(e.target.files?.[0] || null)} />

      <h2 style={{ marginTop: 16 }}>Today’s reels</h2>
      <div className="daily-reel-rail">
        {(data?.reels || []).map((reel) => (
          <button key={reel.id} type="button" className="reel-card" onClick={() => setWatching(reel.id)}>
            {reel.mediaType === 'video' ? (
              <video src={reel.mediaUrl} muted playsInline preload="metadata" />
            ) : (
              <img src={reel.mediaUrl} alt="" />
            )}
            <div className="reel-card-body">
              <strong>{reel.author.name}</strong>
              <p>{reel.promptText}</p>
            </div>
          </button>
        ))}
      </div>
      {(data?.reels || []).length === 0 && <p>No reels yet today. Post the first prompt from your day.</p>}

      {watching && (() => {
        const reel = (data?.reels || []).find((item) => item.id === watching);
        if (!reel) return null;
        return (
          <div className="video-watch-modal" role="dialog">
            <div className="video-watch-panel is-reel">
              {reel.mediaType === 'video' ? <video src={reel.mediaUrl} controls autoPlay /> : <img src={reel.mediaUrl} alt="" />}
              <h2 style={{ marginTop: 10 }}>{reel.author.name}</h2>
              <p>{reel.caption || reel.promptText}</p>
              <div className="reel-actions">
                <button type="button" className="ghost" onClick={() => setWatching(null)}>Close</button>
              </div>
            </div>
          </div>
        );
      })()}

      <h2 style={{ marginTop: 16 }}>Active matches ({data?.activeMatches.length || 0}/{data?.activeLimit || 3})</h2>
      {(data?.activeMatches || []).map((match) => (
        <div key={match.otherUserId} className="match-chip">
          <strong>{match.name}</strong>
          <div className="reel-actions">
            <button type="button" onClick={() => void videoDiscoveryAPI.interactMatch(match.otherUserId).then(() => onOpenChat(match.otherUserId, match.name))}>Chat</button>
            <button type="button" className="ghost" onClick={() => void videoDiscoveryAPI.clearMatch(match.otherUserId).then(setData)}>Clear</button>
          </div>
        </div>
      ))}

      <h2 style={{ marginTop: 16 }}>Potential Matches</h2>
      <p>{data?.vaultCount || 0} hidden until you clear or chat with a current match.</p>
      <div className="potential-vault">
        {(data?.potentialMatches || []).map((match) => (
          <div key={match.otherUserId} className="match-chip">
            <div className="blurred">Hidden match</div>
            <p>Unlocks when a slot opens</p>
          </div>
        ))}
      </div>
    </section>
  );
}
