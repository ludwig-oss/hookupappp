import { useEffect, useState } from 'react';
import { pulseAPI, type PulseSentiment } from '../api/pulse';
import { useFeatureFlag } from '../hooks/useFeatureFlag';

const TAGS = ['Better filters', 'More local events', 'Video profiles', 'Group hangouts'];

export default function FeaturePulseCard({ forceOpen = false }: { forceOpen?: boolean }) {
  const enabled = useFeatureFlag('enableFeaturePulse');
  const [visible, setVisible] = useState(forceOpen);
  const [sentiment, setSentiment] = useState<PulseSentiment | ''>('');
  const [wishText, setWishText] = useState('');
  const [tag, setTag] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (forceOpen || !enabled) return;
    pulseAPI.status().then((status) => setVisible(status.show)).catch(() => undefined);
  }, [enabled, forceOpen]);

  if (!enabled && !forceOpen) return null;
  if (!visible && !done) return null;

  const submit = async () => {
    if (!sentiment) return;
    setBusy(true);
    try {
      await pulseAPI.submit({
        sentiment,
        wishText,
        categoryTag: tag || undefined,
        source: forceOpen ? 'settings' : 'pulse',
      });
      setDone('Thank you. Your note helps us decide what to build next.');
      setVisible(false);
    } catch {
      setDone('Could not send that just now. Try again from Settings.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ margin: '8px 12px', padding: 14, borderRadius: 14, background: 'rgba(255,255,255,0.08)', color: '#fff' }}>
      {done ? (
        <p style={{ margin: 0 }}>{done}</p>
      ) : (
        <>
          <strong>Are you enjoying the app so far?</strong>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0' }}>
            {([
              ['loving', 'Loving it'],
              ['good', "It's good"],
              ['needs_improvement', 'Needs improvement'],
            ] as Array<[PulseSentiment, string]>).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setSentiment(id)} style={{ opacity: sentiment === id ? 1 : 0.75 }}>
                {label}
              </button>
            ))}
          </div>
          <p style={{ margin: '8px 0' }}>What changes should we make, or what feature do you wish this app had?</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {TAGS.map((item) => (
              <button key={item} type="button" onClick={() => setTag(item)} style={{ opacity: tag === item ? 1 : 0.75 }}>
                {item}
              </button>
            ))}
          </div>
          <textarea
            value={wishText}
            onChange={(e) => setWishText(e.target.value)}
            rows={3}
            placeholder="A filter, event idea, or anything else"
            style={{ width: '100%', boxSizing: 'border-box', marginBottom: 8 }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" disabled={busy || !sentiment} onClick={() => void submit()}>Send</button>
            {!forceOpen && (
              <button
                type="button"
                onClick={() => {
                  void pulseAPI.dismiss().catch(() => undefined);
                  setVisible(false);
                }}
              >
                Not now
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
