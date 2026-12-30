import { useEffect, useRef, useState } from 'react';
import { studioMediaAPI, type StudioMediaItem } from '../api/studioMedia';

const FEATURE_LABEL: Record<StudioMediaItem['featureTag'], string> = {
  prompt: 'Prompt template',
  challenge: 'Dance / vibe challenge',
  profile: 'Profile sticker / background',
  conversation: 'Conversation starter',
};

function StudioVideo({ item }: { item: StudioMediaItem }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = true;
    const play = () => {
      void el.play().catch(() => undefined);
    };
    play();
  }, [item.mediaUrl]);

  const toggleSound = () => {
    const el = ref.current;
    if (!el) return;
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    setMuted(nextMuted);
    setShowControls(true);
    void el.play().catch(() => undefined);
  };

  return (
    <div className="studio-card-media">
      <video
        ref={ref}
        src={item.mediaUrl}
        poster={item.thumbnailUrl || undefined}
        muted={muted}
        loop
        playsInline
        autoPlay
        controls={showControls}
        preload="metadata"
        onClick={toggleSound}
      />
      <button type="button" className="studio-unmute" onClick={toggleSound}>
        {muted ? 'Tap to unmute' : 'Mute'}
      </button>
    </div>
  );
}

export default function StudioFeed({
  items,
  onUseProfile,
  onChanged,
}: {
  items: StudioMediaItem[];
  onUseProfile: (item: StudioMediaItem) => void;
  onChanged: (item?: StudioMediaItem) => void;
}) {
  const [note, setNote] = useState('');

  const engage = async (item: StudioMediaItem, action: 'profile' | 'challenge' | 'share') => {
    try {
      const result = await studioMediaAPI.use(item.id);
      onChanged(result.item);
    } catch {
      onChanged();
    }
    if (action === 'profile') {
      onUseProfile(item);
      setNote(item.mediaType === 'IMAGE' ? 'Loaded into Studio try-on.' : 'Video saved as a Studio prompt.');
      return;
    }
    const text = [item.title, item.caption].filter(Boolean).join(' — ') || item.mediaUrl;
    try {
      await navigator.clipboard.writeText(action === 'share' ? `${text}\n${item.mediaUrl}` : text);
    } catch {
      /* Clipboard can be blocked; the note still tells the user what to do. */
    }
    if (action === 'challenge') {
      setNote('Challenge prompt copied. Start it with someone nearby.');
      window.dispatchEvent(new CustomEvent('studio:challenge', { detail: { id: item.id, text } }));
      return;
    }
    setNote('Copied. Open Comms to share it in chat.');
    window.dispatchEvent(new CustomEvent('studio:share', { detail: { id: item.id, text, mediaUrl: item.mediaUrl } }));
  };

  return (
    <section className="studio-feed" aria-label="Studio feed">
      <h2>Studio feed</h2>
      {note ? <p className="studio-status">{note}</p> : null}
      {!items.length ? <p className="studio-feed-empty">New Studio pictures and videos will show up here.</p> : null}
      <div className="studio-feed-grid">
        {items.filter((item) => item.isActive).map((item) => (
          <article key={item.id} className={item.isPinned ? 'studio-card pinned' : 'studio-card'}>
            {item.mediaType === 'VIDEO' ? (
              <StudioVideo item={item} />
            ) : (
              <div className="studio-card-media">
                <img src={item.mediaUrl} alt={item.title || 'Studio picture'} />
              </div>
            )}
            <div className="studio-card-body">
              {item.isPinned ? <span className="studio-pin-label">Pinned</span> : null}
              <h3>{item.title || 'Studio drop'}</h3>
              {item.caption ? <p className="studio-card-meta">{item.caption}</p> : null}
              <p className="studio-card-meta">
                {FEATURE_LABEL[item.featureTag]}
                {item.vibeTag ? ` · ${item.vibeTag}` : ''}
                {` · ${item.usageCount} uses`}
              </p>
              <div className="studio-card-actions">
                <button type="button" className="studio-btn" onClick={() => void engage(item, 'profile')}>
                  Use in My Profile / Prompt
                </button>
                <button type="button" className="studio-btn secondary" onClick={() => void engage(item, 'challenge')}>
                  Start Challenge / React
                </button>
                <button type="button" className="studio-btn secondary" onClick={() => void engage(item, 'share')}>
                  Share in Chat
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
